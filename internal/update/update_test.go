package update

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestNewer(t *testing.T) {
	for _, c := range []struct {
		tag, running string
		want         bool
	}{
		{"v0.2.2", "v0.2.1", true},
		{"v0.10.0", "v0.9.9", true},
		{"v1.0.0", "v0.99.99", true},
		{"v0.2.1", "v0.2.1", false},
		{"v0.2.0", "v0.2.1", false},
		{"v0.2.1", "v0.2.1-3-gabcdef", false},
		{"v0.2.2", "v0.2.1-3-gabcdef-dirty", true},
		{"v0.2.2", "dev", false},
		{"v0.2.2", "docker", false},
		{"v0.2.2-rc1", "v0.2.1", false},
		{"0.2.2", "v0.2.1", false},
		{"v0.2.2\n", "v0.2.1", false},
	} {
		if got := Newer(c.tag, c.running); got != c.want {
			t.Errorf("Newer(%q, %q) = %v", c.tag, c.running, got)
		}
	}
	if Comparable("dev") || Comparable("ci") || !Comparable("v0.2.1") || !Comparable("v0.2.1-3-gabcdef") {
		t.Error("Comparable")
	}
}

func TestTakeRequest(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, RequestName)

	if tag, err := takeRequest(path); tag != "" || err != nil {
		t.Fatalf("no request: %q %v", tag, err)
	}
	if err := WriteRequest(dir, "v1.2.3"); err != nil {
		t.Fatal(err)
	}
	if !Pending(dir) {
		t.Fatal("not pending")
	}
	if tag, err := takeRequest(path); tag != "v1.2.3" || err != nil {
		t.Fatalf("got %q %v", tag, err)
	}
	if Pending(dir) {
		t.Fatal("the request stays after it is taken")
	}
	if WriteRequest(dir, "v1.2.3; rm -rf /") == nil {
		t.Fatal("a request that names no release was written")
	}

	// What the service user leaves is not trusted: no links, nothing but a tag, and its
	// content is not repeated.
	secret := filepath.Join(t.TempDir(), "secret")
	os.WriteFile(secret, []byte("v9.9.9\n"), 0o600)
	if err := os.Symlink(secret, path); err != nil {
		t.Fatal(err)
	}
	if tag, err := takeRequest(path); tag != "" || err == nil {
		t.Fatalf("a link was followed: %q %v", tag, err)
	}
	if _, err := os.Lstat(path); !os.IsNotExist(err) {
		t.Fatal("the link stays")
	}
	os.WriteFile(path, []byte("hello there, this is not a version"), 0o600)
	if tag, err := takeRequest(path); tag != "" || err == nil || strings.Contains(err.Error(), "hello") {
		t.Fatalf("got %q %v", tag, err)
	}
	os.Mkdir(path, 0o700)
	if _, err := takeRequest(path); err == nil {
		t.Fatal("a directory was taken for a request")
	}
}

// release serves a fake release whose binary is a script that prints its version.
func release(t *testing.T, tag, prints string, breakSum bool) *httptest.Server {
	t.Helper()
	name := "rustdesk-api-lite-linux-" + runtime.GOARCH
	script := []byte("#!/bin/sh\necho " + prints + "\n")
	var buf bytes.Buffer
	zw := gzip.NewWriter(&buf)
	tw := tar.NewWriter(zw)
	tw.WriteHeader(&tar.Header{Name: name + "/", Typeflag: tar.TypeDir, Mode: 0o755})
	tw.WriteHeader(&tar.Header{Name: name + "/rustdesk-api-lite", Typeflag: tar.TypeReg, Mode: 0o755, Size: int64(len(script))})
	tw.Write(script)
	tw.Close()
	zw.Close()
	archive := buf.Bytes()
	sum := sha256.Sum256(archive)
	hexsum := hex.EncodeToString(sum[:])
	if breakSum {
		hexsum = strings.Repeat("0", 64)
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/" + tag + "/" + name + ".tar.gz":
			w.Write(archive)
		case "/" + tag + "/SHA256SUMS":
			fmt.Fprintf(w, "%s  other.tar.gz\n%s  %s.tar.gz\n", strings.Repeat("1", 64), hexsum, name)
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)
	return srv
}

func installer(t *testing.T, base string) *Installer {
	t.Helper()
	bin := filepath.Join(t.TempDir(), "rustdesk-api-lite")
	os.WriteFile(bin, []byte("old"), 0o755)
	return &Installer{Client: http.DefaultClient, BaseURL: base, Binary: bin, GOOS: "linux", GOARCH: runtime.GOARCH}
}

func TestRun(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("the fake release is a shell script")
	}
	ctx := context.Background()

	// A good release is installed and reported.
	srv := release(t, "v0.3.0", "v0.3.0", false)
	in := installer(t, srv.URL)
	dir := t.TempDir()
	WriteRequest(dir, "v0.3.0")
	if err := Run(ctx, dir, "v0.2.1", "", in); err != nil {
		t.Fatal(err)
	}
	if b, _ := os.ReadFile(in.Binary); !strings.Contains(string(b), "echo v0.3.0") {
		t.Fatalf("binary not replaced: %q", b)
	}
	if st := ReadStatus(dir); st == nil || st.State != "done" || st.From != "v0.2.1" || st.To != "v0.3.0" {
		t.Fatalf("status %+v", st)
	}
	if Pending(dir) {
		t.Fatal("request left behind")
	}
	// Nothing asked: nothing done.
	if err := Run(ctx, dir, "v0.2.1", "", in); err != nil {
		t.Fatal(err)
	}

	for _, c := range []struct {
		name, running, ask string
		srv                *httptest.Server
		want               string
	}{
		{"older", "v0.3.0", "v0.2.9", srv, "is not newer than"},
		{"same", "v0.3.0", "v0.3.0", srv, "is not newer than"},
		{"not a release", "dev", "v0.3.0", srv, "not a release"},
		{"checksum", "v0.2.1", "v0.3.0", release(t, "v0.3.0", "v0.3.0", true), "checksum does not match"},
		{"wrong binary", "v0.2.1", "v0.3.0", release(t, "v0.3.0", "v6.6.6", false), "calls itself"},
		{"missing", "v0.2.1", "v0.4.0", srv, "answered 404"},
	} {
		t.Run(c.name, func(t *testing.T) {
			in := installer(t, c.srv.URL)
			dir := t.TempDir()
			WriteRequest(dir, c.ask)
			err := Run(ctx, dir, c.running, "", in)
			if err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("got %v, want %q", err, c.want)
			}
			if b, _ := os.ReadFile(in.Binary); string(b) != "old" {
				t.Fatal("binary replaced after a failure")
			}
			if st := ReadStatus(dir); st == nil || st.State != "failed" || !strings.Contains(st.Message, c.want) {
				t.Fatalf("status %+v", st)
			}
			if left, _ := filepath.Glob(filepath.Join(filepath.Dir(in.Binary), ".rustdesk-api-lite-new-*")); len(left) > 0 {
				t.Fatalf("temporary files left: %v", left)
			}
		})
	}
}

func TestLatest(t *testing.T) {
	answer := `{"tag_name":"v0.3.0","html_url":"https://github.com/onatakduman/rustdesk-api-lite/releases/tag/v0.3.0","draft":false,"prerelease":false}`
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { fmt.Fprint(w, answer) }))
	defer srv.Close()
	rel, err := Latest(context.Background(), http.DefaultClient, srv.URL, "test")
	if err != nil || rel.Tag != "v0.3.0" || !strings.HasSuffix(rel.URL, "/v0.3.0") {
		t.Fatalf("%+v %v", rel, err)
	}
	// A link elsewhere is not shown; a tag that is not a release is not offered.
	answer = `{"tag_name":"v0.3.0","html_url":"https://evil.example/x"}`
	if rel, _ := Latest(context.Background(), http.DefaultClient, srv.URL, "test"); rel == nil || strings.Contains(rel.URL, "evil") {
		t.Fatalf("%+v", rel)
	}
	answer = `{"tag_name":"v0.3.0; echo"}`
	if _, err := Latest(context.Background(), http.DefaultClient, srv.URL, "test"); err == nil {
		t.Fatal("accepted a tag that is not a release")
	}
}
