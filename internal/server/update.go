package server

import (
	"context"
	"net/http"
	"os"
	"sync"
	"time"

	"github.com/onatakduman/rustdesk-api-lite/internal/update"
)

// Updating from the console: the console asks GitHub for the newest release
// and, when an administrator says so, leaves a request in Config.UpdateDir.
// The updater, a root unit installed by the install script, does the rest
// (internal/update). The server itself never replaces its binary.

var updateHTTP = &http.Client{Timeout: 15 * time.Second}

type updateCache struct {
	mu      sync.Mutex
	latest  *update.Release
	checked time.Time
}

// How long a check is reused, and how long it stays good for starting an update.
const (
	updateRecheck = 30 * time.Second
	updateValid   = time.Hour
)

func (s *Server) updateEnabled() bool {
	return s.cfg.UpdateDir != "" && update.Comparable(Version)
}

// updateReason says why updates from the console are off.
func (s *Server) updateReason() string {
	switch {
	case s.cfg.UpdateDir != "" && !update.Comparable(Version):
		return "not_release"
	case s.cfg.UpdateDir != "":
		return ""
	}
	if _, err := os.Stat("/.dockerenv"); err == nil {
		return "docker"
	}
	return "not_set_up"
}

func (s *Server) cUpdate(c *consoleCtx) {
	out := map[string]any{"version": Version, "enabled": s.updateEnabled(), "reason": s.updateReason()}
	if s.cfg.UpdateDir != "" {
		out["pending"] = update.Pending(s.cfg.UpdateDir)
		if st := update.ReadStatus(s.cfg.UpdateDir); st != nil {
			out["status"] = st
		}
	}
	s.upd.mu.Lock()
	if s.upd.latest != nil {
		out["latest"] = s.upd.latest
		out["newer"] = update.Newer(s.upd.latest.Tag, Version)
		out["checked_at"] = s.upd.checked.Unix()
	}
	s.upd.mu.Unlock()
	c.ok(out)
}

// cUpdateCheck asks GitHub for the newest release. Only an administrator's
// click does; the server does not look on its own.
func (s *Server) cUpdateCheck(c *consoleCtx) {
	s.upd.mu.Lock()
	rel, at := s.upd.latest, s.upd.checked
	s.upd.mu.Unlock()
	if rel == nil || time.Since(at) > updateRecheck {
		ctx, cancel := context.WithTimeout(c.r.Context(), 15*time.Second)
		defer cancel()
		got, err := update.Latest(ctx, updateHTTP, s.latestURL(), "rustdesk-api-lite/"+Version)
		if err != nil {
			c.fail(http.StatusBadGateway, "Could not find the newest release: "+err.Error())
			return
		}
		rel, at = got, time.Now()
		s.upd.mu.Lock()
		s.upd.latest, s.upd.checked = rel, at
		s.upd.mu.Unlock()
	}
	c.ok(map[string]any{"version": Version, "latest": rel, "newer": update.Newer(rel.Tag, Version), "checked_at": at.Unix()})
}

func (s *Server) latestURL() string {
	if s.cfg.UpdateLatestURL != "" {
		return s.cfg.UpdateLatestURL
	}
	return update.LatestURL
}

// cUpdateStart leaves the request for the updater. Only the release the last
// check found can be asked for, and only when it is newer than this one.
func (s *Server) cUpdateStart(c *consoleCtx) {
	var in struct{ Version string }
	if !c.body(&in) {
		return
	}
	if !s.updateEnabled() {
		c.fail(http.StatusConflict, "Updates from the console are not set up on this server")
		return
	}
	s.upd.mu.Lock()
	rel, at := s.upd.latest, s.upd.checked
	s.upd.mu.Unlock()
	if rel == nil || time.Since(at) > updateValid || rel.Tag != in.Version {
		c.fail(http.StatusConflict, "Check for updates first")
		return
	}
	if !update.Newer(rel.Tag, Version) {
		c.fail(http.StatusConflict, "This server already runs "+Version)
		return
	}
	if update.Pending(s.cfg.UpdateDir) {
		c.fail(http.StatusConflict, "An update is already starting")
		return
	}
	if err := update.WriteRequest(s.cfg.UpdateDir, rel.Tag); err != nil {
		c.fail(http.StatusInternalServerError, "Could not leave the request for the updater")
		return
	}
	s.change(c, "server.update", rel.Tag, "from "+Version)
	c.done()
}
