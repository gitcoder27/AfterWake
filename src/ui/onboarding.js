// Presentation-only lesson state. The referee remains the source of truth;
// one rider's catch must not teach away another rider's first-loop cue.
export function createCatchLesson({learned=false,onLearn=()=>{}}={}) {
  let caught=Boolean(learned), emptyLoop=false, soloStarts=0;
  return {
    startSolo(){soloStarts++;},
    observe(event,playerId){
      if(caught||event?.type!=='seal')return;
      const own=event.playerId===playerId;
      const shared=event.stitch&&event.partnerId===playerId;
      if(!own&&!shared)return;
      if(event.count>0){caught=true;emptyLoop=false;onLearn();}
      else if(own&&!event.stitch&&!event.boss)emptyLoop=true;
    },
    guide(run,p,online){
      if(caught||!p||p.knocked||p.offer?.length||run?.status!=='running'||run.boss||
        run.players?.some(r=>r.connected&&r.knocked))return null;
      if(emptyLoop)return {stage:'catch',text:'Circle a nearby group of rays. Keep them inside your wake.'};
      if(online||soloStarts!==1||run.time>24)return null;
      const stage=run.time<4?'turn':run.time<10?'seal':'tighten';
      return {stage,text:stage==='turn'?'Hold A or D to carve a full circle.':stage==='seal'?'Cross your glowing wake to light up the water.':'Hold S to turn tighter. Space dashes through danger.'};
    }
  };
}

// A lobby transition happens as soon as any rider readies again. Keep the
// current rider's last result until they themselves leave it.
export function keepCrewDebrief({screen,run,isOnline}) {
  return isOnline&&screen==='results'&&run&&run.status!=='running';
}
