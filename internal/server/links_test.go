package server

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/onatakduman/rustdesk-api-lite/internal/store"
)

// report stores what a device says about itself.
func (h *harness) report(id, host, user, os string) {
	h.t.Helper()
	if err := h.st.SaveSysinfo(&store.Device{ID: id, UUID: "u" + id, Hostname: host, Username: user, OS: os, Version: "1.5.5"}, "203.0.113.9"); err != nil {
		h.t.Fatal(err)
	}
}

type linkPair struct {
	here, there           *harness // here reads the devices of there
	cookie, cookieT, book string
	id                    int64
}

// links reads the page of linked servers.
func (h *harness) links(cookie string) (links, grants []map[string]any) {
	h.t.Helper()
	code, raw, m := h.admin(cookie, "GET", "/console/api/links", nil)
	if code != 200 {
		h.t.Fatalf("links: %d %s", code, raw)
	}
	for _, v := range m["links"].([]any) {
		links = append(links, v.(map[string]any))
	}
	for _, v := range m["grants"].([]any) {
		grants = append(grants, v.(map[string]any))
	}
	return links, grants
}

func newLinkPair(t *testing.T) *linkPair {
	p := &linkPair{here: newHarness(t), there: newHarness(t)}
	p.here.user("ada", true)
	p.there.user("tom", true)
	for h, name := range map[*harness]string{p.here: "here", p.there: "there"} {
		_ = h.st.SetSetting(keyIDServer, name+".example.com")
		_ = h.st.SetSetting(keyServerKey, name+"+Key/=")
	}
	p.cookie, p.cookieT = p.here.consoleLogin("ada"), p.there.consoleLogin("tom")
	p.there.report("111", "till", "kim", "windows / Windows 11 Pro")
	p.there.report("222", "tablet", "", "android / Android 14")
	return p
}

// ask sends the request for access; book "" makes a new address book.
func (p *linkPair) ask(book string) {
	p.here.t.Helper()
	code, raw, m := p.here.admin(p.cookie, "POST", "/console/api/links", map[string]string{"url": p.there.srv.URL + "/#/settings", "book": book, "name": "Shop"})
	if code != 200 {
		p.here.t.Fatalf("ask: %d %s", code, raw)
	}
	p.id = int64(m["id"].(float64))
	links, _ := p.here.links(p.cookie)
	p.book = links[0]["book"].(string)
}

func (p *linkPair) decide(approve bool) {
	p.here.t.Helper()
	_, grants := p.there.links(p.cookieT)
	if code, raw, _ := p.there.admin(p.cookieT, "POST", fmt.Sprintf("/console/api/link-grants/%v", grants[0]["id"]), map[string]bool{"approve": approve}); code != 200 {
		p.here.t.Fatalf("decide: %d %s", code, raw)
	}
}

// sync reads the other server once and returns the link as the console shows it.
func (p *linkPair) sync() map[string]any {
	p.here.t.Helper()
	p.here.admin(p.cookie, "POST", fmt.Sprintf("/console/api/links/%d/sync", p.id), nil)
	links, _ := p.here.links(p.cookie)
	return links[0]
}

func TestLinkAskApproveSync(t *testing.T) {
	p := newLinkPair(t)
	p.ask("")

	// Both consoles show the same code, and neither shows a secret.
	links, _ := p.here.links(p.cookie)
	_, grants := p.there.links(p.cookieT)
	if len(grants) != 1 || grants[0]["code"] != links[0]["code"] || len(grants[0]["code"].(string)) != 9 || grants[0]["url"] != p.here.srv.URL {
		t.Fatalf("the two sides differ: %v %v", links, grants)
	}
	l, _ := p.here.st.Link(p.id)
	for _, h := range []*harness{p.here, p.there} {
		cookie := map[*harness]string{p.here: p.cookie, p.there: p.cookieT}[h]
		if _, raw, _ := h.admin(cookie, "GET", "/console/api/links", nil); strings.Contains(raw, l.Secret) || strings.Contains(raw, store.LinkHash(l.Secret)) {
			t.Fatalf("the console shows a secret: %s", raw)
		}
	}
	if _, _, m := p.there.admin(p.cookieT, "GET", "/console/api/overview", nil); m["link_requests"] != float64(1) {
		t.Fatalf("the waiting request is not announced: %v", m)
	}

	// Before the decision nothing can be read.
	if l := p.sync(); l["state"] != "pending" || len(p.here.peers(p.cookie, p.book)) != 0 {
		t.Fatalf("read before the approval: %v", l)
	}
	if code, raw, _ := p.there.call("GET", linkPath, l.Secret, nil); code != 202 || strings.Contains(raw, "till") {
		t.Fatalf("waiting: %d %s", code, raw)
	}

	p.decide(true)
	if l := p.sync(); l["state"] != "active" || l["devices"] != float64(2) || l["added"] != float64(2) || l["error"] != "" || l["book_name"] != "Shop" {
		t.Fatalf("after the approval: %v", l)
	}
	got := p.here.peers(p.cookie, p.book)
	till := got["111@there.example.com?key=there+Key/="]
	if len(got) != 2 || till["alias"] != "till" || till["hostname"] != "till" || till["username"] != "kim" || till["platform"] != "Windows" {
		t.Fatalf("entries: %v", got)
	}

	// Nothing new: the answer is a 304, and the time of the last reading moves on.
	l, _ = p.here.st.Link(p.id)
	req, _ := http.NewRequest("GET", p.there.srv.URL+linkPath, nil)
	req.Header.Set("Authorization", "Bearer "+l.Secret)
	req.Header.Set("If-None-Match", "W/"+l.ETag)
	if res, err := http.DefaultClient.Do(req); err != nil || res.StatusCode != http.StatusNotModified {
		t.Fatalf("unchanged: %v %v", res, err)
	}
	if l := p.sync(); l["state"] != "active" || l["checked_at"] == float64(0) {
		t.Fatalf("unchanged: %v", l)
	}

	// A new device appears by itself.
	p.there.report("333", "office", "kim", "macos / macOS 15")
	if l := p.sync(); l["added"] != float64(3) || p.here.peers(p.cookie, p.book)["333@there.example.com?key=there+Key/="]["platform"] != "Mac OS" {
		t.Fatalf("the new device is missing: %v", l)
	}
	a, b := strings.Join(p.here.actions(), "\n"), strings.Join(p.there.actions(), "\n")
	if !strings.Contains(a, "ada link.ask") || !strings.Contains(a, "link.sync Shop") || !strings.Contains(b, "link.request") || !strings.Contains(b, "tom link.approve") {
		t.Fatalf("change log: %s / %s", a, b)
	}
}

// What people have in the address book is theirs: a link adds, and changes only what it added.
func TestLinkLeavesEntriesAlone(t *testing.T) {
	p := newLinkPair(t)
	ada, _ := p.here.st.UserByUsername("ada")
	book, _ := p.here.st.CreateAB(ada.ID, "Mixed", "")
	// 111 is there with the default port written out and names of its own; 222 as a device of this server.
	mine := store.Peer{"id": "111@There.example.com:21116?key=old", "alias": "Till 1", "hostname": "A-17", "username": "350000", "note": "by hand", "password": "x"}
	for _, e := range []store.Peer{mine, {"id": "222", "alias": "local"}, {"id": "999@there.example.com", "alias": "gone since"}} {
		if err := p.here.st.PutPeer(book, e); err != nil {
			t.Fatal(err)
		}
	}
	p.ask(book)
	p.decide(true)
	if l := p.sync(); l["added"] != float64(1) || l["devices"] != float64(2) {
		t.Fatalf("only 222 of the other server was missing: %v", l)
	}
	p.there.report("111", "renamed", "lee", "windows / Windows 11 Pro")
	p.there.report("222", "tablet-2", "", "android / Android 15")
	p.sync()
	got := p.here.peers(p.cookie, book)
	old, tab := got["111@There.example.com:21116?key=old"], got["222@there.example.com?key=there+Key/="]
	if len(got) != 4 || old["hostname"] != "A-17" || old["username"] != "350000" || old["alias"] != "Till 1" || old["note"] != "by hand" || got["222"]["alias"] != "local" || got["999@there.example.com"] == nil {
		t.Fatalf("an entry that was there changed: %v", got)
	}
	if tab["hostname"] != "tablet-2" || tab["alias"] != "tablet-2" {
		t.Fatalf("the link's own entry keeps up with the device: %v", tab)
	}

	// An alias somebody gave stays, and so do tag, note and password.
	id := "222@there.example.com?key=there+Key/="
	_ = p.here.st.PatchPeer(book, store.Peer{"id": id, "alias": "Kitchen", "note": "n", "password": "pw", "tags": []any{"t"}})
	p.there.report("222", "tablet-3", "sam", "android / Android 15")
	p.sync()
	if tab = p.here.peers(p.cookie, book)[id]; tab["alias"] != "Kitchen" || tab["note"] != "n" || tab["password"] != "pw" || len(tab["tags"].([]any)) != 1 || tab["hostname"] != "tablet-3" || tab["username"] != "sam" {
		t.Fatalf("what somebody entered was lost: %v", tab)
	}

	// Names somebody else writes, a script for example, stay too.
	_ = p.here.st.PatchPeer(book, store.Peer{"id": id, "hostname": "B-42", "username": "490000"})
	for _, name := range []string{"tablet-3b", "tablet-3c"} {
		p.there.report("222", name, "pat", "android / Android 15")
		p.sync()
		if tab = p.here.peers(p.cookie, book)[id]; tab["hostname"] != "B-42" || tab["username"] != "490000" || tab["alias"] != "Kitchen" {
			t.Fatalf("overwrote what another program entered: %v", tab)
		}
	}

	// Deleted here: does not come back. Forgotten over there: stays.
	if err := p.here.st.DeletePeers(book, []string{id}); err != nil {
		t.Fatal(err)
	}
	p.there.report("222", "tablet-4", "sam", "android / Android 15")
	p.there.report("444", "extra", "", "linux / Debian")
	p.sync()
	if got = p.here.peers(p.cookie, book); got[id] != nil || got["444@there.example.com?key=there+Key/="] == nil {
		t.Fatalf("after deleting an entry: %v", got)
	}
	_ = p.there.st.DeleteDevice("444")
	p.sync()
	if got = p.here.peers(p.cookie, book); got["444@there.example.com?key=there+Key/="] == nil {
		t.Fatalf("a device the other server forgot must stay in the address book")
	}

	// Another key or address over there: the link's entries follow, in place.
	_ = p.here.st.PatchPeer(book, store.Peer{"id": "444@there.example.com?key=there+Key/=", "note": "keep"})
	p.there.report("444", "extra", "", "linux / Debian")
	_ = p.there.st.SetSetting(keyIDServer, "moved.example.com")
	_ = p.there.st.SetSetting(keyServerKey, "New=")
	p.sync()
	got = p.here.peers(p.cookie, book)
	if got["444@moved.example.com?key=New="]["note"] != "keep" || got["444@there.example.com?key=there+Key/="] != nil || got["111@There.example.com:21116?key=old"] == nil {
		t.Fatalf("after the move: %v", got)
	}
}

// Two API servers on one ID server: the devices are reached without naming it.
func TestLinkSameIDServer(t *testing.T) {
	p := newLinkPair(t)
	_ = p.there.st.SetSetting(keyIDServer, "HERE.example.com:21116")
	p.ask("")
	p.decide(true)
	p.sync()
	if got := p.here.peers(p.cookie, p.book); len(got) != 2 || got["111"] == nil {
		t.Fatalf("entries: %v", got)
	}
}

func TestLinkRefuseEndAndLeave(t *testing.T) {
	p := newLinkPair(t)
	p.ask("")
	p.decide(false)
	if l := p.sync(); l["state"] != "refused" {
		t.Fatalf("refused: %v", l)
	}
	ask := fmt.Sprintf("/console/api/links/%d/ask", p.id)
	if code, raw, _ := p.here.admin(p.cookie, "POST", ask, nil); code != 200 {
		t.Fatalf("ask again: %d %s", code, raw)
	}
	p.decide(true)
	if l := p.sync(); l["state"] != "active" || l["added"] != float64(2) {
		t.Fatalf("approved the second time: %v", l)
	}
	if code, _, _ := p.here.admin(p.cookie, "POST", ask, nil); code != 409 {
		t.Fatalf("asking while linked: %d", code)
	}

	// The other side takes it back: reading stops, the entries stay.
	secret := func() string { l, _ := p.here.st.Link(p.id); return l.Secret }()
	_, grants := p.there.links(p.cookieT)
	if grants[0]["last_used_at"] == float64(0) || grants[0]["decided_by"] != "tom" {
		t.Fatalf("grant: %v", grants[0])
	}
	if code, _, _ := p.there.admin(p.cookieT, "DELETE", fmt.Sprintf("/console/api/link-grants/%v", grants[0]["id"]), nil); code != 200 {
		t.Fatalf("end: %d", code)
	}
	if code, raw, _ := p.there.call("GET", linkPath, secret, nil); code != 403 || strings.Contains(raw, "till") {
		t.Fatalf("reads on after the end: %d %s", code, raw)
	}
	if l := p.sync(); l["state"] != "ended" || len(p.here.peers(p.cookie, p.book)) != 2 {
		t.Fatalf("ended: %v", l)
	}
	if !strings.Contains(strings.Join(p.here.actions(), "\n"), "link.ended") {
		t.Fatalf("change log: %v", p.here.actions())
	}

	// Removing a link here tells the other server and keeps the entries.
	p.here.admin(p.cookie, "POST", ask, nil)
	p.decide(true)
	p.sync()
	if code, _, _ := p.here.admin(p.cookie, "DELETE", fmt.Sprintf("/console/api/links/%d", p.id), nil); code != 200 {
		t.Fatalf("remove: %d", code)
	}
	for i := 0; ; i++ {
		if _, grants := p.there.links(p.cookieT); len(grants) == 0 {
			break
		} else if i > 100 {
			t.Fatalf("the other server was not told: %v", grants)
		}
		time.Sleep(20 * time.Millisecond)
	}
	if len(p.here.peers(p.cookie, p.book)) != 2 {
		t.Fatal("removing the link took entries with it")
	}
}

func TestLinkChangeBook(t *testing.T) {
	p := newLinkPair(t)
	p.ask("")
	p.decide(true)
	p.sync()
	ada, _ := p.here.st.UserByUsername("ada")
	other, _ := p.here.st.CreateAB(ada.ID, "Other", "")
	path := fmt.Sprintf("/console/api/links/%d", p.id)
	if code, raw, _ := p.here.admin(p.cookie, "PATCH", path, map[string]string{"book": other}); code != 200 {
		t.Fatalf("change: %d %s", code, raw)
	}
	if a, b := len(p.here.peers(p.cookie, p.book)), len(p.here.peers(p.cookie, other)); a != 2 || b != 2 {
		t.Fatalf("old book %d, new book %d", a, b)
	}
	// Without an address book the link says so, also when the other server has nothing new.
	if err := p.here.st.DeleteAB(other); err != nil {
		t.Fatal(err)
	}
	for range 2 {
		if l := p.sync(); l["error"] != "no_book" || l["book"] != "" || l["state"] != "active" {
			t.Fatalf("deleted book: %v", l)
		}
	}
	if code, _, _ := p.here.admin(p.cookie, "PATCH", path, map[string]string{"book": p.book}); code != 200 {
		t.Fatalf("choose another: %d", code)
	}
	if links, _ := p.here.links(p.cookie); links[0]["error"] != "" || links[0]["added"] != float64(0) || len(p.here.peers(p.cookie, p.book)) != 2 {
		t.Fatalf("back in the first book: %v", links)
	}
}

func TestLinkRights(t *testing.T) {
	p := newLinkPair(t)
	p.ask("")
	p.here.user("eve", false)
	eve := p.here.consoleLogin("eve")
	for _, c := range [][2]string{{"GET", "/links"}, {"POST", "/links"}, {"PATCH", "/links/1"}, {"DELETE", "/links/1"}, {"POST", "/links/1/sync"}, {"POST", "/links/1/ask"}, {"POST", "/link-grants/1"}, {"DELETE", "/link-grants/1"}} {
		if code, _, _ := p.here.admin(eve, c[0], "/console/api"+c[1], map[string]any{}); code != 403 {
			t.Errorf("%s %s without administrator rights: %d", c[0], c[1], code)
		}
	}
	if _, _, m := p.here.admin(eve, "GET", "/console/api/overview", nil); m["link_requests"] != nil {
		t.Errorf("a user sees that a request waits")
	}
	// Neither a made-up secret nor the hash that travelled opens anything.
	l, _ := p.here.st.Link(p.id)
	for _, tok := range []string{"", "nope", store.LinkHash(l.Secret), p.there.login("tom")} {
		if code, raw, _ := p.there.call("GET", linkPath, tok, nil); code != 401 {
			t.Errorf("token %q: %d %s", tok, code, raw)
		}
		if code, _, _ := p.there.call("DELETE", linkPath, tok, nil); code != 401 {
			t.Errorf("leave with %q: %d", tok, code)
		}
	}
	// A decision is made once.
	p.decide(false)
	if code, _, _ := p.there.admin(p.cookieT, "POST", "/console/api/link-grants/1", map[string]bool{"approve": true}); code != 404 {
		t.Errorf("a refused request was approved: %d", code)
	}
}

func TestLinkRequestsAreBounded(t *testing.T) {
	h := newHarness(t)
	h.user("tom", true)
	cookie := h.consoleLogin("tom")
	ask := func(i int) (int, string) {
		code, raw, _ := h.call("POST", linkPath, "", map[string]string{"hash": store.LinkHash(fmt.Sprint(i)), "url": "https://a.example.com"})
		return code, raw
	}
	for i := range linkAsksPerAddr {
		if code, raw := ask(i); code != 200 {
			t.Fatalf("request %d: %d %s", i, code, raw)
		}
	}
	if code, _ := ask(100); code != 429 {
		t.Fatalf("too many from one address: %d", code)
	}
	h.app.asks.byAddr = map[string][]time.Time{}
	for i := 200; ; i++ {
		if code, _ := ask(i); code == 429 {
			break
		} else if i > 260 {
			t.Fatal("no bound on waiting requests")
		}
		h.app.asks.byAddr = map[string][]time.Time{}
	}
	if _, grants := h.links(cookie); len(grants) != 20 {
		t.Fatalf("%d requests wait", len(grants))
	}
	for _, bad := range []map[string]string{{"hash": "x", "url": "https://a.example.com"}, {"hash": store.LinkHash("z"), "url": "javascript:alert(1)"}, {"hash": store.LinkHash("z"), "url": ""}, {"hash": store.LinkHash("z"), "url": "https://a.example.com@evil.example/"}} {
		if code, _, _ := h.call("POST", linkPath, "", bad); code != 400 {
			t.Errorf("%v: %d", bad, code)
		}
	}
	if code, raw, _ := h.admin(cookie, "PUT", "/console/api/settings", map[string]bool{"link_requests": false}); code != 200 {
		t.Fatalf("switch off: %d %s", code, raw)
	}
	if code, raw := ask(300); code != 403 || !strings.Contains(raw, "closed") {
		t.Fatalf("switched off: %d %s", code, raw)
	}
	// Old requests run out.
	_, _ = h.st.DB().Exec("UPDATE link_grants SET requested_at = requested_at - 8*86400")
	if _, grants := h.links(cookie); len(grants) != 0 || h.st.GrantsWaiting() != 0 {
		t.Fatalf("%d old requests left", len(grants))
	}
}

func TestLinkURL(t *testing.T) {
	for in, want := range map[string]string{
		"rustdesk.example.com": "https://rustdesk.example.com", " https://RustDesk.example.com:443/#/devices ": "https://rustdesk.example.com",
		"https://a.example.com:8443": "https://a.example.com:8443", "http://127.0.0.1:21114": "http://127.0.0.1:21114", "http://10.0.0.2": "http://10.0.0.2", "http://100.64.1.2:80": "http://100.64.1.2", "https://[2001:db8::1]:8443/x": "https://[2001:db8::1]:8443",
		"http://rustdesk.example.com": "", "http://203.0.113.7": "", "ftp://a.example.com": "", "": "", "https://": "", "https://u:p@a.example.com": "",
	} {
		if got, err := linkURL(in); got != want || (want == "") != (err != nil) {
			t.Errorf("linkURL(%q) = %q, %v", in, got, err)
		}
	}
}

// Whatever answers at the other address, the console says what is wrong and nothing gets into the address book.
func TestLinkStrangeAnswers(t *testing.T) {
	h := newHarness(t)
	h.user("ada", true)
	cookie := h.consoleLogin("ada")
	var reply http.HandlerFunc
	var auth []string
	peer := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		auth = append(auth, r.Method+" "+r.Header.Get("Authorization"))
		reply(w, r)
	}))
	defer peer.Close()
	other := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { t.Errorf("followed a redirect: %s %s", r.Method, r.URL) }))
	defer other.Close()
	say := func(code int, body string) http.HandlerFunc {
		return func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(code); _, _ = io.WriteString(w, body) }
	}
	ask := func() map[string]any {
		_, _, m := h.admin(cookie, "POST", "/console/api/links", map[string]string{"url": peer.URL})
		return m
	}
	for want, r := range map[string]http.HandlerFunc{
		"no_api": say(404, "not found"), "no_api ": say(200, "<!doctype html>hello"), "no_api  ": say(405, "Method Not Allowed"), "unreachable": say(502, "bad gateway"),
		"closed": say(403, `{"state":"closed"}`), "busy": say(429, `{"state":"busy"}`), "answer": say(200, `{"state":"active"}`),
		"redirect": func(w http.ResponseWriter, r *http.Request) {
			http.Redirect(w, r, other.URL, http.StatusPermanentRedirect)
		},
	} {
		reply = r
		if m := ask(); m["code"] != strings.TrimSpace(want) {
			t.Errorf("%s: %v", want, m)
		}
	}
	if links, _ := h.links(cookie); len(links) != 0 {
		t.Fatalf("a request that failed left a link: %v", links)
	}
	if _, raw, _ := h.admin(cookie, "GET", "/console/api/address-books", nil); strings.Contains(raw, "127.0.0.1") {
		t.Fatalf("a request that failed left an address book: %s", raw)
	}
	if _, raw, m := h.admin(cookie, "POST", "/console/api/links", map[string]string{"url": h.srv.URL}); m["code"] != "self" {
		t.Fatalf("linked to itself: %s", raw)
	}

	reply = say(200, `{"state":"pending"}`)
	m := ask()
	if m["code"] == nil || m["id"] == nil {
		t.Fatalf("ask: %v", m)
	}
	if m := ask(); m["code"] != "exists" {
		t.Fatalf("linked twice: %v", m)
	}
	sync := func() map[string]any {
		h.admin(cookie, "POST", fmt.Sprintf("/console/api/links/%v/sync", m["id"]), nil)
		links, _ := h.links(cookie)
		return links[0]
	}
	answer := func(v linkAnswer) http.HandlerFunc { raw, _ := json.Marshal(v); return say(200, string(raw)) }
	dev := []store.LinkDevice{{ID: "123", Hostname: "pc"}}
	for want, r := range map[string]http.HandlerFunc{
		"no_id": answer(linkAnswer{State: "active", Devices: dev}), "answer": answer(linkAnswer{State: "active", IDServer: "evil.example/?key=x", Devices: dev}),
		"answer ": answer(linkAnswer{State: "active", IDServer: "a.example", Key: "k&relay=1", Devices: dev}), "answer  ": say(200, `{"state":"`+strings.Repeat("x", linkAnswerMax)+`"}`),
		"no_api": say(403, "<html>blocked</html>"), "unreachable": say(503, `{"state":"busy"}`),
		"redirect": func(w http.ResponseWriter, r *http.Request) { http.Redirect(w, r, other.URL, http.StatusFound) },
	} {
		reply = r
		if l := sync(); l["error"] != strings.TrimSpace(want) || l["state"] != "pending" {
			t.Errorf("%s: %v", want, l)
		}
	}
	// Ids that are none are left out, names are cut to a sensible length.
	reply = answer(linkAnswer{State: "active", IDServer: "a.example", Key: "K=", Devices: []store.LinkDevice{{ID: "123", Hostname: strings.Repeat("ş", 500)}, {ID: "123", Hostname: "twice"}, {ID: "1@evil.example", Hostname: "x"}, {ID: "", Hostname: "x"}, {ID: "456", Hostname: " "}}})
	l := sync()
	got := h.peers(cookie, l["book"].(string))
	if name, _ := got["123@a.example?key=K="]["hostname"].(string); l["error"] != "" || len(got) != 1 || len([]rune(name)) != linkText {
		t.Fatalf("odd devices: %v %v", l, got)
	}
	// The other server does not know the secret any more.
	reply = say(401, `{"state":"unknown"}`)
	if l := sync(); l["state"] != "ended" {
		t.Fatalf("unknown: %v", l)
	}
	for _, a := range auth {
		if strings.HasPrefix(a, "POST ") && a != "POST " {
			t.Fatalf("a request for access carries the secret")
		}
	}
}

func TestLinkNetReason(t *testing.T) {
	gone := httptest.NewServer(http.NotFoundHandler())
	gone.Close()
	for base, want := range map[string]string{gone.URL: "connection refused", "https://no-such-host.invalid": "no such host"} {
		_, _, err := linkCall(t.Context(), "GET", base, "secret", "", nil)
		if le, ok := err.(*linkError); !ok || le.Code != "unreachable" || le.Detail != want {
			t.Errorf("%s: %v", base, err)
		}
	}
	ctx, cancel := context.WithTimeout(t.Context(), 30*time.Millisecond)
	defer cancel()
	slow := httptest.NewServer(http.HandlerFunc(func(_ http.ResponseWriter, r *http.Request) { <-r.Context().Done() }))
	defer slow.Close()
	if _, _, err := linkCall(ctx, "GET", slow.URL, "secret", "", nil); err == nil || !strings.HasSuffix(err.Error(), "no answer in time") {
		t.Errorf("slow server: %v", err)
	}
}

func TestLinkRunner(t *testing.T) {
	var q linkRunner
	if !q.begin(1, false) || q.begin(1, true) {
		t.Fatal("one reading at a time")
	}
	q.end(1, linkEvery, false)
	if q.begin(1, false) || !q.begin(1, true) {
		t.Fatal("not due yet, unless somebody asks")
	}
	for _, want := range []time.Duration{linkEvery, 2 * linkEvery, 4 * linkEvery, 8 * linkEvery, linkBackoff, linkBackoff} {
		q.end(1, linkEvery, true)
		if got := time.Until(q.next[1]).Round(time.Second); got != want {
			t.Fatalf("pause %v, want %v", got, want)
		}
	}
	q.end(1, linkEvery, false)
	if got := time.Until(q.next[1]).Round(time.Second); got != linkEvery {
		t.Fatalf("after it worked again: %v", got)
	}
}
