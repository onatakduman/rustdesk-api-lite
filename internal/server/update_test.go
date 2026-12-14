package server

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/onatakduman/rustdesk-api-lite/internal/update"
)

func TestUpdateFromConsole(t *testing.T) {
	old := Version
	Version = "v0.2.1"
	t.Cleanup(func() { Version = old })

	checks := 0
	gh := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		checks++
		fmt.Fprint(w, `{"tag_name":"v0.3.0","html_url":"https://github.com/onatakduman/rustdesk-api-lite/releases/tag/v0.3.0"}`)
	}))
	defer gh.Close()

	h := newHarness(t)
	dir := t.TempDir()
	h.app.cfg.UpdateDir = dir
	h.app.cfg.UpdateLatestURL = gh.URL
	h.user("root", true)
	h.user("bob", false)
	admin, bob := h.consoleLogin("root"), h.consoleLogin("bob")

	if code, _, _ := h.admin(bob, "GET", "/console/api/update", nil); code != http.StatusForbidden {
		t.Fatalf("a user who is not an administrator saw updates: %d", code)
	}
	if code, _, _ := h.admin(bob, "POST", "/console/api/update/check", nil); code != http.StatusForbidden {
		t.Fatalf("a user who is not an administrator checked: %d", code)
	}
	if code, _, _ := h.admin(bob, "POST", "/console/api/update", map[string]string{"version": "v0.3.0"}); code != http.StatusForbidden {
		t.Fatalf("a user who is not an administrator updated: %d", code)
	}
	// Without the same-origin header nothing starts, even for an administrator.
	if code, _, _ := h.call("POST", "/console/api/update", "", map[string]string{"version": "v0.3.0"}, "Cookie", admin); code != http.StatusForbidden {
		t.Fatalf("a cross-site request was taken: %d", code)
	}

	code, _, v := h.admin(admin, "GET", "/console/api/update", nil)
	if code != 200 || v["enabled"] != true || v["version"] != "v0.2.1" || v["latest"] != nil {
		t.Fatalf("%d %v", code, v)
	}
	// Only the release a check found can be asked for.
	if code, _, _ := h.admin(admin, "POST", "/console/api/update", map[string]string{"version": "v0.3.0"}); code != http.StatusConflict {
		t.Fatalf("update before a check: %d", code)
	}
	code, _, v = h.admin(admin, "POST", "/console/api/update/check", nil)
	if code != 200 || v["newer"] != true || v["latest"].(map[string]any)["tag"] != "v0.3.0" {
		t.Fatalf("%d %v", code, v)
	}
	h.admin(admin, "POST", "/console/api/update/check", nil)
	if checks != 1 {
		t.Fatalf("GitHub asked %d times for two checks in a row", checks)
	}
	for _, ask := range []string{"v0.4.0", "v0.2.0", "v0.3.0\nv9.9.9", ""} {
		if code, _, _ := h.admin(admin, "POST", "/console/api/update", map[string]string{"version": ask}); code != http.StatusConflict {
			t.Fatalf("asked for %q: %d", ask, code)
		}
	}
	if update.Pending(dir) {
		t.Fatal("a refused request was left for the updater")
	}
	if code, raw, _ := h.admin(admin, "POST", "/console/api/update", map[string]string{"version": "v0.3.0"}); code != 200 {
		t.Fatalf("%d %s", code, raw)
	}
	if b, _ := os.ReadFile(filepath.Join(dir, update.RequestName)); string(b) != "v0.3.0\n" {
		t.Fatalf("request %q", b)
	}
	if code, _, _ := h.admin(admin, "POST", "/console/api/update", map[string]string{"version": "v0.3.0"}); code != http.StatusConflict {
		t.Fatalf("a second request while one waits: %d", code)
	}
	if !contains(h.actions(), "root server.update v0.3.0") {
		t.Fatalf("not in the change log: %v", h.actions())
	}
	_, _, v = h.admin(admin, "GET", "/console/api/update", nil)
	if v["pending"] != true || v["newer"] != true {
		t.Fatalf("%v", v)
	}

	// The updater's report is shown.
	os.Remove(filepath.Join(dir, update.RequestName))
	os.WriteFile(filepath.Join(dir, update.StatusName), []byte(`{"state":"failed","from":"v0.2.1","to":"v0.3.0","message":"the checksum does not match","at":1}`), 0o644)
	_, raw, _ := h.admin(admin, "GET", "/console/api/update", nil)
	if !strings.Contains(raw, "the checksum does not match") {
		t.Fatalf("%s", raw)
	}
}

func TestUpdateNotSetUp(t *testing.T) {
	h := newHarness(t)
	h.user("root", true)
	admin := h.consoleLogin("root")
	_, _, v := h.admin(admin, "GET", "/console/api/update", nil)
	if v["enabled"] != false || v["reason"] == "" {
		t.Fatalf("%v", v)
	}
	if code, _, _ := h.admin(admin, "POST", "/console/api/update", map[string]string{"version": "v0.3.0"}); code != http.StatusConflict {
		t.Fatalf("%d", code)
	}

	// A build that is not a release is not updated from the console, even when set up.
	h.app.cfg.UpdateDir = t.TempDir()
	_, _, v = h.admin(admin, "GET", "/console/api/update", nil)
	if v["enabled"] != false || v["reason"] != "not_release" {
		t.Fatalf("%v", v)
	}
}
