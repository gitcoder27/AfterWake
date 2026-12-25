import {hud,bindHUD} from './hud.js';
import {liveNotice,playActive} from '../game-lifecycle.js';
import {page,modes,modeLabel,number} from './pages.js';
import {bindTouchControls} from '../input/touch.js';

const fire = (type,value) => window.dispatchEvent(new CustomEvent('aw:action',{detail:{type,value}}));
const controls = 'button:not(:disabled), input:not(:disabled), summary';
const cycle = (list, current, dir) => list[(Math.max(list.indexOf(current),0)+dir+list.length)%list.length];
const ids = modes.map(m => m.id);

// Keep the live HUD and typed invitations intact between frames and server updates.
function screenKey(v) {
  switch (v.screen) {
    case 'menu': return 'menu:'+v.settings.sound;
    case 'settings': return 'settings:'+JSON.stringify(v.settings)+v.fullscreen;
    case 'rooms': return 'rooms:'+JSON.stringify([v.networkAvailable,v.room?.phase,v.room?.seats,
      v.room?.canStart,v.room?.locked,v.room?.invite,v.room?.ready,v.room?.isHost]);
    case 'pause': return 'pause:'+Boolean(v.isOnline)+':'+v.graphicsAvailable;
    case 'results': return 'results:'+v.run?.seed+':'+v.room?.phase;
    default: return v.screen;
  }
}
function identity(el) {
  return el ? [el.id,el.tagName,el.dataset.action,el.dataset.key,el.dataset.seat,el.dataset.id].join(':') : null;
}
export function createUI(root) {
  let view, mode='slice', signature, updateHUD;
  const controller = new AbortController();
  const listen = (el,type,fn) => el.addEventListener(type,fn,{signal:controller.signal});
  const $ = selector => root.querySelector(selector);
  const touch = bindTouchControls(root,{
    send:(code,down,cancel)=>fire('input',{code,down,cancel}),
    reset:()=>fire('input-reset'),
    enabled:()=>Boolean(view&&playActive(view))&&
      view.run.players.some(p=>p.id===view.playerId&&!p.knocked&&!p.offer?.length)&&!$('.pick'),
    orientation:matchMedia('(orientation: portrait)'),
  });
  const focusables = () => [...root.querySelectorAll(controls)].filter(el => el.getClientRects().length && el.tabIndex>=0);
  function updateRecord() {
    const record=$('.high-score');
    if (!record) return;
    const best=view.bests?.[mode] ?? (mode===view.mode ? view.best : 0);
    record.hidden=!best;
    if (best) record.textContent=`Best  ·  ${number(best)}`;
  }
  function stepMode(dir) {
    mode=cycle(ids,mode,dir);
    const label=$('.mode-label');
    if (label) label.innerHTML=modeLabel(mode);
    updateRecord();
  }
  function change(key,dir=1) {
    const prev=view.settings[key];
    const value=key==='quality'?cycle(['auto','high','low'],prev,dir):!prev;
    fire('change-setting',{key,value});
  }
  function render(v) {
    if (!view && ids.includes(v.mode)) mode=v.mode;
    const same=view?.screen===v.screen && !(v.screen==='rooms' &&
      (view.networkAvailable!==v.networkAvailable || Boolean(view.room)!==Boolean(v.room)));
    const next=screenKey(v);
    view=v;
    if (signature!==next) {
      signature=next;
      touch.clear();
      const focused=same && root.contains(document.activeElement)?identity(document.activeElement):null;
      const scroll=same?$('.sheet-wrap')?.scrollTop:0;
      const expanded=same && $('.license')?.open;
      if (v.screen==='play' && v.run && ids.includes(v.run.mode)) mode=v.run.mode;
      root.dataset.screen=v.screen;
      root.innerHTML=(v.screen==='play'?hud:page(v,mode))+'<p class="live-notice" role="status"></p>';
      updateHUD=v.screen==='play'?bindHUD(root):null;
      if (!updateHUD) {
        if (expanded && $('.license')) $('.license').open=true;
        if (scroll && $('.sheet-wrap')) $('.sheet-wrap').scrollTop=scroll;
        const active=focused && focusables().find(el=>identity(el)===focused);
        const requested=v.screen==='rooms' && !v.room && v.inviteToken && $('[data-action=join]');
        const hostCanStart=v.room?.canStart && v.room.ready && $('[data-action=start-room]');
        const primary=hostCanStart || requested || $('[data-primary]:not(:disabled)') ||
          $('[data-action=ready]') || $(controls);
        const toFocus=hostCanStart && active?.dataset.action==='ready'?hostCanStart:active || primary;
        if (toFocus) toFocus.focus({preventScroll:true});
        updateRecord();
      }
    }
    if (updateHUD) {
      const p=v.run?.players.find(rider=>rider.id===v.playerId);
      if (!p || p.knocked || p.offer?.length || !playActive(v)) touch.clear();
      updateHUD(v);
    }
    const notice=$('.live-notice');
    const message=liveNotice(v);
    if(notice&&notice.textContent!==message)notice.textContent=message;
    if (v.screen==='rooms'||v.screen==='results') {
      const status=$('.network-message');
      if (status && status.textContent!==(v.networkMessage||'')) status.textContent=v.networkMessage||'';
    }
  }
  listen(root,'click',e=>{
    const button=e.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const {action,key,id,seat}=button.dataset;
    switch(action) {
      case 'join': return; // handled by form submission, including Enter from the field
      case 'prev-mode': return stepMode(-1);
      case 'next-mode': return stepMode(1);
      case 'change-setting': return change(key);
      case 'start':
      case 'start-room': return fire(action,mode);
      case 'share': return fire(action,view.room?.invite);
      case 'ready': return fire(action,!view.room?.ready);
      case 'lock': return fire(action,!view.room?.locked);
      case 'kick': return fire(action,Number(seat));
      case 'upgrade': return fire(action,id);
      default: return fire(action);
    }
  });
  listen(root,'submit',e=>{
    e.preventDefault();
    const input=$('#join-invite'), token=input?.value.trim();
    if (token) fire('join',token); else input?.focus();
  });
  listen(root,'focusin',e=>{if (e.target.id==='host-invite') e.target.select()});
  listen(window,'keydown',e=>{
    if (!view || e.altKey || e.metaKey || e.ctrlKey || e.defaultPrevented) return;
    const playing=view.screen==='play', picking=playing && !!$('.pick');
    if (e.repeat && (e.key==='Enter' || (!playing && e.key===' '))) {e.preventDefault();return}
    if (playing && !picking) return;
    if (e.key==='Escape') {
      if (!e.repeat && ['rooms','results'].includes(view.screen)) {
        e.preventDefault();fire(view.room?'leave-room':'menu');
      }
      return;
    }
    if (e.target instanceof HTMLInputElement && e.key!=='Tab') return;
    const active=document.activeElement;
    const dir=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
    if (dir && active?.dataset.key==='quality') {
      e.preventDefault();change('quality',dir);return;
    }
    if (dir && $('.mode-label')) {
      e.preventDefault();stepMode(dir);return;
    }
    if ((e.key==='Enter'||e.key===' ') && !root.contains(active)) {
      e.preventDefault();($('[data-primary]:not(:disabled)') || $(controls))?.click();return;
    }
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.key)) {
      const all=focusables();
      if (!all.length) return;
      const sign=dir || (e.key==='ArrowUp' || e.shiftKey?-1:1);
      const next=all.includes(active)?cycle(all,active,sign):all[0];
      // Tab can leave the document unless the current chooser is modal.
      if (e.key==='Tab' && !picking && all.includes(active)) return;
      e.preventDefault();
      next.focus({preventScroll:true});
      next.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  });
  return {render,clearContacts:touch.clear,destroy(){touch.destroy();controller.abort();root.replaceChildren()}};
}
