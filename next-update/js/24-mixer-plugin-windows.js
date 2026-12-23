/* Independent floating editors for mixer insert panels.
   Move each existing panel, not a copy: controls retain their audio bindings. */
(function () {
  'use strict';
  const descriptions = {
    'DISTORTION':'WAVESHAPER · HARMONIC DRIVE', 'VANTA CLIP':'PEAK SHAPING',
    'VANTA LAGGIFY':'DELAY · STUTTER · GRIT', 'VANTA FUSE':'SATURATION · COLOR',
    'VANTA SOFT CLIP':'SOFT KNEE · PEAK CONTROL', 'PARAMETRIC EQ':'SINGLE BAND · FREQUENCY / WIDTH / GAIN',
    'VANTA SIDECHAIN':'PUMP · TRIGGER ROUTING', 'VANTA GROSS':'TIME + VOLUME ENVELOPES',
    'VANTA GOODIZER':'DYNAMICS · SATURATION', 'VANTA REVERB 2':'ROOM · SPACE',
    'VANTA VISUALIZER':'INSERT SPECTRUM · ANALYSIS ONLY', 'VANTA FACE CAM':'LOCAL CAMERA · VISUAL ONLY',
    'CHORUS':'MODULATION', 'PHASER':'PHASE FILTER', 'DELAY':'ECHO · TIME',
    'REVERB':'ROOM · SPACE', 'COMPRESSOR':'DYNAMICS'
  };
  // Each slot owns a separate editor. The original panel is moved, not cloned,
  // so its controls continue to edit the real slot and audio graph.
  const editors=new Set();
  let lastTrack=null;
  function bringToFront(item){
    // Keep plugin windows below modal dialogs even after many focus changes.
    const ordered=Array.from(editors).sort((a,b)=>(+a.host.style.zIndex||1900)-(+b.host.style.zIndex||1900));
    ordered.filter(x=>x!==item).concat(item).forEach((x,i)=>x.host.style.zIndex=String(1900+i));
  }
  function closeEditor(item,restoreFocus) {
    if(!editors.has(item))return;
    editors.delete(item);
    if(item.name==='VANTA FACE CAM'&&item.panel.__stopFaceCam)item.panel.__stopFaceCam();
    if(item.placeholder&&item.placeholder.isConnected)item.placeholder.replaceWith(item.panel);
    else item.panel.remove();
    item.host.remove();
    if(restoreFocus&&item.button&&item.button.isConnected)item.button.focus();
  }
  function openEditor(button) {
    const row=button.closest('.insertSlot');if(!row)return;
    const rows=Array.from(row.parentElement.querySelectorAll('.insertSlot'));
    const index=rows.indexOf(row),trackIndex=window.__mixerSelected?window.__mixerSelected():0;
    const track=window.__mixTracks&&window.__mixTracks[trackIndex],slot=track&&track.slots[index];
    const select=row.querySelector('select'),name=select&&select.value;
    if(!name||!slot)return;
    const existing=Array.from(editors).find(item=>item.slot===slot&&item.track===track);
    if(existing){bringToFront(existing);existing.host.focus();return}
    if(window.__installFxPanels)window.__installFxPanels();
    const panel=row.nextElementSibling;
    if(!panel||!panel.classList.contains('advFxPanel')||panel.classList.contains('pluginPlaceholder'))return;
    const placeholder=document.createElement('div');placeholder.className='advFxPanel pluginPlaceholder';placeholder.hidden=true;
    panel.replaceWith(placeholder);
    const host=document.createElement('section');host.className='pluginFloating';host.tabIndex=-1;
    host.setAttribute('role','dialog');host.setAttribute('aria-label',name+' plugin editor, '+track.name+', slot '+(index+1));
    const header=document.createElement('div');header.className='pluginFloating__bar';header.tabIndex=0;
    header.setAttribute('aria-label','Move '+name+' editor with arrow keys');
    const mark=document.createElement('span');mark.className='pluginFloating__mark';mark.textContent='V';
    const title=document.createElement('div');title.className='pluginFloating__title';
    const strong=document.createElement('strong');strong.textContent=name;
    const sub=document.createElement('small');sub.textContent=descriptions[name]||'MIXER INSERT';title.append(strong,sub);
    const close=document.createElement('button');close.type='button';close.className='pluginFloating__close';close.textContent='×';close.setAttribute('aria-label','Close '+name+' editor');
    header.append(mark,title,close);
    const body=document.createElement('div');body.className='pluginFloating__body';body.appendChild(panel);
    if(!panel.querySelector('input,select,button,canvas')){
      const note=document.createElement('p');note.className='pluginFloating__notice';note.textContent='This effect currently has no adjustable controls.';body.appendChild(note);
    }
    const foot=document.createElement('div');foot.className='pluginFloating__foot';foot.textContent=track.name+' · SLOT '+(index+1)+' · MIXER INSERT';
    host.append(header,body,foot);document.body.appendChild(host);
    const item={track,trackIndex,index,slot,row,select,name,host,panel,placeholder,button};editors.add(item);
    close.addEventListener('click',()=>closeEditor(item,true));
    panel.querySelectorAll('input[type=range]:not([data-gross-step])').forEach(input=>{
      const label=input.getAttribute('aria-label')||name+' '+(input.parentElement.textContent||'').trim().split(/\s+/).slice(0,2).join(' ');
      if(window.VantaKnob)window.VantaKnob.attach(input,{label,format:()=>input.parentElement.querySelector('output,b')?.textContent||input.value});
    });
    function move(left,top){const r=host.getBoundingClientRect();host.style.left=Math.max(0,Math.min(innerWidth-r.width,left))+'px';host.style.top=Math.max(0,Math.min(innerHeight-40,top))+'px'}
    const r=host.getBoundingClientRect(),offset=((editors.size-1)%6)*46;move((innerWidth-r.width)/2+offset,(innerHeight-r.height)/2+offset);
    let dragging=null;
    header.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;const r=host.getBoundingClientRect();dragging={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};header.setPointerCapture(e.pointerId);e.preventDefault()});
    header.addEventListener('pointermove',e=>{if(dragging&&e.pointerId===dragging.id)move(e.clientX-dragging.x,e.clientY-dragging.y)});
    header.addEventListener('pointerup',()=>dragging=null);header.addEventListener('pointercancel',()=>dragging=null);
    header.addEventListener('keydown',e=>{const delta=e.shiftKey?20:5,keys={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]};if(keys[e.key]){const r=host.getBoundingClientRect();move(r.left+keys[e.key][0],r.top+keys[e.key][1]);e.preventDefault();e.stopPropagation()}});
    host.addEventListener('pointerdown',()=>bringToFront(item));
    host.addEventListener('focusin',()=>bringToFront(item));
    host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeEditor(item,true)}});
    bringToFront(item);host.focus();
  }
  let setupAttempts=0;
  function setup() {
    const slots=document.getElementById('insertSlots');if(!slots){if(++setupAttempts<100)setTimeout(setup,50);return;}
    function sync(){
      const selected=window.__mixerSelected?window.__mixerSelected():0,tracks=window.__mixTracks||[];
      if(lastTrack!==null&&lastTrack!==selected&&window.__stopFaceCams)window.__stopFaceCams();
      lastTrack=selected;
      const rows=Array.from(slots.querySelectorAll('.insertSlot'));
      // A replaced slot, loaded project or reordered slot invalidates the old
      // closures. Close rather than letting a stale editor edit the wrong slot.
      Array.from(editors).forEach(item=>{
        if(tracks[item.trackIndex]!==item.track||item.track.slots[item.index]!==item.slot||item.slot.fx!==item.name){closeEditor(item,false);return}
        if(item.trackIndex!==selected){item.row=null;item.select=null;item.button=null;item.placeholder=null;return}
        const row=rows[item.index];if(!row)return;
        item.row=row;item.select=row.querySelector('select');item.button=row.querySelector('.pluginOpen');
        const next=row.nextElementSibling;
        if(next!==item.placeholder){
          const placeholder=document.createElement('div');placeholder.className='advFxPanel pluginPlaceholder';placeholder.hidden=true;
          if(next&&next.classList.contains('advFxPanel'))next.replaceWith(placeholder);else row.insertAdjacentElement('afterend',placeholder);
          item.placeholder=placeholder;
        }
      });
      rows.forEach(row=>{
        if(row.querySelector('.pluginOpen'))return;
        const select=row.querySelector('select');if(!select)return;
        const button=document.createElement('button');button.type='button';button.className='pluginOpen';button.textContent='OPEN';
        button.title='Open plugin editor';button.setAttribute('aria-label','Open plugin editor for '+select.getAttribute('aria-label'));
        button.disabled=!select.value;select.addEventListener('change',()=>{button.disabled=!select.value;sync()});
        button.addEventListener('click',e=>{e.stopPropagation();openEditor(button)});row.appendChild(button);
      });
    }
    new MutationObserver(sync).observe(slots,{childList:true});sync();
    window.addEventListener('resize',()=>editors.forEach(item=>{const r=item.host.getBoundingClientRect();item.host.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left))+'px';item.host.style.top=Math.max(0,Math.min(innerHeight-40,r.top))+'px'}));
    new MutationObserver(()=>{document.querySelectorAll('.advFxPanel').forEach(panel=>{if(panel.__refreshFxDesign)panel.__refreshFxDesign()})}).observe(document.body,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('pagehide',()=>Array.from(editors).forEach(item=>closeEditor(item,false)));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
