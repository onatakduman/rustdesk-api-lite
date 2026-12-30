// Package server implements the HTTP API the RustDesk client talks to and the
// web console.
package server

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"io"
	"io/fs"
	"log"
	"net"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/onatakduman/rustdesk-api-lite/internal/store"
)

// Version is set at build time.
var Version = "dev"

// Config holds the runtime options that are not stored in the database.
type Config struct {
	// TrustProxy makes the server read the client address from
	// X-Forwarded-For / X-Forwarded-Proto. Enable it only behind a reverse proxy.
	TrustProxy bool
	// Web is the console's static files.
	Web fs.FS
	// UpdateDir is where the console leaves update requests for the updater
	// (internal/update) and reads its status. Empty: no updates from the console.
	UpdateDir string
	// UpdateLatestURL replaces GitHub's address of the newest release; for tests.
	UpdateLatestURL string
}

// Server is the HTTP application.
type Server struct {
	st     *store.Store
	cfg    Config
	mux    *http.ServeMux
	fails  *failCounter
	oidc   *oidcCache
	nonces *nonceSet
	kicks  *kickList
	tfa    *challenges
	online *onlineCache
	newDev *regLimiter
	upd    updateCache
	asks   *regLimiter // requests of other servers for access
	links  linkRunner
}

// New builds the application.
func New(st *store.Store, cfg Config) *Server {
	s := &Server{st: st, cfg: cfg, mux: http.NewServeMux(), fails: newFailCounter(), oidc: newOIDCCache(), nonces: &nonceSet{m: map[string]time.Time{}}, kicks: &kickList{m: map[string][]int64{}}, tfa: &challenges{m: map[string]*challenge{}}, online: newOnlineCache(),
		newDev: &regLimiter{perAddr: newDevicesPerAddr, total: newDevicesTotal, byAddr: map[string][]time.Time{}},
		asks:   &regLimiter{perAddr: linkAsksPerAddr, total: linkAsksTotal, byAddr: map[string][]time.Time{}}}
	// For monitors, install scripts and agents: answers once the server takes requests.
	s.mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, _ *http.Request) {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "version": Version})
	})
	s.clientRoutes()
	s.oidcRoutes()
	s.linkRoutes()
	s.consoleRoutes()
	s.applyHeartbeatPace()
	return s
}

// optIdleHeartbeat is the client option (RustDesk 1.5.5 and later) for the
// seconds an idle device leaves between two heartbeats.
const optIdleHeartbeat = "api-idle-heartbeat-interval-seconds"

// applyHeartbeatPace widens the time a silent device still counts as online
// when the options pushed to all devices slow their heartbeats down.
func (s *Server) applyHeartbeatPace() {
	opts := map[string]string{}
	_ = json.Unmarshal([]byte(s.st.Setting(keyStrategy)), &opts)
	sec, _ := strconv.ParseInt(strings.TrimSpace(opts[optIdleHeartbeat]), 10, 64)
	s.st.SetHeartbeatPace(sec)
}

// Handler returns the root handler.
func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		w.Header().Set("X-Frame-Options", "DENY") // no page of this server belongs in a frame
		s.mux.ServeHTTP(w, r)
	})
}

// Settings keys.
const (
	keyIDServer    = "id_server"
	keyRelayServer = "relay_server"
	keyServerKey   = "server_key"
	keyPublicURL   = "public_url"
	// keyAllowPresets lets installations enrol themselves (owner, group, address book)
	// through the preset-* options of a custom client. Off unless set to "1".
	keyAllowPresets = "allow_presets"
	// keyStrategy holds a JSON object of client options pushed to every device;
	// keyStrategyAt is the unix time of its last change.
	keyStrategy   = "strategy_options"
	keyStrategyAt = "strategy_modified_at"
	// keyLogDays is how long logs are kept (0 or empty = forever).
	keyLogDays = "log_retention_days"
	// keyIdleDays signs out RustDesk apps that were not used for this many days (empty = never).
	keyIdleDays = "session_idle_days"
	// Where hbbs and hbbr take administration commands.
	keyHbbsCmd = "hbbs_cmd_addr"
	keyHbbrCmd = "hbbr_cmd_addr"
	// keyOnlineLookup set to "0" stops the console from asking ID servers which devices are online.
	keyOnlineLookup = "online_lookup"
	// keyWebClient is the address of a RustDesk web client, with {id}, {server} and {key} in it.
	// Set, the console offers to open a device in the browser. This server ships no web client.
	keyWebClient = "web_client"
	// keyLinkRequests set to "0" turns away other servers that ask to read the devices.
	keyLinkRequests = "link_requests"
)

// publicURL is the externally visible base URL, without a trailing slash.
func (s *Server) publicURL(r *http.Request) string {
	if u := strings.TrimRight(s.st.Setting(keyPublicURL), "/"); u != "" {
		return u
	}
	scheme := "http"
	if s.isHTTPS(r) {
		scheme = "https"
	}
	return scheme + "://" + r.Host
}

func (s *Server) isHTTPS(r *http.Request) bool {
	if r.TLS != nil {
		return true
	}
	return s.cfg.TrustProxy && strings.EqualFold(r.Header.Get("X-Forwarded-Proto"), "https")
}

// clientIP returns the address of the caller.
func (s *Server) clientIP(r *http.Request) string {
	if s.cfg.TrustProxy {
		if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
			// The right-most entry is the one our own proxy appended.
			parts := strings.Split(xff, ",")
			return strings.TrimSpace(parts[len(parts)-1])
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("write response: %v", err)
	}
}

// readJSON decodes a request body of at most limit bytes. An empty body is not an error.
func readJSON(w http.ResponseWriter, r *http.Request, v any, limit int64) error {
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, limit))
	if err != nil {
		return errors.New("request body too large or unreadable")
	}
	if len(strings.TrimSpace(string(body))) == 0 {
		return nil
	}
	if err := json.Unmarshal(body, v); err != nil {
		return errors.New("invalid JSON body")
	}
	return nil
}

const (
	bodySmall = 1 << 20  // 1 MiB
	bodyLarge = 16 << 20 // 16 MiB, whole address books in the legacy format
)

func bearer(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if len(h) > 7 && strings.EqualFold(h[:7], "Bearer ") {
		return strings.TrimSpace(h[7:])
	}
	return ""
}

// failCounter throttles password guessing: a few failures per key and window.
type failCounter struct {
	mu sync.Mutex
	m  map[string][]time.Time
}

const (
	failWindow = 10 * time.Minute
	failMax    = 8
)

func newFailCounter() *failCounter { return &failCounter{m: map[string][]time.Time{}} }

func (f *failCounter) recent(key string) []time.Time {
	cut := time.Now().Add(-failWindow)
	kept := f.m[key][:0]
	for _, t := range f.m[key] {
		if t.After(cut) {
			kept = append(kept, t)
		}
	}
	if len(kept) == 0 {
		delete(f.m, key)
	} else {
		f.m[key] = kept
	}
	return kept
}

func (f *failCounter) blocked(keys ...string) bool {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, k := range keys {
		if len(f.recent(k)) >= failMax {
			return true
		}
	}
	return false
}

func (f *failCounter) fail(keys ...string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	if len(f.m) > 50000 { // bound memory under a flood
		f.m = map[string][]time.Time{}
	}
	for _, k := range keys {
		f.m[k] = append(f.recent(k), time.Now())
	}
}

func (f *failCounter) reset(keys ...string) {
	f.mu.Lock()
	defer f.mu.Unlock()
	for _, k := range keys {
		delete(f.m, k)
	}
}

// checkLogin verifies a password with throttling by address and by account.
func (s *Server) checkLogin(r *http.Request, username, password string) (*store.User, error) {
	ipKey := "ip:" + s.clientIP(r)
	userKey := "user:" + strings.ToLower(strings.TrimSpace(username))
	if s.fails.blocked(ipKey, userKey) {
		return nil, errors.New("too many failed attempts, try again in a few minutes")
	}
	u, err := s.st.CheckPassword(username, password)
	if err != nil {
		s.fails.fail(ipKey, userKey)
		return nil, err
	}
	if !u.HasTOTP {
		// With two-step sign-in the count ends only after a right code (codeChecked).
		s.fails.reset(userKey)
	}
	return u, nil
}

// codeChecked counts a wrong code of a two-step sign-in like a wrong password
// and ends the count after a right one. Without it the six digits could be
// tried one after the other by anyone who has the password.
func (s *Server) codeChecked(r *http.Request, typed string, u *store.User, ok bool) {
	keys := []string{"user:" + strings.ToLower(u.Username)}
	if t := "user:" + strings.ToLower(strings.TrimSpace(typed)); t != keys[0] && t != "user:" {
		keys = append(keys, t)
	}
	if ok {
		s.fails.reset(keys...)
		return
	}
	s.fails.fail(append(keys, "ip:"+s.clientIP(r))...)
}

// assignDevice ties the device an app signed in on to that account. The app
// names the device itself, so it also has to name the uuid that device reports
// with: otherwise any account could take a device over, and see it, by signing
// in with its id. A device that has not reported yet is added within the
// limits for new devices.
func (s *Server) assignDevice(r *http.Request, id, uuid string, userID int64) {
	if id == "" || len(id) > 64 || len(uuid) > 256 {
		return
	}
	d, err := s.st.Device(id)
	switch {
	case err != nil:
		if uuid != "" && s.newDev.allow(s.clientIP(r)) {
			s.st.AddOwnedDevice(id, uuid, userID)
		}
	case d.UUID != "" && d.UUID == uuid, d.UUID == "" && (d.UserID == 0 || d.UserID == userID):
		s.st.AssignDevice(id, userID)
	}
}

// ClientConfig is what a RustDesk client needs to use this server.
type ClientConfig struct {
	IDServer    string `json:"id_server"`
	RelayServer string `json:"relay_server"`
	APIServer   string `json:"api_server"`
	Key         string `json:"key"`
	// Encoded is the string accepted by the client's "import server config".
	Encoded string `json:"encoded"`
}

func (s *Server) clientConfig(r *http.Request) ClientConfig {
	c := ClientConfig{
		IDServer:    s.st.Setting(keyIDServer),
		RelayServer: s.st.Setting(keyRelayServer),
		APIServer:   s.publicURL(r),
		Key:         s.st.Setting(keyServerKey),
	}
	c.Encoded = EncodeClientConfig(c.IDServer, c.RelayServer, c.APIServer, c.Key)
	return c
}

// EncodeClientConfig builds the string the RustDesk app takes under "import
// server config" (and `rustdesk --config`): the settings as JSON, base64,
// reversed. It is empty without an ID server.
func EncodeClientConfig(idServer, relayServer, apiServer, key string) string {
	if idServer == "" {
		return ""
	}
	raw, _ := json.Marshal(map[string]string{"host": idServer, "relay": relayServer, "api": apiServer, "key": key})
	enc := []rune(base64.URLEncoding.EncodeToString(raw))
	for i, j := 0, len(enc)-1; i < j; i, j = i+1, j-1 {
		enc[i], enc[j] = enc[j], enc[i]
	}
	return string(enc)
}

// Device reports carry no credentials, so anyone can announce device ids that
// do not exist. regLimiter bounds how many unknown devices such reports may add
// per hour, for one address and in total. A real device over the limit is added
// by one of its later reports; devices that are already known are never limited.
const (
	newDevicesPerAddr = 100
	newDevicesTotal   = 2000
	newDevicesWindow  = time.Hour
)

type regLimiter struct {
	mu             sync.Mutex
	perAddr, total int
	byAddr         map[string][]time.Time
	all            []time.Time
}

func after(ts []time.Time, cut time.Time) []time.Time {
	i := 0
	for i < len(ts) && !ts[i].After(cut) {
		i++
	}
	return ts[i:]
}

// allow counts one new device for the address, unless a limit is reached.
func (l *regLimiter) allow(addr string) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	now := time.Now()
	cut := now.Add(-newDevicesWindow)
	l.all = after(l.all, cut)
	mine := after(l.byAddr[addr], cut)
	if len(l.all) >= l.total || len(mine) >= l.perAddr {
		return false
	}
	l.all = append(l.all, now)
	l.byAddr[addr] = append(mine, now)
	if len(l.byAddr) > 2*l.total { // forget addresses whose additions have aged out
		for k, v := range l.byAddr {
			if len(after(v, cut)) == 0 {
				delete(l.byAddr, k)
			}
		}
	}
	return true
}

// nonceSet remembers recently seen report nonces so that retried reports are
// applied once.
type nonceSet struct {
	mu sync.Mutex
	m  map[string]time.Time
}

const nonceTTL = 10 * time.Minute

// seen reports whether the nonce was already recorded, and records it.
func (n *nonceSet) seen(nonce string) bool {
	n.mu.Lock()
	defer n.mu.Unlock()
	now := time.Now()
	if len(n.m) > 20000 {
		for k, t := range n.m {
			if now.Sub(t) > nonceTTL {
				delete(n.m, k)
			}
		}
		if len(n.m) > 20000 {
			n.m = map[string]time.Time{}
		}
	}
	if t, ok := n.m[nonce]; ok && now.Sub(t) <= nonceTTL {
		return true
	}
	n.m[nonce] = now
	return false
}

// Maintain runs periodic housekeeping until the process exits: logs older
// than the configured retention and sessions that have ended are removed.
func (s *Server) Maintain() {
	for {
		s.st.PruneTokens()
		if days, _ := strconv.Atoi(s.st.Setting(keyLogDays)); days > 0 {
			if n := s.st.PruneLogs(time.Now().Unix() - int64(days)*86400); n > 0 {
				log.Printf("removed %d log rows older than %d days", n, days)
			}
		}
		time.Sleep(time.Hour)
	}
}
