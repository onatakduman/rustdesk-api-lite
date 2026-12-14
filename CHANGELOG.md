# Changelog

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
