/* Deterministic tests for local-only adaptive profile selection. */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync('js/00-ui-performance.js','utf8');
function make(cores,memory){const document={hidden:false,addEventListener(type,fn){this[type]=fn}},window={};vm.runInNewContext(script,{window,document,navigator:{hardwareConcurrency:cores,deviceMemory:memory},performance:{now:()=>0},Number});return {p:window.__uiPerformance,document}}
function frames(p,from,to,step){for(let t=from;t<=to;t+=step)p.frame(t)}
let {p,document}=make(8,8);
assert.equal(p.light,false);frames(p,4001,15000,33);assert.equal(p.light,false,'30fps displays should not be marked slow');
frames(p,15030,26500,75);assert.equal(p.light,true,'sustained slow frames should reduce visual work');
frames(p,26520,59000,16);assert.equal(p.light,false,'stable frames should restore normal quality');
frames(p,59040,65000,75);document.hidden=true;p.frame(65075);document.hidden=false;frames(p,65100,71000,75);assert.equal(p.light,false,'backgrounded time must reset observations');
({p}=make(2,undefined));assert.equal(p.light,true);frames(p,4001,45000,16);assert.equal(p.light,true,'conservative device hint must remain active');
({p}=make(undefined,undefined));assert.equal(p.light,false,'missing hints must not be treated as low specs');
console.log('Automatic UI profile: device hints, sustained load, recovery, 30Hz and hidden-tab handling passed');
