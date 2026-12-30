// Console single-page app: the frame around the pages, signing in, and moving between pages.
// No build step and no dependencies. The parts:
//   ui.js     language, icons, dates, menus, dialogs      list.js  selecting, dragging, tables, page layout
//   core.js   state, the API, connecting, list pages      books.js, devices.js, users.js, logs.js, settings.js  the pages
//   tr.js     Turkish texts
import { h, t, lang, icon, toast, menu, closeMenu, copy, dialog, field, accountHint } from './ui.js';
import { state, app, api, route, go, refresh, kept, keep, clientSetup } from './core.js';
import { booksView, focusSearch } from './books.js';
import { devicesView } from './devices.js';
import { usersView } from './users.js';
import { sessionsView, logsView } from './logs.js';
import { settingsView } from './settings.js';
import { providerLabel, providerLogo } from './providers.js';

const NAV = [['books', 'Address books'], ['devices', 'Devices'], ['users', 'Users'], ['sessions', 'Sessions'], ['logs', 'Logs'], ['settings', 'Settings']];
const VIEWS = { books: booksView, devices: devicesView, users: usersView, sessions: sessionsView, logs: logsView, settings: settingsView };
const SCROLLS = ['.ab-scroll', '.ab-side', '.ab-detail'];

// A page is built beside the one on screen and put in its place when it is ready, so that nothing
// flickers. A page drawn again keeps its scroll position and focus.
let turn = 0, shown = '';
app.render = async () => {
  const mine = ++turn, root = document.getElementById('app'), { view, arg } = route();
  document.documentElement.lang = lang;
  if (!state.user || state.user.must_change_password || (view === 'invite' && arg)) {
    closeMenu();
    shown = '';
    const el = view === 'invite' && arg ? await inviteView(arg) : state.user ? passwordGate() : loginView();
    if (mine === turn) { root.replaceChildren(el); el.querySelector('[autofocus]')?.focus(); }
    return;
  }
  const page = VIEWS[view] && (view !== 'users' || state.user.is_admin) ? view : 'books', main = h('main', null);
  let attached;
  try { attached = await VIEWS[page](main); } catch (ex) {
    if (mine !== turn || !state.user) return;
    main.replaceChildren(h('div', { class: 'empty', role: 'alert' }, h('b', null, ex.message), h('button', { class: 'btn', type: 'button', onclick: refresh }, t('Try again'))));
  }
  if (mine !== turn) return; // something newer is on its way
  const old = root.querySelector('main'), same = shown === page + '/' + (route().arg || ''), focus = document.activeElement;
  const tops = old && SCROLLS.map(s => old.querySelector(s)?.scrollTop || 0), inside = old?.contains(focus);
  const back = inside && (focus.dataset.key ? `[data-key="${CSS.escape(focus.dataset.key)}"]` : focus.dataset.keep && `[data-keep="${focus.dataset.keep}"]`), caret = inside && focus.selectionStart;
  closeMenu();
  root.replaceChildren(frame(page, main));
  shown = page + '/' + (route().arg || '');
  if (typeof attached === 'function') attached();
  if (tops) SCROLLS.forEach((s, i) => { const el = main.querySelector(s); if (el && (same || s === '.ab-side')) el.scrollTop = tops[i]; });
  const again = back && main.querySelector(back);
  if (again) { again.focus({ preventScroll: true }); if (caret != null && again.setSelectionRange) again.setSelectionRange(caret, caret); }
};

function frame(page, main) {
  const items = NAV.filter(([id]) => id !== 'users' || state.user.is_admin);
  // The side pane folds down to a rail of icons; the choice is kept in this browser.
  const rail = kept('side') === '1', sideLabel = rail ? t('Show the side panel') : t('Hide the side panel');
  // Another server asks for access: it waits until an administrator decides.
  const asks = state.overview?.link_requests, badge = () => asks > 0 && h('b', { class: 'badge', title: t('Requests of other servers: {0}', asks), 'aria-label': t('Requests of other servers: {0}', asks) }, asks);
  const link = ([id, label]) => h('a', { href: '#/' + id, class: page === id && 'on', 'aria-current': page === id && 'page', title: rail && t(label), onclick: e => { if (page === id && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(id); } } }, icon(id), h('span', null, t(label)), id === 'settings' && badge());
  const user = state.user, name = user.display_name || user.username;
  const account = () => [{ head: name }, { label: t('Password and two-step sign-in'), icon: 'key', run: () => go('settings', 'account') }, { label: t('Language, date and time'), icon: 'globe', run: () => go('settings', 'display') }, { label: t('Your sessions'), icon: 'sessions', run: () => { keep('allsessions', '0'); go('sessions'); } }, '-', { label: t('Sign out'), icon: 'out', run: signOut }];
  const me = h('button', { class: 'me', type: 'button', 'aria-haspopup': 'menu', title: name, onclick: () => menu(me, account()) }, h('span', { class: 'avatar' }, (user.username[0] || '?').toUpperCase()),
    h('span', { class: 'grow' }, h('span', { class: 'trunc' }, name), h('span', { class: 'sub muted trunc' }, user.is_admin ? t('Administrator') : user.email)), h('span', { class: 'me-more' }, icon('more')));
  const inBar = items.filter(([id]) => id !== 'sessions' && id !== 'settings'), rest = items.filter(i => !inBar.includes(i));
  const more = h('button', { type: 'button', class: rest.some(([id]) => id === page) && 'on', 'aria-haspopup': 'menu', onclick: () => menu(more, [rest.map(([id, label]) => ({ label: t(label), icon: id, run: () => go(id) })), state.overview?.client && { label: t('Server details'), icon: 'server', run: serverDetails }, '-', { label: t('Sign out'), icon: 'out', run: signOut }]) }, icon('more'), h('span', null, t('More')), badge());
  return h('div', { class: 'shell' + (rail ? ' rail' : '') },
    h('aside', { class: 'side' },
      h('div', { class: 'side-top' }, brandMark(),
        h('button', { class: 'icon-btn', type: 'button', title: sideLabel, 'aria-label': sideLabel, 'aria-expanded': String(!rail), onclick: () => { keep('side', rail ? '0' : '1'); refresh(); } }, icon('side'))),
      h('button', { class: 'find', type: 'button', title: t('Search all address books'), onclick: focusSearch }, icon('search'), h('span', null, t('Search')), h('kbd', null, '/')),
      h('nav', { class: 'nav', 'aria-label': t('Pages') }, items.map(link)), serverCard(), me),
    main,
    h('nav', { class: 'tabbar', 'aria-label': t('Pages') }, inBar.map(link), more));
}
// Needed only when a device is set up, so it is one line: a click shows the values, the button copies them all.
const serverDetails = () => dialog(t('Server details'), clientSetup(state.overview.client), async () => {}, { save: t('Close'), cancel: false });
function serverCard() {
  const c = state.overview?.client;
  if (!c) return null;
  const open = () => !c.encoded && state.user.is_admin ? go('settings', 'server') : serverDetails();
  return h('div', { class: 'server' },
    h('button', { class: 'server-open', type: 'button', title: t('Server details'), onclick: open }, icon('server'), h('span', { class: 'grow' }, h('span', { class: 'trunc' }, c.id_server || t('Not set yet')), h('span', { class: 'sub trunc' }, t('Server details')))),
    c.encoded && h('button', { class: 'icon-btn', type: 'button', title: t('Copy client configuration'), 'aria-label': t('Copy client configuration'), onclick: () => copy(c.encoded) }, icon('copy')));
}
const brandMark = () => h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }, h('img', { src: '/icon.svg', alt: '' })), h('span', { class: 'brand-name trunc' }, 'RustDesk API Lite'));

// ---------- signing in ----------
async function signOut() { try { await api('POST', '/logout'); } catch { /* already gone */ } state.user = null; refresh(); }
let who = '';
async function afterLogin(user) {
  // Selections and searches belong to the person who made them: for somebody else the page starts anew.
  if (who && who !== user.username) { location.reload(); return; }
  who = user.username;
  state.user = user;
  state.overview = null;
  if (!user.must_change_password) { try { state.overview = await api('GET', '/overview'); } catch { /* shown without it */ } }
  refresh();
}
// The account of the first start can do nothing until it has a password of its own.
function passwordGate() {
  const err = h('div', { class: 'err', role: 'alert' });
  const out = h('button', { class: 'btn', type: 'button', onclick: signOut }, t('Sign out'));
  out.style.marginTop = '8px';
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    try {
      await api('POST', '/me/password', { current: f.get('current'), new: f.get('new') });
      afterLogin({ ...state.user, must_change_password: false, has_password: true });
    } catch (ex) { err.textContent = ex.message; }
  } },
    brandMark(),
    h('p', { class: 'muted', style: 'margin:0 0 14px' }, t('This account still has the password it was created with. Choose your own to continue.')),
    accountHint(state.user.username),
    field(t('Current password'), h('input', { type: 'password', name: 'current', autocomplete: 'current-password', required: true, autofocus: true })),
    field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true }), t('At least 8 characters.')),
    err, h('button', { class: 'btn primary', type: 'submit' }, t('Change password')), out);
  return h('div', { class: 'login' }, form);
}
// The page behind an invite link: the person chooses a password of their own,
// or links their sign-in provider. The link's secret stays in the address
// fragment and travels only in request bodies.
async function inviteView(token) {
  const leave = () => { history.replaceState(null, '', '#/'); refresh(); };
  let info;
  try { info = await api('POST', '/invite/check', { token }); } catch (ex) {
    const home = h('button', { class: 'btn', type: 'button', onclick: leave }, t('Go to the sign-in page'));
    return h('div', { class: 'login' }, h('form', null, brandMark(), h('div', { class: 'err', role: 'alert', style: 'margin-bottom:14px' }, ex.message), home));
  }
  const err = h('div', { class: 'err', role: 'alert' });
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    if (f.get('new') !== f.get('again')) { err.textContent = t('The two passwords differ.'); return; }
    try {
      const r = await api('POST', '/invite/accept', { token, password: f.get('new') });
      history.replaceState(null, '', '#/'); // the link is used up; it should not stay in the address bar
      if (r.user) return afterLogin(r.user);
      state.user = null; toast(t('Password saved. Sign in with it.')); refresh();
    } catch (ex) { err.textContent = ex.message; }
  } },
    brandMark(),
    h('p', { class: 'muted', style: 'margin:0 0 14px' }, t('Choose a password for the account {0}.', info.username)),
    accountHint(info.username),
    field(t('New password'), h('input', { type: 'password', name: 'new', autocomplete: 'new-password', minlength: 8, required: true, autofocus: true }), t('At least 8 characters.')),
    field(t('Repeat the password'), h('input', { type: 'password', name: 'again', autocomplete: 'new-password', minlength: 8, required: true })),
    err, h('button', { class: 'btn primary', type: 'submit' }, t('Save and sign in')),
    info.providers.length ? h('div', { class: 'or' }, t('or')) : null,
    info.providers.map(p => h('button', { class: 'btn pbtn', type: 'button', onclick: async () => {
      try { location.href = (await api('POST', '/invite/provider', { token, provider: p })).url; } catch (ex) { err.textContent = ex.message; }
    } }, providerLogo(p), t('Use my {0} account instead', providerLabel(p)))));
  return h('div', { class: 'login' }, form);
}
function loginView() {
  const err = h('div', { class: 'err', role: 'alert' });
  const code = field(t('Code from your authenticator app'), h('input', { type: 'text', name: 'code', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 7 }));
  code.classList.add('hide');
  const form = h('form', { onsubmit: async e => {
    e.preventDefault();
    const f = new FormData(form);
    try { afterLogin((await api('POST', '/login', { username: f.get('username'), password: f.get('password'), code: f.get('code') || '' })).user); } catch (ex) {
      err.textContent = ex.message;
      if (ex.data?.totp) { code.classList.remove('hide'); code.querySelector('input').focus(); }
    }
  } },
    brandMark(),
    field(t('Username'), h('input', { type: 'text', name: 'username', autocomplete: 'username', required: true, autofocus: true })),
    field(t('Password'), h('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true })),
    code, err, h('button', { class: 'btn primary', type: 'submit' }, t('Sign in')),
    state.providers.length ? h('div', { class: 'or' }, t('or')) : null,
    state.providers.map(p => h('a', { class: 'btn pbtn', href: '/oidc/login?provider=' + encodeURIComponent(p) }, providerLogo(p), t('Continue with {0}', providerLabel(p)))));
  return h('div', { class: 'login' }, form);
}


// ---------- start ----------
addEventListener('keydown', e => {
  if (!state.user || document.querySelector('dialog[open]')) return;
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
  if ((e.key === '/' && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) { e.preventDefault(); focusSearch(); }
});
// Whatever a button starts and does not handle itself ends here instead of vanishing.
addEventListener('unhandledrejection', e => { if (e.reason instanceof Error) { toast(e.reason.message); if (e.reason.data) e.preventDefault(); } });
addEventListener('hashchange', () => (state.user || route().view === 'invite') && refresh());
(async () => {
  try {
    const b = await api('GET', '/bootstrap');
    state.providers = b.providers || [];
    state.version = b.version;
    if (b.user) return afterLogin(b.user);
  } catch { /* show the sign-in form */ }
  refresh();
})();
