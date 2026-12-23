/* UI upgrade layer: keeps the original engine and its single-file/file:// workflow. */
(function(){
  const css = `
#toolbar{padding:0!important;display:block!important;background:var(--tbTop);border-bottom:1px solid var(--line2)}
#toolbar .tb-row{display:none!important}
#coreBar{min-height:39px;padding:5px 8px;display:flex;align-items:center;gap:6px;flex-wrap:nowrap;overflow-x:auto;white-space:nowrap;background:var(--tbTop)}
#coreBar .sep{height:19px;border-left:1px solid var(--line2);margin:0 2px;flex:0 0 1px}
#coreBar .lbl{font-size:8px;color:var(--dim);letter-spacing:.1em}
#coreBar #bpm{width:64px;height:24px;text-align:center;font-size:12px;font-weight:700;letter-spacing:.05em;color:var(--hi);background:var(--field);border:1px solid var(--line2);border-radius:3px;box-shadow:inset 0 1px 3px rgba(0,0,0,.45);-moz-appearance:textfield}
#coreBar #bpm::-webkit-outer-spin-button,#coreBar #bpm::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
#coreBar #bars{width:54px}
#btnRec{width:24px;height:24px;min-width:24px;border-radius:50%;padding:0!important;font-size:9px;line-height:1;color:var(--red);background:var(--panel);border:1px solid var(--line2)}
#btnRec.on{background:var(--red);color:var(--bg);border-color:var(--red);box-shadow:0 0 9px var(--red)}
#timePanel{display:flex;align-items:center;gap:6px;flex:0 0 auto}
#timeReadout{font-family:ui-monospace,monospace;font-size:11px;font-weight:700;letter-spacing:.08em;color:var(--hi);background:var(--field);border:1px solid var(--line2);border-radius:3px;padding:3px 7px;box-shadow:inset 0 1px 3px rgba(0,0,0,.45);min-width:88px;text-align:center}
#coreBar #layerBox{margin:0;flex:0 0 auto}
#coreBar button{height:24px;font-size:8px;padding:0 8px}
#coreBar .big{height:27px}
#viewToggles{display:flex;gap:3px}
#viewToggles button.active{border-color:var(--red);color:var(--accentTxt2);background:var(--accentSoft)}
#toolsDock{position:relative;flex:0 0 auto}
#toolsDock .dropdown{right:0;left:auto;top:calc(100% + 3px);z-index:500;max-height:75vh;overflow:auto;min-width:218px}
#miniVis{width:118px;height:24px;display:block;border:1px solid var(--line2);background:var(--panel);cursor:pointer;flex:0 0 auto}
#miniVis.expanded{width:min(35vw,320px);height:100px}
#visMode{height:22px;padding:0 5px;font-size:7px}
#pianoStrip{height:27px;display:flex;align-items:center;gap:7px;padding:2px 8px;background:var(--tbBot);border-top:1px solid var(--line);border-bottom:1px solid var(--line2)}
#pianoStrip.hidden{display:none} #pianoStrip #colorSeg{gap:2px} #pianoStrip #colorSeg button{height:19px;padding:0 6px;font-size:7px}
#pianoStrip select,#pianoStrip button{height:20px;font-size:7.5px}
#pianoStrip #zoomReset{padding:0 5px}
#synthHead #presetDd{margin-left:6px;flex:0 0 auto}
#synthHead #presetDd #btnPreset{height:23px;max-width:160px;overflow:hidden;white-space:nowrap}
#synthHead #presetName{display:inline-block;max-width:126px;overflow:hidden;text-overflow:ellipsis;vertical-align:bottom}
#synthHead #presetMenu{left:auto;right:0;top:calc(100% + 3px);z-index:600}
#viewStage{display:none}
#playlistView,#mixerView{min-width:0;min-height:0;padding:10px;color:var(--txt)}
.viewHead{display:flex;align-items:center;gap:8px;margin-bottom:8px;font-size:9px;letter-spacing:.14em;color:var(--dim)}
.viewHead strong{color:var(--hi);font-size:11px;letter-spacing:.2em}
.plScroll{overflow:auto;border:1px solid var(--line2);max-height:calc(100vh - 135px)}
.plHead,.plRow{display:grid;grid-template-columns:142px repeat(64,var(--plCell,36px))}
.plHead{position:sticky;top:0;z-index:12;background:var(--panel2);height:24px}
.plHead div{border-right:1px solid var(--line2);padding:5px 4px;font-size:8px;color:var(--dim);text-align:center}
.plHead div:first-child{text-align:left;position:sticky;left:0;background:var(--panel2);z-index:6}
.plRow{height:34px;position:relative;background:var(--cvRowA)}.plRow:nth-child(odd){background:var(--cvRowB)}
.plTrack{position:sticky;left:0;z-index:11;background:var(--panel);border-right:1px solid var(--line3)!important;display:flex;align-items:center;gap:5px;padding:0 4px!important;color:var(--hi)!important}
.plTrack b{font-size:8px;flex:1}.plTrack button{height:18px;padding:0 4px;font-size:7px}
.plCell{position:relative;border-right:1px solid var(--cvBeatLine);border-bottom:1px solid var(--line);cursor:crosshair}
.plCell.bar{border-right-color:var(--cvBarLine)}.plCell:hover{background:var(--accentSoft)}
.plClip{position:absolute;inset:3px 1px;background:var(--accentSoft);border:1px solid var(--red);color:var(--accentTxt2);font-size:7px;overflow:hidden;white-space:nowrap;padding:4px 4px 2px;cursor:grab;z-index:1}
.plRepeat{position:absolute;inset:3px 1px;background:var(--accentSoft);border:1px dashed var(--red);color:var(--accentTxt2);font-size:7px;overflow:hidden;white-space:nowrap;padding:4px 4px 2px;opacity:1;pointer-events:none;z-index:1}
.plRepeat.muted{opacity:.2;filter:grayscale(.7)}
.plClip canvas{position:absolute;inset:0;width:100%;height:100%;opacity:.85;pointer-events:none}
.plClip span{position:relative;z-index:1;text-shadow:0 1px 2px var(--panel)}.plClip .resize{position:absolute;right:0;top:0;bottom:0;width:5px;cursor:ew-resize;background:var(--red);opacity:.7}
.mixLayout{display:grid;grid-template-columns:1fr 260px;gap:10px;min-height:calc(100vh - 130px)}
.mixStrips{display:flex;gap:5px;overflow:auto;align-items:stretch;padding-bottom:12px}
.mixStrip{width:64px;min-width:64px;border:1px solid var(--line2);background:var(--panel);padding:5px 4px;display:flex;align-items:center;flex-direction:column;gap:5px}
.mixStrip.sel{border-color:var(--red)}.mixStrip h4{margin:0;color:var(--hi);font-size:7px;letter-spacing:.08em}
.mixStrip .meter{height:116px;width:10px;border:1px solid var(--line2);background:var(--field);position:relative;overflow:hidden}
.mixStrip .meter i{position:absolute;bottom:0;left:0;right:0;height:0;background:var(--red)}
.mixStrip input[type=range]{writing-mode:vertical-lr;direction:rtl;width:16px;height:125px;accent-color:var(--red)}
.mixStrip .pan{width:46px;accent-color:var(--red)}.mixStrip small{font-size:7px;color:var(--dim)}
.mixStrip button{height:18px;padding:0 5px;font-size:7px}.mixInserts{border:1px solid var(--line2);background:var(--panel);padding:8px;overflow:auto}
.mixInserts h3{font-size:9px;letter-spacing:.16em;margin:0 0 7px;color:var(--hi)}.insertSlot{display:flex;align-items:center;gap:5px;border:1px solid var(--line2);min-height:25px;margin:3px 0;padding:3px;font-size:7px;color:var(--dim)}
.insertSlot select{min-width:0;flex:1;height:19px;font-size:10px}.insertSlot button{height:17px;padding:0 4px;font-size:7px}
#eqPanel{border:1px solid var(--line2);margin-top:8px;padding:7px;background:var(--panel)}#eqCanvas{width:100%;height:205px;display:block;touch-action:none;cursor:crosshair;border:1px solid var(--line)}
#eqRead{font-size:7px;color:var(--dim);margin:5px 0}
#fxExtra{border-top:1px solid var(--line2);margin-top:8px;padding-top:7px}.fxExtraCard{border:1px solid var(--line2);padding:6px;margin:4px 0}.fxExtraCard strong{color:var(--accentTxt2);font-size:8px;letter-spacing:.12em}.fxExtraCard label{display:block;font-size:7px;color:var(--dim);margin:4px 0}.fxExtraCard input,.fxExtraCard select{width:100%;height:18px}
#presetDd{position:relative}
`;
  const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  function initUpgrade(){
    if(document.getElementById('coreBar')) return;
    const tb=document.getElementById('toolbar'), row=tb&&tb.querySelector('.tb-row'); if(!tb||!row)return;
    const core=document.createElement('div');core.id='coreBar';const brand=document.createElement('strong');brand.id='brandTitle';brand.textContent='VANTA SKETCHUP';core.appendChild(brand);
    const take=id=>{const e=document.getElementById(id);if(e)core.appendChild(e);return e;};
    take('trModeSeg');take('btnPlay');take('btnStop');take('btnMetro');
    const sep=()=>{const e=document.createElement('i');e.className='sep';core.appendChild(e)};sep();
    ['bpm','bars'].forEach(id=>{const e=document.getElementById(id);if(e){const l=document.createElement('span');l.className='lbl';l.textContent=id==='bpm'?'BPM':'BARS';core.append(l,e)}});sep();
    take('layerBox');take('btnSynth');take('btnDrum');take('btnNew');
    const views=document.createElement('div');views.id='viewToggles';
    [['piano','PIANO ROLL'],['playlist','PLAYLIST [P]'],['mixer','MIXER [M]']].forEach(([v,t])=>{const b=document.createElement('button');b.textContent=t;b.dataset.view=v;b.className=v==='piano'?'active':'';views.appendChild(b)});
    core.appendChild(views);
    const vis=document.createElement('canvas');vis.id='miniVis';vis.width=512;vis.height=100;vis.title='Visualizer — click to cycle, V to expand';core.appendChild(vis);
    const vm=document.createElement('button');vm.id='visMode';vm.textContent='VIS 1';vm.title='Cycle visualizer mode (V)';core.appendChild(vm);
    const dock=document.createElement('div');dock.id='toolsDock';const menuBtn=document.createElement('button');menuBtn.id='menuOpen';menuBtn.textContent='TOOLS / MENU ▾';dock.appendChild(menuBtn);
    const menu=document.createElement('div');menu.className='dropdown hidden';menu.id='mainMenu';
    menu.innerHTML='<div class="mtitle">PIANO ROLL</div><div class="mi" data-action="quantize">Quantize</div><div class="mi" data-action="legato">Legato</div><div class="mi" data-action="chop">Chop</div><div class="mi" data-action="chordgen">Chord Generator…</div><div class="mi" data-action="transpose">Transpose up</div><div class="mi" data-action="ghost">Ghost Notes</div><div class="mi" data-action="slide">Slide Mode</div><div class="mi" data-action="humanize">Humanize</div><div class="mdiv"></div><div class="mtitle">PROJECT</div><div class="mi" data-action="new">New project / sequence</div><div class="mi" data-action="save">Save JSON</div><div class="mi" data-action="load">Load JSON</div><div class="mi" data-action="wav">Export WAV</div><div class="mdiv"></div><div class="mtitle">THEME</div><div class="mi" data-theme-pick="vanta">VANTA <span class="k">1</span></div><div class="mi" data-theme-pick="mono">MONO <span class="k">2</span></div><div class="mi" data-theme-pick="paper">PAPER <span class="k">3</span></div><div class="mi" data-theme-pick="chrome">CHROME <span class="k">4</span></div><div class="mi" data-theme-pick="lime">LIME <span class="k">5</span></div><div class="mi" data-action="help">Help</div>';
    dock.appendChild(menu);const menuSep=document.createElement('div');menuSep.className='mdiv';menu.appendChild(menuSep);const mixTitle=document.createElement('div');mixTitle.className='mtitle';mixTitle.textContent='LEVEL / LAYER';menu.appendChild(mixTitle);const masterLabel=document.createElement('div');masterLabel.className='mi';masterLabel.style.display='flex';masterLabel.style.alignItems='center';masterLabel.style.gap='8px';masterLabel.innerHTML='<span>Master</span>';const masterInput=document.getElementById('master'),masterRead=document.getElementById('masterV');if(masterInput){masterInput.style.width='105px';masterLabel.append(masterInput);if(masterRead)masterLabel.append(masterRead)}menu.appendChild(masterLabel);['btnMute','btnSolo'].forEach(id=>{const el=document.getElementById(id);if(el){el.style.display='inline-flex';menu.appendChild(el)}});core.appendChild(dock);tb.insertBefore(core,tb.firstChild);
    function positionToolsMenu(){if(menu.classList.contains('hidden'))return;document.body.appendChild(menu);menu.style.position='fixed';menu.style.zIndex='1600';menu.style.left='auto';menu.style.right=Math.max(8,Math.min(window.innerWidth-40,window.innerWidth-menuBtn.getBoundingClientRect().right))+'px';menu.style.top='8px';menu.style.maxHeight='calc(100dvh - 16px)';menu.style.maxWidth='min(300px, calc(100vw - 16px))';menu.style.overflowY='auto';requestAnimationFrame(()=>{const r=menuBtn.getBoundingClientRect(),h=menu.getBoundingClientRect().height;menu.style.top=(r.bottom+h+8<=window.innerHeight?r.bottom+4:Math.max(8,r.top-h-4))+'px'})}menuBtn.addEventListener('click',e=>{e.stopPropagation();menu.classList.toggle('hidden');if(!menu.classList.contains('hidden'))positionToolsMenu()});window.addEventListener('resize',positionToolsMenu);
    menu.addEventListener('click',e=>{const themeItem=e.target.closest('[data-theme-pick]');if(themeItem){applyTheme(themeItem.dataset.themePick);menu.classList.add('hidden');return}const it=e.target.closest('[data-action]');if(!it)return;const a=it.dataset.action;const click=id=>{const x=document.getElementById(id);if(x)x.click()};if(a==='new')click('btnNew');if(a==='humanize'){const x=document.querySelector('#toolsMenu [data-cmd="humanize"]');if(x)x.click()}if(a==='save')click('btnSave');if(a==='load')click('btnLoad');if(a==='wav')click('btnWav');if(a==='help')click('btnHelp');if(a==='ghost')click('btnGhost');if(a==='slide')click('btnSlide');if(a==='theme')click('btnTheme');if(a==='quantize'){const x=document.querySelector('#toolsMenu [data-cmd="quantize"]');if(x)x.click()}if(a==='legato'){const x=document.querySelector('#toolsMenu [data-cmd="legato"]');if(x)x.click()}if(a==='chop'){const x=document.querySelector('#toolsMenu [data-cmd="chop"]');if(x)x.click()}if(a==='chordgen'&&window.__chordGenerator)window.__chordGenerator.open();if(a==='transpose'){const x=document.querySelector('#toolsMenu [data-cmd="up1"]');if(x)x.click()}menu.classList.add('hidden')});
    document.addEventListener('click',e=>{if(!dock.contains(e.target)&&!menu.contains(e.target))menu.classList.add('hidden')});
    // move preset picker into the Osc modal, and place context controls directly above the roll.
    const preset=document.getElementById('presetDd'), sh=document.getElementById('synthHead');if(preset&&sh){const close=document.getElementById('sClose');sh.insertBefore(preset,close)}
    const strip=document.createElement('div');strip.id='pianoStrip';strip.innerHTML='<span class="lbl">NOTE</span>';const color=document.getElementById('colorSeg');if(color)strip.appendChild(color);
    ['btnSlide','btnGhost'].forEach(id=>{const e=document.getElementById(id);if(e)strip.appendChild(e)});
    const noteSlice=document.createElement('button');noteSlice.id='btnNoteSlice';noteSlice.type='button';noteSlice.textContent='SLICE';noteSlice.title='Slice a piano-roll note at the snapped click position';noteSlice.setAttribute('aria-pressed','false');noteSlice.onclick=()=>{window.__pianoSlice=!window.__pianoSlice;noteSlice.classList.toggle('on',!!window.__pianoSlice);noteSlice.setAttribute('aria-pressed',String(!!window.__pianoSlice));toast(window.__pianoSlice?'NOTE SLICE · CLICK A NOTE':'NOTE SLICE OFF')};strip.appendChild(noteSlice);
    const snapLab=document.createElement('span');snapLab.className='lbl';snapLab.textContent='SNAP';strip.appendChild(snapLab);takeInto('snap',strip);
    ['zoomOut','zoomV','zoomIn','zoomReset'].forEach(id=>takeInto(id,strip));
    ['btnVelMode','modeBadge'].forEach(id=>takeInto(id,strip));
    const tWrap=document.getElementById('btnTools')&&document.getElementById('btnTools').parentElement;
    if(tWrap&&tWrap.classList.contains('menu'))strip.appendChild(tWrap);
    function takeInto(id,parent){const e=document.getElementById(id);if(e)parent.appendChild(e)}
    const stage=document.getElementById('stage');stage.insertBefore(strip,stage.firstChild);
    strip.style.position='absolute';strip.style.top='0';strip.style.left='0';strip.style.right='0';strip.style.zIndex='4';
    const vs=document.createElement('div');vs.id='viewStage';stage.appendChild(vs);
    const pl=document.createElement('section');pl.id='playlistView';pl.innerHTML='<div class="viewHead"><strong>PLAYLIST</strong><span>ARRANGEMENT · 64 BARS</span><label class="blockThemeSel">BLOCK <select id="plClipTheme"><option value="matched">THEME MATCHED</option><option value="aqua">AQUA</option><option value="liquid-glass">LIQUID GLASS</option></select></label><span>Click grid · drag move · edge resize · right-click delete</span></div><div class="plBody"><aside class="plPicker"><div class="plPickTabs"><button data-pk="pattern" class="on" title="Pattern clips — focus &amp; place">PAT</button><button data-pk="audio" title="Audio clips — focus &amp; place">AUD</button><button data-pk="auto" title="Automation clips — focus &amp; place">AUT</button></div><div class="plPickList" id="plPickList"></div><div class="plPickHint">CLICK ITEM → CLICK GRID TO PLACE · ESC TO DROP</div></aside><div class="plScroll"><div id="plGrid"></div></div></div>';vs.appendChild(pl);
    const mix=document.createElement('section');mix.id='mixerView';mix.innerHTML='<div class="viewHead"><strong>MIXER</strong><span class="mixSummary">MASTER + 16 INSERTS</span><button id="btnTrackEq" title="Open the floating Track / EQ / Inserts window">TRACK · EQ</button></div><div class="mixLayout"><div class="mixStrips" id="mixStrips"></div><aside class="mixInserts"><h3 id="insertTitle">MASTER · INSERT RACK</h3><div id="insertSlots"></div><div id="eqPanel"><div class="viewHead"><strong>MASTER · 7-BAND EQ</strong><span>DRAG FREQ / GAIN · WHEEL = WIDTH</span></div><canvas id="eqCanvas" width="900" height="410"></canvas><div id="eqRead">Band 1–7 · 20 Hz–20 kHz · ±18 dB</div></div><div id="fxExtra"><h3>VANTA INSERTS</h3><div id="customFxUI"></div></div></aside></div>';vs.appendChild(mix);
    const subSwap=()=>{const v=document.body.dataset.view||'piano';if(window.__vwin&&window.__vwinBooted){window.__setAppView(v);return}strip.classList.toggle('hidden',v!=='piano');document.querySelectorAll('#viewToggles button').forEach(b=>b.classList.toggle('active',b.dataset.view===v));if(vs)vs.classList.toggle('active',v!=='piano');document.getElementById('stage').style.paddingTop=v==='piano'?'27px':'0';if(v==='playlist')renderPlaylist();if(v==='mixer')renderMixer()};
    document.body.dataset.view='piano';document.querySelectorAll('#viewToggles button').forEach(b=>b.addEventListener('click',()=>{document.body.dataset.view=b.dataset.view;subSwap()}));
    document.addEventListener('keydown',e=>{if(e.target.matches('input,select,textarea,[contenteditable=true]')||e.ctrlKey||e.altKey||e.metaKey)return;if(e.code==='KeyP'&&!e.shiftKey&&!state.typingKeys){e.preventDefault();if(window.__vwin&&window.__vwinBooted){__vwin.open(document.body.dataset.view==='playlist'?'piano':'playlist')}else{document.body.dataset.view=document.body.dataset.view==='playlist'?'piano':'playlist';subSwap()}}if(e.code==='KeyM'&&!e.shiftKey){e.preventDefault();if(window.__vwin&&window.__vwinBooted){__vwin.open(document.body.dataset.view==='mixer'?'piano':'mixer')}else{document.body.dataset.view=document.body.dataset.view==='mixer'?'piano':'mixer';subSwap()}}if(e.code==='KeyV'){if(e.shiftKey){vis.classList.toggle('expanded')}else cycleVis()} });
    // View scene needs a true header canvas tap, while the legacy analyzer feeds it.
    let visMode=0, raf=0, lastDraw=0, frozen=false;const spectrumPeaks=Array(48).fill(0);const labels=['WAVE','FFT','VECTOR','WATERFALL','RADIAL','METER','HARMONIC','DOT CRT'];window.__visMode=()=>visMode;
    function cycleVis(){visMode=(visMode+1)%8;vm.textContent='VIS '+(visMode+1)+' '+labels[visMode];drawVis(true)}
    vm.textContent='VIS 1 '+labels[0];vm.addEventListener('click',cycleVis);vis.addEventListener('click',cycleVis);vis.addEventListener('dblclick',()=>vis.classList.toggle('expanded'));
    function token(name){return getComputedStyle(document.body).getPropertyValue(name).trim()}
    function drawVis(force){if(!vis.isConnected)return;const ctx=vis.getContext('2d'),w=vis.width,h=vis.height;if(!force&&performance.now()-lastDraw<(window.__uiPerformance&&window.__uiPerformance.critical?200:window.__uiPerformance&&window.__uiPerformance.light?80:15))return;lastDraw=performance.now();const acx=actx,an=masterAnalyser;if(visMode===3&&an&&acx&&state.playing){const strip=ctx.getImageData(1,0,w-1,h);ctx.putImageData(strip,0,0)}else{ctx.fillStyle=token('--panel');ctx.fillRect(0,0,w,h)}if(!an||!acx||(!state.playing&&!Object.keys(live.voices||{}).length)){ctx.strokeStyle=token('--red');ctx.globalAlpha=.52;ctx.beginPath();ctx.moveTo(0,h/2);ctx.lineTo(w,h/2);ctx.stroke();ctx.globalAlpha=.8;ctx.fillStyle=token('--dim');ctx.font='bold 25px monospace';ctx.fillText('IDLE',w-82,h/2-7);ctx.globalAlpha=1;return}
      const accent=token('--red'), dim=token('--dim');an.fftSize=2048;
      if(visMode===0){const a=new Uint8Array(an.fftSize);an.getByteTimeDomainData(a);ctx.strokeStyle=accent;ctx.lineWidth=2;ctx.beginPath();for(let i=0;i<a.length;i++){const x=i*w/(a.length-1),y=(a[i]/255)*h;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)}ctx.stroke();ctx.strokeStyle=dim;ctx.globalAlpha=.35;ctx.beginPath();ctx.moveTo(0,h*.12);ctx.lineTo(w,h*.12);ctx.moveTo(0,h*.88);ctx.lineTo(w,h*.88);ctx.stroke();ctx.globalAlpha=1}
      else if(visMode===1){const a=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(a);for(let i=0;i<48;i++){const f0=Math.pow(i/48,2)*(a.length-1),f1=Math.max(f0+1,Math.pow((i+1)/48,2)*(a.length-1));let m=0;for(let j=Math.floor(f0);j<Math.ceil(f1);j++)m=Math.max(m,a[j]||0);const bh=m/255*h*.88,x=i*w/48;spectrumPeaks[i]=Math.max(m,(spectrumPeaks[i]||0)-3);ctx.fillStyle=accent;ctx.globalAlpha=.35+m/380;ctx.fillRect(x+1,h-bh,w/48-2,bh);ctx.globalAlpha=.9;ctx.fillRect(x+1,h-(spectrumPeaks[i]/255*h*.88),w/48-2,1);ctx.globalAlpha=1}}
      else if(visMode===2){const a=new Uint8Array(an.fftSize);an.getByteTimeDomainData(a);ctx.strokeStyle=accent;ctx.lineWidth=1.4;ctx.beginPath();for(let i=0;i<a.length/2;i+=2){const x=(a[i]/255-.5)*w*.92+w/2,y=(a[i+1]/255-.5)*h*.92+h/2;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.stroke();ctx.strokeStyle=dim;ctx.globalAlpha=.3;ctx.strokeRect(w*.05,h*.08,w*.9,h*.84);ctx.globalAlpha=1}
      else if(visMode===3){const a=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(a);for(let y=0;y<h;y++){const ix=Math.floor(Math.pow(1-y/h,2)*(a.length-1));const v=a[ix]/255;if(v>.035){ctx.fillStyle=accent;ctx.globalAlpha=Math.min(.9,v*1.25);ctx.fillRect(w-2,y,2,1)}}ctx.globalAlpha=1}
      else if(visMode===4){const a=new Uint8Array(an.fftSize);an.getByteTimeDomainData(a);ctx.strokeStyle=dim;ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(w/2,h/2,Math.min(w,h)*.36,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;ctx.strokeStyle=accent;ctx.lineWidth=1.7;ctx.beginPath();for(let i=0;i<a.length;i+=3){const ang=i/a.length*Math.PI*2,rad=Math.min(w,h)*(.18+(a[i]/255)*.2),x=w/2+Math.cos(ang)*rad,y=h/2+Math.sin(ang)*rad;if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.closePath();ctx.stroke()}
      else if(visMode===5){const a=new Uint8Array(an.fftSize);an.getByteTimeDomainData(a);let peak=0,sum=0;for(let i=0;i<a.length;i++){const z=Math.abs((a[i]-128)/128);peak=Math.max(peak,z);sum+=z*z}const rms=Math.sqrt(sum/a.length),db=v=>Math.max(-60,20*Math.log10(Math.max(v,1e-4)));ctx.fillStyle=dim;ctx.font='10px monospace';ctx.fillText('PEAK '+db(peak).toFixed(1)+' dBFS',8,14);ctx.fillText('RMS '+db(rms).toFixed(1)+' dBFS · CREST '+(db(peak)-db(rms)).toFixed(1),8,28);ctx.fillStyle=dim;ctx.fillRect(8,h-15,w-16,7);ctx.fillStyle=accent;ctx.fillRect(8,h-15,(w-16)*Math.min(1,Math.max(0,(db(rms)+60)/60)),7);ctx.fillStyle=accent;ctx.fillRect(8,h-18,(w-16)*Math.min(1,Math.max(0,(db(peak)+60)/60)),2)}
      else if(visMode===6){const a=new Uint8Array(an.frequencyBinCount);an.getByteFrequencyData(a);const bands=Array(12).fill(0),sr=acx.sampleRate;for(let i=1;i<a.length;i++){const f=i*sr/an.fftSize;if(f<35||f>8000)continue;const midi=Math.round(69+12*Math.log2(f/440));bands[(midi%12+12)%12]=Math.max(bands[(midi%12+12)%12],a[i])}const names=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];bands.forEach((v,i)=>{const bw=w/12,bh=v/255*h*.78;ctx.fillStyle=accent;ctx.globalAlpha=.35+v/380;ctx.fillRect(i*bw+2,h-bh,bw-4,bh);ctx.globalAlpha=1;ctx.fillStyle=dim;ctx.font='9px monospace';ctx.textAlign='center';ctx.fillText(names[i],i*bw+bw/2,h-3)})}
      else{const a=new Uint8Array(an.fftSize);an.getByteTimeDomainData(a);const cols=Math.max(8,Math.floor(w/8)),rows=Math.max(4,Math.floor(h/7));ctx.fillStyle=dim;for(let c=0;c<cols;c++){const v=a[Math.floor(c/cols*a.length)]/255;const on=Math.round(v*(rows-1));for(let r=0;r<rows;r++){ctx.globalAlpha=r>=rows-on?.9:.12;ctx.fillRect(c*8+2,h-(r+1)*7+2,3,3)}}ctx.globalAlpha=1;ctx.fillStyle=accent;ctx.font='8px monospace';ctx.fillText('CRT / DOT',4,10)}
    }
    function visLoop(){const active=!!(state.playing||Object.keys(live.voices||{}).length);drawVis(false);if(active)raf=requestAnimationFrame(visLoop);else setTimeout(visLoop,220)}visLoop();
    // Master EQ: seven serial Biquad nodes, reused by live and offline graph.
    const eq={bands:Array.from({length:7},(_,i)=>({f:[35,120,350,900,2600,6500,16000][i],g:0,q:1,type:'peaking'})),nodes:new WeakMap()};
    window.__masterEQ=eq;
    window.buildMasterEQ=function(ctx,input,output){let arr=eq.nodes.get(ctx);if(!arr){arr=eq.bands.map(()=>ctx.createBiquadFilter());eq.nodes.set(ctx,arr)}let prev=input;arr.forEach((n,i)=>{const b=eq.bands[i];n.type=b.type;n.frequency.value=b.f;n.Q.value=b.q;n.gain.value=b.g;prev.connect(n);prev=n});prev.connect(output);return arr};
    // Build mixer rack controls and canvas EQ editor.
    // Keep persisted effect names unchanged; optgroups only organize the picker.
    const mixerEffectOptions = '<option value="">EMPTY</option>' +
      '<optgroup label="DISTORTION">' +
      '<option>DISTORTION</option><option>VANTA CLIP</option><option value="VANTA LAGGIFY" hidden>VANTA LAGGIFY (LEGACY)</option><option>VANTA FUSE</option><option>VANTA SOFT CLIP</option></optgroup>' +
      '<optgroup label="EQ"><option>PARAMETRIC EQ</option></optgroup>' +
      '<optgroup label="EFFECTS">' +
      '<option>VANTA SIDECHAIN</option><option>VANTA GROSS</option><option>VANTA GOODIZER</option>' +
      '<option>VANTA REVERB 2</option><option>VANTA VISUALIZER</option><option>VANTA FACE CAM</option><option>CHORUS</option>' +
      '<option>PHASER</option><option>DELAY</option><option>REVERB</option><option>COMPRESSOR</option></optgroup>';
    const tracks=Array.from({length:17},(_,i)=>({name:i?'INSERT '+i:'MASTER',vol:i?0.8:state.master,pan:0,mute:false,solo:false,phase:false,sidechainTo:0,slots:Array.from({length:10},()=>({fx:'',on:true}))}));let selected=0;window.__mixTracks=tracks;window.__mixerMasterMute=false;window.__setMixerMaster=v=>{tracks[0].vol=v;window.__mixerMasterMute=!!tracks[0].mute;if(masterGain)masterGain.gain.setTargetAtTime(tracks[0].mute?0:v,masterGain.context.currentTime,.015)};const mixNodes=new WeakMap(),mixBusList=[];window.__mixerBusList=mixBusList;window.__disposeOfflineMixer=function(ctx){for(let i=mixBusList.length-1;i>=0;i--)if(mixBusList[i].ctx===ctx){try{mixBusList[i].input.disconnect();mixBusList[i].gain.disconnect();mixBusList[i].pan.disconnect();mixBusList[i].meter.disconnect();mixBusList[i].phase.disconnect()}catch(e){}mixBusList.splice(i,1)}mixNodes.delete(ctx);if(window.__cleanupSidechainContext)window.__cleanupSidechainContext(ctx)};window.__mixerOutput=function(ctx,insert,out){insert=+insert||0;if(insert<1||insert>16)return out;let map=mixNodes.get(ctx);if(!map){map=new Map();mixNodes.set(ctx,map)}let b=map.get(insert);if(!b){const input=ctx.createGain(),gain=ctx.createGain(),pan=ctx.createStereoPanner?ctx.createStereoPanner():ctx.createGain(),meter=ctx.createAnalyser(),phase=ctx.createGain();const initialTrack=tracks[insert],initialSolo=tracks.slice(1).some(x=>x.solo);gain.gain.value=initialTrack.mute||(initialSolo&&!initialTrack.solo)?0:initialTrack.vol*(initialTrack.phase?-1:1);if(pan.pan)pan.pan.value=initialTrack.pan/100;meter.fftSize=256;input.connect(gain);gain.connect(pan);pan.connect(meter);if(window.__mixerEffectChain)window.__mixerEffectChain(ctx,meter,phase,initialTrack,insert);else meter.connect(phase);phase.connect(out);b={ctx,insert,input,gain,pan,meter,phase,out};map.set(insert,b);mixBusList.push(b);if(window.__refreshSidechainRoutes)window.__refreshSidechainRoutes(ctx)}else if(b.out!==out){try{b.phase.disconnect()}catch(e){}b.phase.connect(out);b.out=out}const t=tracks[insert],solo=tracks.slice(1).some(x=>x.solo);b.gain.gain.setTargetAtTime(t.mute||(solo&&!t.solo)?0:t.vol*(t.phase?-1:1),ctx.currentTime,.015);if(b.pan.pan)b.pan.pan.setTargetAtTime(t.pan/100,ctx.currentTime,.015);return b.input};window.__scheduleMixerVolumeAutomation=function(ctx,index,points,renderStart,spb,masterOut){if(!index){const a=masterOut.gain;points.forEach((p,i)=>{const t=Math.max(0,((p.beat-renderStart)*spb));const v=Math.max(0,Math.min(2,p.value*2));if(!i)a.setValueAtTime(v,t);else a.linearRampToValueAtTime(v,t)});return}window.__mixerOutput(ctx,index,masterOut);const m=mixNodes.get(ctx),b=m&&m.get(index);if(!b)return;points.forEach((p,i)=>{const t=Math.max(0,((p.beat-renderStart)*spb)),v=Math.max(0,Math.min(2,p.value*2));if(!i)b.gain.gain.setValueAtTime(v,t);else b.gain.gain.linearRampToValueAtTime(v,t)})};window.__scheduleMixerPanAutomation=function(ctx,index,points,renderStart,spb,masterOut,masterPan){let node;if(!index)node=masterPan&&masterPan.pan;else{window.__mixerOutput(ctx,index,masterOut);const m=mixNodes.get(ctx),b=m&&m.get(index);node=b&&b.pan&&b.pan.pan}if(!node)return;points.forEach((p,i)=>{const t=Math.max(0,(p.beat-renderStart)*spb),v=Math.max(-1,Math.min(1,p.value*2-1));if(!i)node.setValueAtTime(v,t);else node.linearRampToValueAtTime(v,t)})};window.__mixerMasterPhase=!!tracks[0].phase;window.__mixerMasterPan=tracks[0].pan;function refreshMixNodes(){window.__mixerMasterPhase=!!tracks[0].phase;window.__mixerMasterPan=tracks[0].pan;mixBusList.forEach(b=>{const t=tracks[b.insert],solo=tracks.slice(1).some(x=>x.solo);b.gain.gain.setTargetAtTime(t.mute||(solo&&!t.solo)?0:t.vol*(t.phase?-1:1),b.ctx.currentTime,.015);if(b.pan.pan)b.pan.pan.setTargetAtTime(t.pan/100,b.ctx.currentTime,.015)});if(masterGain)masterGain.gain.setTargetAtTime(tracks[0].mute?0:state.master,masterGain.context.currentTime,.015);window.__mixerMasterMute=!!tracks[0].mute};window.__refreshMixNodes=refreshMixNodes;
    let meterTimer=0,lastMeterDraw=0;const meterHold=new Array(18).fill(0);function startMixMeters(){if(meterTimer)return;meterTimer=setInterval(()=>{const win=window.__vwin&&window.__vwin.def('mixer');if(document.hidden||(win&&(!win.state.open||win.mode==='minimized')))return;if(!state.playing&&!Object.keys(live.voices||{}).length)return;const now=performance.now();if(window.__uiPerformance&&window.__uiPerformance.light&&now-lastMeterDraw<(window.__uiPerformance.critical?200:96))return;lastMeterDraw=now;const tick=(idx,strip,pk)=>{if(!strip)return;const pct=Math.max(0,Math.min(100,pk*100));const bar=strip.querySelector('.meter i');if(bar)bar.style.height=pct+'%';let h=meterHold[idx]||0;h=(pct>h)?pct:h-2.2;meterHold[idx]=h;const cap=strip.querySelector('.meter u');if(cap)cap.style.bottom=h+'%'};if(masterAnalyser){const d=document.querySelectorAll('.mixStrip')[0],a=new Uint8Array(masterAnalyser.fftSize);masterAnalyser.getByteTimeDomainData(a);let pk=0;for(let i=0;i<a.length;i++)pk=Math.max(pk,Math.abs(a[i]-128)/128);tick(0,d,pk)}mixBusList.forEach(b=>{const d=document.querySelectorAll('.mixStrip')[b.insert];if(!d)return;const a=new Uint8Array(b.meter.fftSize);b.meter.getByteTimeDomainData(a);let peak=0;for(let i=0;i<a.length;i++)peak=Math.max(peak,Math.abs(a[i]-128)/128);tick((b.insert|0)+1,d,peak)})},32)}
    function renderMixer(){const box=document.getElementById('mixStrips');if(!box)return;const scrollLeft=box.scrollLeft;box.innerHTML='';tracks.forEach((t,i)=>{const d=document.createElement('div');d.className='mixStrip'+(i===selected?' sel':'')+(i===0?' mixMaster':'');d.innerHTML='<h4 tabindex="0" role="button" aria-label="Select '+t.name+'">'+t.name+'</h4><div class="mixFaderBay"><span class="mixFaderScale" aria-hidden="true"></span><input aria-label="volume '+t.name+'" type="range" min="0" max="200" value="'+Math.round(Math.max(0,t.vol)*100)+'"><div class="meter" aria-label="'+t.name+' level meter"><i></i><u></u></div></div><small class="mixGain">'+Math.round(20*Math.log10(Math.max(.00001,t.vol))).toFixed(1)+' dB</small><label class="mixPan"><span>PAN</span><input class="pan" aria-label="pan '+t.name+'" type="range" min="-100" max="100" value="'+t.pan+'"><small>PAN '+(t.pan<0?'L'+Math.abs(t.pan):t.pan>0?'R'+t.pan:'C')+'</small></label><div class="mixSwitches"><button title="Mute '+t.name+'" aria-label="Mute '+t.name+'" aria-pressed="'+!!t.mute+'" class="'+(t.mute?'on':'')+'">M</button><button title="Solo '+t.name+'" aria-label="Solo '+t.name+'" aria-pressed="'+!!t.solo+'" class="'+(t.solo?'on':'')+'">S</button><button title="Invert phase '+t.name+'" aria-label="Invert phase '+t.name+'" aria-pressed="'+!!t.phase+'" class="'+(t.phase?'on':'')+'">Ø</button></div>';function selectStrip(focus){selected=i;renderMixer();if(focus)box.querySelectorAll('.mixStrip h4')[i]?.focus()}d.addEventListener('click',e=>{if(e.target.closest('input,button,label'))return;selectStrip(false)});d.querySelector('h4').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selectStrip(true)}});const r=d.querySelector('input');r.addEventListener('pointerdown',e=>{if(e.button===0)pushHistory('mixer volume')});r.addEventListener('change',commitHistory);r.addEventListener('input',e=>{t.vol=+e.target.value/100;if(i===0){state.master=t.vol;if(masterGain)masterGain.gain.setTargetAtTime(t.mute?0:t.vol,masterGain.context.currentTime,.015)}refreshMixNodes();d.querySelector('small').textContent=(t.vol?20*Math.log10(t.vol):-Infinity).toFixed(1)+' dB'});const pan=d.querySelector('.pan');pan.addEventListener('pointerdown',e=>{if(e.button===0)pushHistory('mixer pan')});pan.addEventListener('change',commitHistory);pan.addEventListener('input',e=>{t.pan=+e.target.value;if(i===0&&masterPanner&&masterPanner.pan)masterPanner.pan.setTargetAtTime(t.pan/100,masterPanner.context.currentTime,.015);refreshMixNodes();d.querySelectorAll('small')[1].textContent='PAN '+(t.pan<0?'L'+-t.pan:t.pan>0?'R'+t.pan:'C')});VantaKnob.attach(pan,{defaultValue:0,bipolar:true,label:t.name+' Pan',format:v=>v===0?'Center':Math.abs(v)+'% '+(v<0?'L':'R')});d.querySelectorAll('button').forEach((b,j)=>b.addEventListener('click',e=>{e.stopPropagation();pushHistory('mixer toggle');if(j===0)t.mute=!t.mute;if(j===1)t.solo=!t.solo;if(j===2)t.phase=!t.phase;if(i===0&&masterPhase)masterPhase.gain.setTargetAtTime(t.phase?-1:1,masterPhase.context.currentTime,.015);if(i===0)window.__mixerMasterMute=t.mute;refreshMixNodes();const on=j===0?t.mute:j===1?t.solo:t.phase;b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));commitHistory()}));box.appendChild(d)});box.scrollLeft=scrollLeft;document.getElementById('insertTitle').textContent=tracks[selected].name+' · INSERT RACK';const slots=document.getElementById('insertSlots');slots.innerHTML='';for(let j=0;j<10;j++){const sl=tracks[selected].slots[j]||(tracks[selected].slots[j]={fx:'',on:true}),row=document.createElement('div');row.className='insertSlot';row.innerHTML='<b>SLOT '+(j+1)+'</b><select aria-label="Effect for slot '+(j+1)+'">'+mixerEffectOptions+'</select><button>'+(sl.on?'ON':'OFF')+'</button><button>↑</button><button>↓</button>';const sel=row.querySelector('select');sel.value=sl.fx;sel.addEventListener('change',()=>{pushHistory('insert effect');if(sl.fx!==sel.value&&(sel.value==='VANTA FUSE'||sel.value==='VANTA SOFT CLIP'))sl.params={};if(sl.fx!==sel.value&&sel.value==='VANTA GROSS')sl.params={grossVersion:1,mix:1,grossTime:Array(16).fill(0),grossVolume:Array(16).fill(1)};sl.fx=sel.value;commitHistory();if(window.__rebuildMixerEffects)window.__rebuildMixerEffects();if(window.__installFxPanels){if(row.nextElementSibling?.classList.contains('advFxPanel'))row.nextElementSibling.remove();window.__installFxPanels()}if(sl.fx==='PARAMETRIC EQ')document.getElementById('eqPanel').scrollIntoView({block:'nearest'})});row.querySelectorAll('button').forEach((b,k)=>b.addEventListener('click',()=>{pushHistory('insert slot');if(k===0){sl.on=!sl.on;b.textContent=sl.on?'ON':'OFF'}else{const to=k===1?j-1:j+1;if(to>=0&&to<10){const temp=tracks[selected].slots[to];tracks[selected].slots[to]=tracks[selected].slots[j];tracks[selected].slots[j]=temp}}commitHistory();if(window.__rebuildMixerEffects)window.__rebuildMixerEffects();renderMixer()}));slots.appendChild(row)}renderEQ();window.__refreshMixer=renderMixer;window.__renderEQ=renderEQ;startMixMeters()}
    // Measure the same peaking biquads used by the master chain, without
    // opening an audio device or modifying any audible nodes.
    let eqResponseContext=null,eqResponseNodes=null,eqResponseRate=0;
    function masterEQResponse(count){
      const sampleRate=actx&&actx.sampleRate||44100,Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
      const n=Math.max(2,count|0),frequencies=new Float32Array(n),values=new Float32Array(n);
      for(let i=0;i<n;i++)frequencies[i]=Math.min(sampleRate/2-1,20*Math.pow(1000,i/(n-1)));
      try{
        if(!Offline)throw new Error('OfflineAudioContext unavailable');
        if(!eqResponseNodes||eqResponseRate!==sampleRate){eqResponseContext=new Offline(1,1,sampleRate);eqResponseNodes=eq.bands.map(()=>eqResponseContext.createBiquadFilter());eqResponseRate=sampleRate}
        const magnitude=new Float32Array(n),phase=new Float32Array(n);
        eq.bands.forEach((b,i)=>{const filter=eqResponseNodes[i];filter.type=b.type;filter.frequency.value=b.f;filter.Q.value=b.q;filter.gain.value=b.g;filter.getFrequencyResponse(frequencies,magnitude,phase);for(let k=0;k<n;k++)values[k]+=20*Math.log10(Math.max(1e-10,magnitude[k]))});
      }catch(e){ // Graceful visual fallback on older browsers without offline biquads.
        eq.bands.forEach(b=>{for(let k=0;k<n;k++){const distance=Math.log2(frequencies[k]/b.f)*b.q;values[k]+=b.g*Math.exp(-distance*distance*2)}});
      }
      return values;
    }
    window.__masterEQResponse=masterEQResponse;
    // The graph is the master EQ, so visualize the existing post-EQ master
    // analyser rather than creating another audio connection or recording audio.
    let eqSpectrum=null,eqSpectrumVisible=false,eqSpectrumHadSignal=false;
    let eqCachedResponse=null,eqResponseKey='';
    function renderEQ(){
      const c=document.getElementById('eqCanvas');if(!c)return;
      const r=c.getBoundingClientRect(),dpr=devicePixelRatio||1;
      if(r.width&&r.height&&(c.width!==Math.round(r.width*dpr)||c.height!==Math.round(r.height*dpr))){c.width=Math.round(r.width*dpr);c.height=Math.round(r.height*dpr)}
      const x=c.getContext('2d'),w=c.width,h=c.height;x.clearRect(0,0,w,h);x.fillStyle=token('--bg-panel')||token('--panel');x.fillRect(0,0,w,h);
      if(eqSpectrum&&eqSpectrumHadSignal&&masterAnalyser){
        // Map FFT bins to the same logarithmic 20 Hz–20 kHz axis as the EQ.
        // Max-pooling avoids losing narrow high-frequency peaks between pixels.
        const points=Math.min(180,Math.max(64,Math.round(r.width/2))),binHz=masterAnalyser.context.sampleRate/masterAnalyser.fftSize;
        x.beginPath();x.moveTo(0,h);
        for(let i=0;i<=points;i++){
          const lo=20*Math.pow(1000,Math.max(0,(i-.5)/points)),hi=20*Math.pow(1000,Math.min(1,(i+.5)/points));
          const first=Math.max(1,Math.round(lo/binHz)),last=Math.min(eqSpectrum.length-1,Math.max(first,Math.round(hi/binHz)));
          let peak=0;for(let k=first;k<=last;k++)peak=Math.max(peak,eqSpectrum[k]);
          x.lineTo(i/points*w,h-(peak/255)*h*.88);
        }
        x.lineTo(w,h);x.closePath();x.fillStyle=token('--accent')||token('--red');x.globalAlpha=.20;x.fill();x.globalAlpha=.55;x.lineWidth=dpr;x.strokeStyle=token('--accent')||token('--red');x.stroke();x.globalAlpha=1;
      }
      x.strokeStyle=token('--dim');x.globalAlpha=.3;for(let i=0;i<7;i++){let yy=i*h/6;x.beginPath();x.moveTo(0,yy);x.lineTo(w,yy);x.stroke()}for(let i=0;i<9;i++){let xx=i*w/8;x.beginPath();x.moveTo(xx,0);x.lineTo(xx,h);x.stroke()}x.globalAlpha=1;
      const toX=f=>Math.log(f/20)/Math.log(1000)*w,toY=g=>(18-g)/36*h;
      const responseCount=Math.min(512,Math.max(100,Math.round(w))),responseKey=responseCount+'|'+(actx&&actx.sampleRate||44100)+'|'+eq.bands.map(b=>[b.type,b.f,b.g,b.q].join(',')).join(';');if(!eqCachedResponse||eqResponseKey!==responseKey){eqCachedResponse=masterEQResponse(responseCount);eqResponseKey=responseKey}const response=eqCachedResponse;x.strokeStyle=token('--accent')||token('--red');x.lineWidth=2*dpr;x.beginPath();response.forEach((db,i)=>{const xx=i/(response.length-1)*w,yy=toY(Math.max(-18,Math.min(18,db)));if(i)x.lineTo(xx,yy);else x.moveTo(xx,yy)});x.stroke();
      eq.bands.forEach((b,i)=>{x.beginPath();x.arc(toX(b.f),toY(b.g),7*dpr,0,Math.PI*2);x.fillStyle=token('--accent')||token('--red');x.fill();x.fillStyle=token('--accentTxt2')||'#fff';x.font='bold '+(9*dpr)+'px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(i+1,toX(b.f),toY(b.g))});
    }
    window.__renderEQ=renderEQ;
    const eqCanvas=document.getElementById('eqCanvas');
    if('IntersectionObserver' in window){
      new IntersectionObserver(entries=>{eqSpectrumVisible=entries.some(e=>e.isIntersecting&&e.intersectionRect.width>0&&e.intersectionRect.height>0);if(!eqSpectrumVisible){eqSpectrum=null;eqSpectrumHadSignal=false}}).observe(eqCanvas);
    }else eqSpectrumVisible=true;
    let eqSpectrumLastDraw=0;
    setInterval(()=>{
      if(document.hidden||!eqSpectrumVisible||!eqCanvas.getClientRects().length)return;
      const now=performance.now(),interval=window.__uiPerformance&&window.__uiPerformance.critical?200:window.__uiPerformance&&window.__uiPerformance.light?100:50;
      if(now-eqSpectrumLastDraw<interval)return;
      const analyser=typeof masterAnalyser!=='undefined'&&masterAnalyser;
      if(!analyser||!actx||actx.state!=='running'){
        if(eqSpectrumHadSignal){eqSpectrumHadSignal=false;eqSpectrum=null;renderEQ()}
        return;
      }
      if(!eqSpectrum||eqSpectrum.length!==analyser.frequencyBinCount)eqSpectrum=new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(eqSpectrum);
      const hasSignal=eqSpectrum.some(value=>value>0);
      if(hasSignal||eqSpectrumHadSignal){eqSpectrumHadSignal=hasSignal;renderEQ();eqSpectrumLastDraw=now}
    },50);
    let dragBand=-1;const ec=eqCanvas;ec.addEventListener('pointerdown',e=>{const r=ec.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*ec.width,y=(e.clientY-r.top)/r.height*ec.height;dragBand=eq.bands.reduce((best,b,i)=>{const xx=Math.log(b.f/20)/Math.log(1000)*ec.width,yy=(18-b.g)/36*ec.height;return Math.hypot(xx-x,yy-y)<best.dist?{i,dist:Math.hypot(xx-x,yy-y)}:best},{i:0,dist:Infinity}).i;ec.setPointerCapture(e.pointerId);moveEQ(e)});ec.addEventListener('pointermove',e=>{if(dragBand>=0)moveEQ(e)});ec.addEventListener('pointerup',()=>dragBand=-1);ec.addEventListener('pointercancel',()=>dragBand=-1);ec.addEventListener('wheel',e=>{const r=ec.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*ec.width,y=(e.clientY-r.top)/r.height*ec.height,b=eq.bands.reduce((a,b,i)=>Math.hypot(Math.log(b.f/20)/Math.log(1000)*ec.width-x,(18-b.g)/36*ec.height-y)<a.d?{i,d:Math.hypot(Math.log(b.f/20)/Math.log(1000)*ec.width-x,(18-b.g)/36*ec.height-y)}:a,{i:0,d:1e9});eq.bands[b.i].q=Math.max(.3,Math.min(12,eq.bands[b.i].q*(e.deltaY<0?1.12:.89)));applyEQ();e.preventDefault()},{passive:false});function moveEQ(e){const r=ec.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*ec.width,y=(e.clientY-r.top)/r.height*ec.height,b=eq.bands[dragBand];b.f=Math.max(20,Math.min(20000,20*Math.pow(1000,x/ec.width)));b.g=Math.max(-18,Math.min(18,18-y/ec.height*36));applyEQ()}function applyEQ(){const arr=eq.nodes; // update any existing context graphs
      [actx].forEach(c=>{if(!c)return;const ns=eq.nodes.get(c);if(ns)ns.forEach((n,i)=>{const b=eq.bands[i];n.frequency.setTargetAtTime(b.f,c.currentTime,.012);n.Q.setTargetAtTime(b.q,c.currentTime,.012);n.gain.setTargetAtTime(b.g,c.currentTime,.012)})});document.getElementById('eqRead').textContent=eq.bands.map((b,i)=>(i+1)+': '+Math.round(b.f)+' Hz / '+b.g.toFixed(1)+' dB / Q '+b.q.toFixed(1)).join(' · ');renderEQ()}
    // Playlist clip store; clips are draggable/resizable and preview the source notes.
    const clips=[];const trFlags=Array.from({length:16},()=>({mute:false,solo:false,lock:false,group:false,h:0,name:''}));let clipId=0;let plBars=64,plWin={start:0,end:64};
    window.__playlistClips=clips;window.__playlistTrackFlags=trFlags;window.__playlistClipId=function(){return ++clipId;};window.__restorePlaylist=function(data){clips.splice(0,clips.length);if(data){state.loopSel=!!data.loopSel;if(Number.isFinite(+data.loopStart))state.loopStart=+data.loopStart;if(Number.isFinite(+data.loopEnd))state.loopEnd=+data.loopEnd;if(data.behindClips)state.behindClips=String(data.behindClips);state.glassHeaders=!!data.glassHeaders;if(window.__applyBehind&&data.behindClips)window.__applyBehind(state.behindClips);if(window.__applyGlassHeaders)window.__applyGlassHeaders(state.glassHeaders)}trFlags.forEach((t,i)=>Object.assign(t,(data&&data.tracks&&data.tracks[i])||{}));(data&&Array.isArray(data.clips)?data.clips:[]).forEach(c=>{if(c&&Number.isFinite(+c.bar)&&Number.isFinite(+c.track)&&Number.isFinite(+c.layer))clips.push({id:++clipId,track:Math.max(0,Math.min(15,+c.track|0)),bar:Math.max(0,+c.bar),len:Math.max(0.25,+c.len),layer:Math.max(0,Math.min(state.layers.length-1,+c.layer|0)),pad:c.pad==null?null:+c.pad,muted:!!c.muted,tScale:Number.isFinite(+c.tScale)&&+c.tScale>0?+c.tScale:1,tOff:Number.isFinite(+c.tOff)?+c.tOff:0})});renderPlaylist()};const oldProjectData=projectData;projectData=function(){const d=oldProjectData();d.playlist={clips:clips.map(c=>({track:c.track,bar:c.bar,len:c.len,layer:c.layer,pad:c.pad==null?null:+c.pad,muted:!!c.muted,tScale:c.tScale||1,tOff:c.tOff||0})),tracks:trFlags.map(t=>({mute:!!t.mute,solo:!!t.solo,lock:!!t.lock,group:!!t.group,h:+t.h||0,name:t.name||''})),loopSel:!!state.loopSel,loopStart:state.loopStart,loopEnd:state.loopEnd,behindClips:state.behindClips||'cel',glassHeaders:!!state.glassHeaders};d.mixer=tracks.map(t=>({vol:t.vol,pan:t.pan,mute:t.mute,solo:t.solo,phase:t.phase,sidechainTo:t.sidechainTo||0,slots:t.slots}));return d};window.__restoreMixer=data=>{if(!Array.isArray(data))return;data.slice(0,17).forEach((x,i)=>{if(x){Object.assign(tracks[i],x);if(!Array.isArray(tracks[i].slots))tracks[i].slots=Array.from({length:10},()=>({fx:'',on:true}))}});window.__mixerMasterPhase=!!tracks[0].phase;window.__mixerMasterPan=tracks[0].pan;refreshMixNodes();renderMixer();if(window.__rebuildMixerEffects)window.__rebuildMixerEffects();if(window.__refreshSidechainRoutes)window.__refreshSidechainRoutes()};const originalTotalBeats=totalBeats;totalBeats=function(){const adv=window.__advancedPlaylist||{audio:[],automation:[]};if(state.transportMode==='song'&&(clips.length||adv.audio.length||adv.automation.length))return Math.max(originalTotalBeats(),...clips.map(c=>(c.bar+c.len)*4),...adv.audio.map(c=>(c.bar+c.len)*4),...adv.automation.map(c=>(c.bar+c.len)*4));return originalTotalBeats()};
    // Only generated repeats stop at the next pattern on the same track;
    // explicitly overlapping clips remain as authored.
    function repeatEnds(){
      const ends=new Map(),groups=new Map(),songEnd=totalBeats()/4;
      clips.forEach(c=>{if(!groups.has(c.track))groups.set(c.track,[]);groups.get(c.track).push(c)});
      groups.forEach(group=>{
        group.sort((a,b)=>b.bar-a.bar);let previous=Infinity,next=Infinity;
        group.forEach(c=>{if(c.bar<previous-1e-9)next=previous;ends.set(c,Math.max(c.bar+c.len,Math.min(songEnd,next)));previous=c.bar});
      });return ends;
    }
    window.__patternClipLength=function(li,pad){
      const L=state.layers[li];if(!L)return 1;let end=0;
      L.notes.forEach(n=>{if(pad==null||PITCH_MAX-n.pitch===pad)end=Math.max(end,n.start+n.len)});
      return Math.max(1,Math.ceil((end-1e-9)/4));
    };
    window.__playlistNotesForLayer=function(li,from,to){
      const out=[],ends=repeatEnds(),solo=trFlags.some(x=>x.solo),bounded=Number.isFinite(from)&&Number.isFinite(to);
      clips.forEach(cl=>{
        const flags=trFlags[cl.track]||{};if(cl.layer!==li||flags.mute||(solo&&!flags.solo)||cl.muted)return;
        const L=state.layers[li];if(!L||!(cl.len>0))return;
        const start=cl.bar*4,period=cl.len*4,end=ends.get(cl)*4,st=cl.tScale||1,off=cl.tOff||0;
        const first=bounded?Math.max(0,Math.floor((from-start)/period)):0;
        const last=bounded?Math.min(end,to):end;
        for(let k=first;start+k*period<last-1e-9;k++){
          const cycle=start+k*period,cycleEnd=Math.min(cycle+period,end);
          L.notes.forEach(n=>{
            if(cl.pad!=null&&PITCH_MAX-n.pitch!==cl.pad)return;
            const pos=cycle+(n.start+off)*st;
            if(pos<cycle-1e-9||pos>=cycleEnd-1e-9||(bounded&&(pos<from-1e-9||pos>=to-1e-9)))return;
            out.push(Object.assign({},n,{id:String(n.id)+'_c'+cl.id+'_r'+k,start:pos,len:Math.min(n.len*st,cycleEnd-pos)}));
          });
        }
      });return out;
    };const originalBuildEvents=buildEvents,originalBuildSlides=buildSlideEvents;buildEvents=function(layerIndex,from,to){if(state.transportMode!=='song'||!clips.length)return originalBuildEvents(layerIndex);const out=[];state.layers.forEach((L,li)=>{if(layerIndex!=null&&li!==layerIndex||!L||L.muted||(anySolo()&&!L.solo)||isDrumLayer(L))return;window.__playlistNotesForLayer(li,from,to).forEach(n=>{if(!n.slide)out.push({kind:'note',layer:li,n})})});return out.sort((a,b)=>a.n.start-b.n.start)};buildSlideEvents=function(layerIndex){if(state.transportMode!=='song'||!clips.length)return originalBuildSlides(layerIndex);const out=[];state.layers.forEach((L,li)=>{if(layerIndex!=null&&li!==layerIndex||!L||L.muted||(anySolo()&&!L.solo)||isDrumLayer(L)||!L.notes.some(n=>n.slide))return;const ns=window.__playlistNotesForLayer(li);ns.forEach(n=>{if(!n.slide)return;const plan=slidePlan(ns,n);if(plan.host)out.push({kind:'slide',layer:li,n,plan})})});return out.sort((a,b)=>a.plan.startBeat-b.plan.startBeat)};
    function renderPlaylist(){
      const grid=document.getElementById('plGrid');if(!grid)return;
      const themeSel=document.getElementById('plClipTheme'),playlistEl=document.getElementById('playlistView');
      if(playlistEl&&themeSel){playlistEl.dataset.clipTheme=themeSel.value;playlistEl.dataset.blockTheme=themeSel.value;
        themeSel.onchange=()=>{playlistEl.dataset.clipTheme=themeSel.value;playlistEl.dataset.blockTheme=themeSel.value;renderPlaylist();if(window.__renderAdvanced)window.__renderAdvanced()}}
      const adv=window.__advancedPlaylist||{audio:[],automation:[]};
      const cellW=()=>{if(playlistEl){const v=parseFloat(playlistEl.style.getPropertyValue('--plCell'));if(v)return v}return 36};
      const trackW=()=>{const el=grid.querySelector('.plTrack');return el?el.getBoundingClientRect().width||142:142};
      const snapQ=window.__plSnapQ||(v=>v);
      const zOf=type=>{const base={pattern:4,audio:5,auto:6};const f=window.__plFocus||'pattern';return base[type]+(f===type?2:0)};
      window.__plZOf=zOf;
      const badge=t=>{
        const p=clips.some(c=>c.track===t),a=adv.audio.some(c=>c.track===t),u=adv.automation.some(c=>c.track===t);
        const n=(p?1:0)+(a?1:0)+(u?1:0);
        return n>1?'MIX':a?'AUD':u?'AUT':'PAT';
      };
      const tw0=142,cw0=cellW();
      const sc0=document.querySelector('.plScroll');
      const sl0=sc0?sc0.scrollLeft:0,vw0=sc0?sc0.clientWidth:1200;
      let farBar=0;
      clips.forEach(c=>{farBar=Math.max(farBar,c.bar+c.len)});
      (adv.audio||[]).forEach(c=>{farBar=Math.max(farBar,c.bar+c.len)});
      (adv.automation||[]).forEach(c=>{farBar=Math.max(farBar,c.bar+c.len)});
      plBars=Math.max(64,Math.ceil((sl0+vw0-tw0)/cw0)+12,Math.ceil(farBar)+8);
      const winStart=Math.max(0,Math.floor((sl0-tw0)/cw0)-12);
      const winEnd=Math.min(plBars,Math.max(winStart+8,Math.ceil((sl0+vw0-tw0)/cw0)+12));
      plWin={start:winStart,end:winEnd};
      window.__plWin=plWin;window.__plBars=plBars;
      grid.style.width='calc(142px + '+plBars+' * var(--plCell,36px))';
      const rowTpl='142px repeat('+winEnd+',var(--plCell,36px))';
      const arrLbl=playlistEl?Array.from(playlistEl.querySelectorAll('.viewHead span')).find(x=>/^ARRANGEMENT/.test(x.textContent||'')):null;
      if(arrLbl){arrLbl.textContent='ARRANGEMENT \u00b7 '+plBars+' BARS';arrLbl.title='Dashed patterns repeat until another pattern on the track or the song end';}
      grid.innerHTML='';
      const headEl=document.createElement('div');headEl.className='plHead';headEl.style.gridTemplateColumns=rowTpl;
      let hh='<div>TRACK / BAR</div>';
      for(let b=winStart;b<winEnd;b++)hh+='<div style="grid-column:'+(b+2)+'">'+(b+1)+'</div>';
      headEl.innerHTML=hh;grid.appendChild(headEl);
      for(let t=0;t<16;t++){
        const F=trFlags[t];
        const row=document.createElement('div');row.className='plRow';row.dataset.track=t;row.style.gridTemplateColumns=rowTpl;
        if(F.h)row.style.height=F.h+'px';
        const h=document.createElement('div');h.className='plTrack';
        h.innerHTML='<div class="trRow1"><b title="Double-click to rename">'+(F.name||('Track '+(t+1)))+'</b><span class="trBadge" title="Track mode — derived from the clips on this track">'+badge(t)+'</span></div>'+
          '<div class="trRow2"><button class="trM'+(F.mute?' on':'')+'" title="Mute">M</button><button class="trS'+(F.solo?' on':'')+'" title="Solo">S</button>'+
          '<button class="trIco'+(F.lock?' on':'')+'" title="Lock to content">L</button><button class="trIco'+(F.group?' on':'')+'" title="Group with above">G</button></div>'+
          '<i class="trGrip" title="Drag to resize this track"></i>';
        const linked=x=>{const s=[x];if(trFlags[x].group&&x>0)s.push(x-1);if(trFlags[x+1]&&trFlags[x+1].group&&x+1<15)s.push(x+1);return s};
        h.querySelector('.trM').addEventListener('click',e=>{e.stopPropagation();pushHistory('playlist track');const v=!F.mute;linked(t).forEach(i=>trFlags[i].mute=v);commitHistory();renderPlaylist()});
        h.querySelector('.trS').addEventListener('click',e=>{e.stopPropagation();pushHistory('playlist track');const v=!F.solo;linked(t).forEach(i=>trFlags[i].solo=v);commitHistory();renderPlaylist()});
        h.querySelector('.trRow2 button:nth-child(3)').addEventListener('click',e=>{e.stopPropagation();pushHistory('playlist track');F.lock=!F.lock;commitHistory();renderPlaylist();toast(F.lock?'TRACK LOCKED':'TRACK UNLOCKED')});
        h.querySelector('.trRow2 button:nth-child(4)').addEventListener('click',e=>{e.stopPropagation();if(t===0){toast('NO TRACK ABOVE');return}pushHistory('playlist track');F.group=!F.group;commitHistory();renderPlaylist();toast(F.group?'GROUPED WITH ABOVE':'UNGROUPED')});
        const nameEl=h.querySelector('b');
        nameEl.addEventListener('dblclick',e=>{e.stopPropagation();const v=prompt('TRACK NAME',F.name||('Track '+(t+1)));if(v!=null){pushHistory('rename track');F.name=String(v).slice(0,24);commitHistory();renderPlaylist()}});
        h.addEventListener('contextmenu',e=>{
          e.preventDefault();
          const m=document.createElement('div');m.className='flMenu';m.style.left=Math.min(e.clientX,window.innerWidth-210)+'px';m.style.top=Math.min(e.clientY,window.innerHeight-200)+'px';
          const mi=(label,fn)=>{const d=document.createElement('div');d.className='mi';d.textContent=label;d.addEventListener('click',()=>{m.remove();fn()});return d};
          m.append(
            mi('Rename, color and size…',()=>{const v=prompt('TRACK NAME',F.name||('Track '+(t+1)));if(v!=null){pushHistory('rename track');F.name=String(v).slice(0,24);commitHistory();renderPlaylist()}}),
            mi(F.lock?'Unlock content':'Lock to content',()=>{pushHistory('playlist track');F.lock=!F.lock;commitHistory();renderPlaylist()}),
            t>0?mi(F.group?'Un-group from above':'Group with above',()=>{pushHistory('playlist track');F.group=!F.group;commitHistory();renderPlaylist()}):document.createTextNode(''),
            mi('Reset size',()=>{pushHistory('playlist track');F.h=0;commitHistory();renderPlaylist()}),
            mi(F.mute?'Unmute track':'Mute track',()=>{pushHistory('playlist track');linked(t).forEach(i=>trFlags[i].mute=!F.mute);commitHistory();renderPlaylist()}),
            mi(F.solo?'Unsolo track':'Solo track',()=>{pushHistory('playlist track');linked(t).forEach(i=>trFlags[i].solo=!F.solo);commitHistory();renderPlaylist()})
          );
          document.body.appendChild(m);
          const off=ev=>{if(!m.contains(ev.target)){m.remove();document.removeEventListener('mousedown',off)}};
          setTimeout(()=>document.addEventListener('mousedown',off),0);
        });
        const grip=h.querySelector('.trGrip');
        grip.addEventListener('pointerdown',e=>{
          e.preventDefault();e.stopPropagation();
          const sy=e.clientY,h0=row.getBoundingClientRect().height;
          const mv=ev=>{row.style.height=Math.max(22,Math.min(160,Math.round(h0+(ev.clientY-sy))))+'px'};
          const up=()=>{window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);
            const nh=Math.round(row.getBoundingClientRect().height);
            if(nh!==F.h){pushHistory('resize track');F.h=nh;commitHistory()}};
          window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);
        });
        row.appendChild(h);
        for(let bar=winStart;bar<winEnd;bar++){
          const c=document.createElement('div');c.className='plCell'+(bar%4===0?' bar':'');c.dataset.track=t;c.dataset.bar=bar;c.style.gridColumn=String(bar+2);
          c.addEventListener('click',e=>{
            if(e.target.closest('.plClip'))return;
            pushHistory('playlist clip');
            clips.push({id:++clipId,track:t,bar,len:window.__patternClipLength(state.active),layer:state.active});
            commitHistory();renderPlaylist();
          });
          row.appendChild(c);
        }
        grid.appendChild(row);
      }
      const rowEls={};grid.querySelectorAll('.plRow').forEach(r=>{rowEls[r.dataset.track]=r});
      const repeatLimits=repeatEnds();
      if(state.transportMode==='song')clips.forEach(cl=>{
        const row=rowEls[cl.track];if(!row||!(cl.len>0))return;
        const end=repeatLimits.get(cl),first=Math.max(1,Math.floor((winStart-cl.bar)/cl.len));
        for(let k=first;cl.bar+k*cl.len<Math.min(end,winEnd);k++){
          const bar=cl.bar+k*cl.len,width=Math.min(cl.len,end-bar);if(bar+width<=winStart)continue;
          const ghost=document.createElement('div');ghost.className='plRepeat'+(cl.muted?' muted':'');ghost.setAttribute('aria-hidden','true');
          ghost.style.left='calc(142px + var(--plCell,36px) * '+bar+' + 1px)';ghost.style.width='calc(var(--plCell,36px) * '+width+' - 3px)';
          ghost.textContent='↻ '+((cl.pad!=null&&state.drums[cl.pad])?state.drums[cl.pad].name:((state.layers[cl.layer]&&state.layers[cl.layer].name)||'PATTERN'));
          row.appendChild(ghost);
        }
      });
      clips.forEach(cl=>{
        if(!(cl.bar<winEnd&&cl.bar+cl.len>winStart))return;
        const cell=rowEls[cl.track];
        if(!cell)return;
        const clip=document.createElement('div');
        clip.className='plClip'+(cl.muted?' muted':'')+(cl.sel?' sel':'');
        clip.dataset.cid=cl.id;
        clip.style.left='calc(142px + var(--plCell,36px) * '+cl.bar+' + 1px)';
        clip.style.right='auto';
        clip.style.width='calc(var(--plCell,36px) * '+cl.len+' - 3px)';
        clip.style.zIndex=String(zOf('pattern'));
        clip.innerHTML='<span>'+((cl.pad!=null&&state.drums[cl.pad])?state.drums[cl.pad].name:((state.layers[cl.layer]&&state.layers[cl.layer].name)||'PATTERN'))+'</span><i class="resize"></i>';
        const cv=document.createElement('canvas');cv.width=256;cv.height=48;clip.prepend(cv);
        const cx=cv.getContext('2d');
        const st=cl.tScale||1,off=cl.tOff||0;
        const notes=((state.layers[cl.layer]||layer()).notes).filter(function(n){return cl.pad==null||PITCH_MAX-n.pitch===cl.pad;});
        cx.strokeStyle=(getComputedStyle(playlistEl).getPropertyValue('--plBlockText').trim()||token('--accentTxt2'));
        cx.globalAlpha=.85;
        notes.forEach(n=>{
          if(n.slide)return;
          const s1=(n.start+off)*st,s2=s1+n.len*st,span=cl.len*4;
          if(s1>=span||s2<=0)return;
          cx.beginPath();
          cx.moveTo((Math.max(0,s1)/span)*256,42-n.pitch%36);
          cx.lineTo((Math.min(span,s2)/span)*256,42-n.pitch%36);
          cx.stroke();
        });
        clip.addEventListener('contextmenu',e=>{
          e.preventDefault();
          pushHistory('delete playlist clip');
          clips.splice(clips.indexOf(cl),1);
          commitHistory();renderPlaylist();
        });
        clip.addEventListener('pointerdown',e=>{
          if(e.button===2)return;
          const tool=window.__plTool||'pencil';
          if(tool!=='pencil'&&tool!=='brush'&&tool!=='slip')return;
          const F=trFlags[cl.track]||{};
          if(F.lock){e.stopPropagation();toast('TRACK LOCKED');return}
          const resizing=e.target.classList.contains('resize');
          const sx=e.clientX,sy=e.clientY,oldBar=cl.bar,oldLen=cl.len,oldTrack=cl.track,t0=cl.tScale||1,t0off=cl.tOff||0;
          const cw=cellW();
          const set=window.__plMoveSet?window.__plMoveSet(cl):[cl];
          set.forEach(o=>{o._b0=o.bar});
          clip.setPointerCapture(e.pointerId);
          pushHistory(resizing?'resize playlist clip':(tool==='slip'?'slip playlist clip':'move playlist clip'));
          const move=ev=>{
            const dx=(ev.clientX-sx)/cw;
            if(resizing){
              const nl=Math.max(0.25,+snapQ(oldLen+dx).toFixed(4));
              if(window.__plStretch){cl.tScale=Math.max(.05,t0*(nl/oldLen))}
              cl.len=nl;
              clip.style.width='calc(var(--plCell,36px) * '+nl+' - 3px)';
            }else if(tool==='slip'){
              cl.tOff=+(t0off+dx*4).toFixed(4);
            }else{
              const nb=Math.max(0,+snapQ(oldBar+dx).toFixed(4));
              cl.bar=nb;
              clip.style.left='calc(142px + var(--plCell,36px) * '+nb+' + 1px)';
              const dt=Math.round((ev.clientY-sy)/34);
              if(dt)cl.track=Math.max(0,Math.min(15,oldTrack+dt));
              set.forEach(o=>{
                if(o===cl)return;
                o.bar=Math.max(0,+snapQ((o._b0==null?o.bar:o._b0)+dx).toFixed(4));
                const el=grid.querySelector('.plClip[data-cid="'+o.id+'"]');
                if(el)el.style.transform='translateX('+(dx*cw)+'px)';
              });
            }
          };
          const up=()=>{
            clip.removeEventListener('pointermove',move);
            set.forEach(o=>{delete o._b0;const el=grid.querySelector('.plClip[data-cid="'+o.id+'"]');if(el)el.style.transform=''});
            commitHistory();renderPlaylist();
          };
          clip.addEventListener('pointerup',up,{once:true});
          clip.addEventListener('pointermove',move);
        });
        cell.appendChild(clip);
      });
      const sc=document.querySelector('.plScroll');
      if(sc){
        if(!sc.__plWinBound){sc.__plWinBound=true;
          sc.addEventListener('scroll',()=>{
            if(sc.__winRaf)return;
            sc.__winRaf=requestAnimationFrame(()=>{
              sc.__winRaf=0;
              if(!grid.isConnected)return;
              const cwN=cellW(),v0=(sc.scrollLeft-142)/cwN,v1=(sc.scrollLeft+sc.clientWidth-142)/cwN;
              if(Math.max(64,Math.ceil(v1)+12)>plBars||(Math.floor(v0)<plWin.start+6||Math.ceil(v1)>plWin.end-6)){
                renderPlaylist();
                if(window.__renderAdvanced)window.__renderAdvanced();
              }
            });
          },{passive:true});
        }
        if(sc.__plRaf)cancelAnimationFrame(sc.__plRaf);
        let ph=sc.querySelector('.plPlayhead');if(!ph){ph=document.createElement('div');ph.className='plPlayhead';sc.appendChild(ph)}
        let band=sc.querySelector('.plLoopBand');if(!band){band=document.createElement('div');band.className='plLoopBand';sc.appendChild(band)}
        const updateBand=()=>{
          const tw=trackW(),cw=cellW();
          if(state.loopSel&&state.loopEnd>state.loopStart){
            band.style.display='block';
            band.style.left=(tw+(state.loopStart/4)*cw)+'px';
            band.style.width=Math.max(2,((state.loopEnd-state.loopStart)/4)*cw)+'px';
          }else band.style.display='none';
        };
        window.__plUpdateLoopBand=updateBand;
        const paint=()=>{
          if(!ph.isConnected){sc.__plRaf=0;return}
          const beat=state.playing?currentPlayhead():state.playhead;
          const tw=trackW(),cw=cellW();
          ph.style.left=Math.max(tw+sc.scrollLeft,tw+Math.max(0,beat/4)*cw)+'px'; /* tuck under the header column when scrolled past */
          updateBand();
          sc.__plRaf=(state.playing||document.body.dataset.view==='playlist')?requestAnimationFrame(paint):0;
        };
        paint();
        const head=grid.querySelector('.plHead');
        head.addEventListener('pointerdown',e=>{
          if(e.button!==0)return;
          const r=sc.getBoundingClientRect();
          const beatAt=ev=>Math.max(0,((ev.clientX-r.left+sc.scrollLeft-trackW())/cellW())*4);
          const b0=beatAt(e);let moved=false;
          // A drag no longer creates a loop. Ignore it rather than accidentally
          // seeking; a normal click still moves the playhead.
          const mv=ev=>{if(Math.abs(ev.clientX-e.clientX)>4||Math.abs(ev.clientY-e.clientY)>4)moved=true};
          const up=()=>{
            window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);
            if(!moved){
              state.playhead=b0;
              if(state.playing){stopPlay();startPlay(b0,false)}else requestDraw();
            }
          };
          window.addEventListener('pointermove',mv);window.addEventListener('pointerup',up);
        });
        head.addEventListener('contextmenu',e=>{
          e.preventDefault();
          if(!state.loopSel)return;
          pushHistory('clear loop');
          state.loopSel=false;state.loopStart=0;state.loopEnd=totalBeats();
          commitHistory();updateBand();toast('LOOP CLEARED');
        });
      }
      window.__refreshPlaylist=renderPlaylist;
    }
    window.__drawVis=drawVis;
    // Side effects: preserve theme-reactivity and resize canvas for theme/device pixel ratio.
    const obs=new MutationObserver(()=>{if(document.body.dataset.view==='mixer')renderEQ();drawVis(true)});obs.observe(document.body,{attributes:true,attributeFilter:['data-theme']});
    window.addEventListener('resize',()=>{renderEQ();drawVis(true)});
    window.__refreshPlaylist=renderPlaylist;window.__flPlaylist={get clips(){return clips},mk:function(o){o.id=++clipId;clips.push(o);return o},render:renderPlaylist};window.__refreshMixer=renderMixer;window.__drawVis=drawVis;window.__mixerSelected=function(){return selected;};window.__selectMixerTrack=function(i){selected=Math.max(0,Math.min(16,+i||0));renderMixer();};
    subSwap();
  }
  function takeInto(id,parent){const e=document.getElementById(id);if(e)parent.appendChild(e)}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(initUpgrade,0));else setTimeout(initUpgrade,0);
})();
