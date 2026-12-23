/* Temporary preview: floating editors for mixer insert panels.
   Move the existing panel, not a copy: controls retain their audio bindings. */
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
  let current=null, observer=null;
  function closeEditor(restoreFocus) {
    if(!current)return;
    const item=current;current=null;
    if(item.name==='VANTA FACE CAM'&&window.__stopFaceCams)window.__stopFaceCams();
    if(item.placeholder.isConnected)item.placeholder.replaceWith(item.panel);
    else item.panel.remove();
    item.host.remove();
    if(restoreFocus&&item.button.isConnected)item.button.focus();
  }
  function openEditor(button) {
    const row=button.closest('.insertSlot');if(!row)return;
    const select=row.querySelector('select'),name=select&&select.value;
    if(!name)return;
    if(current&&current.row===row){current.host.focus();return}
    closeEditor(false);
    if(window.__installFxPanels)window.__installFxPanels();
    const panel=row.nextElementSibling;
    if(!panel||!panel.classList.contains('advFxPanel'))return;
    const placeholder=document.createElement('div');placeholder.className='advFxPanel pluginPlaceholder';placeholder.hidden=true;
    panel.replaceWith(placeholder);
    const host=document.createElement('section');host.className='pluginFloating';host.tabIndex=-1;
    host.setAttribute('role','dialog');host.setAttribute('aria-label',name+' plugin editor');
    const header=document.createElement('div');header.className='pluginFloating__bar';header.tabIndex=0;
    header.setAttribute('aria-label','Move '+name+' editor with arrow keys');
    const mark=document.createElement('span');mark.className='pluginFloating__mark';mark.textContent='V';
    const title=document.createElement('div');title.className='pluginFloating__title';
    const strong=document.createElement('strong');strong.textContent=name;
    const sub=document.createElement('small');sub.textContent=descriptions[name]||'MIXER INSERT';title.append(strong,sub);
    const close=document.createElement('button');close.type='button';close.className='pluginFloating__close';close.textContent='×';close.setAttribute('aria-label','Close '+name+' editor');close.addEventListener('click',()=>closeEditor(true));
    header.append(mark,title,close);
    const body=document.createElement('div');body.className='pluginFloating__body';
    body.appendChild(panel);
    if(!panel.querySelector('input,select,button,canvas')){
      const note=document.createElement('p');note.className='pluginFloating__notice';note.textContent='This effect currently has no adjustable controls.';body.appendChild(note);
    }
    const foot=document.createElement('div');foot.className='pluginFloating__foot';foot.textContent='VANTA · MIXER INSERT';
    host.append(header,body,foot);document.body.appendChild(host);
    current={row,select,name,host,panel,placeholder,button};
    // Preserve the existing range input and its history/audio handlers.
    panel.querySelectorAll('input[type=range]:not([data-gross-step])').forEach(input=>{
      const label=input.getAttribute('aria-label')||name+' '+(input.parentElement.textContent||'').trim().split(/\s+/).slice(0,2).join(' ');
      if(window.VantaKnob)window.VantaKnob.attach(input,{label,format:()=>input.parentElement.querySelector('output,b')?.textContent||input.value});
    });
    function move(left,top){const r=host.getBoundingClientRect();host.style.left=Math.max(0,Math.min(innerWidth-r.width,left))+'px';host.style.top=Math.max(0,Math.min(innerHeight-40,top))+'px'}
    const r=host.getBoundingClientRect();move((innerWidth-r.width)/2,(innerHeight-r.height)/2);
    let dragging=null;
    header.addEventListener('pointerdown',e=>{if(e.button!==0||e.target.closest('button'))return;const r=host.getBoundingClientRect();dragging={id:e.pointerId,x:e.clientX-r.left,y:e.clientY-r.top};header.setPointerCapture(e.pointerId);e.preventDefault()});
    header.addEventListener('pointermove',e=>{if(dragging&&e.pointerId===dragging.id)move(e.clientX-dragging.x,e.clientY-dragging.y)});
    header.addEventListener('pointerup',()=>dragging=null);header.addEventListener('pointercancel',()=>dragging=null);
    header.addEventListener('keydown',e=>{const delta=e.shiftKey?20:5,keys={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]};if(keys[e.key]){const r=host.getBoundingClientRect();move(r.left+keys[e.key][0],r.top+keys[e.key][1]);e.preventDefault();e.stopPropagation()}});
    host.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeEditor(true)}});
    host.focus();
  }
  let setupAttempts=0;
  function setup() {
    const slots=document.getElementById('insertSlots');if(!slots){if(++setupAttempts<100)setTimeout(setup,50);return;}
    function sync(){
      if(current&&(!current.placeholder.isConnected||current.select.value!==current.name))closeEditor(false);
      slots.querySelectorAll('.insertSlot').forEach(row=>{
        if(row.querySelector('.pluginOpen'))return;
        const select=row.querySelector('select');if(!select)return;
        const button=document.createElement('button');button.type='button';button.className='pluginOpen';button.textContent='OPEN';
        button.title='Open plugin editor';button.setAttribute('aria-label','Open plugin editor for '+select.getAttribute('aria-label'));
        button.disabled=!select.value;select.addEventListener('change',()=>{button.disabled=!select.value});
        button.addEventListener('click',e=>{e.stopPropagation();openEditor(button)});row.appendChild(button);
      });
    }
    observer=new MutationObserver(sync);observer.observe(slots,{childList:true});sync();
    window.addEventListener('resize',()=>{if(!current)return;const r=current.host.getBoundingClientRect();current.host.style.left=Math.max(0,Math.min(innerWidth-r.width,r.left))+'px';current.host.style.top=Math.max(0,Math.min(innerHeight-40,r.top))+'px'});
    new MutationObserver(()=>{document.querySelectorAll('.advFxPanel').forEach(panel=>{if(panel.__refreshFxDesign)panel.__refreshFxDesign()})}).observe(document.body,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('pagehide',()=>closeEditor(false));
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',setup,{once:true});else setup();
})();
