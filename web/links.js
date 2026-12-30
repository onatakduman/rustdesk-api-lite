// Linked servers: other servers whose devices are read into an address book here, and those that read from here.
import { h, t, icon, ago, when, copy, toast, dialog, confirmBox, field, text, moreButton } from './ui.js';
import { state, api, route, go, refresh, bookName } from './core.js';

const hostOf = url => { try { return new URL(url).host; } catch { return url; } };
const count = n => n === 1 ? t('1 device') : t('{0} devices', n);

// What the server says went wrong, by its code.
const TEXTS = {
  url: () => t('Enter the address of the other server\u2019s console, for example https://rustdesk.example.com.'),
  https: () => t('The address must start with https://.'),
  self: () => t('This is the address of this server. Enter the other one\u2019s.'),
  exists: () => t('This server is on the list already.'),
  unreachable: d => t('The other server cannot be reached.') + (d ? ` (${d})` : ''),
  redirect: d => d ? t('The address leads on to {0}. Link that one instead.', d) : t('The address leads on to another one. Enter the final one.'),
  no_api: () => t('No RustDesk API Lite that can be linked answers at this address. It needs version 0.4 or newer.'),
  closed: () => t('The other server takes no requests. An administrator there can allow them under Settings, Linked servers.'),
  busy: () => t('The other server takes no more requests for now. Try again later.'),
  no_id: () => t('The other server has no ID server in its settings, so its devices could not be reached from here.'),
  no_book: () => t('The address book for these devices was deleted. Choose another one.'),
  answer: d => t('The other server\u2019s answer cannot be used.') + (d ? ` (${d})` : ''),
};
const told = (code, detail) => TEXTS[code]?.(detail) || detail || code;
// Runs a call to the server; its error arrives as a sentence in the reader's language.
const tell = async call => { try { return await call; } catch (ex) { throw ex.data?.code ? new Error(told(ex.data.code, ex.data.detail)) : ex; } };

const codeBox = code => h('div', { class: 'link-code mono', 'aria-label': t('Code') }, code);
// A row of any of the lists; on a phone the buttons move below the text.
const row = (host, chip, about, ...buttons) => h('div', { class: 'link-row' }, h('span', { class: 'kind' }, icon('server')), h('div', { class: 'grow' }, h('b', { class: 'link-name' }, host, chip), about), h('div', { class: 'link-acts' }, buttons));
const sub = text => h('div', { class: 'sub' }, text);
const consoleOf = url => h('a', { class: 'btn small', href: url + '/#/settings/links', target: '_blank', rel: 'noopener noreferrer' }, t('Open its console'));

let timer = 0;
export async function linksPage(panel) {
  const data = await api('GET', '/links'), { links, grants } = data;
  const waiting = grants.filter(g => g.state === 'pending'), readers = grants.filter(g => g.state === 'active');
  if (state.overview) state.overview.link_requests = waiting.length;
  watch(data);
  const add = h('button', { class: 'btn small' + (links.length ? '' : ' primary'), type: 'button', onclick: () => addLink() }, t('Link a server'));
  const allow = h('input', { type: 'checkbox', checked: data.requests, onchange: async () => {
    try { await api('PUT', '/settings', { link_requests: allow.checked }); toast(t('Saved')); } catch (ex) { allow.checked = !allow.checked; toast(ex.message); }
  } });
  return [
    waiting.length > 0 && panel(t('Waiting for your decision'), h('div', { class: 'list' }, waiting.map(request))),
    panel(t('Devices from other servers'), links.length ? h('div', { class: 'list' }, links.map(linkRow))
      : h('div', { class: 'pad' }, h('p', { class: 'muted' }, t('Link another RustDesk API Lite and its devices appear in an address book here, new ones included. An administrator over there has to approve it once.'))), add),
    panel(t('Servers that read from here'), [
      readers.length ? h('div', { class: 'list' }, readers.map(reader)) : h('div', { class: 'pad' }, h('p', { class: 'muted' }, t('No other server sees the devices of this one.'))),
      h('div', { class: 'pad link-allow' }, h('label', { class: 'check' }, allow, t('Other servers may ask for access')), h('p', { class: 'muted hint' }, t('A request shows nothing by itself: an administrator here decides on each one.')))]),
  ];
}

// While the page is open it looks for changes, so an approval on the other side shows up by itself.
function watch(data) {
  const shape = d => JSON.stringify([d.links.map(l => ({ ...l, checked_at: !!l.checked_at })), d.grants.map(g => [g.id, g.state, !!g.last_used_at]), d.requests]), was = shape(data);
  clearTimeout(timer);
  const look = async () => {
    const at = route();
    if (!state.user || at.view !== 'settings' || at.arg !== 'links') return;
    if (!document.hidden && !document.querySelector('dialog[open], .menu')) {
      try { if (shape(await api('GET', '/links')) !== was) { refresh(); return; } } catch { /* the next look tells */ }
    }
    timer = setTimeout(look, 4000);
  };
  timer = setTimeout(look, 4000);
}

// ---------- this server reads ----------
function linkRow(l) {
  const host = hostOf(l.url), path = '/links/' + l.id;
  const sync = async () => {
    const r = await tell(api('POST', path + '/sync'));
    toast(r.state !== 'active' ? t('Not approved yet') : r.added > 0 ? t('{0} added to {1}', count(r.added), l.book_name) : t('Everything is up to date'));
    refresh();
  };
  const ask = async () => { const r = await tell(api('POST', path + '/ask')); await asked(l.url, r.code); refresh(); };
  const unlink = async () => {
    if (!await confirmBox(t('Stop reading the devices of {0}? The entries in the address book stay.', host), t('Unlink'))) return;
    await api('DELETE', path);
    refresh();
  };
  const chip = {
    pending: () => h('span', { class: 'chip' }, t('Waiting for approval')), active: () => l.error ? h('span', { class: 'chip bad' }, t('Cannot read')) : h('span', { class: 'chip blue' }, t('Linked')),
    refused: () => h('span', { class: 'chip bad' }, t('Refused')), ended: () => h('span', { class: 'chip bad' }, t('Ended over there')), expired: () => h('span', { class: 'chip bad' }, t('No decision')),
  }[l.state]?.();
  const about = {
    pending: () => t('Approve it there under Settings, Linked servers. The code is {0}.', l.code),
    active: () => l.checked_at ? t('{0}, in the address book {1}. Last read {2}.', count(l.devices), l.book_name, ago(l.checked_at)) : t('Reading for the first time…'),
    refused: () => t('An administrator there refused the request.'),
    ended: () => t('The other server ended the access. The entries here stay, but no new ones arrive.'),
    expired: () => t('Nobody there decided within seven days.'),
  }[l.state]?.();
  const over = l.state !== 'active' && l.state !== 'pending';
  const open = () => go('books', l.book);
  return row(host, chip, [sub(about), l.error && !over && h('div', { class: 'sub err', role: 'status' }, told(l.error, l.detail))],
    over ? h('button', { class: 'btn small', type: 'button', onclick: ask }, t('Ask again')) : l.error === 'no_book' ? h('button', { class: 'btn small', type: 'button', onclick: () => moveLink(l) }, t('Choose an address book'))
      : l.state === 'pending' ? consoleOf(l.url) : h('button', { class: 'btn small', type: 'button', onclick: open }, t('Show the devices')),
    moreButton(host, () => [!over && { label: t('Read now'), icon: 'update', run: sync }, l.book && { label: t('Open the address book'), icon: 'books', run: open }, { label: t('Use another address book') + '…', icon: 'move', run: () => moveLink(l) },
      l.state === 'pending' && { label: t('Copy the code'), icon: 'copy', run: () => copy(l.code) }, l.state === 'pending' && { label: t('Send a new request'), icon: 'go', run: ask },
      { label: t('Open its console'), icon: 'globe', run: () => window.open(l.url + '/#/settings/links', '_blank', 'noopener,noreferrer') }, '-', { label: t('Unlink'), icon: 'trash', danger: true, run: unlink }]));
}

// A choice of address books the devices can go into; with `fresh` also a new one, named on the spot.
async function bookChoice(cur, fresh) {
  const books = (await api('GET', '/address-books')).address_books.filter(b => b.rule >= 2);
  const name = text('name', '', { spellcheck: 'false' }), named = field(t('Name of the new address book'), name);
  const pick = h('select', { name: 'book', onchange: () => named.classList.toggle('hide', !!pick.value) }, fresh && h('option', { value: '' }, t('New address book')),
    books.map(b => h('option', { value: b.guid, selected: b.guid === cur }, bookName(b) + (b.owner_id !== state.user.id && !b.personal ? ` (${b.owner})` : ''))));
  return { name, fields: [field(t('Address book for the devices'), pick, t('Everyone who can open it sees the devices. What it already holds is left as it is.')), fresh && named] };
}
async function addLink() {
  const book = await bookChoice('', true);
  const url = text('url', '', { required: true, autofocus: true, placeholder: 'rustdesk.example.com', spellcheck: 'false', autocapitalize: 'none', inputmode: 'url',
    oninput: () => { book.name.placeholder = hostOf(/:\/\//.test(url.value) ? url.value.trim() : 'https://' + url.value.trim()); } });
  let sent;
  await dialog(t('Link a server'), [field(t('Address of the other server\u2019s console'), url), book.fields,
    h('p', { class: 'hint-box' }, t('This sends a request. Nothing is read until an administrator of the other server approves it.'))],
  async f => { sent = await tell(api('POST', '/links', { url: f.get('url'), book: f.get('book'), name: f.get('name').trim() })); }, { save: t('Send the request') });
  if (!sent) return;
  const now = (await api('GET', '/links')).links.find(l => l.id === sent.id);
  refresh();
  await asked(now?.url || '', sent.code);
}
const asked = (url, code) => dialog(t('The request was sent'), [
  h('p', null, t('Approve it on {0}, under Settings, Linked servers. The request there shows this code:', hostOf(url))), codeBox(code), h('p', { class: 'muted' }, t('After that the devices arrive here within a minute, and so does every new one.')), url && h('div', { class: 'row' }, consoleOf(url))],
async () => {}, { save: t('Close'), cancel: false });
async function moveLink(l) {
  const book = await bookChoice(l.book, false);
  const ok = await dialog(t('Address book for {0}', hostOf(l.url)), [book.fields, h('p', { class: 'muted' }, t('The entries in the address book used so far stay there.'))], f => api('PATCH', '/links/' + l.id, { book: f.get('book') }));
  if (ok) refresh();
}

// ---------- others read from here ----------
function request(g) {
  const host = hostOf(g.url);
  const decide = async approve => { await api('POST', '/link-grants/' + g.id, { approve }); toast(approve ? t('{0} may read the devices now', host) : t('Request refused')); refresh(); };
  const look = async () => {
    const ok = await dialog(t('Let {0} read the devices?', host), [h('p', null, t('Its console must show the same code. If it shows another one, or you did not expect this request, refuse it.')), codeBox(g.code),
      h('p', null, t('It will see the ID, name, user name and operating system of every device here, new ones included, and the address and key of the ID server. It gets no passwords and can change nothing.')),
      h('p', { class: 'muted' }, t('Asked from the address {0}, {1}.', g.ip, when(g.requested_at)))], async () => {}, { save: t('Approve') });
    if (ok) await decide(true);
  };
  return row(host, null, sub(t('wants to read the devices of this server. Code {0}, {1}.', g.code, ago(g.requested_at))),
    h('button', { class: 'btn small', type: 'button', onclick: () => decide(false) }, t('Refuse')), h('button', { class: 'btn small primary', type: 'button', onclick: look }, t('Approve') + '…'));
}
function reader(g) {
  const host = hostOf(g.url);
  const end = async () => {
    if (!await confirmBox(t('End the access of {0}? It keeps the entries it already has but learns nothing new.', host), t('End access'))) return;
    await api('DELETE', '/link-grants/' + g.id);
    refresh();
  };
  return row(host, null, sub(t('Approved by {0}, {1}. Last read: {2}.', g.decided_by, when(g.decided_at), ago(g.last_used_at))), h('button', { class: 'btn small', type: 'button', onclick: end }, t('End access')));
}
