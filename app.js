(function(){
const D = window.SSW;
const nodes = D.nodes.map(d => Object.assign({}, d));
const links = D.edges.map((e,i) => Object.assign({}, e, {id:i, source:e.s, target:e.t}));
const byId = new Map(nodes.map(n => [n.id, n]));
const fam = D.families, LT = D.linkTypes;
const degree = {};
links.forEach(l => { degree[l.s] = (degree[l.s]||0)+1; degree[l.t] = (degree[l.t]||0)+1; });

const state = { year: 1930, eras: new Set(Object.keys({})), links: new Set(Object.keys(LT)), selected: null, query: "" };
D.eras.forEach(e => state.eras.add(e.id));

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));

// ---------- hero stats ----------
const docCount = links.filter(l => LT[l.type].documented).length;
$("#heroStats").innerHTML = [
  [nodes.length, "Societies & figures"],
  [links.length, "Threads traced"],
  [docCount, "Documented links"],
  [links.length - docCount, "Claimed lineages"]
].map(([n,l]) => "<div><dt>"+n+"</dt><dd>"+l+"</dd></div>").join("");

// ---------- controls ----------
const eraChips = $("#eraChips");
const allEra = document.createElement("button");
allEra.className = "chip"; allEra.type = "button"; allEra.textContent = "All eras"; allEra.setAttribute("aria-pressed","true");
eraChips.appendChild(allEra);
D.eras.forEach(e => {
  const b = document.createElement("button");
  b.className = "chip"; b.type = "button"; b.textContent = e.label; b.dataset.era = e.id; b.setAttribute("aria-pressed","true");
  b.onclick = () => {
    if (state.eras.has(e.id) && state.eras.size === D.eras.length) { state.eras = new Set([e.id]); }
    else if (state.eras.has(e.id)) { state.eras.delete(e.id); if (!state.eras.size) D.eras.forEach(x => state.eras.add(x.id)); }
    else state.eras.add(e.id);
    syncEra(); update();
  };
  eraChips.appendChild(b);
});
allEra.onclick = () => { state.eras = new Set(D.eras.map(e => e.id)); syncEra(); update(); };
function syncEra(){
  const all = state.eras.size === D.eras.length;
  allEra.setAttribute("aria-pressed", all);
  eraChips.querySelectorAll("[data-era]").forEach(b => b.setAttribute("aria-pressed", !all && state.eras.has(b.dataset.era)));
}

const linkChips = $("#linkChips");
const allLink = document.createElement("button");
allLink.className = "chip"; allLink.type = "button"; allLink.textContent = "All links"; allLink.setAttribute("aria-pressed","true");
allLink.onclick = () => { state.links = new Set(Object.keys(LT)); syncLinks(); update(); };
linkChips.appendChild(allLink);
Object.entries(LT).forEach(([k,v]) => {
  const b = document.createElement("button");
  b.className = "chip"; b.type = "button"; b.dataset.link = k; b.setAttribute("aria-pressed","true");
  b.innerHTML = '<span class="swatch '+(v.documented?'':'dashed')+'"></span>'+esc(v.label);
  b.onclick = () => {
    if (state.links.has(k) && state.links.size === Object.keys(LT).length) state.links = new Set([k]);
    else if (state.links.has(k)) { state.links.delete(k); if (!state.links.size) state.links = new Set(Object.keys(LT)); }
    else state.links.add(k);
    syncLinks(); update();
  };
  linkChips.appendChild(b);
});
function syncLinks(){
  const all = state.links.size === Object.keys(LT).length;
  allLink.setAttribute("aria-pressed", all);
  linkChips.querySelectorAll("[data-link]").forEach(b => b.setAttribute("aria-pressed", !all && state.links.has(b.dataset.link)));
}

// legend
$("#legendLinks").innerHTML = Object.values(LT).map(v => '<li><span class="swatch '+(v.documented?'':'dashed')+'"></span>'+esc(v.label)+(v.documented?'':' (dashed)')+'</li>').join("");
$("#legendFamilies").innerHTML = Object.values(fam).map(v => '<li><span class="dot" style="--c:'+v.color+'"></span>'+esc(v.label)+'</li>').join("");

// timeline
const yearInput = $("#year"), yearOut = $("#yearOut");
function setYear(y){
  state.year = y; yearInput.value = y; yearOut.textContent = y;
  yearInput.style.setProperty("--p", ((y-1100)/(1930-1100)*100)+"%");
  update();
}
yearInput.addEventListener("input", () => setYear(+yearInput.value));
let playTimer = null;
$("#playBtn").onclick = function(){
  if (playTimer) { stopPlay(); return; }
  if (state.year >= 1930) setYear(1100);
  this.textContent = "❚❚"; this.setAttribute("aria-label","Pause the timeline");
  playTimer = setInterval(() => {
    const next = Math.min(1930, state.year + 5);
    setYear(next);
    if (next >= 1930) stopPlay();
  }, 60);
};
function stopPlay(){ clearInterval(playTimer); playTimer = null; $("#playBtn").textContent = "▶"; $("#playBtn").setAttribute("aria-label","Play the timeline"); }

// search
const search = $("#search"), results = $("#searchResults");
function hay(n){ return [n.name, n.founded, n.desc, ...(n.members||[])].join(" ").toLowerCase(); }
search.addEventListener("input", () => {
  const q = search.value.trim().toLowerCase();
  state.query = q;
  if (!q) { results.hidden = true; update(); return; }
  const hits = nodes.filter(n => hay(n).includes(q)).slice(0, 8);
  results.innerHTML = hits.length ? hits.map(n => '<li><button type="button" data-id="'+n.id+'"><span>'+esc(n.name)+'</span><small>'+n.year+'</small></button></li>').join("") : '<li><button type="button" disabled>No match in the archive</button></li>';
  results.hidden = false;
  update();
});
results.addEventListener("click", e => {
  const b = e.target.closest("button[data-id]"); if (!b) return;
  results.hidden = true; search.value = byId.get(b.dataset.id).name; state.query = "";
  revealAndSelect(b.dataset.id);
});
search.addEventListener("keydown", e => {
  if (e.key === "Enter") { const first = results.querySelector("button[data-id]"); if (first) first.click(); }
  if (e.key === "Escape") results.hidden = true;
});
document.addEventListener("click", e => { if (!e.target.closest(".search-wrap")) results.hidden = true; });

function revealAndSelect(id){
  const n = byId.get(id);
  if (state.year < n.year) setYear(Math.max(n.year, 1100));
  const era = D.eras.find(e => n.year >= e.from && n.year <= e.to);
  if (era && !state.eras.has(era.id)) { state.eras.add(era.id); syncEra(); }
  select(id);
  document.getElementById("web").scrollIntoView({behavior:"smooth", block:"start"});
}

// ---------- register ----------
const reg = $("#register");
let regHtml = "";
Object.entries(fam).forEach(([k,f]) => {
  const list = nodes.filter(n => n.family === k).sort((a,b) => a.year - b.year);
  if (!list.length) return;
  regHtml += '<h3 class="reg-family" style="--c:'+f.color+'">'+esc(f.label)+'</h3>';
  list.forEach(n => {
    regHtml += '<button class="card" type="button" data-id="'+n.id+'" style="--c:'+f.color+'"><span class="yr">'+esc(n.founded)+'</span><h3>'+esc(n.name)+'</h3><p>'+esc(n.desc)+'</p><span class="open">Open dossier →</span></button>';
  });
});
reg.innerHTML = regHtml;
reg.addEventListener("click", e => { const c = e.target.closest(".card"); if (c) revealAndSelect(c.dataset.id); });

// sources
const srcSet = new Set();
nodes.forEach(n => (n.sources||[]).forEach(s => srcSet.add(s)));
links.forEach(l => l.cite.split("; ").forEach(c => srcSet.add(c.trim())));
const bad = ["Alan Sked, The Survival","Douglas Smith, “Freemasonry and the Public","R. A. Gilbert, The Golden Dawn and the Esoteric","Pierre-Yves Beaurepaire, L’Europe des francs-maçons","Peter-R. König materials","Marco Pasi, Aleister Crowley and the Temptation","Douglas Smith, Working the Rough Stone"];
$("#sourceList").innerHTML = [...srcSet].sort().map(s => "<li>"+esc(s)+"</li>").join("");

// ---------- graph ----------
const svg = d3.select("#graph");
const stage = $("#stage");
const defs = svg.append("defs");
defs.html = null;
svg.append("defs").html(
  '<radialGradient id="emberGrad"><stop offset="0%" stop-color="#fff1cf"/><stop offset="40%" stop-color="#ff9d55"/><stop offset="100%" stop-color="#a83a14"/></radialGradient>'+
  '<filter id="glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'+
  '<filter id="glowBig" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="9" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>'
);
const root = svg.append("g");
const orbit = root.append("circle").attr("class","ring-orbit");
const gLinks = root.append("g"), gHits = root.append("g"), gNodes = root.append("g");

let W = stage.clientWidth, H = stage.clientHeight;
const isMobile = () => stage.clientWidth < 640;

const sim = d3.forceSimulation(nodes)
  .force("link", d3.forceLink(links).id(d => d.id).distance(l => isMobile() ? 80 : 160).strength(l => l.type === "claimed" ? 0.18 : 0.35))
  .force("charge", d3.forceManyBody().strength(() => isMobile() ? -300 : -900))
  .force("collide", d3.forceCollide().radius(d => radius(d) + (isMobile() ? 30 : 40)).iterations(2))
  .force("x", d3.forceX(0).strength(d => d.center ? 0.6 : (isMobile() ? 0.16 : 0.045)))
  .force("y", d3.forceY(0).strength(d => d.center ? 0.6 : 0.06))
  .alphaDecay(0.025);

function radius(d){ return d.center ? (isMobile()?20:26) : d.person ? 9 : (isMobile()?10:13) + Math.min(5, (degree[d.id]||0)); }

let linkSel = gLinks.selectAll("line").data(links).join("line")
  .attr("class", l => "link " + (LT[l.type].documented ? "documented" : "claimed"))
  .attr("stroke", l => LT[l.type].documented ? "rgba(222,186,116,.75)" : "rgba(201,166,224,.8)")
  .attr("stroke-width", l => LT[l.type].documented ? 1.8 : 1.6);
let hitSel = gHits.selectAll("line").data(links).join("line").attr("class","link-hit")
  .on("click", (ev, l) => { ev.stopPropagation(); showEdge(l); });

const nodeSel = gNodes.selectAll("g").data(nodes).join("g").attr("class","node").attr("tabindex",0).attr("role","button")
  .attr("aria-label", d => d.name);
nodeSel.append("circle").attr("class","halo");
nodeSel.append("circle").attr("class","core");
nodeSel.append("circle").attr("class","ring").attr("fill","none");
nodeSel.append("text").attr("text-anchor","middle");
nodeSel.on("click", (ev, d) => { ev.stopPropagation(); select(d.id); })
  .on("keydown", (ev, d) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(d.id); } });

nodeSel.call(d3.drag()
  .on("start", (ev, d) => { if (!ev.active) sim.alphaTarget(0.25).restart(); d.fx = d.x; d.fy = d.y; })
  .on("drag", (ev, d) => { d.fx = ev.x; d.fy = ev.y; })
  .on("end", (ev, d) => { if (!ev.active) sim.alphaTarget(0); d.fx = null; d.fy = null; }));

function styleNodes(){
  nodeSel.each(function(d){
    const g = d3.select(this), r = radius(d), c = fam[d.family].color;
    g.select(".halo").attr("r", r*(d.center?2.6:2.1)).attr("fill", c).attr("opacity", d.center ? .22 : .12);
    g.select(".core").attr("r", r).attr("fill", d.center ? "url(#emberGrad)" : c)
      .attr("stroke", d.center ? "#ffd9a0" : "rgba(10,7,5,.9)").attr("stroke-width", d.center ? 2 : 1.5)
      .attr("filter", d.center ? "url(#glowBig)" : "url(#glow)");
    g.select(".ring").attr("r", r+5).attr("stroke", d.center ? "rgba(255,170,90,.7)" : "rgba(234,217,184,.25)").attr("stroke-dasharray", d.center ? "3 4" : null);
    g.select("text").text(isMobile() ? (d.mshort || d.short) : d.short)
      
      .attr("font-size", d.center ? (isMobile()?14:17) : (isMobile()?10.5:13))
      .attr("font-weight", d.center ? 800 : 600)
      .attr("fill", d.center ? "#ffc58a" : null);
  });
  orbit.attr("r", isMobile()?120:190);
}
styleNodes();


// label placement: try below, above, right, left; avoid nodes and already placed labels
const labelEls = new Map();
nodeSel.each(function(d){ labelEls.set(d.id, this.querySelector("text")); });
function placeLabels(){
  const vis = nodes.filter(n => !n.hidden);
  const mobile = isMobile();
  const boxes = vis.map(n => { const r = radius(n); return {x0:n.x-r-3, y0:n.y-r-3, x1:n.x+r+3, y1:n.y+r+3}; });
  const hit = (a,b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const order = [...vis].sort((a,b) => (b.center?1:0)-(a.center?1:0) || (degree[b.id]||0)-(degree[a.id]||0));
  order.forEach(n => {
    const el = labelEls.get(n.id); if (!el) return;
    const r = radius(n);
    let w = 60; try { w = el.getComputedTextLength(); } catch(e){}
    const fs = n.center ? (mobile?14:17) : (mobile?10.5:13);
    const h = fs + 2;
    const cands = [
      {a:"middle", dx:0, dy:r+fs+4, box:dx=>0},
    ];
    const mk = [
      {a:"middle", dx:0, dy:r+fs+4, b:{x0:n.x-w/2, x1:n.x+w/2, y0:n.y+r+4, y1:n.y+r+4+h}},
      {a:"middle", dx:0, dy:-(r+8), b:{x0:n.x-w/2, x1:n.x+w/2, y0:n.y-r-8-h, y1:n.y-r-8}},
      {a:"start", dx:r+7, dy:fs*0.35, b:{x0:n.x+r+7, x1:n.x+r+7+w, y0:n.y-h/2, y1:n.y+h/2}},
      {a:"end", dx:-(r+7), dy:fs*0.35, b:{x0:n.x-r-7-w, x1:n.x-r-7, y0:n.y-h/2, y1:n.y+h/2}},
      {a:"middle", dx:0, dy:r+fs+4+h+2, b:{x0:n.x-w/2, x1:n.x+w/2, y0:n.y+r+6+h, y1:n.y+r+6+2*h}},
      {a:"middle", dx:0, dy:-(r+10+h), b:{x0:n.x-w/2, x1:n.x+w/2, y0:n.y-r-10-2*h, y1:n.y-r-10-h}},
      {a:"start", dx:r+5, dy:r+fs, b:{x0:n.x+r+5, x1:n.x+r+5+w, y0:n.y+r+2, y1:n.y+r+2+h}},
      {a:"end", dx:-(r+5), dy:r+fs, b:{x0:n.x-r-5-w, x1:n.x-r-5, y0:n.y+r+2, y1:n.y+r+2+h}},
      {a:"start", dx:r+5, dy:-(r+4), b:{x0:n.x+r+5, x1:n.x+r+5+w, y0:n.y-r-4-h, y1:n.y-r-4}},
      {a:"end", dx:-(r+5), dy:-(r+4), b:{x0:n.x-r-5-w, x1:n.x-r-5, y0:n.y-r-4-h, y1:n.y-r-4}},
      {a:"start", dx:r+6, dy:-fs*0.6, b:{x0:n.x+r+6, x1:n.x+r+6+w, y0:n.y-h*1.1, y1:n.y-h*0.1}},
      {a:"end", dx:-(r+6), dy:-fs*0.6, b:{x0:n.x-r-6-w, x1:n.x-r-6, y0:n.y-h*1.1, y1:n.y-h*0.1}},
      {a:"start", dx:r+6, dy:fs*1.1, b:{x0:n.x+r+6, x1:n.x+r+6+w, y0:n.y+h*0.1, y1:n.y+h*1.1}},
      {a:"end", dx:-(r+6), dy:fs*1.1, b:{x0:n.x-r-6-w, x1:n.x-r-6, y0:n.y+h*0.1, y1:n.y+h*1.1}},
    ];
    let best = mk[0], bestScore = Infinity;
    for (const c of mk) {
      const sc = boxes.filter(b => hit(c.b, b)).length;
      if (sc === 0) { best = c; bestScore = 0; break; }
      if (sc < bestScore) { best = c; bestScore = sc; }
    }
    boxes.push(best.b);
    el.setAttribute("text-anchor", best.a);
    el.setAttribute("x", best.dx);
    el.setAttribute("y", best.dy);
  });
}
let labelTick = 0;
sim.on("tick", () => {
  linkSel.attr("x1", l => l.source.x).attr("y1", l => l.source.y).attr("x2", l => l.target.x).attr("y2", l => l.target.y);
  hitSel.attr("x1", l => l.source.x).attr("y1", l => l.source.y).attr("x2", l => l.target.x).attr("y2", l => l.target.y);
  nodeSel.attr("transform", d => "translate("+d.x+","+d.y+")");
  if ((labelTick++ % 3) === 0) placeLabels();
});
sim.on("end.labels", placeLabels);

const zoom = d3.zoom().scaleExtent([0.35, 4]).on("zoom", ev => root.attr("transform", ev.transform));
svg.call(zoom).on("dblclick.zoom", null);
svg.on("click", () => closePanel());
function fit(animate=true){
  const vis = nodes.filter(n => !n.hidden);
  if (!vis.length) return;
  const xs = vis.map(n => n.x), ys = vis.map(n => n.y);
  const pad = isMobile() ? 34 : 90;
  const panelOpen = !$("#panel").hidden && !isMobile();
  const availW = W - (panelOpen ? Math.min(420, W*0.92) : 0);
  const x0 = Math.min(...xs)-pad, x1 = Math.max(...xs)+pad, y0 = Math.min(...ys)-pad, y1 = Math.max(...ys)+pad+20;
  const k = Math.min(isMobile() ? 1.7 : 1.25, Math.max(0.35, Math.min(availW/(x1-x0), H/(y1-y0))));
  const tx = availW/2 - k*(x0+x1)/2, ty = H/2 - k*(y0+y1)/2;
  const t = d3.zoomIdentity.translate(tx, ty).scale(k);
  (animate ? svg.transition().duration(700) : svg).call(zoom.transform, t);
}
let fitted = false;
sim.on("end.fit", () => { if (!fitted) { fitted = true; fit(false); } });
setTimeout(() => { if (!fitted) { fitted = true; fit(false); } }, 3500);

$("#zoomIn").onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 1.35);
$("#zoomOut").onclick = () => svg.transition().duration(250).call(zoom.scaleBy, 0.74);
$("#zoomReset").onclick = () => fit(true);

new ResizeObserver(() => {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (w === W && h === H) return;
  W = w; H = h; styleNodes(); sim.force("charge").strength(isMobile() ? -420 : -900); sim.alpha(0.3).restart();
  setTimeout(() => fit(true), 900);
}).observe(stage);

// ---------- visibility ----------
function eraOf(n){ return D.eras.find(e => n.year >= e.from && n.year <= e.to); }
function update(){
  requestAnimationFrame(placeLabels);
  let visN = 0;
  nodes.forEach(n => {
    const era = eraOf(n);
    n.hidden = n.year > state.year || !state.eras.has(era.id);
    if (!n.hidden) visN++;
  });
  let visL = 0;
  links.forEach(l => {
    l.hidden = l.source.hidden || l.target.hidden || !state.links.has(l.type);
    if (!l.hidden) visL++;
  });
  nodeSel.style("display", d => d.hidden ? "none" : null);
  linkSel.style("display", l => l.hidden ? "none" : null);
  hitSel.style("display", l => l.hidden ? "none" : null);

  // highlight
  const q = state.query;
  const sel = state.selected;
  const neigh = new Set();
  if (sel && sel.kind === "node") {
    neigh.add(sel.id);
    links.forEach(l => { if (!l.hidden && (l.source.id === sel.id || l.target.id === sel.id)) { neigh.add(l.source.id); neigh.add(l.target.id); } });
  }
  nodeSel.classed("dim", d => {
    if (q) return !hay(d).includes(q);
    if (sel && sel.kind === "node") return !neigh.has(d.id);
    if (sel && sel.kind === "edge") { const l = links[sel.id]; return d.id !== l.source.id && d.id !== l.target.id; }
    return false;
  }).classed("match", d => !!q && hay(d).includes(q));
  const linkDim = l => {
    if (sel && sel.kind === "node") return !(l.source.id === sel.id || l.target.id === sel.id);
    if (sel && sel.kind === "edge") return l.id !== sel.id;
    if (q) return !(hay(l.source).includes(q) || hay(l.target).includes(q));
    return false;
  };
  linkSel.classed("dim", linkDim);
  linkSel.attr("stroke-width", l => (sel && sel.kind === "node" && (l.source.id === sel.id || l.target.id === sel.id)) ? 3 : (LT[l.type].documented ? 1.8 : 1.6));
  $("#stageStatus").textContent = visN + " societies · " + visL + (visL === 1 ? " thread" : " threads") + " · to " + state.year;
}
setYear(1930);

// ---------- panel ----------
const panel = $("#panel"), body = $("#panelBody");
function kindHtml(l){
  const doc = LT[l.type].documented;
  return '<div class="kind '+(doc?'':'claimed')+'"><span class="swatch"></span>'+esc(LT[l.type].label)+' · '+esc(l.label)+'</div>';
}
function select(id){
  state.selected = {kind:"node", id};
  const n = byId.get(id);
  const conns = links.filter(l => l.s === id || l.t === id || l.source.id === id || l.target.id === id);
  const f = fam[n.family];
  body.innerHTML =
    '<span class="fam"><span class="dot" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:'+f.color+';box-shadow:0 0 8px '+f.color+'"></span>'+esc(f.label)+'</span>'+
    '<h3>'+esc(n.name)+'</h3>'+
    '<p class="founded">'+esc(n.founded)+'</p>'+
    '<p class="desc">'+esc(n.desc)+'</p>'+
    (n.members && n.members[0] !== "—" ? '<h4>Notable members</h4><ul>'+n.members.map(m => "<li>"+esc(m)+"</li>").join("")+"</ul>" : "")+
    '<h4>Threads ('+conns.length+')</h4><ul class="conn">'+conns.map(l => {
      const sid = l.source.id || l.s, tid = l.target.id || l.t;
      const other = byId.get(sid === id ? tid : sid);
      return '<li><button class="jump" type="button" data-id="'+other.id+'">'+esc(other.name)+' →</button>'+kindHtml(l)+'<p class="note">'+esc(l.note)+'</p><cite>'+esc(l.cite)+'</cite></li>';
    }).join("")+'</ul>'+
    '<h4>Sources</h4><ul>'+(n.sources||[]).map(s => "<li>"+esc(s)+"</li>").join("")+"</ul>";
  body.querySelectorAll(".jump").forEach(b => b.onclick = () => revealAndSelect(b.dataset.id));
  panel.hidden = false;
  panel.scrollTop = 0;
  update();
  setTimeout(() => fit(true), 50);
}
function showEdge(l){
  state.selected = {kind:"edge", id:l.id};
  body.innerHTML =
    '<span class="fam">Thread</span>'+
    '<h3 class="edge-title">'+esc(l.source.name)+' <span style="color:var(--ember)">↔</span> '+esc(l.target.name)+'</h3>'+
    kindHtml(l)+
    '<p class="desc">'+esc(l.note)+'</p>'+
    '<h4>Citation</h4><p>'+esc(l.cite)+'</p>'+
    '<h4>Open a dossier</h4><ul class="conn"><li><button class="jump" type="button" data-id="'+l.source.id+'">'+esc(l.source.name)+' →</button></li><li><button class="jump" type="button" data-id="'+l.target.id+'">'+esc(l.target.name)+' →</button></li></ul>';
  body.querySelectorAll(".jump").forEach(b => b.onclick = () => revealAndSelect(b.dataset.id));
  panel.hidden = false;
  update();
}
function closePanel(){
  if (panel.hidden) { if (state.selected) { state.selected = null; update(); } return; }
  panel.hidden = true; state.selected = null; update(); setTimeout(() => fit(true), 50);
}
$("#panelClose").onclick = e => { e.stopPropagation(); closePanel(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });
})();

if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { placeLabelsSafe(); });
function placeLabelsSafe(){ try { document.querySelectorAll('.node text').length && window.dispatchEvent(new Event('resize')); } catch(e){} }
