// Sessions (signed-in apps, browsers and API tokens) and the server's logs.
import { h, t, icon, copy, toast, ago, when, span, fmtId, saveCSV, dialog, confirmBox, field, text } from './ui.js';
import { sidePane } from './list.js';
import { state, api, route, go, refresh, kept, keep, connectMenu, listState, listPage, each } from './core.js';
import { showDevices } from './devices.js';

// ---------- sessions ----------
const ses = { ...listState('ses-sort', '-used'), kind: 'all' };
const KINDS = [['all', 'All', 'sessions'], ['client', 'RustDesk apps', 'devices'], ['console', 'Browsers', 'globe'], ['api', 'API tokens', 'key']];
export async function sessionsView(main) {
  const everyone = state.user.is_admin && kept('allsessions') === '1';
  const { sessions, current } = await api('GET', '/sessions' + (everyone ? '?all=1' : ''));
  const name = s => s.kind === 'api' ? s.name : s.kind === 'console' ? t('Web console') : (s.device_name || t('RustDesk app'));
  const kind = s => t({ api: 'API token', console: 'Browser', client: 'RustDesk app' }[s.kind]);
  const end = async list => {
    const own = list.some(s => s.id === current), tokens = list.every(s => s.kind === 'api');
    const ask = own ? t('This signs you out of this browser as well. Continue?') : tokens ? t('Revoke {0}? Scripts that use it stop working.', list.length === 1 ? name(list[0]) : t('{0} tokens', list.length)) : list.length > 1 ? t('End {0} sign-ins?', list.length) : '';
    if (ask && !await confirmBox(ask, tokens ? t('Revoke') : t('Sign out'))) return;
    // The own session goes last: without it nothing else could be ended.
    await each([...list].sort((a, b) => (a.id === current) - (b.id === current)), s => api('DELETE', '/sessions/' + s.id));
    ses.sel.clear();
    if (own) state.user = null; else toast(tokens ? t('Revoked') : t('Signed out'));
    refresh();
  };
  const endItem = list => ({ label: list.every(s => s.kind === 'api') ? t('Revoke') : t('Sign out'), icon: 'out', danger: true, run: () => end(list) });
  const newToken = async () => {
    let token;
    if (!await dialog(t('New API token'), [h('p', { class: 'muted' }, t('For scripts and for rustdesk --assign. The token is shown once.')), h('br'), field(t('Name'), text('name', '', { required: true, autofocus: true }))],
      async f => { token = (await api('POST', '/tokens', { name: f.get('name') })).token; }, { save: t('Create') })) return;
    await dialog(t('New API token'), [h('p', { class: 'muted' }, t('Copy the token now. It cannot be shown again.')), h('br'),
      h('div', { class: 'copybox' }, h('span', { class: 'mono grow wrap' }, token), h('button', { class: 'btn small', type: 'button', onclick: () => copy(token) }, t('Copy')))], async () => {}, { save: t('Done'), cancel: false });
    refresh();
  };
  const show = v => () => { keep('allsessions', v); refresh(); };
  const side = sidePane([
    { title: t('Show'), items: KINDS.map(([k, label, ico]) => ({ label: t(label), icon: ico, count: k === 'all' ? sessions.length : sessions.filter(s => s.kind === k).length, on: ses.kind === k, run: () => { ses.kind = k; refresh(); } })) },
  ]);
  const page = listPage(main, {
    title: t('Sessions'), st: ses, rows: sessions, key: s => s.id, name, side, tips: [t('Right click or the bar below ends the selected sign-ins.'), t('Ctrl or Cmd and Shift select several rows.')],
    cols: [
      { id: 'name', label: t('Name'), value: name, cell: s => h('div', { class: 'nm' }, h('span', { class: 'kind' }, icon(KINDS.find(k => k[0] === s.kind)?.[2] || 'sessions')), h('div', { class: 'grow' }, h('div', { class: 'row' }, h('span', { class: 'trunc name' }, name(s)), s.id === current && h('span', { class: 'chip blue' }, t('This browser'))),
        h('div', { class: 'sub trunc narrow-only' }, [everyone && s.username, s.ip, ago(s.last_used_at)].filter(Boolean).join(', ')))) },
      everyone && { id: 'user', label: t('User'), width: '120px', prio: 4, value: s => s.username, cell: s => h('div', { class: 'trunc' }, s.username) },
      { id: 'kind', label: t('Kind'), width: '164px', prio: 2, value: kind, cell: kind },
      { id: 'device', label: t('ID'), width: '118px', prio: 1, value: s => s.device_id, cell: s => fmtId(s.device_id) },
      { id: 'os', label: t('Operating system'), width: '180px', prio: 0, value: s => s.kind === 'client' ? s.device_os : '', cell: s => s.kind === 'client' && h('div', { class: 'trunc', title: s.device_os }, s.device_os) },
      { id: 'ip', label: t('IP address'), width: '132px', prio: 3, value: s => s.ip, cell: s => h('span', { class: 'mono trunc' }, s.ip) },
      { id: 'used', label: t('Last used'), width: '124px', prio: 4, first: -1, value: s => s.last_used_at, cell: s => h('span', { title: when(s.last_used_at) }, ago(s.last_used_at)) },
    ],
    values: s => [name(s), s.username, s.device_id, s.device_os, s.ip, kind(s)], passes: s => ses.kind === 'all' || s.kind === ses.kind,
    counts: list => list.length === 1 ? t('1 sign-in') : t('{0} sign-ins', list.length), empty: [t('Nobody is signed in')], search: { label: t('Search sessions') },
    menu: (list, details) => [details, list.length === 1 && list[0].device_id && { label: t('Copy ID'), icon: 'copy', run: () => copy(list[0].device_id) }, list.length === 1 && list[0].device_id && { label: t('Show the device'), icon: 'devices', run: () => showDevices(list[0].device_id) }, '-', endItem(list)],
    bar: list => [endItem(list)], remove: end,
    details: s => ({ art: h('span', { class: 'kind big' }, icon(KINDS.find(k => k[0] === s.kind)?.[2] || 'sessions')), title: name(s), sub: kind(s), chips: s.id === current && h('span', { class: 'chip blue' }, t('This browser')),
      rows: [[t('User'), s.username], [t('ID'), fmtId(s.device_id), s.device_id], [t('Operating system'), s.device_os], [t('IP address'), s.ip, true], [t('Signed in'), when(s.created_at)], [t('Last used'), when(s.last_used_at)], [t('Valid until'), s.expires_at > 0 && when(s.expires_at)]] }),
    tools: h('button', { class: 'btn', type: 'button', onclick: newToken }, t('New API token')),
    filters: state.user.is_admin && h('select', { 'aria-label': t('Whose'), onchange: e => show(e.target.value)() }, h('option', { value: '0', selected: !everyone }, t('Mine')), h('option', { value: '1', selected: everyone }, t('Everyone'))),
  });
  return page.attached;
}

// ---------- logs ----------
const log = { ...listState('log-sort', ''), offset: 0, kind: '' };
export const showLogs = (kind, q) => { log.kind = kind; log.q = q; log.offset = 0; log.sel.clear(); go('logs', kind); };
const LOGS = [['connections', 'Connections', 'go'], ['files', 'File transfers', 'file'], ['logins', 'Sign-ins', 'key'], ['alarms', 'Alarms', 'stop'], ['changes', 'Changes', 'edit']];
const CHANGES = { 'user.create': 'Account created', 'user.update': 'Account changed', 'user.delete': 'Account deleted', 'user.password': 'Password set', 'user.invite': 'Invite link made',
  'user.invite.withdraw': 'Invite link withdrawn', 'user.invite.used': 'Invite link used', 'user.totp': 'Two-step sign-in changed', 'user.provider': 'Sign-in provider linked or unlinked',
  'group.save': 'Group saved', 'group.delete': 'Group deleted', 'book.create': 'Address book created', 'book.update': 'Address book changed', 'book.delete': 'Address book deleted',
  'book.shares': 'Sharing changed', 'device.update': 'Device changed', 'device.forget': 'Device forgotten', 'device.disconnect': 'Session on a device ended', 'session.end': 'Sign-in ended',
  'token.create': 'API token created', 'settings.update': 'Settings changed', 'provider.save': 'Sign-in provider saved', 'provider.delete': 'Sign-in provider deleted',
  'server.command': 'Server command run', 'server.update': 'Update started', 'mail.test': 'Test e-mail sent',
  'link.ask': 'Asked another server for access', 'link.update': 'Address book of a linked server changed', 'link.delete': 'Linked server removed', 'link.sync': 'Devices added from a linked server',
  'link.refused': 'Another server refused the access', 'link.ended': 'Another server ended the access', 'link.expired': 'No decision from another server',
  'link.request': 'Another server asked for access', 'link.approve': 'Access of another server approved', 'link.refuse': 'Access of another server refused', 'link.end': 'Access of another server ended', 'link.left': 'Another server gave up its access' };
const ALARMS = { 0: 'Blocked by the address whitelist', 1: 'More than 30 failed attempts', 2: 'Six failed attempts within a minute', 6: 'Repeated attempts from one IPv6 range',
  7: 'Terminal sign-in attempts throttled', 8: 'Too many terminal sign-ins at once', 9: 'Session went beyond its permission', 10: 'Blocked by the ID whitelist' };
const TYPES = ['Remote desktop', 'File transfer', 'TCP tunnel', 'View camera', 'Terminal'];

export async function logsView(main) {
  const size = 100, admin = state.user.is_admin, { arg } = route();
  const kind = admin && LOGS.some(l => l[0] === arg) ? arg : admin ? 'connections' : 'logins';
  if (log.kind !== kind) { log.kind = kind; log.offset = 0; log.q = ''; log.sort.by = ''; log.sel.clear(); }
  const query = (limit, offset) => `/logs/${kind}?limit=${limit}&offset=${offset}&q=${encodeURIComponent(log.q.trim())}`;
  const { rows, total } = await api('GET', query(size, log.offset));
  const parse = raw => { try { return JSON.parse(raw) || {}; } catch { return {}; } };
  const person = r => { const i = parse(r.info); return { name: i.name || '', id: i.id || r.peer_id || '', ip: i.ip || '' }; };
  const change = r => CHANGES[r.action] ? t(CHANGES[r.action]) : r.action;
  const alarm = r => ALARMS[r.type] ? t(ALARMS[r.type]) : t('Security event {0}', r.type);
  const type = r => TYPES[r.type] ? t(TYPES[r.type]) : '';
  const way = r => r.direction === 1 ? t('To the device') : t('From the device');
  const lasted = r => r.ended_at ? span(r.ended_at - r.started_at) : Date.now() / 1000 - r.started_at < 86400 ? t('ongoing') : '';
  const app = r => r.kind === 'console' ? t('Web console') : (r.device_name || t('RustDesk app'));
  const line = (a, b) => [h('div', { class: 'trunc', title: a }, a), b && h('div', { class: 'sub trunc' }, b)];
  const two = (label, id) => line(label || fmtId(id) || '?', label && fmtId(id));
  const time = r => r.started_at || r.at;
  const atCol = { id: 'at', label: t('Time'), width: '142px', prio: 4, first: -1, value: time, cell: r => when(time(r)) };
  const deviceCol = { id: 'device', label: t('Device'), width: kind === 'files' && '190px', value: r => r.device || r.device_id, cell: r => [two(r.device, r.device_id), h('div', { class: 'sub narrow-only' }, when(time(r)))] };
  const defs = {
    connections: { empty: 'No connections recorded yet', cols: [deviceCol, { id: 'from', label: t('From'), width: '145px', value: r => r.peer_name || r.peer_id, cell: r => two(r.peer_name, r.peer_id) }, { id: 'type', label: t('Kind'), width: '140px', prio: 1, value: type, cell: type },
      { id: 'ip', label: t('IP address'), width: '128px', prio: 3, value: r => r.ip, cell: r => h('span', { class: 'mono' }, r.ip) }, atCol, { id: 'lasted', label: t('Duration'), width: '84px', prio: 4, first: -1, value: r => r.ended_at ? r.ended_at - r.started_at : '', cell: lasted }, { id: 'note', label: t('Note'), width: '170px', prio: 0, value: r => r.note, cell: r => h('div', { class: 'trunc', title: r.note }, r.note) }] },
    files: { empty: 'No file transfers recorded yet', cols: [deviceCol, { id: 'from', label: t('With'), width: '160px', prio: 1, value: r => person(r).name || r.peer_id, cell: r => two(person(r).name, r.peer_id) }, { id: 'way', label: t('Direction'), width: '130px', prio: 3, value: way, cell: way },
      { id: 'path', label: t('Path'), value: r => r.path, cell: r => h('div', { class: 'mono trunc', title: r.path }, r.path) }, atCol] },
    logins: { empty: 'No sign-ins recorded yet', cols: [{ id: 'user', label: t('User'), value: r => r.username, cell: r => [h('div', { class: 'trunc name' }, r.username), h('div', { class: 'sub narrow-only' }, when(r.at))] }, { id: 'ok', label: t('Result'), width: '118px', value: r => r.ok ? 1 : 0, cell: r => h('span', { class: 'chip ' + (r.ok ? 'blue' : 'bad') }, r.ok ? t('Signed in') : t('Refused')) },
      { id: 'method', label: t('Method'), width: '110px', prio: 1, value: r => r.method, cell: r => r.method }, { id: 'device', label: t('Device'), width: '180px', prio: 2, value: app, cell: r => line(app(r), fmtId(r.device_id)) }, { id: 'ip', label: t('IP address'), width: '132px', prio: 3, value: r => r.ip, cell: r => h('span', { class: 'mono' }, r.ip) }, atCol] },
    alarms: { empty: 'No alarms. Devices report blocked addresses and repeated failed attempts here.', cols: [deviceCol, { id: 'event', label: t('Event'), width: '230px', value: alarm, cell: r => h('div', { class: 'trunc', title: alarm(r) }, alarm(r)) },
      { id: 'from', label: t('From'), width: '150px', prio: 1, value: r => person(r).name, cell: r => two(person(r).name, person(r).id) }, { id: 'ip', label: t('IP address'), width: '132px', prio: 2, value: r => person(r).ip, cell: r => h('span', { class: 'mono' }, person(r).ip) }, atCol] },
    changes: { empty: 'No changes recorded yet', cols: [{ id: 'who', label: t('Who'), width: '130px', value: r => r.actor, cell: r => [h('div', { class: 'trunc name' }, r.actor), h('div', { class: 'sub narrow-only' }, when(r.at))] }, { id: 'what', label: t('What'), width: '190px', value: change, cell: r => h('div', { class: 'trunc', title: change(r) }, change(r)) },
      { id: 'target', label: t('Target'), width: '150px', prio: 3, value: r => r.target, cell: r => h('div', { class: 'trunc', title: r.target }, r.target) }, { id: 'detail', label: t('Details'), prio: 1, value: r => r.detail, cell: r => h('div', { class: 'trunc', title: r.detail }, r.detail) }, atCol] },
  };
  const def = defs[kind];
  const peerOf = r => kind === 'connections' || kind === 'files' ? r.peer_id : kind === 'alarms' ? person(r).id : '';
  const only = q => { log.q = q; log.offset = 0; log.sel.clear(); refresh(); };
  const label = r => [r.device || fmtId(r.device_id) || r.username || r.actor, when(time(r))].filter(Boolean).join(', ');
  const details = r => {
    const p = person(r), files = (parse(r.info).files || []).map(f => f[0]).filter(Boolean);
    return { title: { connections: type(r) || t('Connection'), files: t('File transfer'), logins: r.ok ? t('Signed in') : t('Refused'), alarms: kind === 'alarms' && alarm(r), changes: kind === 'changes' && change(r) }[kind], sub: when(time(r)), rows: [
      [t('Device'), kind === 'logins' ? app(r) : r.device], [t('ID'), fmtId(r.device_id), r.device_id], [t('From'), kind === 'connections' ? r.peer_name : p.name], [t('ID of the other side'), fmtId(peerOf(r)), peerOf(r)], [t('User'), r.username], [t('Who'), r.actor], [t('IP address'), r.ip || p.ip, true], [t('Method'), r.method],
      kind === 'connections' && [t('Ended'), r.ended_at ? when(r.ended_at) : lasted(r)], kind === 'connections' && [t('Duration'), r.ended_at ? lasted(r) : ''], kind === 'files' && [t('Direction'), way(r)], [t('Path'), r.path, true], files.length > 0 && [t('Files'), files.join(', ')], [t('Target'), r.target], [t('Details'), r.detail], [t('Note'), r.note]] };
  };
  // The file holds every row the search finds, up to the 5000 newest.
  const save = async () => {
    const list = [];
    for (let at = 0; at < Math.min(total, 5000); at += 500) list.push(...(await api('GET', query(500, at))).rows);
    const iso = v => v ? new Date(v * 1000).toISOString() : '';
    const cols = { connections: ['started_at', 'ended_at', 'device_id', 'device', 'peer_id', 'peer_name', 'type', 'ip', 'note'], files: ['at', 'device_id', 'device', 'peer_id', 'direction', 'path', 'info'], logins: ['at', 'username', 'ok', 'method', 'kind', 'device_id', 'device_name', 'ip'], alarms: ['at', 'device_id', 'device', 'type', 'info'], changes: ['at', 'actor', 'action', 'target', 'detail', 'ip'] }[kind];
    saveCSV(t('Logs') + '-' + kind, cols, list.map(r => cols.map(c => c === 'at' || c.endsWith('_at') ? iso(r[c]) : c === 'type' ? (kind === 'alarms' ? alarm(r) : type(r)) : c === 'direction' ? way(r) : r[c])));
  };
  const turn = to => () => { log.offset = to; log.sel.clear(); refresh(); };
  const page = listPage(main, {
    title: t(LOGS.find(l => l[0] === kind)[1]), st: log, natural: true, rows, key: r => r.id, name: label, cols: def.cols, tips: [t('Right click shows only one device, or one person.'), t('A click on a heading sorts the rows of this page.')],
    side: sidePane([{ title: t('Logs'), items: LOGS.filter(l => admin || l[0] === 'logins').map(([k, l, ico]) => ({ label: t(l), icon: ico, on: k === kind, count: k === kind ? total : null, run: () => go('logs', k) })) }]),
    values: () => [], counts: () => total === 1 ? t('1 record') : t('{0} records', total), empty: [t(def.empty)],
    search: { label: t('Search the logs'), server: () => { log.offset = 0; log.sel.clear(); refresh(); } },
    menu: (list, item) => { const r = list.length === 1 && list[0], peer = r && peerOf(r); return r ? [item, '-', r.device_id && { label: t('Only this device'), icon: 'search', run: () => only(r.device_id) }, peer && { label: t('Only the other side'), icon: 'search', run: () => only(peer) }, (r.username || r.actor) && { label: t('Only this user'), icon: 'search', run: () => only(r.username || r.actor) },
      (r.ip || person(r).ip) && { label: t('Only this IP address'), icon: 'search', run: () => only(r.ip || person(r).ip) }, '-', r.device_id && { label: t('Show the device'), icon: 'devices', run: () => showDevices(r.device_id) }, r.device_id && connectMenu(r.device_id)[0], '-', r.device_id && { label: t('Copy ID'), icon: 'copy', run: () => copy(r.device_id) }, r.path && { label: t('Copy the path'), icon: 'copy', run: () => copy(r.path) }]
      : [{ label: t('Copy'), icon: 'copy', run: () => copy(list.map(label).join('\n')) }]; },
    bar: list => { const r = list.length === 1 && list[0]; return r ? [r.device_id && { label: t('Only this device'), icon: 'search', run: () => only(r.device_id) }, (r.username || r.actor) && { label: t('Only this user'), icon: 'search', run: () => only(r.username || r.actor) }, r.device_id && { label: t('Show the device'), icon: 'devices', run: () => showDevices(r.device_id) }] : [{ label: t('Copy'), icon: 'copy', run: () => copy(list.map(label).join('\n')) }]; },
    details, tools: h('button', { class: 'btn', type: 'button', disabled: !total, onclick: save }, t('Export')),
    foot: total > size && h('div', { class: 'row pager' }, h('button', { class: 'btn small', type: 'button', disabled: log.offset === 0, onclick: turn(Math.max(0, log.offset - size)) }, t('Newer')),
      h('span', { class: 'muted' }, `${log.offset + 1}\u2013${Math.min(total, log.offset + size)} / ${total}`), h('button', { class: 'btn small', type: 'button', disabled: log.offset + size >= total, onclick: turn(log.offset + size) }, t('Older'))),
  });
  return page.attached;
}
