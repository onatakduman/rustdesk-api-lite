package server

import (
	"context"
	"crypto/sha256"
	"encoding/base32"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"regexp"
	"slices"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/onatakduman/rustdesk-api-lite/internal/store"
)

// Linked servers: this server asks another RustDesk API Lite for the right to
// read its devices, an administrator there agrees in the console, and from then
// on the devices appear in an address book here, on their own.
//
// The server that asks makes up a secret and sends only its hash. Once the
// request is approved, the secret itself is what it reads with, so nothing has
// to be passed on by hand and the other server never stores a usable key. Both
// consoles show the same short code of that hash: whoever approves can tell the
// request apart from one that merely claims to come from the same address.
//
// It goes one way. The other direction is a request of its own.

const (
	linkPath = "/api/link"

	linkAsksPerAddr = 10 // requests per hour from one address
	linkAsksTotal   = 60 // and altogether

	linkMax        = 50      // links one server keeps
	linkDevicesMax = 5000    // devices taken from one server
	linkAnswerMax  = 4 << 20 // bytes read of one answer
	linkText       = 200     // longest name taken over
	linkTick       = 5 * time.Second

	linkEvery     = time.Minute      // between two readings
	linkAwait     = 15 * time.Second // while waiting for a fresh request to be decided
	linkAwaitLate = 5 * time.Minute  // the same after the first hour
	linkBackoff   = 15 * time.Minute // at most, after failures
)

// Redirects are not followed: the secret goes to the address the administrator entered and nowhere else.
var linkHTTP = &http.Client{Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}

var (
	linkHashShape = regexp.MustCompile(`^[0-9a-f]{64}$`)
	linkIDShape   = regexp.MustCompile(`^[A-Za-z0-9_-]{1,64}$`)
	linkHostShape = regexp.MustCompile(`^[A-Za-z0-9._:\[\]-]{1,255}$`)
	linkKeyShape  = regexp.MustCompile(`^[A-Za-z0-9+/=_-]{0,128}$`)
)

// linkURL brings the address of a server into one form: scheme and host.
func linkURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if !strings.Contains(raw, "://") {
		raw = "https://" + raw
	}
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || len(raw) > 300 || !linkHostShape.MatchString(u.Host) {
		return "", &linkError{"url", ""}
	}
	switch ip := net.ParseIP(u.Hostname()); {
	case u.Scheme == "https":
	case u.Scheme == "http" && (u.Hostname() == "localhost" || (ip != nil && (ip.IsLoopback() || ip.IsPrivate() || cgnat.Contains(ip)))):
		// Inside one machine or network.
	default:
		return "", &linkError{"https", ""}
	}
	return u.Scheme + "://" + strings.TrimSuffix(strings.ToLower(u.Host), map[string]string{"https": ":443", "http": ":80"}[u.Scheme]), nil
}

// linkCode is what both consoles show of a request, for comparing.
func linkCode(hash string) string {
	sum := sha256.Sum256([]byte("link code " + hash))
	c := base32.StdEncoding.EncodeToString(sum[:5])
	return c[:4] + "-" + c[4:]
}

func linkTrim(v string) string {
	v = strings.TrimSpace(strings.ToValidUTF8(v, ""))
	if r := []rune(v); len(r) > linkText {
		v = string(r[:linkText])
	}
	return v
}

// --- the side that is asked ---

func (s *Server) linkRoutes() {
	s.mux.HandleFunc("POST "+linkPath, s.handleLinkAsk)
	s.mux.HandleFunc("GET "+linkPath, s.handleLinkRead)
	s.mux.HandleFunc("DELETE "+linkPath, s.handleLinkLeave)
}

type linkAnswer struct {
	State string `json:"state"`
	Error string `json:"error,omitempty"`
	// The rest is there only when access was granted.
	Version  string             `json:"version,omitempty"`
	IDServer string             `json:"id_server,omitempty"`
	Key      string             `json:"key,omitempty"`
	Devices  []store.LinkDevice `json:"devices,omitempty"`
}

func (s *Server) handleLinkAsk(w http.ResponseWriter, r *http.Request) {
	var in struct{ Hash, URL string }
	if err := readJSON(w, r, &in, 4<<10); err != nil {
		writeJSON(w, http.StatusBadRequest, linkAnswer{State: "invalid", Error: err.Error()})
		return
	}
	from, err := linkURL(in.URL)
	if err != nil || !linkHashShape.MatchString(in.Hash) {
		writeJSON(w, http.StatusBadRequest, linkAnswer{State: "invalid", Error: "not a valid request for access"})
		return
	}
	if s.st.Setting(keyLinkRequests) == "0" {
		writeJSON(w, http.StatusForbidden, linkAnswer{State: "closed", Error: "this server takes no requests from other servers"})
		return
	}
	ip := s.clientIP(r)
	if !s.asks.allow(ip) {
		err = store.ErrTooMany
	} else {
		err = s.st.AskGrant(in.Hash, from, ip)
	}
	if err != nil {
		writeJSON(w, http.StatusTooManyRequests, linkAnswer{State: "busy", Error: "too many requests, try again later"})
		return
	}
	s.st.AddChange(&store.Change{Actor: hostOf(from), Action: "link.request", Target: linkCode(in.Hash), IP: ip})
	writeJSON(w, http.StatusOK, linkAnswer{State: store.LinkPending, Version: Version})
}

func hostOf(base string) string {
	if u, err := url.Parse(base); err == nil && u.Host != "" {
		return u.Host
	}
	return base
}

func (s *Server) handleLinkRead(w http.ResponseWriter, r *http.Request) {
	g, err := s.st.Grant(bearer(r))
	switch {
	case errors.Is(err, store.ErrNotFound):
		writeJSON(w, http.StatusUnauthorized, linkAnswer{State: "unknown"})
		return
	case err != nil:
		writeJSON(w, http.StatusServiceUnavailable, linkAnswer{State: "busy"})
		return
	case g.State == store.LinkPending:
		writeJSON(w, http.StatusAccepted, linkAnswer{State: g.State})
		return
	case g.State != store.LinkActive:
		writeJSON(w, http.StatusForbidden, linkAnswer{State: g.State})
		return
	}
	devices, err := s.st.SharedDevices()
	if err != nil {
		writeJSON(w, http.StatusServiceUnavailable, linkAnswer{State: "busy"})
		return
	}
	s.st.UseGrant(g, s.clientIP(r))
	body, _ := json.Marshal(linkAnswer{State: g.State, Version: Version, IDServer: s.st.Setting(keyIDServer), Key: s.st.Setting(keyServerKey), Devices: devices})
	sum := sha256.Sum256(body)
	tag := `"` + hex.EncodeToString(sum[:16]) + `"`
	w.Header().Set("ETag", tag)
	w.Header().Set("Cache-Control", "private, no-cache")
	// A proxy that compresses marks the tag as weak.
	if strings.TrimPrefix(r.Header.Get("If-None-Match"), "W/") == tag {
		w.WriteHeader(http.StatusNotModified)
		return
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	_, _ = w.Write(body)
}

// handleLinkLeave ends a link from the side that asked for it.
func (s *Server) handleLinkLeave(w http.ResponseWriter, r *http.Request) {
	g, err := s.st.Grant(bearer(r))
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, linkAnswer{State: "unknown"})
		return
	}
	if err := s.st.DropGrant(g.ID); err != nil {
		writeJSON(w, http.StatusServiceUnavailable, linkAnswer{State: "busy"})
		return
	}
	if g.State == store.LinkActive || g.State == store.LinkPending {
		s.st.AddChange(&store.Change{Actor: hostOf(g.URL), Action: "link.left", Target: linkCode(g.Hash), IP: s.clientIP(r)})
	}
	writeJSON(w, http.StatusOK, linkAnswer{State: store.LinkEnded})
}

// --- the side that asks ---

// linkError says what went wrong between the two servers. The console has a
// text for every code; Detail is what the network reported.
type linkError struct{ Code, Detail string }

func (e *linkError) Error() string {
	text := map[string]string{
		"url":         "enter the address of the other server, for example https://rustdesk.example.com",
		"https":       "the address must start with https://",
		"self":        "this is the address of this server; enter the other one's",
		"exists":      "this server is on the list already",
		"unreachable": "the other server cannot be reached",
		"redirect":    "the address leads to another one",
		"no_api":      "no RustDesk API Lite with linked servers (0.4 or newer) answers at this address",
		"closed":      "the other server takes no requests",
		"busy":        "the other server takes no more requests for now",
		"no_id":       "the other server has no ID server in its settings",
		"no_book":     "the address book is gone",
		"answer":      "the other server's answer cannot be used",
	}[e.Code]
	if e.Detail != "" {
		text += ": " + e.Detail
	}
	return text
}

// netReason takes the reason out of a network error, without the addresses around it.
func netReason(err error) string {
	var ue *url.Error
	var dns *net.DNSError
	var op *net.OpError
	var sys *os.SyscallError
	switch {
	case errors.As(err, &ue) && ue.Timeout():
		return "no answer in time"
	case errors.As(err, &dns):
		return dns.Err
	case errors.As(err, &sys):
		return sys.Err.Error()
	case errors.As(err, &op):
		return linkTrim(op.Err.Error())
	case ue != nil:
		return linkTrim(ue.Err.Error())
	}
	return linkTrim(err.Error())
}

// linkCall talks to another server. A nil answer with a nil error means that
// nothing has changed since etag.
func linkCall(ctx context.Context, method, base, secret, etag string, body any) (*linkAnswer, string, error) {
	var rd io.Reader
	if body != nil {
		raw, _ := json.Marshal(body)
		rd = strings.NewReader(string(raw))
	}
	req, err := http.NewRequestWithContext(ctx, method, base+linkPath, rd)
	if err != nil {
		return nil, "", &linkError{"unreachable", err.Error()}
	}
	req.Header.Set("User-Agent", "rustdesk-api-lite/"+Version)
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	if secret != "" {
		req.Header.Set("Authorization", "Bearer "+secret)
	}
	if etag != "" {
		req.Header.Set("If-None-Match", etag)
	}
	res, err := linkHTTP.Do(req)
	if err != nil {
		return nil, "", &linkError{"unreachable", netReason(err)}
	}
	defer res.Body.Close()
	if res.StatusCode == http.StatusNotModified && etag != "" {
		return nil, etag, nil
	}
	if res.StatusCode >= 300 && res.StatusCode < 400 {
		to := ""
		if u, err := res.Location(); err == nil {
			to = linkTrim(u.Scheme + "://" + u.Host)
		}
		return nil, "", &linkError{"redirect", to}
	}
	raw, err := io.ReadAll(io.LimitReader(res.Body, linkAnswerMax+1))
	if err != nil {
		return nil, "", &linkError{"unreachable", netReason(err)}
	}
	if len(raw) > linkAnswerMax {
		return nil, "", &linkError{"answer", "too large"}
	}
	a := &linkAnswer{}
	if json.Unmarshal(raw, a) != nil || a.State == "" {
		// Not one of ours: a page, an older version, or something in front of the server.
		if res.StatusCode >= 500 || res.StatusCode == http.StatusTooManyRequests {
			return nil, "", &linkError{"unreachable", res.Status}
		}
		return nil, "", &linkError{"no_api", ""}
	}
	return a, res.Header.Get("ETag"), nil
}

// askLink sends a request for access and returns the secret it was made with.
func (s *Server) askLink(ctx context.Context, base, own string) (string, error) {
	secret := store.RandomToken(32)
	a, _, err := linkCall(ctx, http.MethodPost, base, "", "", map[string]string{"hash": store.LinkHash(secret), "url": own})
	if err != nil {
		return "", err
	}
	switch a.State {
	case store.LinkPending:
		return secret, nil
	case "closed", "busy":
		return "", &linkError{a.State, ""}
	}
	return "", &linkError{"answer", linkTrim(a.Error)}
}

// leaveLink tells the other server that its devices are not read any more. It
// is a courtesy: if it does not arrive, the grant over there is just unused.
func leaveLink(base, secret string) {
	ctx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
	defer cancel()
	_, _, _ = linkCall(ctx, http.MethodDelete, base, secret, "", nil)
}

// syncLink reads the other server once and brings the address book up to date.
func (s *Server) syncLink(ctx context.Context, l *store.Link) error {
	if l.State == store.LinkActive && l.Book == "" {
		return s.linkFailed(l, store.ErrNoBook)
	}
	a, etag, err := linkCall(ctx, http.MethodGet, l.URL, l.Secret, l.ETag, nil)
	if err == nil {
		err = s.takeLink(l, a, etag)
	}
	return s.linkFailed(l, err)
}

// linkFailed keeps what went wrong with the link, for the console to show.
func (s *Server) linkFailed(l *store.Link, err error) error {
	if err == nil || errors.Is(err, store.ErrNotFound) {
		return nil // the latter: removed while we were reading
	}
	var le *linkError
	if errors.Is(err, store.ErrNoBook) {
		le = &linkError{"no_book", ""}
	} else if !errors.As(err, &le) {
		le = &linkError{"answer", linkTrim(err.Error())}
	}
	if e := s.st.LinkChecked(l, l.State, le.Code, le.Detail); e != nil {
		return e
	}
	return le
}

func (s *Server) takeLink(l *store.Link, a *linkAnswer, etag string) error {
	if a == nil {
		return s.st.LinkChecked(l, l.State, "", "")
	}
	state := a.State
	switch state {
	case store.LinkPending:
		return s.st.LinkChecked(l, state, "", "")
	case store.LinkRefused, store.LinkEnded, "unknown":
		if state == "unknown" { // forgotten over there
			state = store.LinkEnded
			if l.State == store.LinkPending {
				state = store.LinkExpired
			}
		}
		s.st.AddChange(&store.Change{Actor: hostOf(l.URL), Action: "link." + state, Target: hostOf(l.URL)})
		return s.st.LinkChecked(l, state, "", "")
	case store.LinkActive:
	default:
		return &linkError{"unreachable", linkTrim(state)}
	}
	host := strings.ToLower(strings.TrimSpace(a.IDServer))
	key := strings.TrimSpace(a.Key)
	if host == "" {
		return &linkError{"no_id", ""}
	}
	if !linkHostShape.MatchString(host) || !linkKeyShape.MatchString(key) {
		return &linkError{"answer", "ID server or key"}
	}
	devices := make([]store.LinkDevice, 0, min(len(a.Devices), linkDevicesMax))
	for _, d := range a.Devices {
		if len(devices) == linkDevicesMax {
			break
		}
		if d.Hostname = linkTrim(d.Hostname); d.Hostname == "" || !linkIDShape.MatchString(d.ID) {
			continue
		}
		d.Username, d.OS = linkTrim(d.Username), linkTrim(d.OS)
		devices = append(devices, d)
	}
	added, err := s.st.ApplyLink(l, store.LinkedServer{Host: host, Key: key, Own: strings.TrimSpace(s.st.Setting(keyIDServer))}, devices, platformOf, etag)
	if err == nil && added > 0 {
		s.st.AddChange(&store.Change{Actor: hostOf(l.URL), Action: "link.sync", Target: l.BookName, Detail: strconv.Itoa(added) + " added"})
	}
	return err
}

// linkRunner keeps track of when each link is read next.
type linkRunner struct {
	mu   sync.Mutex
	busy map[int64]bool
	next map[int64]time.Time
	wait map[int64]time.Duration
}

// begin claims a link, unless it is being read or, without force, not due yet.
func (q *linkRunner) begin(id int64, force bool) bool {
	q.mu.Lock()
	defer q.mu.Unlock()
	if q.busy == nil {
		q.busy, q.next, q.wait = map[int64]bool{}, map[int64]time.Time{}, map[int64]time.Duration{}
	}
	if q.busy[id] || (!force && time.Now().Before(q.next[id])) {
		return false
	}
	q.busy[id] = true
	return true
}

// end gives a link back; after failures the pause doubles.
func (q *linkRunner) end(id int64, pause time.Duration, failed bool) {
	q.mu.Lock()
	defer q.mu.Unlock()
	delete(q.busy, id)
	if failed {
		pause = min(max(2*q.wait[id], linkEvery), linkBackoff)
		q.wait[id] = pause
	} else {
		delete(q.wait, id)
	}
	q.next[id] = time.Now().Add(pause)
}

// runLink reads one link if nobody else is at it.
func (s *Server) runLink(ctx context.Context, l *store.Link, force bool) error {
	if !s.links.begin(l.ID, force) {
		return nil
	}
	pause := linkEvery
	if l.State == store.LinkPending {
		if pause = linkAwait; time.Now().Unix()-l.CreatedAt > 3600 {
			pause = linkAwaitLate
		}
	}
	err := s.syncLink(ctx, l)
	s.links.end(l.ID, pause, err != nil)
	return err
}

// SyncLinks keeps the devices of linked servers current until the process exits.
func (s *Server) SyncLinks() {
	failing := map[string]string{} // only this loop's goroutine reads and writes it
	for {
		links, err := s.st.Links()
		if err != nil {
			log.Printf("linked servers: %v", err)
		}
		for _, l := range links {
			if l.State != store.LinkPending && l.State != store.LinkActive {
				continue
			}
			if failing[l.URL] != l.Error { // one line when it starts and one when it is over
				if failing[l.URL] = l.Error; l.Error != "" {
					log.Printf("linked server %s: %v", hostOf(l.URL), &linkError{l.Error, l.Detail})
				} else {
					log.Printf("linked server %s: working again", hostOf(l.URL))
				}
			}
			go func() { _ = s.runLink(context.Background(), l, false) }()
		}
		time.Sleep(linkTick)
	}
}

// --- console ---

type linkView struct {
	*store.Link
	Code string `json:"code,omitempty"`
}

type grantView struct {
	*store.LinkGrant
	Code string `json:"code"`
}

func (s *Server) cLinks(c *consoleCtx) {
	links, err := s.st.Links()
	if c.err(err) {
		return
	}
	grants, err := s.st.Grants()
	if c.err(err) {
		return
	}
	out, in := make([]linkView, 0, len(links)), make([]grantView, 0, len(grants))
	for _, l := range links {
		v := linkView{Link: l}
		if l.State == store.LinkPending {
			v.Code = linkCode(store.LinkHash(l.Secret))
		}
		out = append(out, v)
	}
	for _, g := range grants {
		in = append(in, grantView{g, linkCode(g.Hash)})
	}
	c.ok(map[string]any{"links": out, "grants": in, "requests": s.st.Setting(keyLinkRequests) != "0"})
}

// linkFail reports an error between the two servers with its code, so that the console can explain it.
func (c *consoleCtx) linkFail(err error) bool {
	var le *linkError
	if errors.As(err, &le) {
		writeJSON(c.w, http.StatusUnprocessableEntity, map[string]string{"error": le.Error(), "code": le.Code, "detail": le.Detail})
		return true
	}
	return c.err(err)
}

func (s *Server) cLink(c *consoleCtx) *store.Link {
	id, _ := strconv.ParseInt(c.r.PathValue("id"), 10, 64)
	l, err := s.st.Link(id)
	if c.err(err) {
		return nil
	}
	return l
}

func (s *Server) cLinkCreate(c *consoleCtx) {
	var in struct{ URL, Book, Name string }
	if !c.body(&in) {
		return
	}
	base, err := linkURL(in.URL)
	if c.linkFail(err) {
		return
	}
	own := s.publicURL(c.r)
	if strings.EqualFold(hostOf(base), hostOf(own)) || strings.EqualFold(hostOf(base), c.r.Host) {
		c.linkFail(&linkError{"self", ""})
		return
	}
	links, err := s.st.Links()
	if c.err(err) {
		return
	}
	if slices.ContainsFunc(links, func(l *store.Link) bool { return l.URL == base }) {
		c.linkFail(&linkError{"exists", ""})
		return
	}
	if len(links) >= linkMax {
		c.fail(http.StatusConflict, "no more servers can be linked")
		return
	}
	if in.Book != "" && s.bookByID(c, in.Book, store.RuleReadWrite) == nil {
		return
	}
	secret, err := s.askLink(c.r.Context(), base, own)
	if c.linkFail(err) {
		return
	}
	if in.Book == "" {
		// Made only now: a request that never arrived leaves no empty address book behind.
		name := linkTrim(in.Name)
		if name == "" {
			name = hostOf(base)
		}
		if in.Book, err = s.st.CreateAB(c.user.ID, name, ""); c.err(err) {
			return
		}
		s.change(c, "book.create", name, "")
	}
	id, err := s.st.AddLink(base, secret, in.Book)
	if errors.Is(err, store.ErrExists) {
		err = &linkError{"exists", ""}
	}
	if c.linkFail(err) {
		return
	}
	code := linkCode(store.LinkHash(secret))
	s.change(c, "link.ask", hostOf(base), code)
	c.ok(map[string]any{"id": id, "code": code})
}

// cLinkAsk asks again after a refusal, an ended link or a request that ran out.
func (s *Server) cLinkAsk(c *consoleCtx) {
	l := s.cLink(c)
	if l == nil {
		return
	}
	if l.State == store.LinkActive {
		c.fail(http.StatusConflict, "this server is linked already")
		return
	}
	secret, err := s.askLink(c.r.Context(), l.URL, s.publicURL(c.r))
	if c.linkFail(err) || c.err(s.st.RenewLink(l.ID, secret)) {
		return
	}
	if l.State == store.LinkPending {
		go leaveLink(l.URL, l.Secret) // the earlier request need not wait there any longer
	}
	code := linkCode(store.LinkHash(secret))
	s.change(c, "link.ask", hostOf(l.URL), code)
	c.ok(map[string]any{"id": l.ID, "code": code})
}

func (s *Server) cLinkPatch(c *consoleCtx) {
	l := s.cLink(c)
	if l == nil {
		return
	}
	var in struct{ Book string }
	if !c.body(&in) {
		return
	}
	b := s.bookByID(c, in.Book, store.RuleReadWrite)
	if b == nil || c.err(s.st.SetLinkBook(l.ID, b.GUID)) {
		return
	}
	s.change(c, "link.update", hostOf(l.URL), b.Name)
	if l, err := s.st.Link(l.ID); err == nil && (l.State == store.LinkActive || l.State == store.LinkPending) {
		_ = s.runLink(c.r.Context(), l, true) // the list shows how it went
	}
	c.done()
}

func (s *Server) cLinkSync(c *consoleCtx) {
	l := s.cLink(c)
	if l == nil {
		return
	}
	if l.State != store.LinkActive && l.State != store.LinkPending {
		c.fail(http.StatusConflict, "this server is not linked any more")
		return
	}
	if c.linkFail(s.runLink(c.r.Context(), l, true)) {
		return
	}
	now, err := s.st.Link(l.ID)
	if c.err(err) {
		return
	}
	c.ok(map[string]any{"state": now.State, "added": now.Added - l.Added})
}

func (s *Server) cLinkDelete(c *consoleCtx) {
	l := s.cLink(c)
	if l == nil || c.err(s.st.DeleteLink(l.ID)) {
		return
	}
	if l.State == store.LinkActive || l.State == store.LinkPending {
		go leaveLink(l.URL, l.Secret)
	}
	s.change(c, "link.delete", hostOf(l.URL), "")
	c.done()
}

func (s *Server) cGrantDecide(c *consoleCtx) {
	var in struct{ Approve bool }
	if !c.body(&in) {
		return
	}
	state, action := store.LinkRefused, "link.refuse"
	if in.Approve {
		state, action = store.LinkActive, "link.approve"
	}
	s.moveGrant(c, store.LinkPending, state, action)
}

func (s *Server) cGrantEnd(c *consoleCtx) {
	s.moveGrant(c, store.LinkActive, store.LinkEnded, "link.end")
}

func (s *Server) moveGrant(c *consoleCtx, from, to, action string) {
	id, _ := strconv.ParseInt(c.r.PathValue("id"), 10, 64)
	g, err := s.st.DecideGrant(id, from, to, c.user.Username)
	if c.err(err) {
		return
	}
	s.change(c, action, hostOf(g.URL), linkCode(g.Hash))
	c.done()
}
