(() => {
  "use strict";
  const levels = [640*360,800*450,960*540,1024*576,1152*648,1280*720,1600*900,1920*1080];
  const status = {fps: 0, slowFraction: 0, width: 0, height: 0, level: 6, changes: 0};
  let canvas, ceiling = 6, previous=0, elapsed=0, frames=0, slow=0, bad=0, good=0, settleUntil=0, recoveryAfter=0, lastIncrease=0, resizeTimer;
  const mode = new URLSearchParams(location.search).get("quality");
  const fixed = {"360p":0,"450p":1,"540p":2,"576p":3,"648p":4,"720p":5,"900p":6,"1080p":7}[mode];
  if (fixed !== undefined) status.level = fixed;
  function reset(now) { previous=now; elapsed=frames=slow=0; }
  function size(level) {
    const w=Math.max(1,canvas.clientWidth), h=Math.max(1,canvas.clientHeight);
    const dpr=Math.min(window.devicePixelRatio||1,2);
    const scale=Math.min(dpr, Math.sqrt(levels[level]/(w*h)));
    return [Math.max(2,Math.round(w*scale/2)*2),Math.max(2,Math.round(h*scale/2)*2)];
  }
  function resize() {
    const [w,h]=size(status.level);
    if (canvas.width!==w || canvas.height!==h) { canvas.width=w;canvas.height=h;status.changes++; }
    status.width=w;status.height=h;
    settleUntil=performance.now()+1500; reset(0);
  }
  function tick() {
    const now=performance.now();
    if (!window.grannyUnityReady || document.hidden || now<settleUntil) {reset(0);return;}
    const dt=previous?now-previous:0;previous=now;
    if(dt<=0 || dt>1000){reset(now);return;}
    elapsed+=dt;frames++;if(dt>22)slow++;
    if(elapsed<2000)return;
    status.fps=1000*frames/elapsed;status.slowFraction=slow/frames;
    if(fixed===undefined){
      if(status.fps<58.8 || status.slowFraction>0.03){bad++;good=0;}
      else if(status.fps>=59 && status.slowFraction<0.015){good++;bad=0;}
      else {bad=0; good=0;}
      if(bad>=2 && status.level>0){
        const old=size(status.level);let next=status.level-1;
        while(next>0 && size(next).every((v,i)=>v===old[i]))next--;
        recoveryAfter=now+((lastIncrease && now-lastIncrease<20000)?120000:30000);status.level=next;bad=good=0;resize();
      } else if(good>=12 && now>=recoveryAfter && status.level<ceiling){
        const old=size(status.level);let next=status.level+1;
        while(next<ceiling && size(next).every((v,i)=>v===old[i]))next++;
        if(!size(next).every((v,i)=>v===old[i])){status.level=next;lastIncrease=now;resize();}
        good=0;
      }
    }
    reset(now);
  }
  window.PortResolution={status,configure(c,config){canvas=c;config.matchWebGLToCanvasSize=false;config.postMainLoop=tick;resize();window.addEventListener("resize",()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(resize,120);});document.addEventListener("visibilitychange",()=>{reset(0);bad=good=0;settleUntil=performance.now()+1000;});}};
})();
