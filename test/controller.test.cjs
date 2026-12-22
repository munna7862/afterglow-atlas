// Controller contract test with tiny deterministic DOM/audio doubles; real browser coverage is separate.
const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs");
const A=require("../src/core");
class Node {
 constructor(tag="div"){this.tag=tag;this.children=[];this.dataset={};this.attrs={};this.value="";this.events={};this.classes=new Set();this.classList={toggle:(k,v)=>v?this.classes.add(k):this.classes.delete(k)};}
 set textContent(v){this._text=v;this.children=[];}get textContent(){return this._text||"";}
 append(...nodes){this.children.push(...nodes);}replaceChildren(){this.children=[];}
 setAttribute(k,v){this.attrs[k]=v;}addEventListener(k,fn){this.events[k]=fn;}
 focus(){this.events.focus?.();}click(){return this.onclick?.()??this.events.click?.();}
}
function setup(saved){
 const nodes=new Map(),storage=new Map(saved?[["afterglow-atlas-v1",saved]]:[]);
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);};
 for(const [id,value] of Object.entries({volume:"40",x:"1",y:"5",size:"2",preset:"First light"}))get(id).value=value;
 let oscillators=0,stops=0,timers=[],docEvents={};
 const gain=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}});
 class Audio {constructor(){this.state="running";this.currentTime=0;this.destination={};}createGain(){return {gain:gain(),connect(){},disconnect(){}};}createOscillator(){oscillators++;return {frequency:{},connect(){},disconnect(){},start(){},stop(){stops++;}};}async resume(){}}
 const document={hidden:false,getElementById:get,createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t),addEventListener:(event,fn)=>docEvents[event]=fn};
 const env={window:{Atlas:A,AudioContext:Audio},document,localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},setTimeout:fn=>{timers.push(fn);return timers.length;},clearTimeout(){},Blob,URL};
 vm.runInNewContext(fs.readFileSync("src/app.js","utf8"),env);
 return {get,storage,document,docEvents,timers,counts:()=>({oscillators,stops}),song:()=>JSON.parse(storage.get("afterglow-atlas-v1"))};
}
test("controller editing, linking, export state, undo",()=>{
 const t=setup(),g=t.get;assert.equal(g("grid").children.length,144);
 g("blank").click();assert.equal(t.song().stars.length,0);
 g("grid").children[0].click();g("grid").children[34].click();assert.equal(t.song().stars.length,2);
 g("selected").value="s1";g("selected").onchange();g("target").value="s2";g("link").click();
 assert.deepEqual(t.song().links,[{from:"s1",to:"s2"}]);g("delete").click();assert.equal(t.song().links.length,0);
 g("undo").click();assert.equal(t.song().stars.length,2);assert.equal(t.song().links.length,1);
});
test("keyboard focus moves within grid and has one tab stop",()=>{
 const t=setup(),cells=t.get("grid").children;assert.equal(cells.filter(c=>c.tabIndex===0).length,1);
 cells[0].events.keydown({key:"ArrowRight",preventDefault(){}});assert.equal(cells[1].tabIndex,0);
 cells[1].events.keydown({key:"ArrowDown",preventDefault(){}});assert.equal(cells[17].tabIndex,0);
 assert.equal(cells.filter(c=>c.tabIndex===0).length,1);
});
test("play starts audio only on request; pause invalidates pending timer",async()=>{
 const t=setup(),g=t.get;assert.equal(t.counts().oscillators,0);
 await g("play").click();assert.ok(t.counts().oscillators>=1);assert.equal(g("play").attrs["aria-pressed"],"true");
 const previous=t.counts().oscillators, callback=t.timers.at(-1);await g("play").click();callback();
 assert.equal(t.counts().oscillators,previous);assert.equal(g("play").attrs["aria-pressed"],"false");
});
test("visibility pause and import refusal preserve state",async()=>{
 const t=setup(),g=t.get;await g("play").click();t.document.hidden=true;t.docEvents.visibilitychange();assert.equal(g("play").attrs["aria-pressed"],"false");
 g("blank").click();const s=t.song();g("file").files=[{size:2,text:async()=>"{}"}];await g("file").onchange();assert.deepEqual(t.song(),s);assert.match(g("status").textContent,/Unsupported/);
 const good=A.seeded("tiny");g("file").files=[{size:100,text:async()=>JSON.stringify(good)}];await g("file").onchange();assert.deepEqual(t.song(),good);
});
