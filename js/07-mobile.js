(function(){
const css=`
#mobileStudio,#mobileBottom,#mobileMore,#mobileKeyboard{display:none}
body[data-layout=mobile]{--mobileNavH:62px;background:var(--ink);touch-action:pan-x pan-y}
body[data-layout=mobile] #app{height:100dvh;min-height:100dvh;width:100vw;overflow:hidden}
body[data-layout=mobile] #toolbar,body[data-layout=mobile] #flBar{display:none!important}
body[data-layout=mobile] #mobileStudio{display:flex;flex-direction:column;flex:0 0 auto;z-index:70;background:var(--tbTop);border-bottom:1px solid var(--line2);padding-top:env(safe-area-inset-top);box-shadow:0 3px 18px var(--shadow)}
body[data-layout=mobile] .msTop{height:47px;display:flex;align-items:center;padding:0 10px;gap:8px}
body[data-layout=mobile] .msBrand{width:31px;height:31px;border:1px solid var(--red);display:grid;place-items:center;color:var(--accentTxt2);font-weight:900;font-size:13px;background:var(--accentSoft)}
body[data-layout=mobile] .msTitle{display:flex;flex-direction:column;gap:2px;flex:1;min-width:0}
body[data-layout=mobile] .msTitle b{color:var(--hi);font-size:10px;letter-spacing:.14em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body[data-layout=mobile] .msTitle small{font-size:7px;color:var(--dim);letter-spacing:.13em}
body[data-layout=mobile] .msIcon{height:34px;min-width:34px;padding:0 8px;border:1px solid var(--line2);background:var(--panel);color:var(--hi);font-size:13px;touch-action:manipulation}
body[data-layout=mobile] .msPlay{height:37px;min-width:52px;border-color:var(--red);background:var(--red);color:var(--onInk);font-size:12px;font-weight:800}
body[data-layout=mobile] .msTransport{height:36px;display:flex;align-items:center;gap:7px;padding:0 10px;background:var(--tbBot);border-top:1px solid var(--line);font-size:8px;color:var(--dim)}
body[data-layout=mobile] .msSeg{display:flex;border:1px solid var(--line2);height:25px}
body[data-layout=mobile] .msSeg button{height:23px;padding:0 10px;border:0;background:var(--panel);font-size:8px;letter-spacing:.1em;color:var(--dim);font-weight:800}
body[data-layout=mobile] .msSeg button.on{background:var(--red2);color:var(--onInk)}
body[data-layout=mobile] .msTempo{display:flex;align-items:center;gap:4px;margin-left:auto;color:var(--dim)}
body[data-layout=mobile] .msTempo input{width:46px;height:25px;text-align:center;font-size:11px;color:var(--hi);background:var(--field);border:1px solid var(--line2)}
body[data-layout=mobile] #mobileKeyboard{display:none;position:absolute;left:6px;right:6px;bottom:5px;z-index:10;height:132px;padding:7px;background:var(--card);border:1px solid var(--line3);border-radius:8px;box-shadow:0 5px 24px var(--shadow)}body[data-layout=mobile] #mobileKeyboard.show{display:block}body[data-layout=mobile] .mkTop{height:22px;display:flex;justify-content:space-between;align-items:center;color:var(--dim);font-size:8px;letter-spacing:.14em}body[data-layout=mobile] .mkTop button{height:21px;font-size:8px}body[data-layout=mobile] .mkRow{height:92px;display:grid;grid-template-columns:repeat(13,minmax(0,1fr));gap:2px}body[data-layout=mobile] .mkKey{height:100%;min-width:0;padding:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;border:1px solid var(--line3);border-radius:0 0 4px 4px;font-size:8px;touch-action:none}.mkKey.white{background:var(--panel2);color:var(--hi)}.mkKey.black{background:var(--keyBlk);color:#fff;border-color:var(--keyBlk2);margin:0 -3px;z-index:1}.mkKey small{font-size:6px;color:var(--dim)}.mkKey.down{background:var(--red);color:var(--onInk)}body[data-layout=mobile] #mobileBottom{display:grid;grid-template-columns:repeat(4,1fr);height:46px;padding:0 4px;flex:0 0 auto;z-index:72;background:var(--tbTop);border-top:1px solid var(--line2);border-bottom:1px solid var(--line2)}
body[data-layout=mobile] .mbTab{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;background:transparent;border:0;border-top:2px solid transparent;color:var(--dim);font-size:8px;letter-spacing:.1em;touch-action:manipulation}
body[data-layout=mobile] .mbTab i{font-style:normal;font-size:17px;line-height:17px;color:var(--dim)}
body[data-layout=mobile] .mbTab.active{color:var(--accentTxt2);border-top-color:var(--red);background:var(--accentSoft)}
body[data-layout=mobile] .mbTab.active i{color:var(--accentTxt2)}
body[data-layout=mobile] #stage{min-height:0;flex:1 1 auto;padding-top:34px!important;padding-bottom:0;overflow:hidden}
body[data-layout=mobile].mobile-nonpiano #stage{padding-top:0!important}
body[data-layout=mobile] #pianoStrip{height:34px;top:0!important;padding:3px 8px;overflow-x:auto;overflow-y:hidden;gap:7px;scrollbar-width:none}
body[data-layout=mobile] #pianoStrip::-webkit-scrollbar{display:none}
body[data-layout=mobile] #pianoStrip .lbl{font-size:7px}
body[data-layout=mobile] #pianoStrip #colorSeg{display:none}
body[data-layout=mobile] #pianoStrip #btnSlide,body[data-layout=mobile] #pianoStrip #btnGhost{height:25px;padding:0 9px;font-size:8px;flex:0 0 auto}
body[data-layout=mobile] #pianoStrip select,body[data-layout=mobile] #pianoStrip button{height:25px;min-width:30px;font-size:8px;flex:0 0 auto}
body[data-layout=mobile] #pianoStrip #zoomV{min-width:33px}
body[data-layout=mobile] #mobileActions{position:relative;left:auto;right:auto;top:auto;width:100%;height:39px;flex:0 0 39px;display:flex;align-items:center;gap:6px;padding:4px 8px;background:var(--card);border-top:1px solid var(--line2);border-bottom:1px solid var(--line2);z-index:5;overflow-x:auto;scrollbar-width:none}
body[data-layout=mobile] #mobileActions button{height:29px;min-width:62px;padding:0 9px;font-size:8px;letter-spacing:.1em;flex:0 0 auto;touch-action:manipulation}
body[data-layout=mobile] #mobileActions .primary{background:var(--red);border-color:var(--red);color:var(--onInk);font-weight:800}
body[data-layout=mobile] #rollWrap{min-height:90px;touch-action:pan-x pan-y;overscroll-behavior:contain}
body[data-layout=mobile] #laneWrap{min-height:46px;max-height:100px}
body[data-layout=mobile] #splitter{height:7px;touch-action:none}
body[data-layout=mobile] #viewStage{inset:0!important;overflow:auto;overscroll-behavior:contain;padding-bottom:10px}
body[data-layout=mobile] #playlistView,body[data-layout=mobile] #mixerView{min-width:0;width:100%;padding:9px 8px 16px}
body[data-layout=mobile] .viewHead{flex-wrap:wrap;font-size:8px;gap:6px;margin-bottom:8px}
body[data-layout=mobile] .viewHead>span:last-child{display:none}
body[data-layout=mobile] .plScroll{max-height:calc(100dvh - 215px);overscroll-behavior:contain;touch-action:pan-x pan-y}
body[data-layout=mobile] .plHead,body[data-layout=mobile] .plRow{grid-template-columns:105px repeat(64,30px)}
body[data-layout=mobile] .plTrack{gap:2px;padding:0 2px!important}
body[data-layout=mobile] .plTrack b{font-size:7px}
body[data-layout=mobile] #channelRackView{min-width:0;width:100%;padding:8px}
body[data-layout=mobile] #channelRackView>.viewHead{position:sticky;top:0;z-index:11;padding:6px 2px;background:var(--cvBg)}
body[data-layout=mobile] #channelRows{max-height:calc(100dvh - 205px);overflow:auto;overscroll-behavior:contain;border:0}
body[data-layout=mobile] .crRow{display:grid;grid-template-columns:repeat(16,minmax(17px,1fr));min-width:0;height:auto;min-height:72px;padding:5px;margin:0 0 7px;border:1px solid var(--line2);border-radius:4px;gap:2px;background:var(--panel)}
body[data-layout=mobile] .crName{grid-column:1/-1;height:27px;font-size:9px;border:0;border-bottom:1px solid var(--line2);padding:0 3px}
body[data-layout=mobile] .crName button{height:24px;max-width:60vw;font-size:8px}
body[data-layout=mobile] .crRow>.crTiny{grid-row:2;height:23px;margin:1px;font-size:8px}
body[data-layout=mobile] .crRow>.crTiny:nth-child(2){grid-column:1}
body[data-layout=mobile] .crRow>.crTiny:nth-child(3){grid-column:2}
body[data-layout=mobile] .crRow>input[type=range]{grid-row:2;width:100%;height:22px;align-self:center}
body[data-layout=mobile] .crRow>input[type=range]:nth-child(4){grid-column:3/9}
body[data-layout=mobile] .crRow>input[type=range]:nth-child(5){grid-column:9/14}
body[data-layout=mobile] .crRow>select{grid-row:2;grid-column:14/17;width:100%;height:23px;font-size:7px}
body[data-layout=mobile] .crStep{height:27px;min-width:0;margin:0;border-radius:3px;touch-action:manipulation}
body[data-layout=mobile] .mixLayout{display:flex;flex-direction:column;gap:10px;min-height:0}
body[data-layout=mobile] .mixStrips{height:174px;max-width:none;width:100%;flex:0 0 auto;align-items:stretch;overflow-x:auto;scroll-snap-type:x proximity}
body[data-layout=mobile] .mixStrip{width:54px;min-width:54px;gap:3px;padding:4px 2px;scroll-snap-align:start}
body[data-layout=mobile] .mixStrip h4{font-size:6px;white-space:nowrap}
body[data-layout=mobile] .mixStrip .meter{height:48px;width:8px}
body[data-layout=mobile] .mixStrip input[type=range]{height:48px;width:12px}
body[data-layout=mobile] .mixStrip .pan{width:40px}
body[data-layout=mobile] .mixInserts{min-height:280px;overflow:visible}
body[data-layout=mobile] .insertSlot{min-height:34px;font-size:8px}
body[data-layout=mobile] .insertSlot select{height:27px;font-size:8px}
body[data-layout=mobile] .insertSlot button{height:25px;font-size:8px}
body[data-layout=mobile] #eqCanvas{height:160px}
body[data-layout=mobile] #mobileMore{position:fixed;inset:0;z-index:1100;background:var(--veil);display:none;align-items:flex-end;justify-content:center;padding:12px 10px calc(12px + env(safe-area-inset-bottom))}
body[data-layout=mobile] #mobileMore.show{display:flex}
body[data-layout=mobile] .mmSheet{width:min(520px,100%);max-height:82dvh;overflow:auto;border:1px solid var(--line3);border-radius:14px 14px 8px 8px;background:var(--card);box-shadow:0 10px 48px var(--shadow);padding:8px 12px 14px}
body[data-layout=mobile] .mmHandle{width:36px;height:4px;border-radius:4px;background:var(--line3);margin:2px auto 12px}
body[data-layout=mobile] .mmSheet h3{font-size:9px;color:var(--dim);letter-spacing:.18em;margin:14px 2px 7px}
body[data-layout=mobile] .mmGrid{display:grid;grid-template-columns:repeat(2,1fr);gap:7px}
body[data-layout=mobile] .mmGrid button{height:42px;text-align:left;padding:0 11px;background:var(--panel);border:1px solid var(--line2);font-size:9px;color:var(--hi);touch-action:manipulation}
body[data-layout=mobile] .mmGrid button:active{background:var(--accentSoft);border-color:var(--red)}
body[data-layout=mobile] #synth{width:100vw!important;height:100dvh!important;max-height:100dvh!important;border-radius:0;overflow:auto}
body[data-layout=mobile] #synthHead{position:sticky;top:0;z-index:5}
body[data-layout=mobile] #synthBody{max-height:none;overflow:visible}
body[data-layout=mobile] #drumBox{width:100vw!important;height:100dvh!important;max-height:100dvh!important;border-radius:0;overflow:auto}
body[data-layout=mobile] button,body[data-layout=mobile] select,body[data-layout=mobile] input{touch-action:manipulation}
@media(max-width:680px){body[data-layout=mobile] #npBody{max-height:75dvh;overflow:auto}body[data-layout=mobile] .npRow{min-height:34px}body[data-layout=mobile] #synthLeft,body[data-layout=mobile] #synthRight{min-width:0}}
`;
function init(){if(!document.body||!document.getElementById('coreBar')||!window.__setAppView){setTimeout(init,100);return}if(document.getElementById('mobileStudio'))return;const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const studio=document.createElement('header');studio.id='mobileStudio';studio.innerHTML='<div class="msTop"><div class="msBrand">VS</div><div class="msTitle"><b>VANTA SKETCHUP</b><small id="msSubtitle">MOBILE MUSIC WORKSPACE</small></div><button class="msIcon" data-ms="undo" aria-label="Undo">↶</button><button class="msIcon" data-ms="redo" aria-label="Redo">↷</button><button class="msIcon" data-ms="new" aria-label="New project">＋</button><button class="msIcon msPlay" data-ms="play" aria-label="Play">▶</button><button class="msIcon" data-ms="more" aria-label="More">•••</button></div><div class="msTransport"><div class="msSeg"><button data-ms-mode="pattern" class="on">PAT</button><button data-ms-mode="song">SONG</button></div><span class="msTempo">BPM <input id="msBpm" type="number" min="60" max="220" value="128" aria-label="Tempo in beats per minute"></span></div>';const app=document.getElementById('app');app.insertBefore(studio,app.firstChild);
const actions=document.createElement('div');actions.id='mobileActions';actions.innerHTML='<button class="primary" data-ms="instrument">INSTRUMENT</button><button data-ms="drums">DRUMS</button><button data-ms="fx">EFFECTS</button><button data-ms="add">+ TRACK</button>'; studio.appendChild(actions);
const touchKeys=document.createElement('div');touchKeys.id='mobileKeyboard';touchKeys.innerHTML='<div class="mkTop"><b>TOUCH KEYS</b><button type="button" data-close-keys>DONE</button></div><div class="mkRow"></div>';stage.appendChild(touchKeys);const keyNames=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'];touchKeys.querySelector('.mkRow').innerHTML=keyNames.map((n,i)=>'<button class="mkKey '+([1,3,6,8,10].includes(i)?'black':'white')+'" data-pitch="'+(60+i)+'"><b>'+n+'</b><small>'+Math.floor((60+i)/12-1)+'</small></button>').join('');const nav=document.createElement('nav');nav.id='mobileBottom';nav.setAttribute('aria-label','Studio sections');nav.innerHTML='<button class="mbTab" data-mobile-view="playlist"><i>▤</i>SONG</button><button class="mbTab active" data-mobile-view="piano"><i>⌁</i>EDIT</button><button class="mbTab" data-mobile-view="channel"><i>▦</i>TRACKS</button><button class="mbTab" data-mobile-view="mixer"><i>◫</i>MIX</button>';studio.appendChild(nav);
const more=document.createElement('div');more.id='mobileMore';more.innerHTML='<div class="mmSheet"><div class="mmHandle"></div><h3>PROJECT</h3><div class="mmGrid"><button data-ms="save">Save project</button><button data-ms="load">Open project</button><button data-ms="wav">Export WAV</button><button data-ms="midi">Import MIDI</button><button data-ms="new">New project / sequence</button><button data-ms="help">Help & shortcuts</button></div><h3>THEME</h3><div class="mmGrid">'+[['vanta','Vanta'],['mono','Mono'],['paper','Paper'],['chrome','Chrome'],['lime','Lime'],['aqua','Aqua'],['amber','Amber'],['ultraviolet','Ultraviolet'],['cobalt','Cobalt'],['bloodstone','Bloodstone']].map(x=>'<button data-mobile-theme="'+x[0]+'">'+x[1]+'</button>').join('')+'</div><h3>LAYOUT</h3><div class="mmGrid"><button data-ms="layout">Switch to PC layout</button><button data-ms="closeMore">Done</button></div></div>';document.body.appendChild(more);
const mainMenu=document.getElementById('mainMenu');if(mainMenu){const it=document.createElement('div');it.className='mi';it.dataset.action='device-layout';it.textContent='CHOOSE MOBILE / PC LAYOUT';mainMenu.appendChild(it);mainMenu.addEventListener('click',e=>{if(e.target.closest('[data-action="device-layout"]')){e.stopPropagation();document.getElementById('deviceChoice').classList.add('show')}})}
const q=s=>document.querySelector(s);function click(id){const e=document.getElementById(id);if(e)e.click()}function setView(v){window.__setAppView(v);nav.querySelectorAll('[data-mobile-view]').forEach(b=>b.classList.toggle('active',b.dataset.mobileView===v));actions.style.display=v==='piano'?'flex':'none';if(v!=='piano')touchKeys.classList.remove('show');document.body.classList.toggle('mobile-nonpiano',v!=='piano');const titles={piano:'PIANO ROLL',channel:'TRACKS',playlist:'SONG ARRANGEMENT',mixer:'MIXER'};document.getElementById('msSubtitle').textContent=titles[v]||'MOBILE MUSIC WORKSPACE'}
nav.addEventListener('click',e=>{const b=e.target.closest('[data-mobile-view]');if(b){touchKeys.classList.remove('show');setView(b.dataset.mobileView)}});touchKeys.querySelector('[data-close-keys]').onclick=()=>touchKeys.classList.remove('show');touchKeys.querySelectorAll('.mkKey').forEach(k=>{let voice=null;const down=e=>{e.preventDefault();k.classList.add('down');if(!voice&&typeof auditionOn==='function')voice=auditionOn(state.active,+k.dataset.pitch)};const up=e=>{e.preventDefault();k.classList.remove('down');if(voice&&typeof auditionOff==='function')auditionOff(voice);voice=null};k.addEventListener('pointerdown',down);k.addEventListener('pointerup',up);k.addEventListener('pointercancel',up);k.addEventListener('lostpointercapture',up)});
studio.addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;const a=b.dataset.ms;if(a==='play')click('btnPlay');else if(a==='new')click('btnNew');else if(a==='undo')document.dispatchEvent(new KeyboardEvent('keydown',{key:'z',code:'KeyZ',ctrlKey:true,bubbles:true}));else if(a==='redo')document.dispatchEvent(new KeyboardEvent('keydown',{key:'y',code:'KeyY',ctrlKey:true,bubbles:true}));else if(a==='more')more.classList.add('show')});
actions.addEventListener('click',e=>{const b=e.target.closest('[data-ms]');if(!b)return;const a=b.dataset.ms;if(a==='instrument')click('btnSynth');if(a==='keyboard')touchKeys.classList.toggle('show');if(a==='drums')click('btnDrum');if(a==='fx')click('btnFx');if(a==='add')click('layerPlus')});
more.addEventListener('click',e=>{if(e.target===more){more.classList.remove('show');return}const t=e.target.closest('[data-ms],[data-mobile-theme]');if(!t)return;if(t.dataset.mobileTheme){if(typeof applyTheme==='function')applyTheme(t.dataset.mobileTheme);else click('btnTheme');return}const a=t.dataset.ms;if(a==='save')click('btnSave');if(a==='load')click('btnLoad');if(a==='wav')click('btnWav');if(a==='midi')click('btnMidi');if(a==='new')click('btnNew');if(a==='help')click('btnHelp');if(a==='layout'){more.classList.remove('show');document.getElementById('deviceChoice').classList.add('show');return}if(a==='closeMore'||a==='more')more.classList.remove('show')});
const mode=studio.querySelector('.msSeg');mode.addEventListener('click',e=>{const b=e.target.closest('[data-ms-mode]');if(!b)return;const actual=document.querySelector('#trModeSeg [data-tmode="'+b.dataset.msMode+'"]');if(actual)actual.click();mode.querySelectorAll('button').forEach(x=>x.classList.toggle('on',x===b))});
const bpm=document.getElementById('msBpm'),orig=document.getElementById('bpm');bpm.addEventListener('change',()=>{orig.value=bpm.value;orig.dispatchEvent(new Event('input',{bubbles:true}));orig.dispatchEvent(new Event('change',{bubbles:true}))});orig.addEventListener('input',()=>{bpm.value=orig.value});
let lastPlay='';setInterval(()=>{if(document.body.dataset.layout!=='mobile')return;const btn=document.getElementById('btnPlay');if(btn){const label=btn.textContent.trim();if(label!==lastPlay){lastPlay=label;studio.querySelector('[data-ms="play"]').textContent=/PAUSE|Ⅱ/i.test(label)?'Ⅱ':'▶'}}const v=document.body.dataset.view||'piano';nav.querySelectorAll('[data-mobile-view]').forEach(b=>b.classList.toggle('active',b.dataset.mobileView===v));actions.style.display=v==='piano'?'flex':'none'},300);
if(!bpm.value)bpm.value=orig.value;setView(document.body.dataset.view||'piano');}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>setTimeout(init,120));else setTimeout(init,120);
})();
