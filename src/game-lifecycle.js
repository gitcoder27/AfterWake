// The renderer and network can recover independently of a game round.
export function guardedScreen(screen, {isOnline,run,graphicsAvailable}) {
  return screen==='play'&&!isOnline&&run?.status==='running'&&!graphicsAvailable
    ? 'pause' : screen;
}
export function playActive({screen,run,isOnline,connection,graphicsAvailable}) {
  return screen==='play'&&graphicsAvailable&&(!isOnline||connection==='connected')
    &&run?.status==='running';
}

export function createRoomProbe({supported,probe,onChange=()=>{}}) {
  let value=supported?null:false, checking=false;
  function update(next) {
    if(next===value)return;
    value=next;onChange(value);
  }
  return {
    get value(){return value},
    markAvailable(){update(true)},
    async check(){
      if(!supported||checking||value===true)return;
      checking=true;update(null);
      let available;
      try{available=Boolean(await probe())}catch{available=false}
      finally{checking=false}
      // A live room may have proved availability during this request.
      if(value!==true)update(available);
    }
  };
}

export function liveNotice(v) {
  if(!v.graphicsAvailable)return v.isOnline?'Graphics interrupted. The room is still live.'
    : v.run?.status==='running'?'Graphics interrupted. Your solo run is paused.'
    : 'Graphics interrupted. Waiting for recovery…';
  if(v.isOnline&&v.connection==='reconnecting')return 'Connection lost. Returning to your seat…';
  if(v.screen==='pause'&&v.graphicsPause&&!v.isOnline)return 'Graphics restored. Resume when you’re ready.';
  return '';
}
