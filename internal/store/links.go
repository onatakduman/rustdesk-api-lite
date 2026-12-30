package store

import (
	"database/sql"
	"encoding/json"
	"errors"
	"strings"
)

// Linked servers. A server asks another one for the right to read its devices,
// an administrator there agrees, and from then on the devices are kept in one
// of the address books of the server that asked.

// States of a link, seen from either side.
const (
	LinkPending = "pending" // asked, not decided yet
	LinkActive  = "active"
	LinkRefused = "refused"
	LinkEnded   = "ended"   // agreed once, taken back since
	LinkExpired = "expired" // nobody decided in time
)

const (
	// linkPendingDays is how long a request waits for a decision.
	linkPendingDays = 7
	// linkDecidedDays is how long a refusal or an ended link is remembered, so that the other server learns of it.
	linkDecidedDays = 30
	// linkPendingMax bounds the requests that wait: anybody can send one.
	linkPendingMax = 20
)

// ErrTooMany is returned when no more requests are taken for now.
var ErrTooMany = errors.New("too many requests are waiting")

// Link is another server this one reads devices from.
type Link struct {
	ID     int64  `json:"id"`
	URL    string `json:"url"`
	Secret string `json:"-"`
	// Book is the address book the devices are put into; empty when it was deleted.
	Book     string `json:"book"`
	BookName string `json:"book_name"`
	State    string `json:"state"`
	// Error is a short code for what went wrong the last time, Detail what the network said about it.
	Error  string `json:"error"`
	Detail string `json:"detail"`
	ETag   string `json:"-"`
	// Devices is how many the other server named last, Added how many entries this link made so far.
	Devices   int   `json:"devices"`
	Added     int   `json:"added"`
	CreatedAt int64 `json:"created_at"`
	CheckedAt int64 `json:"checked_at"`
}

const linkSelect = `SELECT l.id, l.url, l.secret, COALESCE(l.ab_guid, ''), COALESCE(b.name, ''), l.state, l.error, l.detail, l.etag, l.devices,
	(SELECT COUNT(*) FROM link_devices d WHERE d.link_id = l.id AND d.entry_id != ''), l.created_at, l.checked_at
	FROM links l LEFT JOIN address_books b ON b.guid = l.ab_guid`

func scanLink(sc interface{ Scan(...any) error }) (*Link, error) {
	l := &Link{}
	err := sc.Scan(&l.ID, &l.URL, &l.Secret, &l.Book, &l.BookName, &l.State, &l.Error, &l.Detail, &l.ETag, &l.Devices, &l.Added, &l.CreatedAt, &l.CheckedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	return l, err
}

// Links lists the servers this one reads from.
func (s *Store) Links() ([]*Link, error) {
	rows, err := s.db.Query(linkSelect + " ORDER BY l.url")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*Link{}
	for rows.Next() {
		l, err := scanLink(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, l)
	}
	return out, rows.Err()
}

// Link loads one link.
func (s *Store) Link(id int64) (*Link, error) {
	return scanLink(s.db.QueryRow(linkSelect+" WHERE l.id = ?", id))
}

// AddLink stores a link whose request was just sent.
func (s *Store) AddLink(url, secret, book string) (int64, error) {
	res, err := s.db.Exec("INSERT INTO links(url, secret, ab_guid, state, created_at) VALUES(?, ?, ?, ?, ?) ON CONFLICT(url) DO NOTHING", url, secret, book, LinkPending, now())
	if err != nil {
		return 0, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return 0, ErrExists
	}
	return res.LastInsertId()
}

// RenewLink starts over with a new secret: the server was asked again.
func (s *Store) RenewLink(id int64, secret string) error {
	_, err := s.db.Exec("UPDATE links SET secret = ?, state = ?, error = '', detail = '', etag = '', created_at = ? WHERE id = ?", secret, LinkPending, now(), id)
	return err
}

// SetLinkBook sends a link's devices to another address book from now on. What
// was put into the old one stays there.
func (s *Store) SetLinkBook(id int64, book string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	res, err := tx.Exec("UPDATE links SET ab_guid = ?, etag = '' WHERE id = ? AND ab_guid IS NOT ?", book, id, book)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n > 0 {
		if _, err := tx.Exec("DELETE FROM link_devices WHERE link_id = ?", id); err != nil {
			return err
		}
	}
	return tx.Commit()
}

// DeleteLink forgets a link. The entries it made stay.
func (s *Store) DeleteLink(id int64) error {
	_, err := s.db.Exec("DELETE FROM links WHERE id = ?", id)
	return err
}

// LinkChecked records how an exchange with the other server went. A link that
// was asked for again or removed in the meantime is left alone.
func (s *Store) LinkChecked(l *Link, state, code, detail string) error {
	q, args := "UPDATE links SET state = ?, error = ?, detail = ?", []any{state, code, detail}
	if code == "" {
		q, args = q+", checked_at = ?", append(args, now())
	}
	_, err := s.db.Exec(q+" WHERE id = ? AND secret = ?", append(args, l.ID, l.Secret)...)
	return err
}

// LinkDevice is what one server tells another about a device.
type LinkDevice struct {
	ID       string `json:"id"`
	Hostname string `json:"hostname"`
	Username string `json:"username"`
	OS       string `json:"os"`
}

// SharedDevices lists what linked servers get to read: the devices that have
// reported what they are.
func (s *Store) SharedDevices() ([]LinkDevice, error) {
	rows, err := s.db.Query("SELECT id, hostname, username, os FROM devices WHERE hostname != '' ORDER BY id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []LinkDevice{}
	for rows.Next() {
		var d LinkDevice
		if err := rows.Scan(&d.ID, &d.Hostname, &d.Username, &d.OS); err != nil {
			return nil, err
		}
		out = append(out, d)
	}
	return out, rows.Err()
}

// ErrNoBook is returned when the address book of a link is gone.
var ErrNoBook = errors.New("the address book is gone")

// LinkedServer is the ID server the devices of a link are reached through.
type LinkedServer struct {
	Host, Key string
	// Own is this server's ID server. Devices of the same one need no address in their entry.
	Own string
}

// place names the server part of an entry for comparing: without the default port, and empty for this server's own.
func (v LinkedServer) place(server string) string {
	server = strings.TrimSuffix(strings.ToLower(server), ":21116")
	if server == strings.TrimSuffix(strings.ToLower(v.Own), ":21116") {
		return ""
	}
	return server
}

func (v LinkedServer) entryID(id string) string {
	if v.place(v.Host) == "" {
		return id
	}
	id += "@" + v.Host
	if v.Key != "" {
		id += "?key=" + v.Key
	}
	return id
}

// ApplyLink brings the devices of a linked server into the link's address book
// and returns how many entries it added.
//
// It adds what is missing and keeps the machine's names current in the entries
// it made itself, as long as nobody else has written others there. Entries that
// were there before are not touched, nothing is deleted, and what somebody took
// out of the address book does not come back.
func (s *Store) ApplyLink(l *Link, via LinkedServer, devices []LinkDevice, platform func(os string) string, etag string) (added int, err error) {
	tx, err := s.db.Begin()
	if err != nil {
		return 0, err
	}
	defer tx.Rollback()
	var book string
	err = tx.QueryRow("SELECT COALESCE(ab_guid, '') FROM links WHERE id = ? AND secret = ?", l.ID, l.Secret).Scan(&book)
	if errors.Is(err, sql.ErrNoRows) {
		return 0, ErrNotFound
	}
	if err != nil {
		return 0, err
	}
	if book == "" {
		return 0, ErrNoBook
	}

	entries, places := map[string]Peer{}, map[string]bool{} // by id; by device and server
	rows, err := tx.Query("SELECT id, data FROM ab_peers WHERE ab_guid = ?", book)
	if err != nil {
		return 0, err
	}
	for rows.Next() {
		var id, raw string
		if err := rows.Scan(&id, &raw); err != nil {
			rows.Close()
			return 0, err
		}
		p := Peer{}
		_ = json.Unmarshal([]byte(raw), &p)
		entries[id] = p
		dev, server := SplitPeerID(id)
		places[dev+"@"+via.place(server)] = true
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return 0, err
	}
	type made struct{ entry, hostname, username string }
	known := map[string]made{}
	rows, err = tx.Query("SELECT device_id, entry_id, hostname, username FROM link_devices WHERE link_id = ?", l.ID)
	if err != nil {
		return 0, err
	}
	for rows.Next() {
		var dev string
		var m made
		if err := rows.Scan(&dev, &m.entry, &m.hostname, &m.username); err != nil {
			rows.Close()
			return 0, err
		}
		known[dev] = m
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return 0, err
	}

	for _, d := range devices {
		id := via.entryID(d.ID)
		was, seen := known[d.ID]
		is := made{id, d.Hostname, d.Username}
		p := entries[was.entry]
		switch {
		case !seen && places[d.ID+"@"+via.place(via.Host)]:
			is = made{} // somebody else's entry
		case !seen:
			p := Peer{"id": id, "alias": d.Hostname, "hostname": d.Hostname, "username": d.Username, "platform": platform(d.OS), "tags": []any{}}
			if err := putPeer(tx, book, p, false); err != nil {
				return 0, err
			}
			added++
		case was.entry == "" || p == nil:
			continue // not made here, or taken out or renamed by somebody since
		default:
			if is.username == "" {
				is.username = was.username // nobody is signed in there right now
			}
			if was.entry != id && entries[id] != nil {
				is.entry = was.entry // the new address is taken by another entry
			}
			if is == was {
				continue
			}
			if is.entry != was.entry {
				// The other server has a new address or key: the same entry, reached another way.
				if _, err := tx.Exec("UPDATE ab_peers SET id = ? WHERE ab_guid = ? AND id = ?", is.entry, book, was.entry); err != nil {
					return 0, err
				}
			}
			host, _ := p["hostname"].(string)
			user, _ := p["username"].(string)
			alias, _ := p["alias"].(string)
			if host == was.hostname {
				if alias == host {
					p["alias"] = is.hostname // still the name the entry was made with
				}
				p["hostname"] = is.hostname
			}
			if user == was.username {
				p["username"] = is.username
			}
			p["id"] = is.entry
			if err := putPeer(tx, book, p, false); err != nil {
				return 0, err
			}
		}
		if _, err := tx.Exec(`INSERT INTO link_devices(link_id, device_id, entry_id, hostname, username) VALUES(?, ?, ?, ?, ?)
			ON CONFLICT(link_id, device_id) DO UPDATE SET entry_id = excluded.entry_id, hostname = excluded.hostname, username = excluded.username`, l.ID, d.ID, is.entry, is.hostname, is.username); err != nil {
			return 0, err
		}
		known[d.ID] = is
	}
	if _, err := tx.Exec("UPDATE links SET state = ?, error = '', detail = '', etag = ?, devices = ?, checked_at = ? WHERE id = ?", LinkActive, etag, len(devices), now(), l.ID); err != nil {
		return 0, err
	}
	return added, tx.Commit()
}

// LinkGrant is another server that asked to read the devices of this one.
type LinkGrant struct {
	ID          int64  `json:"id"`
	Hash        string `json:"-"`
	URL         string `json:"url"` // as the other server put it
	IP          string `json:"ip"`
	State       string `json:"state"`
	RequestedAt int64  `json:"requested_at"`
	DecidedAt   int64  `json:"decided_at"`
	DecidedBy   string `json:"decided_by"`
	LastUsedAt  int64  `json:"last_used_at"`
	LastIP      string `json:"last_ip"`
}

const grantSelect = "SELECT id, hash, url, ip, state, requested_at, decided_at, decided_by, last_used_at, last_ip FROM link_grants"

func scanGrant(sc interface{ Scan(...any) error }) (*LinkGrant, error) {
	g := &LinkGrant{}
	err := sc.Scan(&g.ID, &g.Hash, &g.URL, &g.IP, &g.State, &g.RequestedAt, &g.DecidedAt, &g.DecidedBy, &g.LastUsedAt, &g.LastIP)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrNotFound
	}
	return g, err
}

// LinkHash is what a server shows of its secret when it asks for access.
func LinkHash(secret string) string { return hashToken(secret) }

func pruneGrants(x execer) {
	n := now()
	_, _ = x.Exec("DELETE FROM link_grants WHERE (state = ? AND requested_at < ?) OR (state IN (?, ?) AND decided_at < ?)", LinkPending, n-linkPendingDays*86400, LinkRefused, LinkEnded, n-linkDecidedDays*86400)
}

// AskGrant records that a server asks to read the devices.
func (s *Store) AskGrant(hash, url, ip string) error {
	tx, err := s.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	pruneGrants(tx)
	var waiting int
	if err := tx.QueryRow("SELECT COUNT(*) FROM link_grants WHERE state = ? AND hash != ?", LinkPending, hash).Scan(&waiting); err != nil {
		return err
	}
	if waiting >= linkPendingMax {
		return ErrTooMany
	}
	if _, err := tx.Exec("INSERT INTO link_grants(hash, url, ip, state, requested_at) VALUES(?, ?, ?, ?, ?) ON CONFLICT(hash) DO NOTHING", hash, url, ip, LinkPending, now()); err != nil {
		return err
	}
	return tx.Commit()
}

// Grants lists the requests that wait and the servers that may read.
func (s *Store) Grants() ([]*LinkGrant, error) {
	pruneGrants(s.db)
	rows, err := s.db.Query(grantSelect+" WHERE state IN (?, ?) ORDER BY state DESC, requested_at", LinkPending, LinkActive)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*LinkGrant{}
	for rows.Next() {
		g, err := scanGrant(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, g)
	}
	return out, rows.Err()
}

// GrantsWaiting counts the requests nobody has decided on.
func (s *Store) GrantsWaiting() (n int) {
	_ = s.db.QueryRow("SELECT COUNT(*) FROM link_grants WHERE state = ? AND requested_at >= ?", LinkPending, now()-linkPendingDays*86400).Scan(&n)
	return n
}

// Grant finds the grant a secret belongs to.
func (s *Store) Grant(secret string) (*LinkGrant, error) {
	if secret == "" {
		return nil, ErrNotFound
	}
	g, err := scanGrant(s.db.QueryRow(grantSelect+" WHERE hash = ?", hashToken(secret)))
	if err == nil && g.State == LinkPending && g.RequestedAt < now()-linkPendingDays*86400 {
		return nil, ErrNotFound
	}
	return g, err
}

// UseGrant notes that the other server was here, at most once a minute.
func (s *Store) UseGrant(g *LinkGrant, ip string) {
	if n := now(); n-g.LastUsedAt >= 60 || g.LastIP != ip {
		_, _ = s.db.Exec("UPDATE link_grants SET last_used_at = ?, last_ip = ? WHERE id = ?", n, ip, g.ID)
	}
}

// DecideGrant moves a grant from one state to the next and returns it.
func (s *Store) DecideGrant(id int64, from, to, by string) (*LinkGrant, error) {
	res, err := s.db.Exec("UPDATE link_grants SET state = ?, decided_at = ?, decided_by = ? WHERE id = ? AND state = ?", to, now(), by, id, from)
	if err != nil {
		return nil, err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return nil, ErrNotFound
	}
	return scanGrant(s.db.QueryRow(grantSelect+" WHERE id = ?", id))
}

// DropGrant forgets a grant: the other server gave it up.
func (s *Store) DropGrant(id int64) error {
	_, err := s.db.Exec("DELETE FROM link_grants WHERE id = ?", id)
	return err
}
