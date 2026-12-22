/* Passive local startup check: no hardware scan, network, audio or stored results. */
(function () {
  'use strict';
  const loading=document.getElementById('vantaLoading'), bootStatus=document.getElementById('bootStatus');
  const bootNote=document.getElementById('bootNote'), bootSkip=document.getElementById('bootSkip');
  const overlay=document.getElementById('vantaDiagnostic'), app=document.getElementById('app');
  const dialog=overlay&&overlay.querySelector('[role="dialog"]'), status=document.getElementById('diagStatus');
  const progress=document.getElementById('diagProgress'), percent=document.getElementById('diagPercent');
  const detail=document.getElementById('diagDetail'), skip=document.getElementById('diagSkip');
  if(!loading||!bootStatus||!bootNote||!bootSkip||!overlay||!app||!dialog||!status||!progress||!percent||!detail||!skip)return;
  let finished=false, raf=0, poll=0, deadline=0, doneTimer=0, beginTimer=0, previousFocus=null, oldInert=false;
  function finish(count,duration,slow) {
    if(finished)return;
    finished=true;cancelAnimationFrame(raf);clearInterval(poll);clearTimeout(deadline);clearTimeout(doneTimer);clearTimeout(beginTimer);
    const p=window.__uiPerformance;
    if(p&&p.completeStartup)p.completeStartup(count,duration,slow);
    loading.hidden=true;overlay.hidden=true;
    app.inert=oldInert;app.classList.remove('startup-blurred');
    window.__startupCheckDone=true;
    if(previousFocus&&previousFocus.isConnected&&typeof previousFocus.focus==='function')previousFocus.focus({preventScroll:true});
  }
  function ready(){
    const m=window.__vantaBootModules;
    return !!(m&&m.loaded>=m.total&&window.__vwinBooted&&window.__vwin&&window.__vwin.def('synth')&&document.getElementById('rackAdd')&&document.getElementById('chipboxPanel')&&window.__uiPerformance);
  }
  function showLoadingFallback(message){
    clearInterval(poll);clearTimeout(deadline);clearTimeout(beginTimer);
    bootStatus.textContent=message;
    bootNote.textContent='You can open the studio while it continues loading.';
    bootSkip.hidden=false;bootSkip.textContent='OPEN ANYWAY';bootSkip.onclick=()=>finish(0,0,0);
  }
  // Keep input and focus within the dialog; don't trigger studio shortcuts or
  // the normal audio unlock merely by skipping this local visual check.
  dialog.addEventListener('pointerdown',e=>e.stopPropagation());
  dialog.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Tab'){e.preventDefault();skip.focus({preventScroll:true})}
    if(e.key==='Escape'){e.preventDefault();finish(0,0,0)}
  });
  skip.addEventListener('click',()=>finish(0,0,0));
  function begin(){
    if(finished)return;
    clearInterval(poll);clearTimeout(deadline);
    if(window.__vantaBootModules.failed){showLoadingFallback('A studio module could not load.');return}
    if(window.__isDebugCopy){finish(0,0,0);return}
    previousFocus=document.activeElement;oldInert=app.inert;
    loading.hidden=true;app.inert=true;app.classList.add('startup-blurred');overlay.hidden=false;
    skip.focus({preventScroll:true});
    let first=0,last=0,count=0,elapsed=0,slow=0,lastPaint=0;
    // If frames stop or the tab is hidden, fail open without changing settings.
    deadline=setTimeout(()=>finish(0,0,0),3000);
    function sample(now){
      if(finished)return;
      if(document.hidden){first=last=count=elapsed=slow=0;raf=requestAnimationFrame(sample);return}
      if(!first){first=now;last=now;raf=requestAnimationFrame(sample);return}
      const dt=now-last;last=now;
      if(dt<=0||dt>1000){first=now;count=elapsed=slow=0;raf=requestAnimationFrame(sample);return}
      count++;elapsed+=dt;if(dt>50)slow++;
      if(now-lastPaint>100){progress.value=Math.min(100,Math.round(elapsed/800*100));percent.textContent=progress.value+'%';lastPaint=now}
      if(elapsed>=800){
        const p=window.__uiPerformance,result=p&&p.completeStartup?p.completeStartup(count,elapsed,slow):'inconclusive';
        progress.value=100;percent.textContent='100%';
        status.textContent=result!=='complete'?'Check inconclusive':p.light?'Lighter visuals enabled':'Interface check complete';
        detail.textContent=result!=='complete'?'The check could not collect enough frames. Existing settings are unchanged.':p.light?'Visual refresh work is reduced; audio quality is unchanged.':'Visual settings are ready; audio quality is unchanged.';
        skip.textContent='OPEN STUDIO';
        doneTimer=setTimeout(()=>finish(count,elapsed,slow),900);return;
      }
      raf=requestAnimationFrame(sample);
    }
    raf=requestAnimationFrame(sample);
  }
  function wait(){
    if(!ready())return;
    clearInterval(poll);clearTimeout(deadline);
    bootStatus.textContent='Studio loaded. Preparing check…';
    const remaining=Math.max(0,700-(performance.now()-(window.__vantaBootStarted||0)));
    beginTimer=setTimeout(begin,remaining);
  }
  poll=setInterval(wait,50);
  deadline=setTimeout(()=>showLoadingFallback('Startup is taking longer than expected.'),7000);
  wait();
})();
