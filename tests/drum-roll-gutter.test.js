/* Real-mouse drum piano-roll gutter and first-beat regression. */
const assert=require('node:assert/strict'),puppeteer=require('puppeteer-core');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.stack));
  await page.setViewport({width:+process.env.TEST_WIDTH||1600,height:+process.env.TEST_HEIGHT||1000});
  await page.goto(process.env.VANTA_URL||'http://127.0.0.1:8000/',{waitUntil:'networkidle2'});await page.waitForFunction(()=>window.__startupCheckDone,{timeout:10000});await page.waitForFunction(()=>window.__vwinBooted&&window.__vwin.def('piano'));
  async function click(sel){const el=await page.$(sel);assert(el,'missing '+sel);await el.scrollIntoView();const r=await el.boundingBox();assert(r,'hidden '+sel);const x=r.x+r.width/2,y=r.y+r.height/2;assert(await page.evaluate((e,x,y)=>{const h=document.elementFromPoint(x,y);return h===e||e.contains(h)},el,x,y),'covered '+sel);await page.mouse.click(x,y);await wait(120)}
  await click('#btnDrum');await click('#viewToggles [data-view="piano"]');
  // Keep the floating windows from covering the real roll canvas.
  await page.evaluate(()=>{__vwin.close('drum');__vwin.open('piano');state.scrollX=0;state.scrollY=0;state.zoom=1;PR.rowH=26;drumLayer().notes=[];requestDraw();requestLaneDraw();window.__padAuditions=[];const orig=playDrumVoice;playDrumVoice=function(ctx,out,pad,time,vel,opts){__padAuditions.push(pad);return orig(ctx,out,pad,time,vel,opts)}});await wait(200);
  const info=await page.evaluate(()=>({width:PR.x0,roll:document.querySelector('#roll').getBoundingClientRect().toJSON(),top:PR.gutterTop,row:PR.rowH,beat0:beatsToX(0),inverse:xToBeats(PR.x0),notes:drumLayer().notes.length}));
  assert.equal(info.width,170);assert.equal(info.beat0,info.width);assert.equal(info.inverse,0);
  async function point(x,y){const r=await (await page.$('#roll')).boundingBox();assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id==='roll',{x:r.x+x,y:r.y+y}),'roll covered');await page.mouse.click(r.x+x,r.y+y);await wait(120)}
  await point(info.width-5,info.top+info.row/2);assert.deepEqual(await page.evaluate(()=>__padAuditions),[0]);assert.equal(await page.evaluate(()=>drumLayer().notes.length),0,'pad gutter auditions, never draws a note');
  const pixel=()=>page.evaluate(()=>Array.from(rctx.getImageData(Math.round((PR.x0+5)*DPR),Math.round((PR.gutterTop+PR.rowH/2)*DPR),1,1).data));
  const before=await pixel();await point(info.width+5,info.top+info.row/2);const after=await pixel();assert.notDeepEqual(after,before,'first-beat note is visibly rendered just beyond the pad column');
  const n=await page.evaluate(()=>drumLayer().notes.map(n=>({start:n.start,pitch:n.pitch})));assert.deepEqual(n,[{start:0,pitch:await page.evaluate(()=>PITCH_MAX)}]);
  assert(await page.evaluate(()=>noteAt(PR.x0+5,PR.gutterTop+PR.rowH/2)?.start===0),'visible note is hit-testable');
  const laneBox=await (await page.$('#vel')).boundingBox();assert(laneBox,'velocity lane visible');
  const oldVel=await page.evaluate(()=>drumLayer().notes[0].vel);
  await page.mouse.click(laneBox.x+info.width-5,laneBox.y+laneBox.height-12);await wait(70);
  assert.equal(await page.evaluate(()=>drumLayer().notes[0].vel),oldVel,'velocity gutter cannot edit a hidden note');
  await page.mouse.click(laneBox.x+info.width+5,laneBox.y+laneBox.height-12);await wait(100);
  assert.notEqual(await page.evaluate(()=>drumLayer().notes[0].vel),oldVel,'velocity stem aligns with the first visible note');
  // The velocity lane and ruler must use exactly the same origin, including scroll.
  assert(await page.evaluate(()=>Math.abs(xToBeats(beatsToX(1))-1)<1e-8));
  await page.evaluate(()=>{state.scrollX=1;requestDraw();requestLaneDraw()});await wait(100);
  assert.equal(await page.evaluate(()=>beatsToX(1)),info.width);await point(info.width+5,info.top+info.row*1.5);assert(await page.evaluate(()=>drumLayer().notes.some(n=>n.pitch===PITCH_MAX-1&&n.start===1)),'scrolled first visible beat remains editable');
  await page.evaluate(()=>{setLayer(0);requestDraw();requestLaneDraw()});await wait(100);assert.equal(await page.evaluate(()=>PR.x0),62,'pitched keyboard keeps its normal width');
  await page.evaluate(()=>{setLayer(drumLayerIndex());requestDraw();requestLaneDraw()});await wait(100);assert.equal(await page.evaluate(()=>PR.x0),170,'switching back restores drum gutter');
  assert.deepEqual(errors,[]);console.log('Drum roll: aligned pad gutter, visible first beat, audition, drawing, scroll and layer switching passed');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
