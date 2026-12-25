import {icon, wordmark, crest, lesson, bestLoop} from './art.js';
import license from './OFL.txt?raw';

export const modes = [
  {id:'hook', label:'First tide', duration:'1:15'},
  {id:'slice', label:'Basin run', duration:'3:00'},
  {id:'vigil', label:'Long vigil', duration:'6:00'},
];
export const number = n => Math.floor(Number(n) || 0).toLocaleString('en-US');
export function clock(s) {
  s = Math.max(0, Math.ceil(s || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[c]);
export const key = label => `<kbd>${esc(label)}</kbd>`;
export const iconButton = (action, symbol, label, attrs='') =>
  `<button type="button" class="icon-btn" data-action="${action}" aria-label="${esc(label)}" title="${esc(label)}" ${attrs}>${icon(symbol)}</button>`;
const enter = `<kbd class="enter">Enter ${icon('enter')}</kbd>`;
const primary = (action, label, symbol='play', attrs='') =>
  `<button type="button" class="cta" data-action="${action}" data-primary ${attrs}>${icon(symbol)}<span>${label}</span>${enter}</button>`;
const secondary = (action, label, symbol='back', attrs='') =>
  `<button type="button" class="alt" data-action="${action}" ${attrs}>${icon(symbol)}<span>${label}</span></button>`;
const linkButton = (action, label, symbol) =>
  `<button type="button" class="text-btn" data-action="${action}">${icon(symbol)}${label}</button>`;
const back = (action='back', label='Back') =>
  `<button class="text-btn back" data-action="${action}">${icon('back')}${label} ${key('Esc')}</button>`;
const menuControls = () =>
  `<div class="view-controls">${linkButton('help','How to play','help')}${linkButton('settings','Settings','settings')}</div>`;
const heading = (kicker, title) =>
  `<header class="page-heading"><div class="kicker">${kicker}</div><h1>${title}</h1></header>`;
const wrapper = (content, type='') =>
  `<div class="sheet-wrap"><section class="sheet ${type}">${content}</section></div>`;

export function modeLabel(mode) {
  const item = modes.find(m => m.id === mode) || modes[1];
  return `<strong>${item.label}</strong><span class="duration">${item.duration}</span>`;
}
function modeControl(mode) {
  return `<div class="mode" role="group" aria-label="Run length">
    ${iconButton('prev-mode','left','Previous run length (left arrow)')}
    <span class="mode-label" aria-live="polite">${modeLabel(mode)}</span>
    ${iconButton('next-mode','right','Next run length (right arrow)')}
  </div>`;
}

export function menu(view, mode) {
  return `<section class="title-page">
    <div class="bearing">${crest}<span>Bellwater Basin</span></div>
    <div class="title-block">
      <h1>${wordmark}</h1>
      <p class="tagline">Circle the rays. Cross your wake.</p>
      <div class="title-actions">
        ${modeControl(mode)}
        ${primary('start','Play solo')}
        ${secondary('rooms','Private room <small>2–4</small>', 'crew')}
      </div>
    </div>
    <nav class="toolbar" aria-label="Game options">
      ${linkButton('help','How to play','help')}
      ${iconButton('settings','settings','Settings')}
      ${iconButton('change-setting',view.settings.sound?'sound':'mute',view.settings.sound?'Mute sound (M)':'Enable sound (M)','data-key="sound"')}
    </nav>
    <div class="key-guide">
      <span>${key('A')}${key('D')} Carve</span>
      <span>${key('W')}${key('S')} Speed</span>
      <span>${key('Space')} Dash</span>
    </div>
    <div class="high-score" hidden></div>
  </section>`;
}

function settings(v) {
  const toggle = (name,keyName) =>
    `<button type="button" class="pref" data-action="change-setting" data-key="${keyName}" role="switch" aria-checked="${Boolean(v.settings[keyName])}">
       ${name}<span class="toggle" aria-hidden="true">${v.settings[keyName]?'On':'Off'}<i></i></span></button>`;
  return wrapper(`
    ${heading('Afterwake','Settings')}
    <div class="prefs">
      ${toggle('Sound','sound')}
      ${toggle('Music','music')}
      ${toggle('Reduce motion','reducedMotion')}
      ${toggle('High contrast','highContrast')}
      <button type="button" class="pref" data-key="quality" data-action="change-setting">
        Graphics <span class="quality">${icon('left')}${esc(v.settings.quality)}${icon('right')}</span>
      </button>
      ${document.fullscreenEnabled ? `<button class="pref" data-action="fullscreen">${v.fullscreen?'Exit full screen':'Full screen'}${icon(v.fullscreen?'shrink':'expand')}</button>` : ''}
    </div>
    <div class="sheet-footer">${back()}<span class="engine">${esc(v.renderer)}</span></div>
    <details class="license"><summary>Typeface credits</summary><pre>${esc(license)}</pre></details>
  `, 'settings');
}

function help() {
  return wrapper(`
    ${heading('Field guide','How to play')}
    <div class="lesson-row">
      ${lesson}
      <p>Hold a turn to circle the glass rays. <b>Cross your own glowing trail</b> before it fades in four seconds to shatter everything inside.</p>
    </div>
    <dl class="key-table">
      <div><dt>${key('A')}${key('D')} or ${key('←')}${key('→')}</dt><dd>Carve left or right</dd></div>
      <div><dt>${key('W')}${key('S')} or ${key('↑')}${key('↓')}</dt><dd>Go wide or turn tight</dd></div>
      <div><dt>${key('Space')}</dt><dd>Dash through danger</dd></div>
      <div><dt>${key('1')}${key('2')}</dt><dd>Pick an upgrade</dd></div>
      <div><dt>${key('Esc')}${key('R')}${key('M')}</dt><dd>Menu, solo retry, mute</dd></div>
    </dl>
    <div class="tips">
      <p><b>Chorus.</b> Catch three at once to reach beyond the loop.</p>
      <p><b>Stitch.</b> Cross a friend's wake twice to share a loop.</p>
      <p><b>Bellkeeper.</b> Loop the center of the glowing ring three times, in five passes.</p>
    </div>
    ${back()}
  `, 'help');
}

function paused(v) {
  const online = v.isOnline || v.room;
  return wrapper(`
    ${heading(online ? 'Private room · Live' : 'Bellwater Basin',online ? 'Run menu' : 'Paused')}
    <p class="subtitle">${online?'Your crew is still on the water. The run continues.':`${clock(v.run?.duration-v.run?.time)} left · ${number(v.run?.score)} points`}</p>
    ${primary('resume','Resume','play',!online&&!v.graphicsAvailable?'disabled':'')}
    ${online ? secondary('leave-room','Leave room','back') : secondary('retry','Restart run','retry')}
    ${menuControls()}
    ${online?'':linkButton('menu','End run & return to title','back')}
  `,'narrow');
}

function results(v) {
  const {run:r} = v, stats = r.stats || {};
  const online = v.isOnline || v.room;
  const won = r.status === 'won';
  const [title, reason] = ({
    hull:['Hull broken','Dash through a strike or carve away before it lands.'],
    empty:['No rays caught','Hold a full turn around the rays. Catch at least one to clear First tide.'],
    bells:['The bell faded',`${r.boss?.hits || 0} of 3 bells. Lead the ring and loop its center.`],
    survived:['Tide survived','Ready to face the Bellkeeper? Try a Basin run.'],
    cleared:['Basin alight','Three bells. The drowned streets shine again.'],
  })[r.reason] || (won ? ['Basin alight','The water is calm again.'] : ['Run ended','Catch the next tide.']);
  return wrapper(`
    ${heading(`${online?'Crew':'Solo'} · ${clock(Math.floor(r.time))} on the water`, title)}
    <p class="subtitle">${reason}</p>
    <div class="result-grid">
      <div><span class="kicker">${online?'Team score':'Score'}</span><strong class="score-total">${number(r.score)}</strong>
      ${v.best>0?`<span>Best ${number(v.best)}</span>`:''}</div>
      <div class="loop-result">${bestLoop(stats.bestPolygon)}<div>Best loop <b>${number(stats.best)} caught</b></div></div>
    </div>
    <div class="counts"><span><b>${number(stats.shattered)}</b> rays</span><span><b>${number(stats.choruses)}</b> chorus${stats.choruses===1?'':'es'}</span>
      <span>${online?`<b>${number(stats.stitches)}</b> stitches`:`<b>${number(stats.seals)}</b> loops`}</span></div>
    ${online&&v.room?.phase==='lobby'?'<p class="waiting" role="status">Your crew is waiting in the lobby. Take your time.</p>':''}
    ${online&&!v.room?'<p class="waiting" role="status">Room closed. Keep reading your score before leaving.</p>':''}
    ${online?'<p class="network-message" role="status"></p>':''}
    ${primary('retry',online?(v.room?'Ready again':'Find a room'):'Play again','retry')}
    ${online?secondary('leave-room',v.room?'Leave room':'Dismiss','back'):secondary('start','New tide','tide')}
    ${back('menu','Title screen')}
  `,'results');
}

function roomSeats(room) {
  return (room.seats || []).map(seat => {
    const local = seat.id === room.seatId;
    const state = !seat.connected ? 'Offline' : seat.ready ? 'Ready' : 'Not ready';
    return `<li><span><b>Rider ${Number(seat.id)+1}</b>${local?' · You':''}${seat.host?' · Host':''}</span>
      <span class="seat-state ${seat.ready&&seat.connected?'lit':''}">${state}</span>
      ${room.isHost && !local ? iconButton('kick','close',`Remove rider ${Number(seat.id)+1}`,`data-seat="${Number(seat.id)}"`):''}</li>`;
  }).join('');
}

function rooms(v,mode) {
  const room = v.room;
  if (!room) {
    const available = v.networkAvailable;
    return wrapper(`
      ${heading('2–4 riders','Private room')}
      ${available == null ? '<p class="subtitle" role="status">Checking the room server…</p>' : !available ?
        `<p class="subtitle" role="status">Private rooms need the Afterwake server. Solo is ready to play here.</p>${v.roomProbeable?primary('probe-rooms','Try again','retry')+secondary('start','Play solo','play'):primary('start','Play solo')}` :
        `<p class="subtitle">Create a room to get a private link, or paste an invite to join a friend.</p>
        ${primary('host','Create room','plus')}
        <form class="join-form">
          <label for="join-invite">Private invite</label>
          <div class="input-row"><input id="join-invite" name="invite" type="text" autocomplete="off" autocapitalize="none" spellcheck="false" required maxlength="2048" placeholder="Paste invite link" value="${esc(v.inviteToken)}">
          <button type="submit" class="mini" data-action="join">Join</button></div>
        </form>
        `}
      <p class="network-message" role="status"></p>
      ${back('menu','Title screen')}
    `, 'room');
  }
  return wrapper(`
    ${heading('2–4 riders', 'Your crew')}
    <ul class="seats">${roomSeats(room)}</ul>
    ${room.isHost? `
      ${room.invite ? `<label for="host-invite">Private invite</label>
      <div class="input-row"><input id="host-invite" readonly value="${esc(room.invite)}">
      <button class="mini" data-action="share">${icon('copy')} Copy</button></div>` : ''}
      <div class="view-controls">
        ${linkButton('lock',room.locked?'Unlock room':'Lock room',room.locked?'check':'crew')}
        ${room.locked?'':linkButton('rotate','New invite','retry')}
      </div>
      ${modeControl(mode)}` : ''}
    <p class="network-message" role="status"></p>
    ${!room.ready ? primary('ready','Ready up','check') :
      `${room.isHost ? primary('start-room','Start run','play',room.canStart?'':'disabled'):''}
       ${secondary('ready','Not ready','close')}`}
    ${room.ready && !room.canStart ? '<p class="waiting">Waiting for the crew. At least two riders must be ready.</p>':''}
    ${back('leave-room','Leave room')}
  `, 'room lobby');
}

export function page(v, mode) {
  switch (v.screen) {
    case 'menu': return menu(v, mode);
    case 'help': return help();
    case 'settings': return settings(v);
    case 'pause': return paused(v);
    case 'results': return results(v);
    case 'rooms': return rooms(v,mode);
    default: return '';
  }
}
