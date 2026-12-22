/* Afterglow Atlas — deterministic, dependency-free composition model. */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Atlas = Object.freeze(api);
})(typeof globalThis === "object" ? globalThis : this, function () {
  "use strict";
  const STEPS = 16, LANES = 9, MAX_STARS = 24, MAX_LINKS = 36;
  const SCALES = Object.freeze({
    dawn: Object.freeze([0, 2, 4, 7, 9]),
    dusk: Object.freeze([0, 3, 5, 7, 10]),
    moon: Object.freeze([0, 2, 5, 7, 10])
  });
  const own = (v, k) => Object.prototype.hasOwnProperty.call(v, k);
  const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
  const validId = v => typeof v === "string" && /^[a-z][a-z0-9]{0,15}$/.test(v);
  const fail = m => { throw new Error(m); };
  function normalize(input) {
    if (!input || typeof input !== "object" || Array.isArray(input) || input.version !== 1)
      fail("Unsupported constellation file (version 1 required).");
    if (!integer(input.tempo, 50, 160) || (typeof input.scale !== "string" || !own(SCALES, input.scale)))
      fail("Invalid tempo or scale.");
    if (!Array.isArray(input.stars) || input.stars.length > MAX_STARS ||
        !Array.isArray(input.links) || input.links.length > MAX_LINKS)
      fail("Too many stars or links, or invalid lists.");
    const ids = new Set(), cells = new Set();
    const stars = input.stars.map(s => {
      if (!s || !validId(s.id) || !integer(s.step, 0, STEPS - 1) ||
          !integer(s.lane, 0, LANES - 1) || !integer(s.size, 1, 3))
        fail("Invalid star.");
      const cell = s.step + ":" + s.lane;
      if (ids.has(s.id) || cells.has(cell)) fail("Duplicate star or occupied cell.");
      ids.add(s.id); cells.add(cell);
      return {id: s.id, step: s.step, lane: s.lane, size: s.size};
    });
    const seen = new Set();
    const links = input.links.map(l => {
      if (!l || !ids.has(l.from) || !ids.has(l.to) || l.from === l.to)
        fail("Invalid link.");
      const edge = l.from + ">" + l.to;
      if (seen.has(edge)) fail("Duplicate link.");
      seen.add(edge); return {from: l.from, to: l.to};
    });
    return {version: 1, tempo: input.tempo, scale: input.scale, stars, links};
  }
  function parse(text) {
    if (typeof text !== "string" || text.length > 30000) fail("File is too large.");
    let value;
    try { value = JSON.parse(text); } catch (_) { fail("This is not valid JSON."); }
    return normalize(value);
  }
  function empty() {return normalize({version:1, tempo:92, scale:"dawn", stars:[], links:[]});}
  function clone(song) {return normalize(song);}
  function add(song, step, lane, size=2) {
    if (song.stars.length >= MAX_STARS) fail("The sky is full (24 stars).");
    let n=1; while (song.stars.some(s=>s.id==="s"+n)) n++;
    return normalize({...song, stars:[...song.stars,{id:"s"+n,step,lane,size}]});
  }
  function move(song,id,step,lane) {
    if (!song.stars.some(s=>s.id===id)) fail("Select a star first.");
    return normalize({...song,stars:song.stars.map(s=>s.id===id?{...s,step,lane}:s)});
  }
  function resize(song,id,size) {
    return normalize({...song,stars:song.stars.map(s=>s.id===id?{...s,size}:s)});
  }
  function remove(song,id) {
    return normalize({...song,stars:song.stars.filter(s=>s.id!==id),links:song.links.filter(l=>l.from!==id&&l.to!==id)});
  }
  function link(song,from,to) {
    const found=song.links.some(l=>l.from===from&&l.to===to);
    return normalize({...song,links:found?song.links.filter(l=>l.from!==from||l.to!==to):[...song.links,{from,to}]});
  }
  function pitch(lane, scale) {
    const seq=SCALES[scale];
    if (!seq || !integer(lane,0,LANES-1)) fail("Invalid pitch.");
    const degree=LANES-1-lane;
    return 48+seq[degree%seq.length]+Math.floor(degree/seq.length)*12;
  }
  function frequency(midi) {return 440 * Math.pow(2,(midi-69)/12);}
  // One-step, non-recursive echoes. A star hit naturally and by echo sounds once,
  // with natural priority. Multiple links to the same target also sound once.
  function eventsAt(song,step,includeEcho=true) {
    if (!integer(step,0,15)) fail("Invalid step.");
    const events=new Map();
    const byId=new Map(song.stars.map(s=>[s.id,s]));
    for (const s of song.stars) if(s.step===step) events.set(s.id,{...s,echo:false});
    if(includeEcho) for (const l of song.links) {
      const from=byId.get(l.from), to=byId.get(l.to);
      if(from.step===(step+STEPS-1)%STEPS&&!events.has(to.id)) events.set(to.id,{...to,echo:true});
    }
    return [...events.values()].sort((a,b)=>a.id.localeCompare(b.id)).map(s=>({...s,midi:pitch(s.lane,song.scale)}));
  }
  function random(seed) {
    let h=2166136261;
    for(const c of String(seed).slice(0,80)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}
    return ()=>{h=(h+0x6D2B79F5)|0;let t=h;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
  }
  function seeded(seed) {
    const rnd=random(seed), stars=[], links=[], cells=new Set();
    for (let i=0;i<10;i++) {
      let step, lane, k;
      do{step=Math.floor(rnd()*STEPS);lane=Math.floor(rnd()*LANES);k=step+":"+lane;}while(cells.has(k));
      cells.add(k);stars.push({id:"s"+(i+1),step,lane,size:1+Math.floor(rnd()*3)});
    }
    for(let i=0;i<5;i++) {
      const from=stars[i].id, to=stars[5+i].id;
      links.push({from,to});
    }
    return normalize({version:1,tempo:80+Math.floor(rnd()*35),scale:Object.keys(SCALES)[Math.floor(rnd()*3)],stars,links});
  }
  const PRESETS={
    "First light":{version:1,tempo:92,scale:"dawn",stars:[
      {id:"s1",step:0,lane:8,size:3},{id:"s2",step:2,lane:5,size:2},
      {id:"s3",step:4,lane:3,size:2},{id:"s4",step:7,lane:4,size:1},
      {id:"s5",step:8,lane:6,size:3},{id:"s6",step:10,lane:2,size:2},
      {id:"s7",step:12,lane:3,size:2},{id:"s8",step:15,lane:6,size:1}],
      links:[{from:"s2",to:"s6"},{from:"s4",to:"s3"},{from:"s8",to:"s1"}]},
    "Blue hour":{version:1,tempo:74,scale:"dusk",stars:[
      {id:"s1",step:0,lane:8,size:3},{id:"s2",step:3,lane:4,size:2},
      {id:"s3",step:6,lane:6,size:3},{id:"s4",step:8,lane:2,size:1},
      {id:"s5",step:11,lane:5,size:2},{id:"s6",step:14,lane:3,size:2}],
      links:[{from:"s2",to:"s4"},{from:"s4",to:"s5"},{from:"s6",to:"s1"}]}
  };
  function preset(name) { if(!own(PRESETS,name)) fail("Unknown preset.");return clone(PRESETS[name]); }
  return {STEPS,LANES,MAX_STARS,MAX_LINKS,SCALES,normalize,parse,empty,clone,add,move,resize,remove,link,pitch,frequency,eventsAt,seeded,preset,presets:Object.keys(PRESETS)};
});
