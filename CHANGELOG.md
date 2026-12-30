# Changelog

## v0.4.0

- Linked servers: a server can read the devices of another RustDesk API Lite
  into one of its address books, so one account in the app reaches both fleets.
  Under Settings, Linked servers, enter the other server's address; an
  administrator over there compares a code and approves. After that new devices
  arrive by themselves within a minute. Only ID, names and operating system are
  shared, no passwords. Entries are only added: nothing in the address book is
  overwritten or deleted, and either side can end the link. Both servers need
  this version
- A request of another server that waits for a decision shows as a number next
  to Settings

## v0.3.1

- Server commands are a terminal now: answers stay on the screen, the arrow
  keys bring back earlier commands, Tab completes one, and a list below says
  what each command of hbbs and hbbr does. A command the server does not know
  is named as such instead of answering nothing

## v0.3.0

The console, gone over page by page: tables, menus, drag and drop.

- Every list works the same way. A click selects a row (Shift for a range,
  Ctrl/Cmd for single ones) and shows a bar with what can be done; a right
  click opens a menu with the same. Columns sort, headings stay in sight,
  the least important columns leave first when space is short, and the
  keyboard does it all: arrows, Space, Enter, Delete, Ctrl/Cmd+A, Escape
- Drag and drop: entries onto another address book (move or copy) or onto a
  tag, devices onto an address book or a group, users onto a group. Moving,
  copying, tagging, grouping and removing can be undone
- A side pane shows the details of the selected row
- Address books: "Add device" offers the servers already in use, so a device
  on another server needs no `ID@host?key=…` typed by hand; tags have a menu
  to rename, recolour and delete
- Devices: filter by group or by devices that are in no address book, add
  several to a book at once
- Sessions: filter by apps, browsers and API tokens. The one you are using is
  marked and asks before it ends
- Logs: each has its own address, search runs over the whole log on the
  server, and the menu of a row narrows the log to that device, person or
  address
- Settings are split into sections with addresses of their own
- Every list but the sessions exports what it shows, or the selected rows, as
  CSV
- New, off by default: "Connect in the browser" opens a web client you name
  under Settings, Server. The README shows what the proxy needs
- The server's address and key no longer fill the top of the side panel: one
  line at the bottom opens them, and its button copies the client configuration
- Sign-in providers are added by picking a logo: Google, Microsoft, GitHub,
  GitLab, Okta, Auth0, Keycloak, authentik, Authelia, or any other OpenID
  Connect service. The form asks only for what that provider needs, links to
  the page where the client is created and says who will be able to sign in.
  An address where no sign-in service answers is refused when it is saved
- The logos also show on the sign-in and invite pages, in the settings and in
  the list of users, and the RustDesk app gets the ones it does not have
- On phones a "More" menu leads to the sessions, the settings and the server
  details
- Fixed: adding a device whose ID was already in the address book, or
  changing an ID to one that was, replaced the other entry without a word.
  Copying to another address book did the same. Existing entries now stay as
  they are, and the console says so
- Fixed: editing an entry sent back all of it as it was when the page was
  opened, which could undo a password the RustDesk app had saved meanwhile
- Fixed: when the console and an app changed the same entry at the same
  moment, one of the changes could get lost. Undo leaves entries alone that
  somebody has changed since
- Fixed: signing in as somebody else in the same tab kept the rows selected
- Fixed: an entry moved to another server under the same ID kept the saved
  password of the old device
- Fixed: saving the sharing dialog dropped the shares of disabled users
- Fixed: search missed IDs typed with spaces and Turkish İ/ı
- Fixed: an entry on another server was taken for a device here when the
  number was the same
- Fixed: a failed action in a menu showed nothing, and messages were hidden
  behind open dialogs
- Fixed: long addresses gave dialogs a horizontal scroll bar
- Fixed: drop-down lists had their arrow at the very edge, and buttons, lists
  and search boxes in one row differed in height
- Fixed: every change rebuilt the page and lost the scroll position
- Security: values in CSV exports that a spreadsheet would run as a formula
  are written as text
- API: `POST /console/api/address-books/{guid}/peers/add` and `…/transfer`,
  `?q=` on the logs, `current` in the list of sessions, `create` when saving a
  sign-in provider (refuses a name that is taken)

## v0.2.2

Updating from the console. Install this release once more with the install
script; after that, new releases are installed from Settings, Updates.

- Updating from the console: Settings, Updates checks GitHub for a newer
  release and, with **Update now**, installs it and restarts the server; the
  page reloads with the new version. The service still cannot write its
  binary: the button leaves a request, and a root unit set up by the install
  script (`rustdesk-api-lite-update.path` and `.service`) downloads the
  release, checks its checksum, makes sure it starts, puts it in place and
  restarts the service. Only releases newer than the one running are
  installed, only administrators can ask, and the server asks GitHub only when
  the button is pressed. The result shows in the console and in the change
  log. Run the install script once more to set it up; `RDL_UPDATER=off`
  leaves it out. Not for Docker, where the image is pulled as before
- New command `rustdesk-api-lite update` and option `-update-dir`
  (`RDL_UPDATE_DIR`), used by the updater

## v0.2.1

Checked against RustDesk 1.5.5, a fix for signing in through a provider from
the app, and the results of a review of the code. Two of them are about
security; updating is recommended.

- Fixed: signing the RustDesk app in through a provider (Google and others)
  stopped at the "Continue" button with "Sign-in not started". The page asked
  browsers to withhold the referrer, so they sent the form with
  `Origin: null`, and the server took that for another site. Since v0.1.3.
  The button is now protected by a value that only the page itself and the
  browser's cookie carry; a form sent from another site is still refused
- Refused or expired provider sign-ins are written to the server log, so a
  failed sign-in can be traced
- RustDesk 1.5.5: idle devices can send their heartbeat less often (the
  client option `api-idle-heartbeat-interval-seconds`, 15 to 300). When that
  option is among those pushed to all devices, a device now counts as online
  for three such intervals instead of a fixed 45 seconds
- `docs/client-api-contract.md` lists what changed for an API server between
  1.5.3 and 1.5.5
- Security: a wrong code of two-step sign-in now counts like a wrong
  password, in the console and in the app. Before, someone who had the
  password could try the six digits one after the other without being
  stopped. Two-step sign-in that is on has to be turned off, with a code,
  before it is set up anew
- Security: signing in from the app assigns the device to the account only
  when the app also sends the uuid that device reports with. Before, any
  account could take over a device, and see its details, by signing in with
  that device's ID, and could add notes to sessions opened from it. Signing
  out releases a device only if it belongs to that account
- Fixed: an address-book entry whose tags were not text made renaming and
  deleting tags fail and broke the console's view of that address book. Such
  tags are dropped
- Fixed: two provider sign-ins open at once in one browser (the app's and the
  console's) made the first one fail
- Fixed: when a device restarted without closing a session, its next session
  with the same connection number was written into the old row of the
  session log
- Fixed: sessions that had ended stayed in "Signed-in apps and browsers"
  until someone used their token again; they are removed every hour.
  Sessions carried over by `import-lejianwen` are no longer signed out as
  idle right away
- Fixed: the app's device-group list left out the groups of other members of
  a shared group, whose devices it lists
- `PUT /console/api/settings` answers 400 for a value of the wrong type
  instead of 200 without saving

## v0.2.0

Giving people accounts without anyone knowing their password.

- Invite links: "New user" makes an account without a password and a
  one-time link; the person who opens it chooses the password, or links
  their sign-in provider. "Invite or reset link" does the same for an
  existing account, so it also resets a forgotten password. Links work once,
  three days by default (one day at most for administrators), and a new one
  cancels the old. Also from the command line: `user add <name> -invite`
  and `invite <name>`
- A new account can be given its group, its address books and an end date
  in the same step
- Accounts with an end date: from that day on they cannot sign in
- Sign-in providers can be limited to e-mail domains and put the accounts
  they create into a group
- A log of changes under Logs: who created, changed or deleted which
  account, group, address book, share, provider or setting, also for the
  command line
- Optional outgoing e-mail (Settings) to send invite links, with a test
  message. Without it, links are copied and passed on by hand

## v0.1.3

A security release, after an outside review of the code. Upgrade when you can;
nothing needs to be changed by hand.

- Sign-in providers: an account is no longer found by e-mail address unless
  the provider is set to do so ("Sign people in to the account that has their
  verified e-mail address"). Providers you already have keep doing it,
  new ones start with it off. Administrators are never found by e-mail: they
  link the sign-in under Settings. Before, a provider vouching for an
  administrator's address was enough to become that administrator, without
  password or two-step code
- A sign-in through a provider must end in the browser that started it
- An account that a provider creates keeps its e-mail address only when the
  provider verified it
- When a RustDesk app starts a sign-in through a provider, the page names the
  device and waits for a click. Before, opening a link from someone else could
  sign their app in with your account
- A code of two-step sign-in works once
- The account `admin` of the first start has to get a password of your own
  before it can do anything; the printed one no longer signs in a RustDesk app
- The note on a session can be written by the person who opened the session
  and by administrators, no longer by every signed-in user
- Reports from devices that are not known yet are limited (100 an hour from
  one address, 2000 an hour in total), so the device list cannot be flooded
- No page of the server can be shown in a frame of another site
- README: what the logs are worth as evidence, the limits of unauthenticated
  device reports, and a Caddy setup behind Cloudflare

## v0.1.2

- A published Docker image for x86-64 and ARM64: `ghcr.io/onatakduman/rustdesk-api-lite`,
  and `iamonat/rustdesk-api-lite` on Docker Hub, with a tag for every release and `latest`
  for the newest one. The server itself is
  unchanged from v0.1.1.

## v0.1.1

Easier to install, for people, scripts and AI agents.

- The install script asks nothing, takes the server settings from the environment
  (`RDL_PUBLIC_URL`, `RDL_ID_SERVER`, `RDL_RELAY_SERVER`, `RDL_KEY`, `RDL_LISTEN`), waits until the
  server answers and ends with `status=…`, `url=…`, `admin_password=…` lines; `uninstall` removes
  the service and keeps the data
- Local settings of the service live in `/etc/rustdesk-api-lite.env`
- `GET /healthz` for monitors and scripts
- `rustdesk-api-lite config` shows the settings and the client configuration string;
  `config set` changes them without the console
- A Dockerfile that builds straight from the repository
- `AGENTS.md` with the install procedure for AI agents and the rules for working on the code
- Date format and time zone are a per-browser choice in the console

## v0.1.0

First release.

- Sign-in from the RustDesk app with a password, two-step codes, OpenID Connect providers and GitHub
- Personal and shared address books with rights for people and groups, tags, notes and a default password per book
- Device list with owner, group, notes, live sessions and options pushed to every device
- Logs of connections, file transfers, sign-ins and security alarms
- Web console in English and Turkish: one search over all address books and devices, online and
  offline filters, sorting, tiles or a list with columns, connect in the RustDesk app by double-click
  (remote desktop, file transfer, camera, terminal, TCP tunnel, RDP, through the relay)
- Online state asked from the ID server of every address-book entry, also on other servers
- API tokens, `rustdesk --assign`, user groups, batch actions, CSV export, hbbs/hbbr commands
- Import from lejianwen/rustdesk-api that keeps signed-in clients signed in
- Command line for accounts, tokens and shares; install script and systemd unit
