// Package update finds the newest release of rustdesk-api-lite and installs it
// in place of the running binary.
//
// The console never replaces the binary itself: the service user cannot write
// it. The console leaves a request file, and a root unit started by systemd
// (deploy/rustdesk-api-lite-update.path) runs "rustdesk-api-lite update",
// which reads the request, installs the release and restarts the service.
// It installs only releases of this repository whose checksum matches, and
// never one that is not newer than the version already installed.
package update

import (
	"archive/tar"
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Repo is where releases come from.
const Repo = "onatakduman/rustdesk-api-lite"

// LatestURL answers with the newest release that is not a pre-release.
const LatestURL = "https://api.github.com/repos/" + Repo + "/releases/latest"

// DownloadURL is the base of the release assets; the tag and the file name follow.
const DownloadURL = "https://github.com/" + Repo + "/releases/download"

// File names next to the request file.
const (
	RequestName = "update-request"
	StatusName  = "update-status.json"
)

var tagRe = regexp.MustCompile(`^v(\d{1,4})\.(\d{1,4})\.(\d{1,4})$`)

// leadRe takes the release a build came from out of names such as
// v0.2.1-3-g1a2b3c-dirty, which `git describe` gives to builds between releases.
var leadRe = regexp.MustCompile(`^v(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:$|-)`)

// ValidTag reports whether s names a release, such as v0.2.2. Pre-releases do not count.
func ValidTag(s string) bool { return tagRe.MatchString(s) }

func parse(re *regexp.Regexp, s string) ([3]int, bool) {
	m := re.FindStringSubmatch(s)
	if m == nil {
		return [3]int{}, false
	}
	var v [3]int
	for i := range v {
		v[i], _ = strconv.Atoi(m[i+1])
	}
	return v, true
}

// Comparable reports whether a build's version says which release it is.
// Builds from source without a tag ("dev") and Docker images built by hand
// ("docker") are not comparable and are not updated from the console.
func Comparable(version string) bool {
	_, ok := parse(leadRe, version)
	return ok
}

// Newer reports whether the release tag is newer than the running version.
func Newer(tag, running string) bool {
	t, ok := parse(tagRe, tag)
	if !ok {
		return false
	}
	r, ok := parse(leadRe, running)
	if !ok {
		return false
	}
	for i := range t {
		if t[i] != r[i] {
			return t[i] > r[i]
		}
	}
	// v0.2.1-3-g… is a build after v0.2.1, so v0.2.1 itself is not newer.
	return false
}

// Release is what the console shows about the newest release.
type Release struct {
	Tag string `json:"tag"`
	URL string `json:"url"`
}

// Latest asks GitHub for the newest release.
func Latest(ctx context.Context, client *http.Client, url, userAgent string) (*Release, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	req.Header.Set("Accept", "application/vnd.github+json")
	req.Header.Set("User-Agent", userAgent)
	res, err := client.Do(req)
	if err != nil {
		return nil, errors.New("could not reach GitHub")
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("GitHub answered %d", res.StatusCode)
	}
	var in struct {
		Tag        string `json:"tag_name"`
		URL        string `json:"html_url"`
		Draft      bool   `json:"draft"`
		Prerelease bool   `json:"prerelease"`
	}
	if err := json.NewDecoder(io.LimitReader(res.Body, 1<<20)).Decode(&in); err != nil {
		return nil, errors.New("GitHub's answer could not be read")
	}
	if in.Draft || in.Prerelease || !ValidTag(in.Tag) {
		return nil, errors.New("GitHub named no release")
	}
	if !strings.HasPrefix(in.URL, "https://github.com/"+Repo+"/") {
		in.URL = "https://github.com/" + Repo + "/releases/tag/" + in.Tag
	}
	return &Release{Tag: in.Tag, URL: in.URL}, nil
}

// Status is what the updater leaves for the console.
type Status struct {
	// State is "running", "done" or "failed".
	State   string `json:"state"`
	From    string `json:"from"`
	To      string `json:"to"`
	Message string `json:"message,omitempty"`
	At      int64  `json:"at"`
}

// ReadStatus reads what the updater left; nil when it has not run.
func ReadStatus(dir string) *Status {
	b, err := os.ReadFile(filepath.Join(dir, StatusName))
	if err != nil || len(b) > 64<<10 {
		return nil
	}
	var st Status
	if json.Unmarshal(b, &st) != nil {
		return nil
	}
	return &st
}

// writeStatus replaces the status file. The directory belongs to the service
// user, so the file is written under a fresh name and renamed over the old
// one: a link someone put in its place is replaced, never followed.
func writeStatus(dir string, st Status) error {
	st.At = time.Now().Unix()
	b, _ := json.Marshal(st)
	return writeAtomic(dir, StatusName, b, 0o644)
}

func writeAtomic(dir, name string, b []byte, mode os.FileMode) error {
	f, err := os.CreateTemp(dir, "."+name+"-*")
	if err != nil {
		return err
	}
	tmp := f.Name()
	defer os.Remove(tmp)
	if _, err := f.Write(b); err != nil {
		f.Close()
		return err
	}
	if err := f.Chmod(mode); err != nil {
		f.Close()
		return err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		return err
	}
	if err := f.Close(); err != nil {
		return err
	}
	return os.Rename(tmp, filepath.Join(dir, name))
}

// WriteRequest asks the updater for a release. The service calls it.
func WriteRequest(dir, tag string) error {
	if !ValidTag(tag) {
		return errors.New("not a release")
	}
	return writeAtomic(dir, RequestName, []byte(tag+"\n"), 0o600)
}

// Pending reports whether a request waits for the updater.
func Pending(dir string) bool {
	_, err := os.Lstat(filepath.Join(dir, RequestName))
	return err == nil
}

// takeRequest reads and removes the request. The directory belongs to the
// service user, so the file is opened without following links, must be a
// regular file and is read only as far as a tag can go. Its content is never
// repeated in messages.
func takeRequest(path string) (string, error) {
	f, err := openNoFollow(path)
	if errors.Is(err, os.ErrNotExist) {
		return "", nil
	}
	if err != nil {
		os.Remove(path)
		return "", errors.New("the request could not be opened")
	}
	defer f.Close()
	// Removed first: whatever follows, the same request does not start the updater again.
	if err := os.Remove(path); err != nil {
		return "", errors.New("the request could not be removed")
	}
	if fi, err := f.Stat(); err != nil || !fi.Mode().IsRegular() {
		return "", errors.New("the request is not a plain file")
	}
	b, err := io.ReadAll(io.LimitReader(f, 64))
	if err != nil {
		return "", errors.New("the request could not be read")
	}
	tag := strings.TrimSpace(string(b))
	if !ValidTag(tag) {
		return "", errors.New("the request names no release")
	}
	return tag, nil
}

// Installer downloads a release and puts its binary in place.
type Installer struct {
	Client  *http.Client
	BaseURL string // DownloadURL, or a test server
	Binary  string // the file to replace, normally /usr/local/bin/rustdesk-api-lite
	GOOS    string
	GOARCH  string
}

const (
	maxArchive = 96 << 20
	maxBinary  = 192 << 20
)

func (in *Installer) get(ctx context.Context, url string, limit int64) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, url, nil)
	if err != nil {
		return nil, err
	}
	res, err := in.Client.Do(req)
	if err != nil {
		return nil, errors.New("the download failed")
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("the download answered %d", res.StatusCode)
	}
	b, err := io.ReadAll(io.LimitReader(res.Body, limit+1))
	if err != nil {
		return nil, errors.New("the download broke off")
	}
	if int64(len(b)) > limit {
		return nil, errors.New("the download is larger than a release can be")
	}
	return b, nil
}

// Install puts the release's binary in place of in.Binary. The new binary has
// to start and name the release before it replaces the old one.
func (in *Installer) Install(ctx context.Context, tag string) error {
	if !ValidTag(tag) {
		return errors.New("not a release")
	}
	if in.GOOS != "linux" {
		return errors.New("updates from the console are for Linux")
	}
	name := "rustdesk-api-lite-" + in.GOOS + "-" + in.GOARCH
	base := strings.TrimRight(in.BaseURL, "/") + "/" + tag + "/"
	archive, err := in.get(ctx, base+name+".tar.gz", maxArchive)
	if err != nil {
		return err
	}
	sums, err := in.get(ctx, base+"SHA256SUMS", 64<<10)
	if err != nil {
		return fmt.Errorf("checksums: %w", err)
	}
	want := ""
	for _, line := range strings.Split(string(sums), "\n") {
		f := strings.Fields(line)
		if len(f) == 2 && strings.TrimPrefix(f[1], "*") == name+".tar.gz" {
			want = strings.ToLower(f[0])
		}
	}
	if want == "" {
		return errors.New("the release lists no checksum for " + name + ".tar.gz")
	}
	sum := sha256.Sum256(archive)
	if hex.EncodeToString(sum[:]) != want {
		return errors.New("the checksum does not match")
	}
	bin, err := extract(archive, name+"/rustdesk-api-lite")
	if err != nil {
		return err
	}

	dir := filepath.Dir(in.Binary)
	f, err := os.CreateTemp(dir, ".rustdesk-api-lite-new-*")
	if err != nil {
		return fmt.Errorf("cannot write to %s: %w", dir, err)
	}
	tmp := f.Name()
	defer os.Remove(tmp)
	_, err = f.Write(bin)
	if err == nil {
		err = f.Chmod(0o755)
	}
	if err == nil {
		err = f.Sync()
	}
	if cerr := f.Close(); err == nil {
		err = cerr
	}
	if err != nil {
		return fmt.Errorf("cannot write the new binary: %w", err)
	}
	vctx, cancel := context.WithTimeout(ctx, 15*time.Second)
	defer cancel()
	out, err := exec.CommandContext(vctx, tmp, "version").Output()
	if err != nil {
		return errors.New("the new binary does not start on this machine")
	}
	if got := strings.TrimSpace(string(out)); got != tag {
		return fmt.Errorf("the new binary calls itself %q, not %s", trim(got, 40), tag)
	}
	if err := os.Rename(tmp, in.Binary); err != nil {
		return fmt.Errorf("cannot replace %s: %w", in.Binary, err)
	}
	return nil
}

func trim(s string, n int) string {
	if len(s) > n {
		return s[:n] + "…"
	}
	return s
}

// extract returns one regular file from a .tar.gz.
func extract(archive []byte, path string) ([]byte, error) {
	zr, err := gzip.NewReader(bytes.NewReader(archive))
	if err != nil {
		return nil, errors.New("the archive cannot be read")
	}
	tr := tar.NewReader(zr)
	for {
		h, err := tr.Next()
		if err == io.EOF {
			return nil, errors.New("the archive has no " + path)
		}
		if err != nil {
			return nil, errors.New("the archive cannot be read")
		}
		if h.Name != path && h.Name != "./"+path {
			continue
		}
		if h.Typeflag != tar.TypeReg || h.Size <= 0 || h.Size > maxBinary {
			return nil, errors.New("the archive's " + path + " is not a plain file of a plausible size")
		}
		b, err := io.ReadAll(io.LimitReader(tr, maxBinary))
		if err != nil {
			return nil, errors.New("the archive cannot be read")
		}
		return b, nil
	}
}

// Run is the updater: it takes the request in dir, installs the release it
// names and restarts the service. Without a request it does nothing.
// running is the version of the binary that runs it, which is the one installed.
func Run(ctx context.Context, dir, running, restartUnit string, in *Installer) error {
	tag, err := takeRequest(filepath.Join(dir, RequestName))
	if err != nil {
		_ = writeStatus(dir, Status{State: "failed", From: running, Message: err.Error()})
		return err
	}
	if tag == "" {
		return nil
	}
	return Apply(ctx, dir, tag, running, restartUnit, in)
}

// Apply installs tag and restarts the service, writing the status into dir.
func Apply(ctx context.Context, dir, tag, running, restartUnit string, in *Installer) error {
	fail := func(err error) error {
		_ = writeStatus(dir, Status{State: "failed", From: running, To: tag, Message: err.Error()})
		return err
	}
	if !Comparable(running) {
		return fail(errors.New("this build is not a release (" + trim(running, 40) + "); update it with the install script"))
	}
	if !Newer(tag, running) {
		return fail(fmt.Errorf("%s is not newer than %s", tag, running))
	}
	_ = writeStatus(dir, Status{State: "running", From: running, To: tag})
	if err := in.Install(ctx, tag); err != nil {
		return fail(err)
	}
	if restartUnit != "" {
		rctx, cancel := context.WithTimeout(ctx, time.Minute)
		defer cancel()
		if out, err := exec.CommandContext(rctx, "systemctl", "restart", restartUnit).CombinedOutput(); err != nil {
			return fail(fmt.Errorf("%s is installed, but the restart failed: %s", tag, trim(strings.TrimSpace(string(out)), 200)))
		}
	}
	return writeStatus(dir, Status{State: "done", From: running, To: tag})
}
