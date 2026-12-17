import {icon} from './art.js';
import {clock, esc, iconButton, key, number} from './pages.js';

const directions = [
  ['KeyA', icon('left'), 'Carve left'], ['KeyD', icon('right'), 'Carve right'],
  ['KeyS','Tight','Turn tight'], ['KeyW','Wide','Turn wide'], ['Space',icon('dash'),'Dash'],
];
const touchPad = directions.map(([code,label,text]) =>
  `<button type="button" tabindex="-1" data-code="${code}" aria-label="${text}">${label}</button>`).join('');

export const hud = `
  <section class="hud" aria-label="Ride">
    <div class="flight-data">
      <div class="health">
        <div class="hull"><span class="sr" data-field="hull"></span><span class="plates" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="reserve" title="Last Light: one recovery" aria-label="Last Light available" role="img">${icon('star')}</span></div>
        <div class="dash">${icon('dash')}<span class="dash-level"><i></i></span><span data-field="dash"></span></div>
        <div class="protection" data-field="protection"></div>
      </div>
      <div class="timeline"><strong data-field="timer" role="timer"></strong><span data-field="phase"></span></div>
      <div class="points">
        <strong data-field="points"></strong>
        ${iconButton('pause','pause','Run menu (Esc)')}
      </div>
    </div>
    <div class="teammates" data-field="team"></div>
    <div class="pickup" data-field="feedback" role="status"></div>
    <div class="guide" data-field="guide" role="status"></div>
    <div class="touch-pad">${touchPad}</div>
    <div class="pick-zone"></div>
  </section>`;

const names = {echo:'Echo',fork:'Fork',quickfin:'Quickfin',shell:'Shell'};
const explain = {
  echo:'A second pulse catches late arrivals.',
  fork:'Catch 3 to hit up to 3 more nearby.',
  quickfin:'Catch 3 to recharge your dash faster.',
  shell:'Block the next hit to your hull.',
};
function draft(offer, online) {
  return `<section class="upgrade" aria-label="Choose an upgrade">
    <div class="kicker" data-countdown>${online?'Choose before the tide turns':'Time stopped'}</div>
    <h1>Choose an upgrade</h1>
    <div class="cards">${offer.map((item,i) =>
      `<button class="pick" data-action="upgrade" data-id="${esc(item.id)}" ${item.default?'data-primary':''}>
        <span class="pick-head">${icon(item.id)}${key(i+1)}</span>
        <strong>${esc(item.label)}</strong><span>${esc(explain[item.id]||item.description)}</span>
        ${online && item.default ? '<small>Auto-pick</small>':''}
      </button>`).join('')}
    </div></section>`;
}

function feedback(event, playerId) {
  if (!event) return '';
  const e = event;
  if (e.playerId != null && e.playerId !== playerId && !e.stitch &&
      e.type !== 'boss' && e.type !== 'lastLight') return '';
  switch (e.type) {
    case 'boss': return 'Bell struck  +500';
    case 'lastLight': return 'Last Light · Hull restored';
    case 'revive': return 'Back on the water';
    case 'hit': return e.blocked?'Shell saved you':`${e.source === 'needle'?'Needle':'Ray'} hit · −1 hull`;
    case 'upgrade': return `${names[e.upgrade] || 'Upgrade'} equipped`;
    case 'echo': return e.score?`Echo  +${number(e.score)}`:'';
    case 'seal': {
      const caught = (e.count||0)+(e.bonus||0);
      if (!caught) return e.stitch ? 'Stitch' : '';
      const title = e.stitch ? 'Stitch' : e.chorus ? 'Chorus' : 'Shatter';
      return `${title} ×${caught}  +${number(e.score)}`;
    }
    default: return '';
  }
}

function lesson(v,p,touch) {
  if (p?.knocked) return p.respawn>0?`Recovery in ${Math.ceil(p.respawn)}s`:'Waiting for rescue';
  const {boss, stats, enemies} = v.run;
  if (boss) {
    const left = Math.max(0, 3-boss.hits);
    if (boss.hit) return `${left} bell${left===1?'':'s'} left`;
    return boss.active ? `Loop the bell · ${Math.ceil(boss.remaining)}s` :
      boss.phase === 'rest' ? 'Watch for the next bell' : 'Lead the moving ring';
  }
  const team = v.run.players.find(r => r.knocked && r.connected);
  if (team) return `Loop Rider ${team.id+1} to rescue`;
  const warning=enemies?.find(e => e.phase==='warn' && (e.owner == null || e.owner===p.id));
  if (warning) return warning.type==='needle'?'Needle incoming · Leave the lane':'Incoming · Leave the lane';
  if (v.lastEvent?.type==='seal' && v.lastEvent.count===0 && !v.lastEvent.stitch) return 'Keep the rays inside your loop.';
  if (v.guide?.stage==='first') {
    if (!stats?.shattered) return 'Put the rays inside your loop.';
    return stats.seals===1 && v.run.time - (v.run.firstCatch || 0)<5
      ? 'Glide forward. Try the opposite turn.' : '';
  }
  if (touch) {
    if (v.guide?.stage === 'turn') return 'Hold ‹ or › to carve a full circle.';
    if (v.guide?.stage === 'tighten') return 'Hold Tight to turn sharper. Tap » to dash.';
  }
  if (v.isOnline && v.run.time<8) return 'Cross a friend’s wake twice to Stitch.';
  return v.guide?.text || '';
}

export function bindHUD(root) {
  const labels = Object.fromEntries([...root.querySelectorAll('[data-field]')].map(el => [el.dataset.field,el]));
  const set = (name, text) => {
    if (labels[name].textContent !== text) labels[name].textContent=text;
  };
  const plates = root.querySelectorAll('.plates i');
  const reserve = root.querySelector('.reserve'), meter = root.querySelector('.dash-level i');
  const zone = root.querySelector('.pick-zone'), area = root.querySelector('.hud');
  const touch = matchMedia('(pointer: coarse)');
  let lastOffer = '', lastEffect = '';
  return v => {
    const r = v.run, p = r?.players.find(rider => rider.id===v.playerId);
    if (!p) {
      set('guide','Waiting for the crew…');
      return;
    }
    const online = !!(v.room||v.isOnline);
    const count = Math.max(0,p.hull || 0);
    plates.forEach((plate,i) => plate.classList.toggle('full',i<count));
    reserve.hidden=!r.reserve;
    set('hull',`${count} of ${p.maxHull||3} hull`);
    set('points',number(r.score));
    const cd=Math.max(0,p.dashCooldown || 0);
    meter.style.transform=`scaleX(${Math.max(0,1-cd/2.4)})`;
    set('dash',cd>0?`${cd.toFixed(1)}s`:'Dash');
    set('protection',p.shell?'Shell':p.safe>0?`Safe ${Math.ceil(p.safe)}s`:'');
    set('timer',clock(r.duration-r.time));
    set('phase',r.boss?`${r.boss.hits}/3 bells · Pass ${r.boss.pass}/5`:
      r.mode==='hook'?'First tide':r.mode==='vigil'?'Long vigil':'Basin run');
    set('team', online ? r.players.filter(a=>a.id!==p.id).map(a =>
      `R${a.id+1}  ${!a.connected?'Offline':a.knocked?'Down':'▰'.repeat(Math.max(a.hull,0))}`).join('   ') : '');
    const message = feedback(v.lastEvent,p.id);
    set('feedback',message);
    if (message && lastEffect !== v.lastEvent?.id) {
      lastEffect=v.lastEvent?.id;
      labels.feedback.dataset.tone=v.lastEvent.type==='hit'?'danger':'reward';
    }
    set('guide',lesson(v,p,touch.matches));
    const signature = p.offer?.map(item=>item.id).join('|') || '';
    if (signature !== lastOffer) {
      lastOffer=signature;
      area.classList.toggle('is-picking', !!signature);
      zone.innerHTML=signature?draft(p.offer,online):'';
      if (signature) (zone.querySelector('[data-primary]') || zone.querySelector('button'))?.focus({preventScroll:true});
    }
    if (signature && online) {
      const count = Math.max(0,Math.ceil((p.offerUntil || 0)-r.time));
      const timer = zone.querySelector('[data-countdown]');
      const label = `Auto-pick in ${count}s`;
      if (timer.textContent!==label) timer.textContent=label;
    }
  };
}
