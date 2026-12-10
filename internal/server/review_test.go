package server

import (
	"strings"
	"testing"
	"time"

	"github.com/onatakduman/rustdesk-api-lite/internal/store"
)

// wrongCode returns six digits that are none of the codes valid around now.
func wrongCode(secret string) string {
	valid := map[string]bool{}
	for _, d := range []time.Duration{-60, -30, 0, 30, 60} {
		c, _ := totpAt(secret, time.Now().Add(d*time.Second))
		valid[c] = true
	}
	for _, c := range []string{"000000", "111111", "222222", "333333", "444444", "555555"} {
		if !valid[c] {
			return c
		}
	}
	return "999999"
}

// With the password in hand, the six digits must not be open to guessing.
func TestCodeGuessingIsThrottled(t *testing.T) {
	h := newHarness(t)
	u := h.user("ada", false)
	secret := newTOTPSecret()
	_ = h.st.SetTOTP(u.ID, secret)
	wrong := wrongCode(secret)
	right := func() string { c, _ := totpAt(secret, time.Now()); return c }

	// A few wrong codes, then the right one: signed in, and the count starts again.
	for i := 0; i < 3; i++ {
		if _, status, _ := h.consoleSignIn("ada", "correct horse", wrong); status != 401 {
			t.Fatalf("wrong code: %d", status)
		}
	}
	if _, status, body := h.consoleSignIn("ada", "correct horse", right()); status != 200 {
		t.Fatalf("right code after three wrong ones: %d %v", status, body)
	}
	if h.app.fails.blocked("user:ada") {
		t.Fatal("a completed sign-in must end the count")
	}

	// The console: wrong codes are counted like wrong passwords.
	h.app.fails = newFailCounter()
	for i := 0; i < failMax; i++ {
		if _, status, body := h.consoleSignIn("ada", "correct horse", wrong); status != 401 || strings.Contains(body["error"].(string), "too many") {
			t.Fatalf("wrong code %d: %d %v", i+1, status, body)
		}
	}
	if _, status, body := h.consoleSignIn("ada", "correct horse", wrong); status != 401 || !strings.Contains(body["error"].(string), "too many") {
		t.Fatalf("code guessing at the console must be stopped: %d %v", status, body)
	}

	// The app: a new challenge after five wrong codes must not give five more for ever.
	h.app.fails = newFailCounter()
	stopped, tried := false, 0
	for round := 0; round < 4 && !stopped; round++ {
		_, raw, v := h.call("POST", "/api/login", "", map[string]any{"username": "ada", "password": "correct horse", "id": "1", "uuid": "u", "type": "account"})
		ch, _ := v.(map[string]any)["secret"].(string)
		if ch == "" {
			stopped = strings.Contains(raw, "too many")
			break
		}
		for i := 0; i < 5; i++ {
			_, raw, _ = h.call("POST", "/api/login", "", map[string]any{"username": "ada", "id": "1", "uuid": "u", "type": "email_code", "tfaCode": wrong, "secret": ch})
			if strings.Contains(raw, "too many") {
				stopped = true
				break
			}
			tried++
		}
	}
	if !stopped || tried > failMax {
		t.Fatalf("code guessing in the app must be stopped after %d wrong codes; %d were taken, stopped=%v", failMax, tried, stopped)
	}

	// Two-step sign-in that is on is not replaced by a new secret without turning it off.
	h.app.fails = newFailCounter()
	cookie, _, _ := h.consoleSignIn("ada", "correct horse", nextCode(secret))
	if cookie == "" {
		t.Fatal("could not sign in for the last step")
	}
	other := newTOTPSecret()
	code, _ := totpAt(other, time.Now())
	if status, raw, _ := h.call("POST", "/console/api/me/totp", "", map[string]string{"secret": other, "code": code}, "Cookie", cookie, "X-RDL", "1"); status != 409 {
		t.Fatalf("replacing the secret while two-step sign-in is on: %d %s", status, raw)
	}
}

// nextCode is the code of the following half minute: the current one may have been used by the test already.
func nextCode(secret string) string {
	c, _ := totpAt(secret, time.Now().Add(30*time.Second))
	return c
}

// The app names the device it signs in on. That alone must not move a device
// to another account, nor let someone write into the session log.
func TestSigningInDoesNotTakeOverADevice(t *testing.T) {
	h := newHarness(t)
	ada, bob := h.user("ada", false), h.user("bob", false)
	h.call("POST", "/api/sysinfo", "", map[string]any{"id": "555", "uuid": "uuid-555", "hostname": "ada-pc", "os": "linux"})
	adaTok := h.loginFrom("ada", "555") // sends the uuid the device reports with
	owner := func() int64 {
		d, err := h.st.Device("555")
		if err != nil {
			t.Fatal(err)
		}
		return d.UserID
	}
	if owner() != ada.ID {
		t.Fatalf("signing in on a device must assign it: owner %d", owner())
	}

	// bob names ada's device, without its uuid.
	_, raw, v := h.call("POST", "/api/login", "", map[string]any{"username": "bob", "password": "correct horse", "id": "555", "uuid": "something-else", "type": "account"})
	bobTok, _ := v.(map[string]any)["access_token"].(string)
	if bobTok == "" {
		t.Fatalf("the sign-in itself must still work: %s", raw)
	}
	if owner() != ada.ID {
		t.Fatalf("a sign-in that only names the id took the device over: owner %d", owner())
	}
	if _, raw, _ := h.call("GET", "/api/peers?current=1&pageSize=100", bobTok, nil); strings.Contains(raw, "ada-pc") {
		t.Fatalf("bob sees ada's device: %s", raw)
	}
	// A session opened from ada's device is not bob's to annotate either.
	h.call("POST", "/api/sysinfo", "", map[string]any{"id": "777", "uuid": "u1", "hostname": "box", "os": "linux"})
	h.call("POST", "/api/audit/conn", "", map[string]any{"peer": []string{"555", "ada"}, "type": 0, "id": "777", "uuid": "u1", "conn_id": 9, "session_id": 5, "nonce": "n1"})
	if code, _, _ := h.call("PUT", "/api/audit", bobTok, map[string]string{"guid": "1", "note": "bob was here"}); code != 403 {
		t.Fatalf("note on a session opened from a device bob only named: %d", code)
	}
	if code, _, _ := h.call("PUT", "/api/audit", adaTok, map[string]string{"guid": "1", "note": "mine"}); code != 200 {
		t.Fatalf("note on ada's own session: %d", code)
	}
	// Signing out does not clear someone else's device.
	h.call("POST", "/api/logout", bobTok, map[string]any{"id": "555", "uuid": "something-else"})
	if owner() != ada.ID {
		t.Fatalf("bob's sign-out cleared ada's device: owner %d", owner())
	}
	// A device that never reported is not added without its uuid.
	h.call("POST", "/api/login", "", map[string]any{"username": "bob", "password": "correct horse", "id": "never-seen", "type": "account"})
	if _, err := h.st.Device("never-seen"); err == nil {
		t.Fatal("a sign-in added a device without a uuid")
	}

	// The real hand-over: ada signs out on the machine, bob signs in on it.
	h.call("POST", "/api/logout", adaTok, map[string]any{"id": "555", "uuid": "uuid-555"})
	if owner() != 0 {
		t.Fatalf("ada's sign-out must release the device: owner %d", owner())
	}
	h.loginFrom("bob", "555")
	if owner() != bob.ID {
		t.Fatalf("bob signed in on the machine itself: owner %d", owner())
	}
}

// Tags are names. Anything else an app sends must not break the address book.
func TestTagsThatAreNotText(t *testing.T) {
	h := newHarness(t)
	h.user("ada", false)
	tok := h.login("ada")
	_, _, v := h.call("POST", "/api/ab/personal", tok, nil)
	guid := v.(map[string]any)["guid"].(string)
	tagsOf := func(id string) []any {
		peers, _, err := h.st.Peers(guid, 0, 0)
		if err != nil {
			t.Fatal(err)
		}
		for _, p := range peers {
			if p["id"] == id {
				tags, ok := p["tags"].([]any)
				if !ok {
					t.Fatalf("tags of %s are not a list: %#v", id, p["tags"])
				}
				return tags
			}
		}
		t.Fatalf("peer %s is missing", id)
		return nil
	}
	if code, _, _ := h.call("POST", "/api/ab/peer/add/"+guid, tok, map[string]any{"id": "1", "tags": []any{[]string{"nested"}, "ok", 5}}); code != 200 {
		t.Fatalf("peer add: %d", code)
	}
	if code, _, _ := h.call("POST", "/api/ab/peer/add/"+guid, tok, map[string]any{"id": "2", "tags": "not a list"}); code != 200 {
		t.Fatalf("peer add: %d", code)
	}
	if got := tagsOf("1"); len(got) != 1 || got[0] != "ok" {
		t.Fatalf("only names are kept: %#v", got)
	}
	if got := tagsOf("2"); len(got) != 0 {
		t.Fatalf("tags that are not a list: %#v", got)
	}
	// Rows stored by an earlier version are read and rewritten without a crash.
	if _, err := h.st.DB().Exec(`UPDATE ab_peers SET data = '{"id":"1","tags":[["nested"],"ok"]}' WHERE id = '1'`); err != nil {
		t.Fatal(err)
	}
	if err := h.st.RenameTag(guid, "ok", "fine"); err != nil {
		t.Fatal(err)
	}
	if got := tagsOf("1"); len(got) != 1 || got[0] != "fine" {
		t.Fatalf("after renaming: %#v", got)
	}
	if err := h.st.DeleteTags(guid, []string{"fine"}); err != nil {
		t.Fatal(err)
	}
	if got := tagsOf("1"); len(got) != 0 {
		t.Fatalf("after deleting: %#v", got)
	}
}

func TestEndedSessionsAreRemoved(t *testing.T) {
	h := newHarness(t)
	h.user("ada", false)
	h.login("ada")
	h.consoleLogin("ada")
	count := func() int { l, _ := h.st.ListTokens(0); return len(l) }
	h.st.PruneTokens()
	if count() != 2 {
		t.Fatalf("sessions in use must stay: %d", count())
	}
	// The console session passes its expiry; nobody presents its cookie again.
	if _, err := h.st.DB().Exec("UPDATE tokens SET expires_at = 1 WHERE kind <> 'client'"); err != nil {
		t.Fatal(err)
	}
	h.st.PruneTokens()
	if count() != 1 {
		t.Fatalf("an expired session must be removed: %d left", count())
	}
	// The app session stays unused longer than the configured time.
	_ = h.st.SetSetting("session_idle_days", "7")
	h.st.PruneTokens()
	if count() != 1 {
		t.Fatalf("a recently used app session must stay: %d", count())
	}
	if _, err := h.st.DB().Exec("UPDATE tokens SET last_used_at = last_used_at - 8*86400"); err != nil {
		t.Fatal(err)
	}
	h.st.PruneTokens()
	if count() != 0 {
		t.Fatalf("an idle app session must be removed: %d left", count())
	}
	// A session carried over from another server counts as used when it arrives.
	_ = h.st.ImportToken("carried-over", &store.Token{UserID: 1, Kind: "client", CreatedAt: time.Now().Unix() - 90*86400})
	h.st.PruneTokens()
	if code, _, _ := h.call("POST", "/api/currentUser", "carried-over", nil); code != 200 || count() != 1 {
		t.Fatalf("an imported session must not be signed out as idle: %d, %d sessions", code, count())
	}
}

// A device numbers its connections from the start again after a restart.
func TestSessionLogAfterARestartOfTheDevice(t *testing.T) {
	h := newHarness(t)
	h.call("POST", "/api/sysinfo", "", map[string]any{"id": "777", "uuid": "u1", "hostname": "box", "os": "linux"})
	conn := func(nonce string, more map[string]any) {
		body := map[string]any{"id": "777", "uuid": "u1", "conn_id": 1500, "nonce": nonce}
		for k, v := range more {
			body[k] = v
		}
		if code, _, _ := h.call("POST", "/api/audit/conn", "", body); code != 200 {
			t.Fatalf("audit record: %d", code)
		}
	}
	conn("a", map[string]any{"action": "new", "ip": "203.0.113.7"})
	conn("b", map[string]any{"peer": []string{"111", "first"}, "type": 0, "session_id": 11})
	// No "close" arrives (crash); the next process reuses the number.
	conn("c", map[string]any{"action": "new", "ip": "203.0.113.8"})
	conn("d", map[string]any{"peer": []string{"222", "second"}, "type": 0, "session_id": 22})
	rows, total, _ := h.st.ConnAudits(10, 0)
	if total != 2 {
		t.Fatalf("two sessions must stay two rows, got %d", total)
	}
	if rows[0].PeerID != "222" || rows[0].EndedAt != 0 || rows[1].PeerID != "111" || rows[1].EndedAt == 0 {
		t.Fatalf("rows: %+v / %+v", rows[0], rows[1])
	}
}

// The app's group tab names device groups of the same people whose devices it lists.
func TestDeviceGroupsOfASharedGroup(t *testing.T) {
	h := newHarness(t)
	ada, bob, cy := h.user("ada", false), h.user("bob", false), h.user("cy", false)
	g := &store.Group{Name: "Field", Shared: true}
	if err := h.st.SaveGroup(g); err != nil {
		t.Fatal(err)
	}
	for _, u := range []*store.User{ada, bob} {
		u.GroupID = g.ID
		_ = h.st.UpdateUser(u)
	}
	for id, own := range map[string]*store.User{"d1": bob, "d2": cy} {
		h.call("POST", "/api/sysinfo", "", map[string]any{"id": id, "uuid": "u" + id, "hostname": "h" + id, "os": "linux"})
		h.st.AssignDevice(id, own.ID)
	}
	_ = h.st.SetDeviceGroup("d1", "HQ")
	_ = h.st.SetDeviceGroup("d2", "Elsewhere")
	_, raw, _ := h.call("GET", "/api/device-group/accessible?current=1&pageSize=100", h.loginFrom("ada", "a1"), nil)
	if !strings.Contains(raw, `"name":"HQ"`) || strings.Contains(raw, "Elsewhere") {
		t.Fatalf("device groups for a member of a shared group: %s", raw)
	}
}

func TestSettingsOfTheWrongType(t *testing.T) {
	h := newHarness(t)
	h.user("root", true)
	cookie := h.consoleLogin("root")
	put := func(body any) int {
		code, _, _ := h.call("PUT", "/console/api/settings", "", body, "Cookie", cookie, "X-RDL", "1")
		return code
	}
	if code := put(map[string]any{"public_url": 5}); code != 400 {
		t.Fatalf("a number as address must be refused, got %d", code)
	}
	if code := put(map[string]any{"log_days": 30}); code != 200 || h.st.Setting(keyLogDays) != "30" {
		t.Fatalf("days as a number: %d, stored %q", code, h.st.Setting(keyLogDays))
	}
	if code := put(map[string]any{"log_days": "45"}); code != 200 || h.st.Setting(keyLogDays) != "45" {
		t.Fatalf("days as text: %d, stored %q", code, h.st.Setting(keyLogDays))
	}
	if code := put(map[string]any{"log_days": ""}); code != 200 || h.st.Setting(keyLogDays) != "" {
		t.Fatalf("clearing the days: %d, stored %q", code, h.st.Setting(keyLogDays))
	}
}
