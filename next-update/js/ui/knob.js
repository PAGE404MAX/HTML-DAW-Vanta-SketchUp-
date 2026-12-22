/* Shared rotary control. The existing range input remains the source of truth. */
(function(){
  'use strict';
  const NS='http://www.w3.org/2000/svg';
  function point(deg){const a=deg*Math.PI/180;return [24+18*Math.sin(a),24-18*Math.cos(a)]}
  function arc(a,b){if(Math.abs(b-a)<.01)return '';const p=point(a),q=point(b);return 'M '+p[0]+' '+p[1]+' A 18 18 0 '+(Math.abs(b-a)>180?1:0)+' '+(b>=a?1:0)+' '+q[0]+' '+q[1]}
  function attach(input,options){
    if(!input||input.__vantaKnob)return input&&input.__vantaKnob;
    const o=options||{},dial=o.dial||document.createElement('span');
    if(!o.dial)input.before(dial);
    dial.classList.add('vantaKnob','vknob');dial.setAttribute('aria-hidden','true');
    const svg=document.createElementNS(NS,'svg');svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('aria-hidden','true');
    svg.innerHTML='<path class="vk-track"/><path class="vk-arc"/><circle class="vk-body" cx="24" cy="24" r="14"/><path class="vk-notch" d="M24 2.5v3"/><path class="vk-pointer" d="M24 12v6"/>';
    dial.appendChild(svg);input.classList.add('vantaKnobInput');
    const lo=input.min!==''&&Number.isFinite(+input.min)?+input.min:0,hi=input.max!==''&&Number.isFinite(+input.max)?+input.max:100,step=input.step&&input.step!=='any'?Number(input.step):0;
    const defaultValue=Number.isFinite(+o.defaultValue)?+o.defaultValue:Number(input.defaultValue||input.value);
    const bipolar=o.bipolar===undefined?(lo<0&&hi>0):!!o.bipolar,center=Number.isFinite(o.center)?o.center:0;
    const label=o.label||input.getAttribute('aria-label')||'Control';
    if(!input.getAttribute('aria-label'))input.setAttribute('aria-label',label);
    const track=svg.querySelector('.vk-track'),fill=svg.querySelector('.vk-arc'),pointer=svg.querySelector('.vk-pointer'),notch=svg.querySelector('.vk-notch');track.setAttribute('d',arc(-135,135));notch.style.display=bipolar?'':'none';
    function formatted(){return o.format?o.format(+input.value):String(input.value)}
    function hint(){const h=document.getElementById('hintBar');if(h)h.textContent=label+': '+formatted()}
    function paint(){const f=Math.max(0,Math.min(1,(+input.value-lo)/(hi-lo||1))),a=-135+f*270,zero=Math.max(-135,Math.min(135,-135+(center-lo)/(hi-lo||1)*270));fill.setAttribute('d',arc(bipolar?zero:-135,a));pointer.setAttribute('transform','rotate('+a+' 24 24)');dial.title=label+': '+formatted()+' · drag, Shift for fine · double-click to reset';input.setAttribute('aria-valuetext',formatted());}
    function begin(){input.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0}));}
    function set(v){v=Math.max(lo,Math.min(hi,v));if(step>0)v=lo+Math.round((v-lo)/step)*step;input.value=String(v);input.dispatchEvent(new Event('input',{bubbles:true}));paint();hint()}
    function finish(){input.dispatchEvent(new Event('change',{bubbles:true}));}
    function reset(){begin();set(defaultValue);if(o.onReset){o.onReset();paint();hint()}finish()}
    let drag=null,wheelTimer=0;
    dial.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();if(e.altKey||e.ctrlKey||e.metaKey){reset();return}begin();drag={id:e.pointerId,y:e.clientY,v:+input.value};try{dial.setPointerCapture(e.pointerId)}catch(_){}hint()});
    dial.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;e.preventDefault();drag.v=Math.max(lo,Math.min(hi,drag.v+(drag.y-e.clientY)*(hi-lo)/140*(e.shiftKey?.1:1)));drag.y=e.clientY;set(drag.v)});
    function stop(e){if(!drag||e.pointerId!==drag.id)return;drag=null;finish()}
    dial.addEventListener('pointerup',stop);dial.addEventListener('pointercancel',stop);dial.addEventListener('lostpointercapture',stop);
    dial.addEventListener('dblclick',e=>{e.preventDefault();e.stopPropagation();reset()});
    dial.addEventListener('wheel',e=>{e.preventDefault();e.stopPropagation();if(!wheelTimer)begin();const delta=step||((hi-lo)/1000);set(+input.value+(e.deltaY<0?1:-1)*Math.max(delta,(hi-lo)/(e.shiftKey?1000:100)));clearTimeout(wheelTimer);wheelTimer=setTimeout(()=>{wheelTimer=0;if(input.isConnected)finish()},250)},{passive:false});
    dial.addEventListener('mouseenter',hint);input.addEventListener('input',paint);input.addEventListener('change',paint);input.addEventListener('focus',hint);
    const api={dial,refresh:paint};input.__vantaKnob=api;dial.__vantaKnob=api;paint();return api;
  }
  window.VantaKnob={attach};
})();
