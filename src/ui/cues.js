// Keep presentation cues aligned with the confirmed simulation event/state.
export function bellFeedback(event) {
  return event.hit === true ? 'Bell struck  +500' : '';
}
export function incomingWarning(enemies, playerId) {
  return enemies?.find(e => e.phase === 'warn' && (e.owner == null || e.owner === playerId));
}
