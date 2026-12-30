// Settings: one page per section, for the server (administrators) and for the own account.
import { h, t, lang, setLang, dateFmt, setDateFmt, timeZone, setTimeZone, when, copy, toast, dialog, confirmBox, field, text, accountHint } from './ui.js';
import { sidePane, layout } from './list.js';
import { providerList, providerLabel, providerLogo } from './providers.js';
import { state, api, route, go, refresh, sideToggle, clientSetup } from './core.js';
import { terminal } from './terminal.js';
import { linksPage } from './links.js';

const panel = (title, body, ...head) => h('section', { class: 'panel' }, title && h('header', null, h('h2', null, title), head), body);
const chip = on => h('span', { class: 'chip' + (on ? ' blue' : '') }, on ? t('On') : t('Off'));
// A form that saves what `read` makes of it, and says how it went.
const saveForm = (cls, read, after, ...body) => {
  const form = h('form', { class: cls, onsubmit: async e => {
    e.preventDefault();
    const b = form.querySelector('[type=submit]');
    b.disabled = true;
    try { await read(new FormData(form), form); after?.(); } catch (ex) { toast(ex.message); } finally { b.disabled = false; }
  } }, body);
  return form;
};
const saved = () => { toast(t('Saved')); refresh(); };
const submit = (label, primary = true) => h('button', { class: 'btn' + (primary ? ' primary' : ''), type: 'submit' }, label || t('Save'));
const RUSTDESK_WEB = 'https://rustdesk.com/web/#/{id}@{server}?key={key}';

const SECTIONS = [
  ['overview', 'Overview', 'info'], ['server', 'Server', 'server', 1], ['devices', 'Devices and logs', 'devices', 1], ['mail', 'Outgoing e-mail', 'mail', 1], ['providers', 'Sign-in providers', 'key', 1], ['links', 'Linked servers', 'share', 1], ['commands', 'Server commands', 'linux', 1], ['updates', 'Updates', 'update', 1],
  ['account', 'Password and two-step sign-in', 'user', 2], ['signin', 'Ways to sign in', 'link', 2], ['display', 'Language, date and time', 'globe', 2],
];
export async function settingsView(main) {
  const admin = state.user.is_admin, { arg } = route();
  const open = SECTIONS.filter(s => (s[3] !== 1 || admin) && (s[0] !== 'signin' || state.providers.length));
  const [id, title] = open.find(s => s[0] === arg) || open[0];
  const body = await pages[id]();
  const items = list => list.map(([k, label, ico]) => ({ label: t(label), icon: ico, on: k === id, count: k === 'links' && state.overview?.link_requests || null, run: () => go('settings', k) }));
  const fold = sideToggle();
  main.replaceChildren(layout({ narrow: fold.narrow, side: sidePane([{ title: t('This server'), items: items(open.filter(s => s[3] !== 2)) }, { title: t('Your account'), items: items(open.filter(s => s[3] === 2)) }]),
    bar: h('div', { class: 'toolbar' }, fold.button, h('h1', { class: 'trunc' }, t(title))), body: h('div', { class: 'sheet' }, body) }));
}

const pages = {
  async overview() {
    const ov = state.overview = await api('GET', '/overview'), c = ov.counts, k = ov.client;
    const stat = (n, label, view) => h('button', { type: 'button', onclick: () => go(view) }, h('b', null, n), h('span', null, t(label)));
    return [
      panel(t('Overview'), h('div', { class: 'pad stats' }, stat(c.devices, 'devices', 'devices'), stat(c.devices_online, 'online', 'devices'), state.user.is_admin && stat(c.users, 'users', 'users'), stat(c.peers, 'address book entries', 'books'), state.user.is_admin && stat(c.sessions, 'connections', 'logs')), h('span', { class: 'muted' }, t('Version {0}', ov.version))),
      panel(t('Client configuration'), h('div', { class: 'pad' }, clientSetup(k))),
    ];
  },
  async server() {
    const cfg = await api('GET', '/settings');
    const web = text('web_client', cfg.web_client, { placeholder: RUSTDESK_WEB, spellcheck: 'false' });
    const read = keys => f => api('PUT', '/settings', Object.fromEntries(keys.map(k => [k, f.get(k)])));
    const after = async () => { state.overview = await api('GET', '/overview'); saved(); };
    return [
      panel(t('Addresses'), saveForm('pad', read(['id_server', 'relay_server', 'server_key', 'public_url']), after,
        field(t('ID server'), text('id_server', cfg.id_server, { placeholder: 'rustdesk.example.com' })),
        field(t('Relay server'), text('relay_server', cfg.relay_server, { placeholder: 'rustdesk.example.com' })),
        field(t('Public key'), text('server_key', cfg.server_key)),
        field(t('Public address of this console'), h('input', { type: 'url', name: 'public_url', value: cfg.public_url, placeholder: location.origin }), t('Shown to users and used to build the client configuration.')),
        submit())),
      panel(t('Web client'), saveForm('pad', read(['web_client']), after,
        h('p', { class: 'muted' }, t('With an address here, the menu of every device gets "Connect in the browser". The web client is a page of its own, not part of this server: whoever runs it runs the code your people type the device\u2019s password into.')),
        h('p', { class: 'muted gap' }, t('It reaches the servers over https, so the ID server\u2019s address must pass /ws/id on to port 21118 and /ws/relay to port 21119. The README shows how.')),
        field(t('Address of the web client'), web, t('{id}, {server} and {key} are filled in for each device. Empty switches it off.')),
        h('div', { class: 'row' }, submit(), h('button', { class: 'btn', type: 'button', onclick: () => { web.value = RUSTDESK_WEB; web.focus(); } }, t('Fill in RustDesk\u2019s own web client')))), chip(!!cfg.web_client)),
    ];
  },
  async devices() {
    const cfg = await api('GET', '/settings');
    return panel(t('Devices and logs'), saveForm('pad', f => {
      const strategy = {};
      for (const line of f.get('strategy').split('\n')) { const i = line.indexOf('='); if (i > 0) strategy[line.slice(0, i).trim()] = line.slice(i + 1).trim(); }
      return api('PUT', '/settings', { allow_presets: f.has('allow_presets'), online_lookup: f.has('online_lookup'), log_days: f.get('log_days'), idle_days: f.get('idle_days'), strategy });
    }, saved,
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'online_lookup', checked: cfg.online_lookup }), t('Ask ID servers which devices are online')),
      h('p', { class: 'muted hint' }, t('For the dots in the address books this server asks the ID server of each entry, also the servers of other fleets. Off, only devices that report to this server show a state.')),
      h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'allow_presets', checked: cfg.allow_presets }), t('Let installations enrol themselves')),
      h('p', { class: 'muted hint' }, t('A custom RustDesk client can name its owner, group and address book (preset options). Leave off unless you deploy such clients.')),
      field(t('Keep logs for (days)'), text('log_days', cfg.log_days, { inputmode: 'numeric' }), t('Empty keeps them forever.')),
      field(t('Sign out apps not used for (days)'), text('idle_days', cfg.idle_days, { inputmode: 'numeric' }), t('Empty never signs them out.')),
      field(t('Options sent to every device'), h('textarea', { name: 'strategy', class: 'mono', rows: 4, placeholder: 'enable-lan-discovery=N' }, Object.entries(cfg.strategy).map(([k, v]) => k + '=' + v).join('\n')),
        t('One option per line as name=value. An empty value removes the option on the devices.')),
      submit()));
  },
  async mail() {
    const m = (await api('GET', '/settings')).mail;
    return [panel(t('Outgoing e-mail'), saveForm('pad', f => api('PUT', '/settings', { mail: Object.fromEntries(['host', 'port', 'security', 'user', 'password', 'from'].map(k => [k, f.get(k)])) }), saved,
      h('p', { class: 'muted' }, t('Optional. With it, invite links can be mailed; without it you pass them on yourself. The password is stored as plain text on this server. Leave the mail server empty to switch it off.')), h('br'),
      field(t('Mail server'), text('host', m.host, { placeholder: 'smtp.example.com' })),
      field(t('Connection'), h('select', { name: 'security' }, [['starttls', 'STARTTLS (usual, port 587)'], ['tls', 'TLS from the start (port 465)'], ['none', 'Not encrypted (a mail server on this machine)']].map(([v, l]) => h('option', { value: v, selected: m.security === v }, t(l))))),
      field(t('Port'), text('port', m.port, { inputmode: 'numeric', placeholder: '587' })),
      field(t('User name'), text('user', m.user)),
      field(t('Password'), h('input', { type: 'password', name: 'password', autocomplete: 'off' }), m.password_set && t('Leave empty to keep the stored password.')),
      field(t('Sender address'), text('from', m.from, { placeholder: 'RustDesk <rustdesk@example.com>' })),
      submit()), chip(m.ready)),
    m.ready && panel(t('Send a test message'), saveForm('pad row', f => api('POST', '/mail/test', { to: f.get('to') }), () => toast(t('Test message sent')),
      h('input', { type: 'email', name: 'to', class: 'grow', required: true, value: state.user.email || '', placeholder: t('Address for the test'), 'aria-label': t('Address for the test') }), submit(t('Send'), false)))];
  },
  async providers() {
    const [cfg, grp] = await Promise.all([api('GET', '/settings'), api('GET', '/groups')]);
    const list = providerList(cfg, grp.groups);
    return panel(t('Sign-in providers'), list.body, list.add);
  },
  async links() { return linksPage(panel); },
  async commands() { return terminal(); },
  async updates() { return updatePanel(); },
  async account() {
    const me = state.user;
    const twoStep = async () => {
      if (state.user.has_totp) {
        await dialog(t('Two-step sign-in'), [field(t('Code from your authenticator app'), text('code', '', { inputmode: 'numeric', required: true, autofocus: true }))],
          f => api('POST', '/me/totp/off', { code: f.get('code') }), { save: t('Turn off'), danger: true }) && (state.user.has_totp = false, toast(t('Two-step sign-in is off')), refresh());
        return;
      }
      const { secret, uri } = await api('POST', '/me/totp/new', {});
      await dialog(t('Two-step sign-in'), [h('p', { class: 'muted' }, t('Add this key to an authenticator app, then enter the code it shows.')), h('br'),
        h('div', { class: 'copybox' }, h('span', { class: 'mono grow wrap' }, secret.replace(/(.{4})/g, '$1 ').trim()), h('button', { class: 'btn small', type: 'button', onclick: () => copy(secret) }, t('Copy'))),
        h('p', null, h('a', { href: uri }, t('Open in authenticator app'))), h('br'),
        field(t('Code'), text('code', '', { inputmode: 'numeric', required: true, autocomplete: 'one-time-code' }))],
      f => api('POST', '/me/totp', { secret, code: f.get('code') }), { save: t('Turn on') }) && (state.user.has_totp = true, toast(t('Two-step sign-in is on')), refresh());
    };
    return [
      panel(t('Your password'), saveForm('pad', async (f, form) => { await api('POST', '/me/password', { current: f.get('current') || '', new: f.get('new') }); form.reset(); me.has_password = true; }, () => { toast(t('Password changed')); refresh(); },
        accountHint(me.username),
        me.has_password && field(t('Current password'), h('input', { type: 'password', name: 'current', autocomplete: 'current-password', required: true })),
        field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true }), t('At least 8 characters.')), submit(t('Change password')))),
      me.has_password && panel(t('Two-step sign-in'), h('div', { class: 'pad muted' }, t('Besides your password, signing in will ask for a code from your phone. Sign-in through a provider is not affected.')), chip(me.has_totp), h('button', { class: 'btn small', type: 'button', onclick: twoStep }, me.has_totp ? t('Turn off') : t('Turn on'))),
    ];
  },
  async signin() {
    const me = state.user, linked = p => (me.providers || []).includes(p);
    const unlink = async p => { await api('DELETE', '/me/identities/' + encodeURIComponent(p)); me.providers = me.providers.filter(x => x !== p); refresh(); };
    return panel(t('Ways to sign in'), h('div', { class: 'list' }, state.providers.map(p => h('div', null, providerLogo(p), h('div', { class: 'grow' }, h('b', null, providerLabel(p)), h('div', { class: 'sub' }, linked(p) ? t('Linked') : t('Not linked'))),
      linked(p) ? h('button', { class: 'btn small', type: 'button', onclick: () => unlink(p) }, t('Unlink')) : h('a', { class: 'btn small', href: '/oidc/login?link=1&provider=' + encodeURIComponent(p) }, t('Link'))))));
  },
  async display() {
    const now = Date.now() / 1000, deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const zones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
    if (timeZone && !zones.includes(timeZone)) zones.unshift(timeZone);
    const pick = (set, options) => h('select', { onchange: e => { set(e.target.value); refresh(); } }, options);
    return panel(t('Language, date and time'), h('div', { class: 'pad' },
      field(t('Language'), pick(setLang, [['en', 'English'], ['tr', 'Türkçe']].map(([v, l]) => h('option', { value: v, selected: lang === v }, l)))),
      field(t('Date format'), pick(setDateFmt, [['auto', t('Automatic')], ['dmy', ''], ['iso', ''], ['mdy', '']].map(([v, l]) => h('option', { value: v, selected: dateFmt === v }, [l, when(now, v)].filter(Boolean).join(': '))))),
      field(t('Time zone'), pick(setTimeZone, [h('option', { value: '', selected: !timeZone }, t('This device ({0})', deviceZone)), zones.map(z => h('option', { value: z, selected: timeZone === z }, z))]), t('Kept in this browser. Date format and time zone apply to every date the console shows.'))));
  },
};

// ---------- updates ----------
// The server asks GitHub only when "Check for updates" is pressed. "Update now" leaves a
// request for the updater, a root service installed with the server, which installs the
// release and restarts the server; the page waits for the new version and reloads.
function updatePanel() {
  const body = h('div', { class: 'pad' }, h('p', { class: 'muted' }, t('Loading…')));
  const sec = panel(t('Updates'), body);
  const NOT_HERE = {
    not_set_up: 'Updates from the console are not set up on this server. Run the install script again to set them up; it updates the server as well.',
    docker: 'This server runs in a container. To update it, pull the new image and create the container again.',
    not_release: 'This build is not a release, so it is not updated from here. Install a release with the install script.',
  };
  const last = st => {
    if (!st) return null;
    if (st.state === 'done') return h('p', { class: 'muted' }, t('Last update: from {0} to {1}, {2}.', st.from, st.to, when(st.at)));
    if (st.state === 'running') return h('p', { class: 'muted' }, t('Updating to {0}…', st.to));
    return h('p', { class: 'err' }, t('The last update failed ({0}): {1}', when(st.at), st.message || ''));
  };
  const show = (u, found) => {
    const out = [h('p', null, t('This server runs {0}.', u.version))];
    if (!u.enabled) out.push(h('p', { class: 'muted' }, t(NOT_HERE[u.reason] || NOT_HERE.not_set_up)));
    out.push(last(u.status));
    if (u.pending) out.push(h('p', { class: 'muted' }, t('An update is starting…')));
    const rel = found || u.latest;
    if (rel && u.newer) {
      out.push(h('p', null, h('b', null, t('{0} is available.', rel.tag)), ' ', h('a', { href: rel.url, target: '_blank', rel: 'noopener' }, t('What changed'))));
    } else if (rel) {
      out.push(h('p', { class: 'muted' }, t('This is the newest release.')));
    }
    const check = h('button', { class: 'btn', type: 'button', onclick: async () => {
      check.disabled = true;
      try { const r = await api('POST', '/update/check'); show({ ...u, ...r }, r.latest); } catch (ex) { toast(ex.message); check.disabled = false; }
    } }, t('Check for updates'));
    const go = rel && u.newer && u.enabled && !u.pending && h('button', { class: 'btn primary', type: 'button', onclick: async () => {
      if (!await confirmBox(t('Update to {0} now? The server restarts, and the console is back after a minute or so.', rel.tag), t('Update now'))) return;
      try { await api('POST', '/update', { version: rel.tag }); } catch (ex) { toast(ex.message); return; }
      waitFor(rel.tag);
    } }, t('Update now'));
    out.push(h('div', { class: 'row' }, go, check));
    body.replaceChildren(...out.filter(Boolean));
  };
  // Waits for the server to answer with the new version, for at most three minutes.
  const waitFor = tag => {
    const msg = h('p', null, t('Updating to {0}. This page reloads when the server is back.', tag));
    body.replaceChildren(msg);
    const until = Date.now() + 180000;
    const poll = async () => {
      try {
        const v = await (await fetch('/healthz', { cache: 'no-store' })).json();
        if (v.version === tag) { location.reload(); return; }
        const u = await api('GET', '/update');
        if (u.status && u.status.state === 'failed' && u.status.to === tag && !u.pending) { show(u); return; }
      } catch { /* restarting */ }
      if (Date.now() < until) setTimeout(poll, 2000);
      else msg.replaceWith(h('p', { class: 'err' }, t('The server did not come back with {0} in three minutes. The updater writes to its log: journalctl -u rustdesk-api-lite-update', tag)));
    };
    setTimeout(poll, 2000);
  };
  api('GET', '/update').then(u => show(u), ex => body.replaceChildren(h('p', { class: 'err' }, ex.message)));
  return sec;
}
