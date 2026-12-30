![RustDesk API Lite: accounts and address books for self-hosted RustDesk](docs/img/banner.png)

# RustDesk API Lite

[![CI](https://github.com/onatakduman/rustdesk-api-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/onatakduman/rustdesk-api-lite/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/onatakduman/rustdesk-api-lite)](https://github.com/onatakduman/rustdesk-api-lite/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Accounts, address books and a web console for self-hosted
[RustDesk](https://github.com/rustdesk/rustdesk). It gives the open-source
`hbbs`/`hbbr` pair the part they do not include: sign-in from the RustDesk app,
address books that sync between your devices, a device list and a connection
log, with a console that looks and works like the RustDesk app.

One static binary, one SQLite file, about 15 MB of memory. No Node, no
external database, Docker only if you want it.

An independent project, not affiliated with or endorsed by RustDesk
([details](#license-and-trademarks)). The screenshots show made-up data.

## Features

**For the RustDesk app**

- Sign-in with a password, an authenticator code (two-step sign-in), any
  OpenID Connect provider (Google, …) or GitHub
- A personal address book per user and shared ones with view, edit and
  full-control rights for people or whole groups; tags with colours, aliases,
  notes and a default password per shared book
- Works with the current clients and with the single-blob protocol of old ones
- Device groups: in a shared group the members see each other's devices
- Entries on other servers: an entry can carry its own server and key
  (`123456789@host?key=…`), so one address book reaches several fleets.
  [Linked servers](#linking-servers) fill it in by themselves
- `rustdesk --assign --token …`, and enrolment of custom clients through their
  `preset-*` options (off by default)

**In the console**

- One search over every address book you can read and over the devices
  (`/` or Ctrl/Cmd+K from any page)
- A click selects a row (Shift and Ctrl/Cmd select several) and shows what can
  be done with the selection; a right click opens the same as a menu
- Drag entries or devices onto an address book, a tag or a group to move,
  copy, tag or file them; changes like these can be undone
- Filters for online and offline, tiles or a list, sorted by any column; the
  keyboard does it all too (arrows, Space, Enter, Delete, Ctrl/Cmd+A)
- Online state for every entry, asked from the entry's own ID server, also
  for entries on other servers
- Connect in the RustDesk app with a double-click; the menu also opens file
  transfer, camera, terminal, TCP tunnel, RDP or a session through the relay.
  Optionally also [in the browser](#connecting-from-a-browser)
- A side pane with the details of the selected row; address books, devices,
  users and logs export as CSV
- English and Turkish, light and dark, usable on a phone; both side panels
  fold away; date format and time zone are your choice

**For the administrator**

- Devices with host name, OS, version, owner, group and live sessions; end a
  session, set owner and group, push client options to every device
- Logs you can search: who connected to which device and when (with the note
  written at the end of a session), file transfers, sign-ins and the security
  alarms devices report
- Users, groups, signed-in apps and browsers, API tokens for scripts
- Invite links: a new person chooses their own password, or links their
  sign-in provider, through a one-time link; nobody else ever knows a
  password. The same link resets a forgotten one. The new account can come
  with its group, its address books and an end date
- Sign-in providers limited to your e-mail domains, with a group for the
  accounts they create
- Linked servers: read the devices of another RustDesk API Lite into an
  address book here, once an administrator over there has approved it
- A log of changes: who created, changed or deleted which account, group,
  share, provider or setting
- Optional e-mail, to send the invite links
- The administration commands of hbbs and hbbr (relay list, block lists,
  bandwidth limits, …) in a terminal in the console, when they run on the
  same machine
- A command line for accounts, tokens, shares and settings
- An install that asks no questions, for people, scripts and AI agents

Not included: session recording, LDAP, sign-in codes by e-mail, fixed-ID
deployment (`rustdesk --deploy`, needs the rendezvous server's cooperation).
`docs/client-api-contract.md` lists everything the client can call.

## Screenshots

![The address book as tiles](docs/img/address-book.png)

| | |
|---|---|
| ![Search results from two address books with the connect menu open](docs/img/search.png) | ![The device list](docs/img/devices.png) |
| One search over every address book. A right click shows everything a row can do. | Drag devices onto an address book or a group. |
| ![A shared address book in the dark theme](docs/img/dark.png) | <img src="docs/img/phone.png" alt="The address book on a phone" width="250"> |
| Dark, with the details of the selected entry. | On a phone. |

## Install

### Linux with systemd, in one line

```sh
curl -fsSL https://raw.githubusercontent.com/onatakduman/rustdesk-api-lite/main/install.sh | sudo sh
```

The [script](install.sh) downloads the latest release for your CPU (x86-64 or
ARM64), checks its checksum, installs the binary to `/usr/local/bin`, creates
a service user and starts the service on `127.0.0.1:21114`. It asks nothing
and prints the admin password of the first start. Run it again to upgrade; the
database, your settings and your service file are left alone.

It also sets up updating from the console: under Settings, Updates, an
administrator checks for a new release and installs it with one button. See
[Updating](#updating).

### Unattended, for scripts and AI agents

Give the server its settings up front and read the result from the last lines:

```sh
curl -fsSL https://raw.githubusercontent.com/onatakduman/rustdesk-api-lite/main/install.sh | sudo \
  RDL_PUBLIC_URL=https://rustdesk.example.com \
  RDL_ID_SERVER=rustdesk.example.com \
  RDL_RELAY_SERVER=rustdesk.example.com \
  RDL_KEY="$(cat /var/lib/rustdesk/id_ed25519.pub)" \
  sh
```

```
status=installed
version=v0.4.0
url=http://127.0.0.1:21114
health=http://127.0.0.1:21114/healthz
service=rustdesk-api-lite
settings=/etc/rustdesk-api-lite.env
admin_user=admin
admin_password=…
```

`status` is `installed`, `upgraded`, `uninstalled` or `failed`, and the exit
code is non-zero on failure. `RDL_VERSION=v0.4.0` pins a release and
`RDL_LISTEN` moves the port. [AGENTS.md](AGENTS.md) has the whole procedure
for an agent, from picking the method to handing over the client configuration.

### With Docker

```sh
docker run -d --name rustdesk-api-lite --restart unless-stopped \
  -p 127.0.0.1:21114:21114 -v rustdesk-api-lite:/data \
  ghcr.io/onatakduman/rustdesk-api-lite
docker logs rustdesk-api-lite 2>&1 | grep 'First start'     # the admin password
```

Every release is published as an image for x86-64 and ARM64, here on GitHub's
registry and on Docker Hub as `iamonat/rustdesk-api-lite`. `latest` is the
newest release; a tag such as `:v0.4.0` pins one. To upgrade, pull the image
and create the container again; the data stays in the volume. The `RDL_*`
settings below work as `-e` options.

To build the image yourself instead:

```sh
docker build -t rustdesk-api-lite https://github.com/onatakduman/rustdesk-api-lite.git#v0.4.0
```

### From a release archive

Archives for Linux, macOS and Windows are on the
[releases page](https://github.com/onatakduman/rustdesk-api-lite/releases/latest),
with a `SHA256SUMS` file.

```sh
tar -xzf rustdesk-api-lite-linux-amd64.tar.gz
./rustdesk-api-lite-linux-amd64/rustdesk-api-lite serve
```

### From source

```sh
go build -o rustdesk-api-lite .
./rustdesk-api-lite serve
```

## First steps

1. The first start creates the account `admin` and prints its password once.
   The install script shows it; otherwise look in the log
   (`journalctl -u rustdesk-api-lite | grep 'First start'`). Because that
   password stays in the log, it only opens the console, which asks for a
   password of your own before anything else.
2. Put a reverse proxy with HTTPS in front of the server (below).
3. Sign in and enter your ID server, relay server and public key under
   Settings, unless the install already set them.
4. In the RustDesk app set the API server (Settings → Network → ID/Relay
   server) to the public address, for example `https://rustdesk.example.com`,
   or import the client configuration that the console and
   `rustdesk-api-lite config` show.

### Inviting people

Under Users, "New user" creates the account and, unless you give it a
password, an invite link. Send the link over a channel you trust; whoever
opens it chooses the password, or presses the button of a sign-in provider to
link that instead. The link works once, for three days unless you choose
otherwise (one day at most for an administrator), and making a new one
cancels the one before. "Invite or reset link" in the menu of a user does the
same for an existing account, which is also how a forgotten password is
reset. While creating the account you can put it into a group, give it
address books and set the day it ends.

With a provider such as Google you can skip the invitations. Under Settings,
Sign-in providers, pick the provider by its logo: the form gives you the
redirect address, links to the page where you create the client and takes the
client ID and secret you got there. Then let it create accounts for new
people, limit it to your e-mail domains and pick the group they land in.

Mailing the links is optional (Settings, Outgoing e-mail). The server has to
know its public address for the links (Settings, Server, or
`rustdesk-api-lite config set public-url …`).

### Linking servers

If you run several servers, for example one of your own and one at work, one
of them can show the devices of the others. The RustDesk app then stays on one
server and one account and still reaches every fleet.

1. On the server you use: Settings, Linked servers, **Link a server**. Enter
   the address of the other server's console and choose the address book for
   its devices, or let it make a new one.
2. On the other server: the request appears under Settings, Linked servers,
   with a code. Compare it with the one the first server shows and approve.

The devices arrive within a minute, and so does every device added over there
later. Both servers need version 0.4 or newer, and the server that asks has to
reach the other one over HTTPS; nothing has to be reachable the other way.

- What is shared: ID, host name, user name and operating system of every
  device, and the address and key of the ID server. No passwords, address
  books, accounts or logs.
- It goes one way. For both directions, link once from each side.
- Entries are only added. What the address book already holds stays as it is,
  also for the same device; alias, tags, note and password of an added entry
  are yours; and an entry you delete does not come back. The host name and user
  name of an added entry follow the device until somebody, or a script, enters
  others; its server address and key follow the other server.
- Everyone who can open the address book sees the devices. Connecting to one
  still takes its password or somebody who accepts, as always.
- Either side can end it. The entries stay, new ones stop arriving.

### Behind Caddy

```
rustdesk.example.com {
    header Strict-Transport-Security "max-age=31536000"
    reverse_proxy 127.0.0.1:21114
}
```

Run with `-trust-proxy` (or `RDL_TRUST_PROXY=1`, which the systemd unit and
the Docker image set) so the real client address is used for throttling and
logs. The server takes the address its own proxy reports and ignores what a
client claims; Caddy as above does that.

With Cloudflare's proxy in front of Caddy, Caddy would report Cloudflare's
address for everyone, and one person's failed sign-ins would lock out all.
Pass on the visitor's address instead, and let only Cloudflare reach the
server (firewall), since anyone else could send that header too:

```
rustdesk.example.com {
    header Strict-Transport-Security "max-age=31536000"
    reverse_proxy 127.0.0.1:21114 {
        header_up X-Forwarded-For {header.CF-Connecting-IP}
    }
}
```

Cloudflare's proxy carries web traffic only. `hbbs` and `hbbr` need their own
ports reachable directly, so behind Cloudflare the API gets a host name of
its own.

### Connecting from a browser

The menu of a device can offer "Connect in the browser" next to the RustDesk
app. This server does not contain a web client; it only builds the link to
one. Turn it on under Settings, Server, Web client by entering the address of
a web client, with `{id}`, `{server}` and `{key}` where the device's values
go. RustDesk's own is

```
https://rustdesk.com/web/#/{id}@{server}?key={key}
```

A browser reaches `hbbs` and `hbbr` through WebSockets on port 443, so the ID
server's host name needs a certificate and two more paths. With Caddy:

```
rustdesk.example.com {
    header Strict-Transport-Security "max-age=31536000"
    handle /ws/id {
        reverse_proxy 127.0.0.1:21118 {
            header_up X-Real-IP {remote_host}
        }
    }
    handle /ws/relay {
        reverse_proxy 127.0.0.1:21119 {
            header_up X-Real-IP {remote_host}
        }
    }
    handle {
        reverse_proxy 127.0.0.1:21114
    }
}
```

Let only the proxy reach ports 21118 and 21119 (firewall): `hbbs` believes
the address in `X-Real-IP`.

Before you turn it on: the password of the device is typed into the web
client's page, so whoever runs that page has to be trusted with it. The link
carries the device's ID, the server and its public key, never a password.
Entries on RustDesk's public servers have no such link.

### Options

| Flag | Environment | Default | |
|---|---|---|---|
| `-db` | `RDL_DB` | `./data/rustdesk-api-lite.db` | database file |
| `-listen` | `RDL_LISTEN` | `127.0.0.1:21114` | listen address |
| `-trust-proxy` | `RDL_TRUST_PROXY` | off | trust `X-Forwarded-*` |
| `-update-dir` | `RDL_UPDATE_DIR` | none | where the console leaves update requests; set by the install script |

`RDL_PUBLIC_URL`, `RDL_ID_SERVER`, `RDL_RELAY_SERVER` and `RDL_KEY` fill the
settings on the first start; later they are changed in the console or with
`config set`. With the systemd unit the database is
`/var/lib/rustdesk-api-lite/rustdesk-api-lite.db` and local settings live in
`/etc/rustdesk-api-lite.env`. `GET /healthz` answers when the server is up.

### Command line

```
rustdesk-api-lite user add alice -admin     # password is read from stdin
rustdesk-api-lite user add bob -invite      # no password; prints an invite link for bob
rustdesk-api-lite invite alice              # a link to (re)set alice's password; -hours 24
rustdesk-api-lite user passwd alice
rustdesk-api-lite user list
rustdesk-api-lite token add alice "nightly sync"   # an API token for scripts, printed once
rustdesk-api-lite share "Field" alice edit        # view | edit | full | none
rustdesk-api-lite config                           # settings and the client configuration string
rustdesk-api-lite config set id-server rustdesk.example.com
rustdesk-api-lite version
```

With the service installed, run these as the service user and against its
database:

```sh
sudo -u rustdesk-api-lite rustdesk-api-lite config -db /var/lib/rustdesk-api-lite/rustdesk-api-lite.db
```

### Updating

With the install script, an administrator updates from the console: Settings,
Updates, **Check for updates**, then **Update now**. The page reloads when the
server is back with the new version, usually within a minute.

The service itself cannot replace its binary. The button leaves a request in
`/var/lib/rustdesk-api-lite`; `rustdesk-api-lite-update.path` sees it and starts
`rustdesk-api-lite-update.service`, which runs as root, downloads the release
from this repository's GitHub releases, checks it against `SHA256SUMS`, makes
sure the new binary starts and names that release, puts it in place and
restarts the service. It installs only a release newer than the one running,
and the server asks GitHub only when the button is pressed. The result shows in
the console and in `journalctl -u rustdesk-api-lite-update`.

Running the install script again updates as before. `RDL_UPDATER=off` installs
without the updater (and removes it), after which the console only shows
whether a newer release exists. With Docker, pull the new image instead.

### Uninstall

```sh
curl -fsSL https://raw.githubusercontent.com/onatakduman/rustdesk-api-lite/main/install.sh | sudo sh -s -- uninstall
```

The data stays in `/var/lib/rustdesk-api-lite` and the settings in
`/etc/rustdesk-api-lite.env` until you remove them.

## Security notes

- Serve it over HTTPS. The RustDesk app sends the session token on every call.
- Passwords are stored as bcrypt hashes, session tokens as SHA-256 hashes.
- Sign-in is throttled per address and per account: eight wrong passwords
  block further tries for ten minutes. Someone who knows a user name can keep
  that account from signing in with its password this way; sessions that are
  open and sign-in through a provider are not affected.
- A code of two-step sign-in works once. Sign-in through a provider does not
  ask for it: the provider is trusted to have checked the person.
- Sign-in providers decide who gets in, so add only ones you trust. A person
  is signed in to the account their provider identity is linked to. Finding
  the account by verified e-mail address instead is an option per provider,
  off for new providers, and never applies to administrators, who link their
  sign-in themselves under Settings.
- When a RustDesk app starts a sign-in through a provider, the browser page
  first names the device and asks. Do not continue for a sign-in you did not
  start: it would sign that device in with your account.
- An invite link is a key to its account until it is used or runs out: send
  it only to the person it is for. Only its hash is stored, it works once, a
  new link cancels the old one, and for an account with two-step sign-in it
  sets the password without signing in. The secret is in the part of the
  address after `#`, which browsers do not send to servers.
- A provider limited to e-mail domains creates accounts, and finds accounts
  by e-mail, only for verified addresses at those domains. An account whose
  owner linked the sign-in, or got it through an invite link, signs in
  regardless.
- An account with an end date cannot sign in from that day on and its
  sessions stop. Administrators cannot have one.
- The password of the mail server and the secrets of sign-in providers are
  stored as plain text in the database, like every setting; protect the file.
- The console uses an HttpOnly cookie; changes need a same-origin request.
- A linked server learns the ID, names and operating system of all devices
  here until somebody ends its access, so approve only servers you know, and
  only when both consoles show the same code: the address in a request is what
  the other side claims. The server that asks keeps a secret (plain text in
  its database) and the other one only its hash; the secret goes to the
  address you entered, never along a redirect. Anybody can send a request, at
  most ten an hour from one address and twenty waiting in total; a request
  shows nothing, runs out after seven days, and can be switched off.
- Updating from the console runs a root service that replaces the binary. It
  takes only a version number from the service, installs only releases of
  this repository that match their published checksums and are newer than the
  one running, and only an administrator can ask for it. Trusting it means
  trusting the GitHub releases of this repository, as the install script does.
  `RDL_UPDATER=off` leaves it out.
- Device reports (heartbeat, system information, logs) are unauthenticated by
  design of the RustDesk client. A device ID is bound to the first UUID that
  reports it; reports with another UUID are ignored. Someone who can reach the
  server can therefore announce devices that do not exist, or take an ID
  before its device reports for the first time (forget the device in the
  console to free it). Unknown devices are added at no more than 100 an hour
  from one address and 2000 an hour in total; a large roll-out from one
  address takes correspondingly longer to show up.
- The logs are what the devices report about themselves. A device that cannot
  reach the server, or runs a modified client, leaves no record, so they
  support an audit and do not replace one. The note on a session can be
  written by the person who opened it and by administrators.
- For the online state the server connects to the ID servers named in
  address-book entries. Only public addresses are asked, apart from your own
  ID server, and the lookups can be switched off in the settings.

## Good to know

- **Devices on RustDesk's own public servers.** An entry such as
  `123456789@public` can be kept in an address book, but RustDesk's public
  servers now refuse a controlling app that is not signed in to RustDesk's
  own account service, and an app that uses your server is not: the app
  sends no account to a server other than its own. The app then reports
  "this public server currently requires users to log in before connecting".
  Nothing on your server can change that. Either switch the app to the
  public servers for that session and sign in there
  ([RustDesk's guide](https://github.com/rustdesk/rustdesk/wiki/Login-required-for-public-server)),
  or have the other person use your server (Settings, "Copy client
  configuration").
- **Heartbeats less often (RustDesk 1.5.5 and later).** Idle devices report
  every 15 seconds. To lower that load on a large fleet, push the client
  option `api-idle-heartbeat-interval-seconds` (15 to 300, for example
  `api-idle-heartbeat-interval-seconds=60`) under Settings, "Options sent to
  every device". The console then waits three such
  intervals before it shows a device as offline. Requests to end a session
  from the console reach a device with its next heartbeat; during a session
  that is still every 3 seconds.

## Development

```
make test
make linux      # static linux/amd64 and linux/arm64 binaries in dist/
make release    # archives for every platform and SHA256SUMS in dist/
```

The console is plain HTML, CSS and JavaScript in `web/`, embedded into the
binary. There is no build step.

Releases follow [semantic versioning](https://semver.org). Pushing a tag such
as `v0.4.0` builds the archives and publishes the release with the matching
section of [CHANGELOG.md](CHANGELOG.md) as its notes.

## References

Projects this one was built against or learned from:

- [RustDesk](https://github.com/rustdesk/rustdesk), the app whose API this
  server answers. `docs/client-api-contract.md` was written from its source.
- [rustdesk-server](https://github.com/rustdesk/rustdesk-server), the ID and
  relay servers (hbbs, hbbr) this runs next to; the online query and the
  server commands speak their protocols.
- [lejianwen/rustdesk-api](https://github.com/lejianwen/rustdesk-api), the
  API server this project started as a replacement for. An installation of it
  can be brought over: [docs/migrating-from-lejianwen.md](docs/migrating-from-lejianwen.md).

## License and trademarks

MIT, see [LICENSE](LICENSE).

"RustDesk" and the RustDesk logo are trademarks of their owner. The console
shows the logo (`web/icon.svg`, taken unchanged from the RustDesk project)
only to say which software it is a companion to; that file is not covered by
this project's MIT license.

The logos in `web/logos/` are trademarks of their owners as well and stand
only for signing in with that service. Most of the shapes come from
[Simple Icons](https://simpleicons.org) (CC0).
