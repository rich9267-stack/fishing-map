// ---- 🖼 Several photos at once → several catches (v273). Opened from Quick catch › Gallery when more than one photo is picked (js/06) ----
// Each photo becomes one fish, oldest first, with its time and spot read from the photo when the phone kept them. "Same fish as above" joins
// photos of one fish. Save puts every catch in the phone's upload list first (js/06 queuePut), then uploads: closing the app or losing signal loses nothing.
const BC_MAX = 30;
const bc = { rows: [], vis: "", bait: "", busy: false, run: 0 };
const bcBox = (() => {
  const b = el("div"); b.id = "bc"; b.hidden = true; b.setAttribute("role", "dialog"); b.setAttribute("aria-modal", "true"); b.setAttribute("aria-label", "Log several catches");
  b.innerHTML = `<div class="bc-in">
    <div class="row"><div class="label" id="bc-title">Log your catches</div><button type="button" class="linkbtn" id="bc-close">✕ Close</button></div>
    <div class="spot-meta" id="bc-note" role="status" aria-live="polite"></div>
    <div id="bc-body" hidden>
      <div class="bc-all">
        <label for="bc-spot">Spot for all of them</label><select id="bc-spot"></select>
        <div class="two"><div><label for="bc-vis">Who can see them?</label><select id="bc-vis">
          <option value="">Same as spot</option><option value="friends">👥 Friends</option><option value="private">🔒 Private — only you</option><option value="public">🌎 Public</option></select></div>
        <div><label for="bc-bait">Bait / lure</label><input id="bc-bait" maxlength="80" list="bait-list" placeholder="Optional"></div></div>
        <button type="button" class="btn ghost small" id="bc-id">🔍 Identify them all</button>
        <div class="spot-meta" id="bc-id-msg"></div>
      </div>
      <div id="bc-list"></div>
      <div class="bc-card" id="bc-trip" hidden>
        <label class="check-row" for="bc-trip-on"><input id="bc-trip-on" type="checkbox"><span>🎣 Save as a trip too, so your hours count</span></label>
        <div id="bc-trip-list" hidden></div>
      </div>
      <button type="button" class="btn" id="bc-save"></button>
      <div class="msg" id="bc-msg" role="alert"></div>
    </div></div>`;
  document.body.appendChild(b); return b;
})();

const bcSpot = id => (spots || []).find(s => s.id === id);
const bcPhotos = r => r.parts.map(p => p.blob);
function bcSpecies() {   // my recent fish first, then common ones
  const mine = Object.values(catchesBySpot).flat().filter(isMine).sort((a, b) => new Date(b.caught_at) - new Date(a.caught_at)).map(c => cap((c.species || "").trim())).filter(Boolean);
  return [...new Set(bc.rows.map(r => r.species.trim()).filter(Boolean).concat(mine, COMMON_SPECIES))].slice(0, 6);
}
function bcSpotOptions(sel, pos, first) {
  sel.innerHTML = "";
  const add = (v, t) => { const o = document.createElement("option"); o.value = v; o.textContent = t; sel.appendChild(o); };
  add("", first);
  if (pos) add("__new", "➕ New spot where the photo was taken");
  const near = pos ? nearbySpots(pos) : [];
  near.forEach(({ s, d }) => add(s.id, `${s.name} — ${fmtDist(d)}`));
  (spots || []).filter(s => !near.some(n => n.s.id === s.id)).sort((a, b) => (isMine(b) ? 1 : 0) - (isMine(a) ? 1 : 0) || a.name.localeCompare(b.name)).forEach(s => add(s.id, s.name));
}

// ---- 🎣 Save as a trip too: fish within 4 hours of each other are one outing; its times start at the first and last fish ----
const BC_GAP = 4 * 3600000, bcEdits = new WeakMap();   // typed start/end, kept with the outing's first fish
const bcTripOn = () => lsGet("fm-batch-trip", false) === true;
function bcOutings() {
  const rows = bc.rows.filter(r => !r.noTime).sort((a, b) => a.when - b.when), out = [];
  rows.forEach(r => { const o = out[out.length - 1]; if (o && r.when - o.rows[o.rows.length - 1].when <= BC_GAP) o.rows.push(r); else out.push({ rows: [r] }); });
  out.forEach(o => {
    const e = bcEdits.get(o.rows[0]) || {}, first = o.rows[0].when, last = o.rows[o.rows.length - 1].when;
    o.first = first; o.last = last; o.start = e.start || first; o.end = e.end || last;
    const tally = new Map(); o.rows.forEach(r => { if (r.spot) tally.set(r.spot, (tally.get(r.spot) || 0) + 1); });
    o.spot = ([...tally].sort((a, b) => b[1] - a[1])[0] || [""])[0];   // the spot with the most fish
    o.pos = (o.rows.find(r => r.spot === "__new" && r.pos) || {}).pos || null;
    const a = activeSession(), mine = Object.values(sessionsBySpot).flat().filter(x => x.ended_at && x.created_by === me.id);
    o.have = mine.find(x => new Date(x.started_at) <= o.last && new Date(x.ended_at) >= o.first) || (a && new Date(a.started_at) <= o.last ? a : null);   // ▶ Start trip already covers it
  });
  return out;
}
function bcOutingBad(o) {
  if (o.have) return "";
  const m = d => Math.floor(d / 60000);   // the boxes show whole minutes
  if (m(o.end) <= m(o.start)) return "Set when you started and stopped fishing.";
  if (m(o.start) > m(o.first) || m(o.end) < m(o.last)) return "The trip has to cover all its fish.";
  if (o.end - Date.now() > 15 * 60000) return "That end time is in the future.";
  return o.end - o.start > 24 * 3600000 ? "A trip can be 24 hours at most." : "";
}
function bcTrips() {
  const box = $("bc-trip-list"), on = bcTripOn(); $("bc-trip").hidden = !bc.rows.length;
  $("bc-trip-on").checked = on; box.hidden = !on; box.innerHTML = ""; if (!on) return;
  const outs = bcOutings(), t = d => d.toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  if (!outs.length) { box.appendChild(el("div", "spot-meta", "Set the times on your fish first.")); return; }
  outs.forEach((o, i) => {
    const w = el("div", "bc-outing"), n = o.rows.reduce((k, r) => k + (parseInt(r.count, 10) || 1), 0), s = bcSpot(o.spot);
    const head = el("b"), info = el("div", "spot-meta"), err = el("div", "msg err");
    const say = () => { info.textContent = o.have ? `You already have a trip then (from ${t(new Date(o.have.started_at))}). These fish will be added to it.` : `${o.end > o.start ? dur(o.end - o.start) + " · " : ""}${n} fish${s ? " · " + s.name : o.spot === "__new" ? " · new spot" : ""}`; err.textContent = bcOutingBad(o); };
    head.textContent = outs.length > 1 ? `Trip ${i + 1}` : "Your trip"; w.append(head, info);
    if (!o.have) {
      const two = el("div");
      [["start", "Started"], ["end", "Stopped"]].forEach(([k, name]) => {
        const d = el("div"), l = el("label", null, name), x = document.createElement("input"); x.type = "datetime-local"; x.value = localInputValue(o[k]); x.id = `bc-trip-${k}-${i}`; l.htmlFor = x.id;
        x.addEventListener("change", () => { const v = new Date(x.value); if (isNaN(v)) return; o[k] = v; bcEdits.set(o.rows[0], { ...(bcEdits.get(o.rows[0]) || {}), [k]: v }); say(); });
        d.append(l, x); two.appendChild(d);
      });
      w.append(two, el("div", "spot-meta", "Filled in from your first and last fish. Change them to when you really started and stopped."));
    }
    w.appendChild(err); say(); box.appendChild(w);
  });
  if (bc.rows.some(r => r.noTime)) box.appendChild(el("div", "spot-meta", "Fish with no time aren't part of a trip until you set one."));
  box.appendChild(el("div", "spot-meta", "Friends who can see the spot can see the trip's times and fish count, even if the catches are private."));
}
$("bc-trip-on").addEventListener("change", () => { lsSet("fm-batch-trip", $("bc-trip-on").checked); bcTrips(); });

async function openBatch(files) {
  const run = ++bc.run;
  bcFree(); bc.rows = []; bc.vis = ""; bc.bait = ""; bc.busy = false;
  const over = files.length > BC_MAX; files = files.slice(0, BC_MAX);
  bcBox.hidden = false; bcBox.scrollTop = 0; $("bc-body").hidden = true; $("bc-msg").textContent = ""; $("bc-id-msg").textContent = ID_NOTE.replace("just this photo", "one photo of each fish"); $("bc-vis").value = ""; $("bc-bait").value = "";
  const parts = []; let bad = 0;
  for (let i = 0; i < files.length; i++) {   // one at a time: thirty full-size photos at once can crash a phone
    $("bc-note").textContent = `Reading photo ${i + 1} of ${files.length}…`;
    try {
      const info = await photoInfo(files[i]), blob = await compressImage(files[i]);
      const okTime = info.when && info.when - Date.now() < 15 * 60000;
      parts.push({ blob, url: URL.createObjectURL(blob), when: okTime ? info.when : null, pos: info.lat != null && info.lng != null ? { lat: info.lat, lng: info.lng, from: "photo" } : null });
    } catch (e) { bad++; }
    if (run !== bc.run || bcBox.hidden) { parts.forEach(p => URL.revokeObjectURL(p.url)); return; }
  }
  const now = new Date();
  parts.sort((a, b) => (a.when || now) - (b.when || now));
  bc.rows = parts.map(bcRow);
  const notes = [`Each photo is one fish. Two photos of the same fish? Tap "Same fish as above".`];
  if (over) notes.push(`Only the first ${BC_MAX} photos were added; pick the rest afterwards.`);
  if (bad) notes.push(`${bad} photo${bad === 1 ? "" : "s"} couldn't be read.`);
  if (parts.some(p => !p.pos)) notes.push("Some photos have no location (phones often remove it), so pick the spot.");
  $("bc-note").textContent = notes.join(" ");
  if (!bc.rows.length) return;
  fillBaitList();
  bcSpotOptions($("bc-spot"), null, "Set each one below"); $("bc-spot").value = "";
  $("bc-body").hidden = false;
  bcRender();
}
function bcRow(p) {
  const near = p.pos && nearbySpots(p.pos)[0];
  return { parts: [p], when: p.when || new Date(), noTime: !p.when, pos: p.pos, spot: p.pos ? (near && near.d <= QC_NEAR_MI ? near.s.id : "__new") : "", species: "", guess: "", count: 1, length: "", weight: "" };
}
function bcFree() { bc.rows.forEach(r => r.parts.forEach(p => URL.revokeObjectURL(p.url))); }

function bcRender() {
  const list = $("bc-list"); list.innerHTML = "";
  const names = bcSpecies();
  bc.rows.forEach((r, i) => {
    const card = el("div", "bc-card"); card.dataset.i = i;
    const lab = (text, input, cls) => { const l = el("label", cls || null, text); input.id = `bc-${cls || "f"}-${text.replace(/\W+/g, "")}-${i}`; l.htmlFor = input.id; const d = el("div"); d.append(l, input); return d; };
    const pics = el("div", "bc-pics");
    r.parts.forEach(p => { const im = document.createElement("img"); im.src = p.url; im.alt = `Photo of fish ${i + 1}`; pics.appendChild(im); });
    const head = el("div", "row"); head.appendChild(el("b", null, `Fish ${i + 1}`));
    const x = el("button", "linkbtn", "✕ Leave out"); x.type = "button"; x.setAttribute("aria-label", `Leave out fish ${i + 1}`);
    x.addEventListener("click", () => { r.parts.forEach(p => URL.revokeObjectURL(p.url)); bc.rows.splice(i, 1); bc.rows.length ? bcRender() : bcClose(); });
    head.appendChild(x); card.append(head, pics);

    const tools = el("div", "bc-tools");
    if (i) { const b = el("button", "btn ghost small bc-join", "Same fish as above"); b.type = "button"; b.addEventListener("click", () => { bc.rows[i - 1].parts.push(...r.parts); bc.rows.splice(i, 1); bcRender(); }); tools.appendChild(b); }
    if (r.parts.length > 1) { const b = el("button", "btn ghost small bc-split", "Split the last photo off"); b.type = "button"; b.addEventListener("click", () => { bc.rows.splice(i + 1, 0, bcRow(r.parts.pop())); bcRender(); }); tools.appendChild(b); }
    if (tools.children.length) card.appendChild(tools);

    const sp = el("input", "bc-species"); sp.maxLength = 60; sp.placeholder = "Type or tap a species"; sp.value = r.species;
    const chips = el("div", "fchips");
    const mark = () => chips.querySelectorAll(".fchip").forEach(c => c.classList.toggle("on", c.textContent.toLowerCase() === r.species.trim().toLowerCase()));
    names.forEach(n => { const b = el("button", "fchip", n); b.type = "button"; b.addEventListener("click", () => { sp.value = n; sp.dispatchEvent(new Event("input", { bubbles: true })); const sg = sp.nextElementSibling; if (sg) sg.innerHTML = ""; }); chips.appendChild(b); });
    const guess = el("div", "spot-meta bc-guess", r.guess);
    const spWrap = lab("Species", sp); card.append(spWrap, chips, guess);
    speciesSuggestFor(sp);
    sp.addEventListener("input", () => { r.species = sp.value; if (r.guess) { r.guess = ""; guess.textContent = ""; } mark(); bcCount(); });
    mark();

    const sel = document.createElement("select"); bcSpotOptions(sel, r.pos, "Pick the spot"); sel.value = r.spot;
    const far = el("div", "spot-meta bc-far");
    const check = () => { const s = bcSpot(r.spot), d = s && r.pos && hasLoc(s) ? miles(s.lat, s.lng, r.pos.lat, r.pos.lng) : 0;
      far.textContent = d > QC_FAR_MI ? `⚠️ This photo was taken ${d.toFixed(1)} mi from ${s.name}.` : r.spot === "__new" ? "A new spot will be made there, private to you." : ""; };
    sel.addEventListener("change", () => { r.spot = sel.value; check(); bcCount(); bcTrips(); }); check();
    card.append(lab("Spot", sel), far);

    const t = document.createElement("input"); t.type = "datetime-local"; t.value = localInputValue(r.when);
    t.addEventListener("change", () => { const d = new Date(t.value); if (!isNaN(d)) { r.when = d; r.noTime = false; tn.textContent = ""; bcTrips(); } });
    const tn = el("div", "spot-meta", r.noTime ? "🕒 No time in this photo. Set when you caught it." : "");
    card.append(lab("Caught", t), tn);

    const num = (key, min, max, step) => { const n = document.createElement("input"); n.type = "number"; n.min = min; n.max = max; n.step = step; n.inputMode = "decimal"; n.value = r[key]; n.addEventListener("input", () => { r[key] = n.value; if (key === "count") bcTrips(); }); return n; };
    const three = el("div", "bc-three");
    three.append(lab("How many", num("count", 1, 500, 1)), lab("Length (in)", num("length", 0.5, 199, 0.25)), lab("Weight (lb)", num("weight", 0.05, 1999, 0.05)));
    card.appendChild(three);
    list.appendChild(card);
  });
  bcCount(); bcTrips();
}
function bcCount() {
  const n = bc.rows.length;
  $("bc-title").textContent = `Log ${n} catch${n === 1 ? "" : "es"}`; $("bc-save").textContent = `Save ${n === 1 ? "catch" : "all " + n + " catches"}`;
  $("bc-list").querySelectorAll(".bc-miss").forEach(c => { const r = bc.rows[+c.dataset.i]; if (r && r.species.trim() && r.spot) c.classList.remove("bc-miss"); });
  $("bc-id").hidden = !bc.rows.some(r => !r.species.trim());
}
function bcClose() { bc.run++; bcFree(); bc.rows = []; bc.busy = false; bcBox.hidden = true; $("bc-list").innerHTML = ""; }

$("bc-close").addEventListener("click", async () => {
  if (bc.rows.length && !await askOk("Leave without saving these catches? The photos stay on your phone.")) return;
  bcClose();
});
$("bc-spot").addEventListener("change", () => { const v = $("bc-spot").value; if (!v) return; bc.rows.forEach(r => { r.spot = v; }); bcRender(); });
$("bc-vis").addEventListener("change", () => { bc.vis = $("bc-vis").value; });
$("bc-bait").addEventListener("input", () => { bc.bait = $("bc-bait").value; });

// Fish ID for every fish with no species yet, one after another. A guess only: it's marked "check it".
$("bc-id").addEventListener("click", async () => {
  if (bc.busy) return;
  const msg = $("bc-id-msg"), run = bc.run, todo = bc.rows.filter(r => !r.species.trim());
  if (!navigator.onLine) { msg.textContent = "Fish ID needs a signal."; return; }
  bc.busy = true; $("bc-id").disabled = true;
  let found = 0, stop = "";
  for (let k = 0; k < todo.length && !stop; k++) {
    const r = todo[k];
    if (!bc.rows.includes(r) || r.species.trim()) continue;
    msg.textContent = `🔍 Looking at fish ${k + 1} of ${todo.length}…`;
    try {
      const s = bcSpot(r.spot) || r.pos;
      const { data, error } = await db.functions.invoke("identify-fish", { body: { image: await photoB64(r.parts[0].blob), water: s && s.water_type, area: fishIdArea(s), state: fishIdState(s) } });
      if (error) { let o = null; try { o = await error.context.json(); } catch (e) { /* no details */ } throw new Error((o && o.error) || error.message || "Fish ID didn't answer"); }
      const g = data && data.fish_visible && (data.suggestions || [])[0];
      if (run !== bc.run) return;
      if (r.species.trim()) continue;   // typed meanwhile: yours wins
      if (g) { r.species = g.name; r.guess = `🔍 Fish ID's guess (${g.confidence}). Check it.`; found++; } else r.guess = "🔍 Couldn't tell. Type or tap the species.";
      const card = $("bc-list").children[bc.rows.indexOf(r)];
      if (card) {   // only this card changes, so whatever you're typing in another one is left alone
        card.querySelector(".bc-species").value = r.species; card.querySelector(".bc-guess").textContent = r.guess;
        card.querySelectorAll(".bc-species ~ .sp-sugg").forEach(x => { x.innerHTML = ""; });
        card.querySelectorAll(".fchips:not(.sp-sugg) .fchip").forEach(c => c.classList.toggle("on", c.textContent.toLowerCase() === r.species.toLowerCase()));
      }
    } catch (e) { if (run !== bc.run) return; stop = e.message || String(e); }
  }
  bc.busy = false; $("bc-id").disabled = false;
  msg.textContent = (found ? `Guessed ${found} fish. Check each one before you save.` : "") + (stop ? ` Fish ID stopped: ${stop}` : !found ? "Couldn't identify any of them. Type or tap the species." : "");
  bcCount();
});

$("bc-save").addEventListener("click", async () => {
  const msg = $("bc-msg"), miss = bc.rows.findIndex(r => !r.species.trim() || !r.spot);
  msg.className = "msg err"; msg.textContent = "";
  $("bc-list").querySelectorAll(".bc-card").forEach((c, i) => c.classList.toggle("bc-miss", !bc.rows[i].species.trim() || !bc.rows[i].spot));
  if (miss >= 0) {
    const n = bc.rows.filter(r => !r.species.trim() || !r.spot).length;
    msg.textContent = `${n} fish still need${n === 1 ? "s" : ""} a species or a spot (outlined above).`;
    $("bc-list").children[miss].scrollIntoView({ behavior: "smooth", block: "center" }); return;
  }
  const late = bc.rows.findIndex(r => r.when - Date.now() > 15 * 60000);
  if (late >= 0) { msg.textContent = `Fish ${late + 1} has a time in the future.`; $("bc-list").children[late].scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  const outs = bcTripOn() ? bcOutings() : [], badTrip = outs.findIndex(o => bcOutingBad(o));
  if (badTrip >= 0) { msg.textContent = `Your trip needs a fix: ${bcOutingBad(outs[badTrip])}`; $("bc-trip").scrollIntoView({ behavior: "smooth", block: "center" }); return; }
  outs.forEach(o => { o.trip = o.have ? null : { id: uuid4(), choice: o.spot, pos: o.pos, started_at: o.start.toISOString(), ended_at: o.end.toISOString(), fish: o.rows.reduce((k, r) => k + Math.max(1, parseInt(r.count, 10) || 1), 0) }; });
  $("bc-save").disabled = true;
  const trip = activeSession(), direct = [];
  const items = bc.rows.map(r => {
    const s = bcSpot(r.spot), pics = bcPhotos(r);
    const it = { id: newId(), when: r.when.toISOString(), pos: r.pos, choice: r.spot, species: r.species.trim(), count: Math.max(1, Math.min(500, parseInt(r.count, 10) || 1)), bait: bc.bait.trim() || null,
      name: me.name, blob: pics[0], extra: pics.slice(1), user: me.id, vis: bc.vis || (s ? s.visibility || (s.is_private ? "private" : "friends") : "private"), length: r.length, weight: r.weight };
    if (trip && trip.spot_id === r.spot && r.when >= new Date(trip.started_at)) it.session = trip.id;
    const o = outs.find(x => x.rows.includes(r));
    if (o) { it.session = o.have ? o.have.id : o.trip.id; if (o.trip) it.trip = o.trip; }
    return it;
  });
  for (const it of items) { try { await queuePut(it); } catch (e) { direct.push(it); } }   // phone storage refused it: upload it straight away below
  if (direct.length && !navigator.onLine) {
    for (const it of items) if (!direct.includes(it)) await queueDel(it.id);
    msg.textContent = "No signal, and this phone couldn't store the catches. Keep this open and try again with signal."; $("bc-save").disabled = false; return;
  }
  bcClose(); $("bc-save").disabled = false;
  const n = items.length, word = `catch${n === 1 ? "" : "es"}`;
  await updatePendingBar();
  if (!navigator.onLine) { toast(`📶 No signal. ${n} ${word} saved on this phone; they'll upload when you're back online.`, 6000); return; }
  toast(`Saving ${n} ${word}… you can keep using the app.`, 6000);
  const failed = [];
  for (const it of direct) { try { await saveQuickCatch(it); } catch (e) { failed.push(it.species); } }
  while (flushing) await new Promise(r => setTimeout(r, 500));
  await flushQueue();
  if (direct.length) await loadSpots();
  if (failed.length) alert(`These couldn't be saved: ${failed.join(", ")}. Pick their photos again.`);
  setTimeout(() => tankClaim(true), 1200);
});
