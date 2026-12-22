(function(){
"use strict";
const A=window.Atlas, $=id=>document.getElementById(id), key="afterglow-atlas-v1";
let song=A.preset("First light"),selected="",history=[],step=0,playing=false,timer=null,ctx=null,master=null,voices=new Set(),run=0;
try{const saved=localStorage.getItem(key);if(saved)song=A.parse(saved);}catch{}
const cells=[];let focusCell=0;
const announce=s=>{$("status").textContent=s;};
for(let lane=0;lane<A.LANES;lane++)for(let col=0;col<A.STEPS;col++){
  const b=document.createElement("button");b.className="cell";b.type="button";b.dataset.step=col;b.dataset.lane=lane;
  b.tabIndex=cells.length===0?0:-1;
  b.addEventListener("focus",()=>{cells[focusCell].tabIndex=-1;focusCell=lane*A.STEPS+col;b.tabIndex=0;});
  b.addEventListener("keydown",e=>{const delta={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!delta)return;e.preventDefault();const nextLane=Math.max(0,Math.min(A.LANES-1,lane+delta[0])),nextCol=Math.max(0,Math.min(A.STEPS-1,col+delta[1]));cells[nextLane*A.STEPS+nextCol].focus();});
  b.addEventListener("click",()=>{const s=song.stars.find(s=>s.step===col&&s.lane===lane);if(s){selected=s.id;render();announce("Selected "+s.id);}else edit(()=>{const next=A.add(song,col,lane);selected=next.stars.at(-1).id;return next;},"Star added");});
  $("grid").append(b);cells.push(b);
}
function persist(){try{localStorage.setItem(key,JSON.stringify(song));}catch{}}
function edit(fn,msg){try{const next=fn();history.push(song);if(history.length>40)history.shift();song=A.normalize(next);if(!song.stars.some(s=>s.id===selected))selected="";render();persist();announce(msg);}catch(e){announce(e.message);}}
function options(el,items,val,placeholder){el.replaceChildren();const o=document.createElement("option");o.value="";o.textContent=placeholder;el.append(o);for(const s of items){const opt=document.createElement("option");opt.value=s.id;opt.textContent=s.id+" · step "+(s.step+1)+" / lane "+(s.lane+1);el.append(opt);}el.value=val;}
function render(){
  $("tempo").value=song.tempo;$("bpm").value=song.tempo+" BPM";$("scale").value=song.scale;
  for(const b of cells){const s=song.stars.find(s=>s.step===+b.dataset.step&&s.lane===+b.dataset.lane);b.textContent="";b.classList.toggle("selected",!!s&&s.id===selected);b.dataset.size=s?s.size:"";b.setAttribute("aria-label","Step "+(+b.dataset.step+1)+", pitch lane "+(+b.dataset.lane+1)+(s?", "+s.id:" , empty"));b.setAttribute("aria-pressed",String(!!s&&s.id===selected));if(s){let sp=document.createElement("span");sp.className="dot";sp.textContent="✦";sp.setAttribute("aria-hidden","true");b.append(sp);}}
  const sel=song.stars.find(s=>s.id===selected);
  options($("selected"),song.stars,selected,"None");const old=$("target").value;options($("target"),song.stars.filter(s=>s.id!==selected),old,"Choose another star");
  if(sel){$("x").value=sel.step+1;$("y").value=sel.lane+1;$("size").value=sel.size;}
  for(const id of ["move","delete","link"])$(id).disabled=!sel;$("undo").disabled=!history.length;
  $("lines").replaceChildren();$("edges").replaceChildren();
  const ns="http://www.w3.org/2000/svg";
  const defs=document.createElementNS(ns,"defs"),marker=document.createElementNS(ns,"marker"),arrow=document.createElementNS(ns,"path");
  for(const [k,v] of Object.entries({id:"arrow",viewBox:"0 0 10 10",refX:"9",refY:"5",markerWidth:"7",markerHeight:"7",orient:"auto-start-reverse"}))marker.setAttribute(k,v);
  arrow.setAttribute("d","M 0 0 L 10 5 L 0 10 z");arrow.setAttribute("fill","#b4a9ea");marker.append(arrow);defs.append(marker);$("lines").append(defs);
  for(const l of song.links){const a=song.stars.find(s=>s.id===l.from),b=song.stars.find(s=>s.id===l.to);
    const dx=(b.step-a.step)*100,dy=(b.lane-a.lane)*100,ratio=24/Math.hypot(dx,dy);
    const line=document.createElementNS(ns,"line");for(const [k,v] of Object.entries({x1:a.step*100+50+dx*ratio,y1:a.lane*100+50+dy*ratio,x2:b.step*100+50-dx*ratio,y2:b.lane*100+50-dy*ratio,stroke:"#b4a9ea","stroke-opacity":".6","stroke-width":"5","stroke-dasharray":"12 10","marker-end":"url(#arrow)"}))line.setAttribute(k,v);$("lines").append(line);
    const li=document.createElement("li");li.textContent=l.from+" → "+l.to;$("edges").append(li);
  }
}
function highlight(index,events=[]){$("position").textContent=String(index+1).padStart(2,"0")+" / 16";for(const b of cells){b.classList.toggle("cursor",+b.dataset.step===index);b.classList.toggle("sounding",events.some(s=>s.step===+b.dataset.step&&s.lane===+b.dataset.lane));}}
async function audio(){if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error("Audio unavailable; you can still compose visually.");ctx=new C();master=ctx.createGain();master.gain.value=Number($("volume").value)/100*.35;master.connect(ctx.destination);}if(ctx.state==="suspended")await ctx.resume();}
function sound(events){if(!ctx||ctx.state!=="running")return;const t=ctx.currentTime;const mix=1/Math.max(1,events.length/5);
  for(const s of events){const o=ctx.createOscillator(),g=ctx.createGain(),duration=s.echo ? .24 : .43; o.type=s.size===3?"triangle":"sine";o.frequency.value=A.frequency(s.midi);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime((s.echo ? .08 : .14)*s.size/3*mix,t+.015);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(master);voices.add(o);o.onended=()=>{voices.delete(o);o.disconnect();g.disconnect();};o.start(t);o.stop(t+duration+.02);}
}
function pulse(){const events=A.eventsAt(song,step);highlight(step,events);sound(events);step=(step+1)%16;}
function loop(token){if(!playing||token!==run)return;pulse();timer=setTimeout(()=>loop(token),30000/song.tempo);}
function stop(){playing=false;run++;clearTimeout(timer);for(const o of voices)try{o.stop();}catch{}voices.clear();$("play").textContent="▶ Play";$("play").setAttribute("aria-pressed","false");}
$("play").onclick=async()=>{if(playing){stop();announce("Paused.");return;}const token=++run;playing=true;$("play").textContent="Ⅱ Pause";$("play").setAttribute("aria-pressed","true");try{await audio();}catch(e){announce(e.message);}if(token===run&&playing)loop(token);};
$("step").onclick=async()=>{stop();const token=run;try{await audio();}catch(e){announce(e.message);}if(token===run)pulse();};
$("rewind").onclick=()=>{stop();step=0;highlight(0);announce("Rewound.");};
document.addEventListener("visibilitychange",()=>{if(document.hidden&&playing){stop();announce("Paused in background.");}});
$("volume").oninput=()=>{if(master)master.gain.setTargetAtTime(Number($("volume").value)/100*.35,ctx.currentTime,.02);};
$("tempo").onchange=()=>edit(()=>({...song,tempo:+$("tempo").value}),"Tempo changed");
$("tempo").oninput=()=>$("bpm").value=$("tempo").value+" BPM";
$("scale").onchange=()=>edit(()=>({...song,scale:$("scale").value}),"Scale changed");
$("selected").onchange=()=>{selected=$("selected").value;render();};
$("add").onclick=()=>edit(()=>{const next=A.add(song,+$("x").value-1,+$("y").value-1,+$("size").value);selected=next.stars.at(-1).id;return next;},"Star added");
$("move").onclick=()=>edit(()=>A.resize(A.move(song,selected,+$("x").value-1,+$("y").value-1),selected,+$("size").value),"Star updated");
$("delete").onclick=()=>edit(()=>A.remove(song,selected),"Star removed");
$("link").onclick=()=>edit(()=>A.link(song,selected,$("target").value),"Echo link toggled");
$("load").onclick=()=>edit(()=>A.preset($("preset").value),"Preset loaded");
$("blank").onclick=()=>edit(()=>A.empty(),"Blank sky. Undo restores your previous sky.");
$("generate").onclick=()=>{const seed=$("seed").value.trim();if(!seed){announce("Enter a seed word first.");return;}edit(()=>A.seeded(seed),"Seeded sky generated.");};
$("undo").onclick=()=>{if(!history.length)return;song=history.pop();selected="";persist();render();announce("Undone.");};
$("save").onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(song,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="afterglow-atlas.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);announce("Constellation exported.");};
$("open").onclick=()=>$("file").click();
$("file").onchange=async()=>{let file=$("file").files[0];$("file").value="";if(!file)return;if(file.size>30000){announce("File too large.");return;}try{const next=A.parse(await file.text());edit(()=>next,"Constellation imported.");}catch(e){announce(e.message);}};
render();highlight(0);$("play").setAttribute("aria-pressed","false");
})();
