/* Deterministic tests for local-only adaptive profile selection. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync('js/00-ui-performance.js','utf8');
function make(cores,memory){const document={hidden:false,addEventListener(type,fn){this[type]=fn}},window={};vm.runInNewContext(script,{window,document,navigator:{hardwareConcurrency:cores,deviceMemory:memory},performance:{now:()=>0},Number});return {p:window.__uiPerformance,document}}
function frames(p,from,to,step){for(let t=from;t<=to;t+=step)p.frame(t)}
let {p,document}=make(8,8);
assert.equal(p.light,false);frames(p,4001,15000,1000/30);assert.equal(p.light,false,'30fps displays should not be marked slow');
frames(p,15030,20800,40);assert.equal(p.light,true,'sustained 25fps should activate light mode even without 50ms frames');assert.equal(p.critical,true);
frames(p,20820,55000,16);assert.equal(p.light,false,'stable frames should restore normal quality');assert.equal(p.critical,false);
frames(p,55040,57800,75);document.hidden=true;p.frame(57875);document.hidden=false;frames(p,57900,60500,75);assert.equal(p.light,false,'backgrounded time must reset observations');
frames(p,60525,63500,75);assert.equal(p.light,true,'sustained long frames should reduce visual work');
({p}=make(2,undefined));assert.equal(p.light,true);assert.equal(p.critical,false);frames(p,4001,10000,40);assert.equal(p.critical,true,'a device already in light mode should reduce visual work further under sustained load');frames(p,10020,45000,16);assert.equal(p.light,true,'conservative device hint must remain active');assert.equal(p.critical,false,'stronger mode must recover after sustained smooth frames');
({p}=make(undefined,undefined));assert.equal(p.light,false,'missing hints must not be treated as low specs');frames(p,4001,11000,250);assert.equal(p.critical,true,'very low frame rates should not be ignored for lack of samples');
console.log('Automatic UI profile: device hints, sustained load, recovery, 30Hz and hidden-tab handling passed');
