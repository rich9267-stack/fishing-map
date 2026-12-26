  // ---- 👥 Groups (setup/36): teams of friends — page, members, team leaderboard and chat ----
  let grList = [], grMembers = [], grOpen = null, grPeriod = "month", grColor = null, grBlob = null, grClear = false;
  const GR_PERIODS = [["week", "7 days"], ["month", "30 days"], ["year", "Year"], ["all", "All time"]];
  const grSince = k => k === "week" ? new Date(Date.now() - 7 * 86400000).toISOString() : k === "month" ? new Date(Date.now() - 30 * 86400000).toISOString() : k === "year" ? new Date(Date.now() - 365 * 86400000).toISOString() : null;
  const grMyStatus = gid => { const m = grMembers.find(x => x.group_id === gid && x.user_id === me.id); return m ? m.status : null; };
  async function loadGroups() {
    const g = await db.from("groups").select("*").order("created_at", { ascending: false });
    if (g.error) throw g.error;
    grList = g.data || [];
    const ids = grList.map(x => x.id);
    const m = ids.length ? await db.from("group_members").select("*").in("group_id", ids) : { data: [] };
    grMembers = m.data || [];
    await ensureProfiles(grMembers.map(x => x.user_id));
  }
  async function openGroups() {
    const body = $("gr-body"); body.innerHTML = ""; body.appendChild(el("div", "spot-meta", "Loading…"));
    try { await loadGroups(); } catch (e) { body.innerHTML = ""; body.appendChild(el("div", "msg err", "Couldn't load groups right now.")); return; }
    if (grOpen && grList.some(x => x.id === grOpen)) drawGroup(grOpen); else { grOpen = null; drawGroupList(); }
  }
  async function grAvatar(g, size) {
    const url = await avatarUrl(g.avatar_path, "group-avatars");
    return avatarNode(url, g.name, size, g.accent);
  }
  function drawGroupList() {
    const body = $("gr-body"); body.innerHTML = "";
    body.appendChild(el("div", "label", "👥 Groups"));
    body.appendChild(el("div", "spot-meta", "A group is a team of friends — its own page, member list, leaderboard and chat. You can only invite friends."));
    const invites = grList.filter(g => grMyStatus(g.id) === "invited");
    invites.forEach(g => {
      const row = el("div"); row.style.cssText = "border:1px solid var(--line);border-radius:12px;padding:10px;margin:10px 0";
      row.appendChild(el("div", null, "📨 You're invited to "));
      row.firstChild.appendChild(el("b", null, g.name));
      const by = grMembers.find(x => x.group_id === g.id && x.user_id === me.id);
      if (by && by.invited_by) row.appendChild(el("div", "spot-meta", "from " + (profName(by.invited_by) || "a friend")));
      const acts = el("div"); acts.style.cssText = "display:flex;gap:8px;margin-top:8px";
      const yes = el("button", "btn small", "Join"), no = el("button", "btn ghost small", "No thanks"); yes.type = no.type = "button";
      const go = async ok => { yes.disabled = no.disabled = true; const { error } = await db.rpc("respond_group", { p_gid: g.id, p_accept: ok }); if (error) { row.appendChild(el("div", "msg err", error.message)); return; } openGroups(); };
      yes.addEventListener("click", () => go(true)); no.addEventListener("click", () => go(false));
      acts.appendChild(yes); acts.appendChild(no); row.appendChild(acts); body.appendChild(row);
    });
    const mine = grList.filter(g => grMyStatus(g.id) === "joined");
    if (!mine.length) body.appendChild(el("div", "empty", "You're not in a group yet — make one below."));
    mine.forEach(async g => {
      const row = el("div"); row.style.cssText = "display:flex;gap:10px;align-items:center;padding:10px 0;border-bottom:1px solid var(--line);cursor:pointer";
      const n = grMembers.filter(x => x.group_id === g.id && x.status === "joined").length;
      const t = el("div"); t.style.flex = "1"; t.appendChild(el("b", null, g.name)); t.appendChild(el("div", "spot-meta", n + (n === 1 ? " member" : " members") + (g.created_by === me.id ? " · you run it" : "")));
      row.appendChild(t); body.appendChild(row);
      row.insertBefore(await grAvatar(g, 44), t);
      row.addEventListener("click", () => { grOpen = g.id; drawGroup(g.id); });
    });
    const f = el("div"); f.style.cssText = "margin-top:16px;border-top:1px solid var(--line);padding-top:12px";
    f.appendChild(el("div", "label", "Start a group"));
    const nm = document.createElement("input"); nm.id = "gr-new-name"; nm.maxLength = 40; nm.placeholder = "Group name (3–40 letters)"; nm.setAttribute("aria-label", "Group name");
    const ds = document.createElement("input"); ds.id = "gr-new-desc"; ds.maxLength = 200; ds.placeholder = "What's it about? (optional)"; ds.setAttribute("aria-label", "Group description"); ds.style.marginTop = "8px";
    const mk = el("button", "btn small", "Create group"); mk.type = "button"; mk.style.marginTop = "8px"; mk.id = "gr-create";
    const msg = el("div", "msg");
    mk.addEventListener("click", async () => {
      if (nm.value.trim().length < 3) { msg.className = "msg err"; msg.textContent = "Give it a name of at least 3 letters."; return; }
      mk.disabled = true;
      const { data, error } = await db.rpc("create_group", { p_name: nm.value.trim(), p_desc: ds.value.trim() || null });
      mk.disabled = false;
      if (error) { msg.className = "msg err"; msg.textContent = error.message; return; }
      grOpen = data; await openGroups();
    });
    f.appendChild(nm); f.appendChild(ds); f.appendChild(mk); f.appendChild(msg); body.appendChild(f);
  }
  async function drawGroup(gid) {
    const g = grList.find(x => x.id === gid), body = $("gr-body");
    if (!g) { grOpen = null; drawGroupList(); return; }
    const owner = g.created_by === me.id;
    body.innerHTML = "";
    const back = el("button", "linkbtn", "← All groups"); back.type = "button"; back.addEventListener("click", () => { grOpen = null; drawGroupList(); });
    body.appendChild(back);
    const head = el("div"); head.style.cssText = "display:flex;gap:12px;align-items:center;margin:10px 0";
    const tt = el("div"); tt.appendChild(el("div", "label", g.name)); if (g.description) tt.appendChild(el("div", "spot-meta", g.description));
    head.appendChild(tt); body.appendChild(head);
    grAvatar(g, 64).then(a => head.insertBefore(a, tt));
    // members
    const joined = grMembers.filter(x => x.group_id === gid && x.status === "joined"), invited = grMembers.filter(x => x.group_id === gid && x.status === "invited");
    body.appendChild(el("div", "label", "Members (" + joined.length + ")"));
    joined.forEach(m => {
      const row = el("div"); row.style.cssText = "display:flex;gap:8px;align-items:center;padding:5px 0";
      const nameBtn = el("button", "linkbtn", (m.user_id === me.id ? "You" : (profName(m.user_id) || "Someone")) + (m.role === "owner" ? " 👑" : "")); nameBtn.type = "button"; nameBtn.style.flex = "1"; nameBtn.style.textAlign = "left";
      if (m.user_id !== me.id) nameBtn.addEventListener("click", () => showProfile(m.user_id));
      row.appendChild(nameBtn);
      if (owner && m.user_id !== me.id) {
        const x = el("button", "linkbtn", "Remove"); x.type = "button";
        x.addEventListener("click", async () => { if (!await askOk("Remove " + (profName(m.user_id) || "this person") + " from the group?")) return; const { error } = await db.rpc("remove_from_group", { p_gid: gid, p_user: m.user_id }); if (error) alert(error.message); openGroups(); });
        row.appendChild(x);
      }
      body.appendChild(row);
    });
    if (invited.length) body.appendChild(el("div", "spot-meta", "Waiting to answer: " + invited.map(m => profName(m.user_id) || "someone").join(", ")));
    // invite
    if (!me.friendIds && !drawGroup.tried) { drawGroup.tried = true; await loadFriends(); }
    const taken = new Set(grMembers.filter(x => x.group_id === gid && (x.status === "joined" || x.status === "invited")).map(x => x.user_id));
    const can = [...(me.friendIds || [])].filter(id => !taken.has(id));
    const inv = el("div"); inv.style.cssText = "display:flex;gap:8px;margin:10px 0";
    if (can.length) {
      const sel = document.createElement("select"); sel.id = "gr-invite-pick"; sel.setAttribute("aria-label", "Friend to invite"); sel.style.flex = "1";
      can.forEach(id => { const o = document.createElement("option"); o.value = id; o.textContent = profName(id) || (friendProfiles[id] && friendProfiles[id].display_name) || "Friend"; sel.appendChild(o); });
      const go = el("button", "btn small", "Invite"); go.type = "button"; go.id = "gr-invite";
      const msg = el("div", "msg");
      go.addEventListener("click", async () => { go.disabled = true; const { error } = await db.rpc("invite_to_group", { p_gid: gid, p_user: sel.value }); go.disabled = false; if (error) { msg.className = "msg err"; msg.textContent = error.message; return; } openGroups(); });
      inv.appendChild(sel); inv.appendChild(go); body.appendChild(inv); body.appendChild(msg);
    } else body.appendChild(el("div", "spot-meta", "All your friends are already in (or invited). Add more friends from 👥 Friends."));
    // leaderboard
    body.appendChild(el("div", "label", "🏆 Team leaderboard"));
    const tabs = el("div"); tabs.style.cssText = "display:flex;gap:6px;margin:6px 0;flex-wrap:wrap";
    const lb = el("div"); lb.id = "gr-board";
    GR_PERIODS.forEach(([k, t]) => { const b = el("button", "btn small" + (k === grPeriod ? "" : " ghost"), t); b.type = "button"; b.addEventListener("click", () => { grPeriod = k; drawGroup(gid); }); tabs.appendChild(b); });
    body.appendChild(tabs); body.appendChild(lb);
    (async () => {
      const { data, error } = await db.rpc("group_board", { p_gid: gid, p_since: grSince(grPeriod) });
      if (error) { lb.appendChild(el("div", "msg err", "Couldn't load the leaderboard.")); return; }
      const rows = data || [];
      const tot = rows.reduce((a, r) => a + Number(r.fish), 0);
      lb.appendChild(el("div", "spot-meta", "Team total: " + tot + " fish · counts catches shared with friends or public (private catches never count)"));
      rows.forEach((r, i) => {
        const row = el("div"); row.style.cssText = "display:flex;gap:8px;padding:5px 0;border-bottom:1px solid var(--line)";
        row.appendChild(el("span", null, (["🥇", "🥈", "🥉"][i] || (i + 1) + ".")));
        const n = el("span", null, r.user_id === me.id ? "You" : (profName(r.user_id) || "Someone")); n.style.flex = "1"; row.appendChild(n);
        row.appendChild(el("span", "spot-meta", `${r.fish} fish · ${r.species} species` + (r.longest ? ` · best ${Number(r.longest)}"` : "")));
        lb.appendChild(row);
      });
    })();
    // trophy case (hand-made by the owner)
    const trophies = Array.isArray(g.showcase) ? g.showcase : [];
    if (trophies.length || owner) {
      body.appendChild(el("div", "label", "🏆 Trophy case")); body.lastChild.style.marginTop = "14px";
      if (!trophies.length) body.appendChild(el("div", "empty", "Nothing here yet — add the group's wins and memories."));
      const saveTr = async items => { const { error } = await db.rpc("set_group_showcase", { p_gid: gid, p_items: items }); if (error) { alert(error.message); return; } openGroups(); };
      trophies.forEach((it, i) => {
        const c = el("div", "gr-trophy"); c.style.cssText = "display:flex;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)";
        c.appendChild(el("span", null, it.icon || "🏆")); c.firstChild.style.fontSize = "24px";
        const tx = el("div"); tx.style.flex = "1"; tx.appendChild(el("b", null, it.title)); if (it.detail) tx.appendChild(el("div", "spot-meta", it.detail)); c.appendChild(tx);
        if (owner) { const x = el("button", "linkbtn", "✕"); x.type = "button"; x.setAttribute("aria-label", "Remove trophy"); x.addEventListener("click", () => saveTr(trophies.filter((_, k) => k !== i))); c.appendChild(x); }
        body.appendChild(c);
      });
      if (owner && trophies.length < 8) {
        const ad = el("div"); ad.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:8px";
        const ic = document.createElement("select"); ic.id = "gr-tr-icon"; ic.setAttribute("aria-label", "Trophy icon");
        ["🏆", "🥇", "🐟", "🎣", "🦈", "⭐", "📸", "🔥"].forEach(e => { const o = document.createElement("option"); o.value = o.textContent = e; ic.appendChild(o); });
        const ti = document.createElement("input"); ti.id = "gr-tr-title"; ti.maxLength = 60; ti.placeholder = "Title (e.g. Sept contest winners)"; ti.style.flex = "1"; ti.setAttribute("aria-label", "Trophy title");
        const de = document.createElement("input"); de.id = "gr-tr-detail"; de.maxLength = 120; de.placeholder = "Details (optional)"; de.style.flex = "1"; de.setAttribute("aria-label", "Trophy details");
        const go = el("button", "btn small", "Add"); go.type = "button"; go.id = "gr-tr-add";
        go.addEventListener("click", () => { if (!ti.value.trim()) { alert("Give the trophy a title."); return; } saveTr([...trophies, { k: "custom", icon: ic.value, title: ti.value.trim(), detail: de.value.trim() }]); });
        ad.appendChild(ic); ad.appendChild(ti); ad.appendChild(de); ad.appendChild(go); body.appendChild(ad);
      }
    }
    // chat
    body.appendChild(groupChatPanel("team", gid));
    // edit / leave / delete
    const foot = el("div"); foot.style.cssText = "margin-top:16px;border-top:1px solid var(--line);padding-top:12px";
    if (owner) {
      foot.appendChild(el("div", "label", "Edit group"));
      grColor = g.accent || null; grBlob = null; grClear = false;
      const nm = document.createElement("input"); nm.id = "gr-edit-name"; nm.maxLength = 40; nm.value = g.name; nm.setAttribute("aria-label", "Group name");
      const ds = document.createElement("input"); ds.id = "gr-edit-desc"; ds.maxLength = 200; ds.value = g.description || ""; ds.placeholder = "Description"; ds.style.marginTop = "8px"; ds.setAttribute("aria-label", "Group description");
      const cols = el("div"); cols.style.cssText = "display:flex;gap:8px;margin:8px 0;flex-wrap:wrap";
      const drawCols = () => { cols.innerHTML = ""; PP_ACCENTS.forEach(c => { const b = el("button"); b.type = "button"; b.setAttribute("aria-label", "Colour " + c); b.style.cssText = `width:28px;height:28px;border-radius:50%;background:${c};border:3px solid ${grColor === c ? "var(--text, #000)" : "transparent"}`; b.addEventListener("click", () => { grColor = c; drawCols(); }); cols.appendChild(b); }); };
      drawCols();
      const grPrev = el("div"); grPrev.style.cssText = "display:flex;gap:8px;align-items:center;margin:6px 0";
      const pic = document.createElement("input"); pic.type = "file"; pic.accept = "image/*"; pic.id = "gr-pic"; pic.setAttribute("aria-label", "Group picture");
      pic.addEventListener("change", async () => { const f = pic.files && pic.files[0]; if (f) { try { const b = await cropPicture(f); pic.value = ""; if (b) { grBlob = b; grClear = false; grPrev.innerHTML = ""; grPrev.appendChild(avatarNode(URL.createObjectURL(b), nm.value, 56, grColor)); grPrev.appendChild(el("span", "spot-meta", " New picture — tap Save changes.")); } } catch (e) { grBlob = null; } } });
      const save = el("button", "btn small", "Save changes"); save.type = "button"; save.id = "gr-save"; save.style.marginTop = "8px";
      const msg = el("div", "msg");
      save.addEventListener("click", async () => {
        if (nm.value.trim().length < 3) { msg.className = "msg err"; msg.textContent = "The name needs at least 3 letters."; return; }
        save.disabled = true; msg.className = "msg"; msg.textContent = "Saving…";
        try {
          let path = g.avatar_path; const old = g.avatar_path;
          if (grBlob) { path = `${gid}/${newId()}.jpg`; const { error: ue } = await db.storage.from("group-avatars").upload(path, grBlob, { contentType: "image/jpeg" }); if (ue) throw ue; }
          const { error } = await db.rpc("update_group", { p_gid: gid, p_name: nm.value.trim(), p_desc: ds.value.trim() || null, p_accent: grColor, p_avatar: path });
          if (error) { if (grBlob) db.storage.from("group-avatars").remove([path]); throw error; }
          if (old && old !== path) db.storage.from("group-avatars").remove([old]);
          await openGroups();
        } catch (e) { msg.className = "msg err"; msg.textContent = "Couldn't save: " + (e.message || e); save.disabled = false; }
      });
      foot.appendChild(nm); foot.appendChild(ds); foot.appendChild(cols); foot.appendChild(el("div", "spot-meta", "Group picture:")); foot.appendChild(pic); foot.appendChild(grPrev); foot.appendChild(save); foot.appendChild(msg);
      const del = el("button", "btn ghost small", "Delete this group"); del.type = "button"; del.id = "gr-delete"; del.style.cssText = "display:block;margin-top:14px;color:#c0392b";
      del.addEventListener("click", async () => { if (!await askOk("Delete \"" + g.name + "\" for everyone?")) return; const { error } = await db.rpc("delete_group", { p_gid: gid }); if (error) { alert(error.message); return; } grOpen = null; openGroups(); });
      foot.appendChild(del);
    } else {
      const lv = el("button", "btn ghost small", "Leave this group"); lv.type = "button"; lv.id = "gr-leave";
      lv.addEventListener("click", async () => { if (!await askOk("Leave \"" + g.name + "\"?")) return; const { error } = await db.rpc("leave_group", { p_gid: gid }); if (error) { alert(error.message); return; } grOpen = null; openGroups(); });
      foot.appendChild(lv);
    }
    body.appendChild(foot);
  }

  // ---- 💬 Group chat: one chat per planned trip (people on the trip) and per contest (people in it) ----
  function groupChatPanel(scope, id) {
    const box = el("div"); box.className = "gchat"; box.style.cssText = "border:1px solid var(--line);border-radius:12px;padding:10px;margin-top:12px";
    box.appendChild(el("div", "label", scope === "trip" ? "💬 Trip chat" : scope === "team" ? "💬 Group chat" : "💬 Contest chat"));
    const team = scope === "team";
    const list = el("div"); list.style.cssText = "max-height:260px;overflow:auto;margin:8px 0";
    const form = el("form"); form.style.cssText = "display:flex;gap:8px";
    const inp = document.createElement("input"); inp.maxLength = 1000; inp.placeholder = "Message the group…"; inp.style.flex = "1"; inp.setAttribute("aria-label", "Message");
    const send = el("button", "btn small", "Send"); send.type = "submit";
    form.appendChild(inp); form.appendChild(send);
    const msg = el("div", "msg");
    box.appendChild(list); box.appendChild(form); box.appendChild(msg);
    let last = null;
    async function load() {
      const { data, error } = await (team ? db.from("team_messages").select("*").eq("group_id", id) : db.from("group_messages").select("*").eq("scope", scope).eq("scope_id", id)).order("created_at", { ascending: true }).limit(200);
      if (error) { msg.className = "msg err"; msg.textContent = "Couldn't load the chat."; return; }
      msg.textContent = "";
      await ensureProfiles(data.map(m => m.sender));
      const sig = data.map(m => m.id).join(",");
      if (sig === last) return; last = sig;
      list.innerHTML = "";
      if (!data.length) list.appendChild(el("div", "empty", "No messages yet — say something."));
      data.forEach(m => {
        const mine = !!(me && m.sender === me.id);
        const row = el("div"); row.style.cssText = "padding:5px 0;border-bottom:1px solid var(--line)";
        const top = el("div", "spot-meta");
        top.appendChild(el("b", null, mine ? "You" : (profName(m.sender) || "Someone")));
        top.appendChild(document.createTextNode(" · " + new Date(m.created_at).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })));
        if (mine) {
          const x = el("button", "linkbtn", " ✕"); x.type = "button"; x.title = "Delete my message"; x.style.cssText = "float:right";
          x.addEventListener("click", async () => { await db.from(team ? "team_messages" : "group_messages").delete().eq("id", m.id); last = null; load(); });
          top.appendChild(x);
        }
        row.appendChild(top); row.appendChild(el("div", null, m.body)); list.appendChild(row);
      });
      list.scrollTop = list.scrollHeight;
    }
    form.addEventListener("submit", async e => {
      e.preventDefault();
      const body = inp.value.trim(); if (!body) return;
      send.disabled = true;
      const { error } = await db.from(team ? "team_messages" : "group_messages").insert(team ? { group_id: id, body } : { scope, scope_id: id, body });
      send.disabled = false;
      if (error) { msg.className = "msg err"; msg.textContent = "Couldn't send: " + error.message; return; }
      inp.value = ""; last = null; load();
    });
    const timer = setInterval(() => { if (!box.isConnected) { clearInterval(timer); return; } if (!document.hidden) load(); }, 10000);
    load();
    return box;
  }

  // ---- 📖 Trip review: catches by everyone on a planned trip, with exact catch pins (only people on the trip see them, only here) ----
  const TRIP_BEFORE_H = 1, TRIP_AFTER_H = 12;
  let pastTrips = [], pastTripsLoaded = false, tripMap = null, tripOpen = null, pastSums = {};
  const openPlanChats = new Set();
  const onTrip = (pl, rs) => !!(me && (pl.created_by === me.id || (rs || planRsvps[pl.id] || []).some(x => x.user_id === me.id)));
  const tripWindow = pl => { const t = new Date(pl.plan_at).getTime(); return [t - TRIP_BEFORE_H * 3600000, t + TRIP_AFTER_H * 3600000]; };
  // the planned trip a catch made now would belong to: the one my ▶ Start trip is linked to (anywhere); else mine, in its window,
  // and a 🚤 boat trip (anywhere) or at its spot / within a mile (same rules as the database, setup/126)
  function activeTripFor(spotId, pos) {
    const now = Date.now(), a0 = typeof activeSession === "function" ? activeSession() : null;
    if (a0 && a0.plan_id) { const lp = plans.find(pl => pl.id === a0.plan_id); if (lp) return lp; }
    return plans.find(pl => {
      if (!onTrip(pl)) return false;
      const [a, b] = tripWindow(pl); if (now < a || now > b) return false;
      if (pl.boat) return true;
      if (spotId && spotId === pl.spot_id) return true;
      const ps = (spots || []).find(x => x.id === pl.spot_id); if (!hasLoc(ps)) return false;
      const cs = (spots || []).find(x => x.id === spotId);
      return (pos && miles(pos.lat, pos.lng, ps.lat, ps.lng) <= 1) || (hasLoc(cs) && miles(cs.lat, cs.lng, ps.lat, ps.lng) <= 1);
    }) || null;
  }
  async function loadPastTrips() {
    try {
      if (!db || !me) return;
      const since = new Date(Date.now() - 60 * 86400000).toISOString(), until = new Date(Date.now() + 3600000).toISOString();
      const p = await db.from("trip_plans").select("*").is("cancelled_at", null).gte("plan_at", since).lt("plan_at", until).order("plan_at", { ascending: false }).limit(60);
      if (p.error) throw p.error;
      const ids = (p.data || []).map(x => x.id);
      const r = ids.length ? await db.from("trip_plan_rsvps").select("*").in("plan_id", ids) : { data: [] };
      const by = {}; (r.data || []).forEach(x => (by[x.plan_id] = by[x.plan_id] || []).push(x));
      pastTrips = (p.data || []).filter(pl => onTrip(pl, by[pl.id]) && planStatus(pl) === "ended"); // a trip moves here as soon as it ends
      pastTrips.forEach(pl => { if (!planRsvps[pl.id]) planRsvps[pl.id] = by[pl.id] || []; });
      // fish, catches and spots for every trip in one call, counted with the trip review's rules (setup/127)
      pastSums = {};
      if (pastTrips.length) {
        const s = await db.rpc("past_trip_summaries", { p_ids: pastTrips.map(pl => pl.id) });
        (s.data || []).forEach(x => { pastSums[x.plan_id] = x; });
      }
    } catch (e) { pastTrips = []; }
    pastTripsLoaded = true;
    renderPastTrips();
  }
  // ▶ Start trip saves a "session", not a trip plan: my own finished ones are listed here too (a pseudo-plan with .solo), unless a planned trip I was on covers it
  function soloTrips() {
    if (!me) return [];
    const since = Date.now() - 60 * 86400000;
    return Object.values(typeof sessionsBySpot !== "undefined" ? sessionsBySpot : {}).flat()
      .filter(x => x.ended_at && x.created_by === me.id && new Date(x.started_at).getTime() >= since)
      .filter(x => !(x.plan_id && pastTrips.some(pl => pl.id === x.plan_id)))   // a Start trip joined to a planned trip shows under that trip
      .filter(x => x.plan_id || !pastTrips.some(pl => pl.spot_id === x.spot_id && Math.abs(new Date(x.started_at) - new Date(pl.plan_at)) < 12 * 3600000))
      .map(x => ({ id: x.id, spot_id: x.spot_id, plan_at: x.started_at, solo: x }));
  }
  // Past trips list lines: who went · how long · fish (and the other spots fished, when you can see them)
  const tripLen = ms => { const m = Math.max(1, Math.round(ms / 60000)); return m < 60 ? `${m} min` : `${(m / 60).toFixed(m < 600 ? 1 : 0).replace(/\.0$/, "")} hr`; };
  function pastTripLines(pl) {
    const out = [];
    if (pl.solo) {
      const x = pl.solo, n = typeof tripFish === "function" ? tripFish(x) : (x.fish || 0);
      out.push(`🕑 ${tripLen(new Date(x.ended_at) - new Date(x.started_at))} · 🐟 ${n} fish`);
      return out;
    }
    const going = planGoing(pl), names = going.map(x => me && x.user_id === me.id ? "You" : (typeof profName === "function" && profName(x.user_id)) || x.name || "Someone");
    out.push(`✋ ${names.length > 4 ? names.slice(0, 4).join(", ") + ` +${names.length - 4}` : names.join(", ")}${pl.boat ? " · 🚤 Boat trip" : ""}`);
    const from = new Date(pl.started_at || pl.plan_at).getTime(), to = pl.ended_at ? new Date(pl.ended_at).getTime() : planBackBy(pl);
    const sm = pastSums[pl.id], len = to > from ? tripLen(to - from) : null;
    const bits = [];
    if (len) bits.push(`🕑 ${pl.started_at && pl.ended_at ? "" : "about "}${len}`);
    if (sm) bits.push(`🐟 ${sm.fish} fish`);
    if (bits.length) out.push(bits.join(" · "));
    if (sm && sm.spot_ids && sm.spot_ids.length) {
      const other = sm.spot_ids.filter(id => id !== pl.spot_id).map(id => (spots || []).find(x => x.id === id)).filter(Boolean)
        .map(s => s.is_exact === false && !(me && s.created_by === me.id) ? "a spot nearby" : s.name);
      const uniq = [...new Set(other)];
      if (uniq.length) out.push(`📍 Also fished: ${uniq.slice(0, 3).join(", ")}${uniq.length > 3 ? ` +${uniq.length - 3}` : ""}`);
    }
    return out;
  }
  function renderPastTrips() {
    const card = $("feed-trips-card"), box = $("feed-trips-list"); if (!card) return;
    const solo = soloTrips(), all = solo.length ? pastTrips.concat(solo).sort((a, b) => new Date(b.plan_at) - new Date(a.plan_at)) : pastTrips;
    box.innerHTML = ""; card.hidden = feedMode !== "circle" || comSub !== "trips" || !$("trip-review").hidden;
    if (!pastTripsLoaded) box.appendChild(el("div", "spot-meta", "Loading your trips…"));
    else if (!all.length) box.appendChild(emptyBox("No past trips yet. Plan one from the Feed (“+ Plan a trip”) or tap ▶ Start trip on a spot — once it's over it shows up here.", "📅 Go to the Feed", () => { if (typeof comMark === "function") comMark("feed"); }));
    all.forEach(pl => {
      const spot = (spots || []).find(x => x.id === pl.spot_id);
      const it = el("div", "feed-item"); it.style.cursor = "pointer";
      const top = el("div", "feed-top");
      top.appendChild(el("span", "feed-what", planWhen(new Date(pl.plan_at))));
      top.appendChild(el("span", "feed-when", spot ? "📍 " + spot.name : ""));
      it.appendChild(top);
      { const ln = pastTripLines(pl); ln.forEach(t => it.appendChild(el("div", "spot-meta past-trip-line", t))); }
      it.appendChild(el("div", "spot-meta", pl.solo ? "Your own trip · tap to review your catches" : "Tap to review the catches from this trip"));
      it.addEventListener("click", () => openTripReview(pl));
      box.appendChild(it);
    });
  }
  async function openTripReview(pl) {
    if (typeof comMark === "function" && comSub !== "trips") comMark("trips");
    tripOpen = pl; $("trip-review").hidden = false; $("feed-trips-card").hidden = true;
    const body = $("trip-review-body"); body.innerHTML = "";
    const spot = (spots || []).find(x => x.id === pl.spot_id);
    body.appendChild(el("div", "label", "📖 Trip review"));
    body.appendChild(el("b", null, `${planWhen(new Date(pl.plan_at))}${spot ? " · " + spot.name : ""}`));
    body.appendChild(el("div", "spot-meta", pl.solo ? "Your own trip: the catches you logged while it was running." : "📍 Exact catch locations are only visible to the people on this trip, and only here. Private catches stay private. " + (pl.boat ? "🚤 Boat trip: counts catches anywhere from 1 hour before to 12 hours after the start (or the back-by time)." : "Counts catches from 1 hour before to 12 hours after the start at this spot or within a mile, plus catches anywhere on a ▶ Start trip joined to this trip.")));
    if (!pl.solo) pastTripLines(pl).filter(t => !/^📍/.test(t)).forEach(t => body.appendChild(el("div", "spot-meta", t)));
    if (pl.solo) {
      const a = new Date(pl.solo.started_at), z = new Date(pl.solo.ended_at), hrs = Math.max(1 / 60, (z - a) / 3600000), tm = d => d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
      body.appendChild(el("div", "spot-meta", `🕑 ${tm(a)} – ${tm(z)} (${hrs < 1 ? Math.max(1, Math.round(hrs * 60)) + " min" : hrs.toFixed(1) + " hr"})`));
    }
    { const rf = el("button", "btn ghost small", "🔄 Refresh catches"); rf.type = "button"; rf.className += " trip-refresh"; rf.style.margin = "6px 0"; rf.addEventListener("click", () => openTripReview(pl)); body.appendChild(rf); }
    const cbox = el("div"); cbox.id = "trip-contests"; body.appendChild(cbox);
    const st = el("div", "spot-meta", "Loading…"); body.appendChild(st);
    const content = el("div"); body.appendChild(content);
    if (!pl.solo) { body.appendChild(groupChatPanel("trip", pl.id)); tripContests(cbox, pl); }
    $("trip-review").scrollIntoView({ behavior: "smooth", block: "start" });
    let stamped = 0;
    const { data, error } = pl.solo ? await (async () => {
      const mine = sessionCatches(pl.solo.id), geo = {};
      try {
        const g = mine.length ? await db.from("catch_geo").select("catch_id,lat,lng,accuracy_m").in("catch_id", mine.map(c => c.id)) : { data: [] };
        (g.data || []).forEach(x => { if (x.lat != null && x.lng != null && !geo[x.catch_id]) geo[x.catch_id] = x; });
      } catch (e) { /* no stamps: the list still works */ }
      stamped = Object.keys(geo).length;
      return { data: mine.map(c => ({ ...c, catch_id: c.id, user_id: me.id, lat: geo[c.id] ? geo[c.id].lat : null, lng: geo[c.id] ? geo[c.id].lng : null })), error: null };
    })() : await db.rpc("trip_review", { p_plan: pl.id });
    if (tripOpen !== pl) return;
    if (error) { st.className = "msg err"; st.textContent = "Couldn't load the trip: " + error.message; return; }
    const rows = data || [];
    await ensureProfiles(rows.map(r => r.user_id));
    try { await loadPubPhotos(rows.map(r => ({ id: r.catch_id }))); } catch (e) { /* photos are a bonus */ }
    if (tripOpen !== pl) return;
    if (!rows.length) { st.textContent = pl.solo ? "No catches logged on this trip (a skunk still counts and helps the predictions)." : "No catches logged for this trip yet."; }
    const fish = rows.reduce((n, r) => n + (r.how_many || 1), 0), people = [...new Set(rows.map(r => r.user_id))];
    if (rows.length) st.textContent = `${fish} fish · ${rows.length} catch${rows.length === 1 ? "" : "es"} · ${people.length} angler${people.length === 1 ? "" : "s"}`;
    const nm = id => (me && id === me.id ? "You" : (profName(id) || ((planRsvps[pl.id] || []).find(x => x.user_id === id) || {}).name || "Someone"));
    const geo = rows.filter(r => r.lat != null && r.lng != null);
    if (pl.solo && rows.length) content.appendChild(el("div", "spot-meta", stamped === rows.length ? "📍 Every catch has a GPS stamp, shown as a dot on the map." : stamped ? `📍 ${stamped} of ${rows.length} catches had a GPS stamp (dots on the map). The rest are in the list below.` : "No GPS stamps for these catches, so the map shows only the spot. The catches are in the list below."));
    if (geo.length || hasLoc(spot)) {
      const mapDiv = el("div"); mapDiv.id = "trip-map"; mapDiv.style.cssText = "height:260px;border-radius:10px;margin:10px 0;border:1px solid var(--line)"; content.appendChild(mapDiv);
      try {
        if (tripMap) { tripMap.remove(); tripMap = null; }
        if (typeof mapHookInstall === "function") mapHookInstall(); // lets pins with an `a11y` label be reached with Tab and opened with Enter
        mapDiv.setAttribute("role", "region"); mapDiv.setAttribute("aria-label", "Trip map. Use the arrow keys to move the map and plus or minus to zoom. Tab to reach the pins. The catches are also listed below the map.");
        tripMap = L.map(mapDiv, { zoomControl: true });
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(tripMap);
        const pts = [];
        if (hasLoc(spot)) { L.marker([spot.lat, spot.lng], { alt: "Spot: " + spot.name, title: "Spot: " + spot.name }).addTo(tripMap).bindPopup(el("div", null, "📍 " + spot.name)); pts.push([spot.lat, spot.lng]); }
        geo.forEach(r => {
          const when = new Date(r.caught_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
          L.circleMarker([r.lat, r.lng], { radius: 8, color: "#fff", weight: 2, fillColor: me && r.user_id === me.id ? "#0e7c86" : "#e08a2c", fillOpacity: 1, a11y: `Catch: ${cap(r.species || "Fish")}${r.how_many > 1 ? " ×" + r.how_many : ""} by ${nm(r.user_id)} at ${when}` })
            .addTo(tripMap).bindPopup(() => { const box = el("div", null, `🎣 ${cap(r.species || "Fish")}${r.how_many > 1 ? " ×" + r.how_many : ""} — ${nm(r.user_id)}`); box.appendChild(document.createElement("br")); box.appendChild(document.createTextNode(new Date(r.caught_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }))); return box; });
          pts.push([r.lat, r.lng]);
        });
        tripMap.fitBounds(pts, { padding: [30, 30], maxZoom: 17 });
      } catch (e) { mapDiv.textContent = "Map couldn't load."; }
    }
    const byUser = new Map(); rows.forEach(r => (byUser.get(r.user_id) || byUser.set(r.user_id, []).get(r.user_id)).push(r));
    byUser.forEach((list, uid) => {
      content.appendChild(el("div", "label", nm(uid))); content.lastChild.style.marginTop = "12px";
      list.forEach(r => {
        const it = el("div", "feed-item"); const tp = el("div", "feed-top");
        tp.appendChild(el("b", null, `${cap(r.species || "Fish")}${r.how_many > 1 ? " ×" + r.how_many : ""}${sizeText(r)}`));
        tp.appendChild(el("span", "spot-meta", new Date(r.caught_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + (r.lat != null ? " · 📍" : "")));
        it.appendChild(tp);
        const phs = (pubPhotos[r.catch_id] || []).filter(x => photoUrls[x.path]);
        if (phs.length) {
          const strip = el("div"); strip.style.cssText = "display:flex;gap:6px;flex-wrap:wrap;margin-top:6px";
          phs.forEach(ph => {
            const im = document.createElement("img"); im.src = picUrl(ph.path); im.alt = "Catch photo"; im.loading = "lazy";
            im.style.cssText = "width:84px;height:84px;object-fit:cover;border-radius:8px;cursor:pointer";
            im.addEventListener("click", () => openViewer(ph)); strip.appendChild(im);
          });
          it.appendChild(strip);
        }
        content.appendChild(it);
      });
    });
  }
  // 🏁 the contest(s) made for this trip: top 3 on every board, with a link to the full contest
  async function tripContests(box, pl) {
    try {
      if (!ctRows.length) await ctLoad();
      for (const t of ctForPlan(pl.id)) {
        const { data } = await db.rpc("tournament_standings", { p_id: t.id });
        if (tripOpen !== pl) return;
        const rows = data || [];
        await ensureProfiles(rows.map(r => r.user_id));
        const d = el("div", "feed-item"); d.style.marginTop = "10px";
        const top = el("div", "feed-top"); top.appendChild(el("b", null, "🏁 " + t.title)); top.appendChild(el("span", "spot-meta", ctState(t).label)); d.appendChild(top);
        const nm = id => (me && id === me.id ? "You" : (profName(id) || "Someone"));
        t.boards.forEach(bd => {
          const list = rows.filter(r => r.board === bd).sort((x, y) => y.value - x.value || new Date(x.caught_at) - new Date(y.caught_at)).slice(0, 3);
          d.appendChild(el("div", "spot-meta", CT_BOARDS[bd]));
          if (!list.length) d.appendChild(el("div", "spot-meta", ctState(t).k === "soon" ? "Not started yet" : "No qualifying catches yet"));
          list.forEach((r, i) => { const row = el("div"); row.appendChild(document.createTextNode(MEDAL[i + 1] + " ")); row.appendChild(personLink(r.user_id, nm(r.user_id))); row.appendChild(document.createTextNode(` — ${ctBoardLabel(bd, r.value)}${r.species ? " " + cap(r.species) : ""}`)); d.appendChild(row); });
        });
        const ob = el("button", "btn ghost small", "Open the contest ›"); ob.type = "button"; ob.className += " trip-open-contest"; ob.style.marginTop = "6px";
        ob.addEventListener("click", () => openContestPage(t));
        d.appendChild(ob);
        box.appendChild(d);
      }
    } catch (e) { /* the review still works without the contest box */ }
  }
  function closeTripReview() {
    tripOpen = null; $("trip-review").hidden = true;
    if (tripMap) { try { tripMap.remove(); } catch (e) {} tripMap = null; }
    renderPastTrips();
  }
  $("trip-review-back").addEventListener("click", closeTripReview);

  // ---- 🎒 Tackle box: your own gear list (private), with stats worked out from the Bait / lure on your catches ----
  // plans/ui-review.md item 6: grouped like a shelf, stat badges, 🏆 on the item with the most fish, remove tucked inside ⋯,
  // "+ Add tackle" opens a short form with the kind as picture buttons. spear / net / bow (setup/91) count fish like baits do.
  let tackle = [];
  const TK_KIND = { bait: "🦐 Bait", lure: "🎣 Lure", spear: "🔱 Spear", net: "🕸 Cast net", bow: "🏹 Bow", rod: "🪝 Rod", line: "🧵 Line", other: "📦 Other" };
  const TK_GROUPS = [["Baits", ["bait"]], ["Lures", ["lure"]], ["Spear, net and bow", ["spear", "net", "bow"]], ["Rods and line", ["rod", "line"]], ["Other", ["other"]]];
  const tkCounts = t => t.kind !== "rod" && t.kind !== "line";   // rods and line are gear only; everything else counts the fish it caught
  async function loadTackle() {
    if (!me) return;
    try {
      const { data, error } = await bootTake("tackle", () => db.from("tackle").select("*").is("deleted_at", null).order("created_at"));
      if (error) throw error;
      tackle = data || [];
    } catch (e) { /* keep the last list */ }
    fillBaitList(); renderTackle();
  }
  // Bait suggestions while logging: tackle box first (anything that counts fish), then what you used recently
  function fillBaitList() {
    const recent = Object.values(catchesBySpot).flat().filter(c => isMine(c) && c.bait).sort((a, b) => new Date(b.caught_at) - new Date(a.caught_at)).map(c => c.bait);
    const seen = new Set(), names = tackle.filter(tkCounts).map(t => t.name).concat(recent)
      .filter(n => { const k = n.trim().toLowerCase(); if (!k || seen.has(k)) return false; seen.add(k); return true; }).slice(0, 24);
    const dl = $("bait-list"); dl.innerHTML = "";
    names.forEach(b => { const o = document.createElement("option"); o.value = b; dl.appendChild(o); });
  }
  const tkUses = t => { const nm = t.name.toLowerCase(); return myCatches().filter(c => c.bait && c.bait.toLowerCase().includes(nm)); };
  const tkFish = cs => cs.reduce((n, c) => n + (c.how_many || 1), 0);
  function tkRow(t, cs, top) {
    const row = el("div", "feed-item tk-item");
    const head = el("div", "row");
    const nm = el("span", "tk-name", `${(TK_KIND[t.kind] || "📦").split(" ")[0]} ${t.name}`);
    if (top) nm.appendChild(el("span", "tk-top", "🏆 Most fish"));
    head.appendChild(nm);
    const more = el("button", "linkbtn tk-more", "⋯"); more.type = "button"; more.setAttribute("aria-label", "More for " + t.name); more.setAttribute("aria-expanded", "false");
    head.appendChild(more); row.appendChild(head);
    const stat = el("div", "tk-stat");
    if (!tkCounts(t)) stat.appendChild(el("span", null, "Gear"));
    else if (!cs.length) stat.appendChild(el("span", null, "Not used on a logged catch yet"));
    else {
      const lens = cs.filter(c => c.length_in != null).map(c => +c.length_in);
      const bySp = {}; cs.forEach(c => { const k = cap((c.species || "").trim()); if (k) bySp[k] = (bySp[k] || 0) + (c.how_many || 1); });
      const topSp = Object.entries(bySp).sort((a, b) => b[1] - a[1])[0];
      stat.appendChild(el("span", "tk-badge", `🐟 ${tkFish(cs)} fish`));
      if (lens.length) stat.appendChild(el("span", "tk-badge", `📏 ${(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(1)}″ avg`));
      if (topSp) stat.appendChild(el("span", null, "mostly " + topSp[0].toLowerCase()));
    }
    row.appendChild(stat);
    const acts = el("div", "tk-acts"); acts.hidden = true;
    const x = el("button", "linkbtn danger", "🗑 Remove from box"); x.type = "button"; x.setAttribute("aria-label", "Remove " + t.name);
    x.addEventListener("click", async () => {
      const { error } = await db.from("tackle").update({ deleted_at: new Date().toISOString() }).eq("id", t.id);
      if (error) { toast("Couldn't remove that."); return; } await loadTackle();
    });
    acts.appendChild(x); row.appendChild(acts);
    more.addEventListener("click", () => { acts.hidden = !acts.hidden; more.setAttribute("aria-expanded", String(!acts.hidden)); });
    return row;
  }
  function renderTackle() {
    const list = $("tk-list"), sug = $("tk-sugg"); if (!list) return;
    list.innerHTML = ""; sug.innerHTML = "";
    if (!tackle.length) list.appendChild(el("div", "empty", "Nothing here yet. Tap + Add tackle to add your usual baits, lures and gear."));
    const rows = tackle.map(t => ({ t, cs: tkUses(t) }));
    // 🏆 only when one item clearly has the most fish
    const counted = rows.filter(r => tkCounts(r.t)).map(r => ({ r, n: tkFish(r.cs) })).sort((a, b) => b.n - a.n);
    const top = counted.length && counted[0].n > 0 && !(counted[1] && counted[1].n === counted[0].n) ? counted[0].r.t.id : null;
    TK_GROUPS.forEach(([title, kinds]) => {
      const g = rows.filter(r => kinds.includes(r.t.kind) || (title === "Other" && !TK_KIND[r.t.kind]));
      if (!g.length) return;
      g.sort((a, b) => tkFish(b.cs) - tkFish(a.cs) || a.t.name.localeCompare(b.t.name));
      list.appendChild(el("div", "lyr-group", title));
      g.forEach(({ t, cs }) => list.appendChild(tkRow(t, cs, t.id === top)));
    });
    // baits you've used on catches that aren't in the box yet
    const have = tackle.map(t => t.name.toLowerCase());
    const used = {}; myCatches().forEach(c => { const b = (c.bait || "").trim(); if (b && !have.some(h => b.toLowerCase().includes(h) || h.includes(b.toLowerCase()))) used[b.toLowerCase()] = used[b.toLowerCase()] || b; });
    const extra = Object.values(used).slice(0, 8);
    if (extra.length) {
      sug.appendChild(el("div", "spot-meta", "Used on your catches. Tap one to add it:"));
      const chips = el("div", "fchips");
      extra.forEach(b => { const c = el("button", "fchip", "+ " + b); c.type = "button"; c.addEventListener("click", () => tkAdd(b, tkGuess(b))); chips.appendChild(c); });
      sug.appendChild(chips);
    }
  }
  const tkGuess = b => /spear|hawaiian sling/i.test(b) ? "spear" : /\bnet\b/i.test(b) ? "net" : /\bbow\b|bowfish|arrow/i.test(b) ? "bow"
    : /jig|spoon|plug|fly|popper|bucktail|swim|crank|lure|spinner|topwater|soft/i.test(b) ? "lure" : "bait";
  async function tkAdd(name, kind) {
    name = String(name || "").trim(); if (!name) return;
    if (tackle.some(t => t.name.toLowerCase() === name.toLowerCase())) { toast("Already in your tackle box"); return; }
    const { error } = await db.from("tackle").insert({ name: name.slice(0, 60), kind });
    if (error) { toast("Couldn't add that: " + error.message); return; }
    toast("✓ Added " + name.slice(0, 60));
    await loadTackle();
  }
  // "+ Add tackle" form: the kind is picked with picture buttons that fill the hidden #tk-kind
  (function tkForm() {
    const form = $("tk-form"), open = $("tk-open"), kinds = $("tk-kinds"), kind = $("tk-kind"), keys = Object.keys(TK_KIND);
    const setKind = k => { kind.value = k; [...kinds.children].forEach(b => { const on = b.dataset.kind === k; b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; }); };
    keys.forEach((k, i) => {
      const [ic, ...rest] = TK_KIND[k].split(" "), b = el("button", "tk-kind"); b.type = "button"; b.dataset.kind = k; b.setAttribute("role", "radio");
      b.appendChild(el("span", "tk-kind-i", ic)); b.appendChild(el("span", null, rest.join(" ")));
      b.addEventListener("click", () => setKind(k));
      b.addEventListener("keydown", e => {   // arrow keys move between kinds, like any radio group
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d) return;
        e.preventDefault(); const nk = keys[(i + d + keys.length) % keys.length]; setKind(nk); kinds.querySelector(`[data-kind="${nk}"]`).focus();
      });
      kinds.appendChild(b);
    });
    setKind(kind.value || "bait");
    const show = on => { form.hidden = !on; open.setAttribute("aria-expanded", String(on)); if (on) $("tk-name").focus(); };
    open.addEventListener("click", () => show(form.hidden));
    $("tk-cancel").addEventListener("click", () => { show(false); open.focus(); });
    form.addEventListener("submit", async e => { e.preventDefault(); const n = $("tk-name").value; $("tk-name").value = ""; await tkAdd(n, kind.value); $("tk-name").focus(); });
  })();

  // ---- ✨ What's new: a short list of changes, shown once per update (newest entry first) ----
  // To announce something: add an entry at the TOP of this list with a new id (the date works) — people who haven't seen it get the popup once.
  const WHATS_NEW = [
    { id: "2026-12-26b", title: "🖼 Log a whole day of fish at once", items: [
      "Tap 📸, then Gallery, and pick up to 30 photos. Each one becomes its own catch, with the time and spot filled in when the photo has them.",
      "Pick one spot, who can see them and the bait for all of them, or change any fish on its own. 🔍 Identify them all gives a first guess at each species.",
      "Forgot to start a trip? Tick \"Save as a trip too\" and your hours are saved with the fish.",
      "Took two photos of one fish? Tap \"Same fish as above\". After you save, they upload one by one, and lost signal won't lose any."] },
    { id: "2026-12-26a", title: "🐟 Know when a friend catches one", items: [
      "When a friend posts a fish you get an alert with their name, the fish and its size. Tap it to go straight to the catch. If they post several in a row, the first one buzzes and the rest wait in your 🔔 Alerts.",
      "Your friends get one when you post a 👥 Friends or 🌎 Public catch. The alert never names the spot, and 🔒 Private catches never send one.",
      "Turn it on or off in Settings → Phone alerts → 🐟 Friends' catches."] },
    { id: "2026-11-09d", title: "🌧 Rain radar", items: [
      "The Weather screen has a small rain radar card: NOAA's radar around your place for the last hour, playing as a loop (⏸ to stop on the newest picture). Tap \"🗺 Open on the map\" to see it bigger.",
      "On the Map, Layers → 🌧 Rain radar puts the same loop over the map, with the picture's time in the corner. US only (lower 48, Alaska, Hawaii, Puerto Rico, Guam)."] },
    { id: "2026-11-09c", title: "⚓ Marine alerts", items: [
      "The app now checks the National Weather Service marine zone off your area too, so a Small Craft Advisory, Gale Warning or Special Marine Warning shows in the Home alerts line and on the Weather screen (tap one to read it).",
      "Those alerts change the Boat Go or stay home answer, and a rip current or beach hazards statement makes Shore \"Hard\" and turns the Rip currents tile orange. US only."] },
    { id: "2026-11-09b", title: "📅 Next 10 days", items: [
      "At the bottom of the Weather screen: each of the next 10 days with its sky, rain chance, low and high, wind, and a 0–10 fishing score from the moon, the tide swing and that day's wind.",
      "Tap a day to see its hours (every 3 hours), its tides with highs and lows, sunrise and sunset, and why it got that score. Days 8–10 are greyed because forecasts that far out are rougher guesses."] },
    { id: "2026-11-09a", title: "🌙 Sun, moon & feeding times", items: [
      "Below Water & waves on the Weather screen: first light, sunrise, sunset and last light for the place you picked.",
      "A picture of tonight's moon with its phase, how much is lit, and when the next new and full moon are — plus the major and minor feeding times with why (moon overhead, underfoot, rising or setting), marked when they line up with sunrise or sunset. Tap Tomorrow to plan ahead."] },
    { id: "2026-11-08z", title: "🌊 Tides, water & waves", items: [
      "Further down the Weather screen: the tide line you know from Home (6 AM today to 6 AM tomorrow) with the next 4 highs and lows and how many feet.",
      "Then water temperature, waves, swell, UV (with the hours to wear sunscreen), rip current alerts and visibility (fog). At lakes the tides, waves and rip currents are left out."] },
    { id: "2026-11-08y", title: "🧭 Wind dial + pressure", items: [
      "Below Hour by hour on the Weather screen: a wind dial showing where the wind comes from, its speed and gusts (and onshore or offshore at your spots that face the water).",
      "Next to it, the air pressure now with Rising, Falling or Steady, a small line of the last 12 hours and the next 12, and a one-line fishing hint."] },
    { id: "2026-11-08x", title: "🌦 Hour by hour weather", items: [
      "The Weather screen now shows the next 48 hours: swipe across for each hour's sky, temperature, rain chance, wind direction, speed and gusts.",
      "Wind, Temp, Rain and Waves buttons switch the small chart above the hours.",
      "Each hour also marks high and low tide, sunrise and sunset, and the major and minor feeding times."] },
    { id: "2026-11-08w", title: "🌦 Weather on Home", items: [
      "The conditions card on Home now starts with the weather where you are: temperature, sky, feels-like, rain chance and the next 6 hours.",
      "Shore and Boat say Good, Hard or Stay home from the wind, gusts, waves, thunder and weather alerts. A help, not a promise — always check the official forecast.",
      "Tap Full weather (or the card) for the Weather screen. Pick your area, one of your spots or any spot near you; it remembers your pick."] },
    { id: "2026-10-31g", title: "✨ Tidier What's new + your own spots", items: [
      "✨ Tidier What's new — only updates you haven't seen, on any phone, and a ✕ to close.",
      "📍 Your spots now lists only spots you saved. Friends' shared spots are in 👥 Friends' spots just below.",
      "Profiles no longer list spots; public spots are still on the map."] },
    { id: "2026-10-31f", title: "📖 Past trips tell the whole story", items: [
      "Community → Trips now lists every planned trip you went on as soon as it ends, with who went, how long it lasted, how many fish, and the other spots you fished (only ones you can already see).",
      "Your own ▶ Start trips stay listed too, with their time and fish. A Start trip you joined to a planned trip shows under that trip."
    ] },
    { id: "2026-10-31e", title: "📍 See where a trip is now", items: [
      "While a planned trip is on, its card and the \"On the water now\" circle show the spot of the latest catch someone on the trip logged, if you can already see that catch and that spot. Spots hidden from you just say \"a spot nearby\".",
      "🚤 Boat trips: in the trip's contest and trip review, catches anywhere during the trip count.",
      "Shore trips still count catches at the spot or within a mile, plus catches anywhere while your ▶ Start trip is joined to the trip."
    ] },
    { id: "2026-10-31d", title: "🎣 Back by + \"Still out?\"", items: [
      "Plan a trip now asks roughly when you'll be back: 2, 4 (the default) or 6 hours, all day, or overnight. There's also a 🚤 Boat trip box.",
      "If nobody has ▶ Start trip running when that time comes, everyone going gets a \"🎣 Still out?\" alert: ▶ Start trip, +1 hour, or Done. Anyone going can answer for the whole trip.",
      "Turn it off with the 🎣 trip reminders switch in alert settings."
    ] },
    { id: "2026-10-31c", title: "🗓 Trips no longer disappear after 3 hours", items: [
      "A planned trip now stays up while anyone on it has ▶ Start trip running, so long boat days and night trips stay on \"On the water now\".",
      "If nobody presses ▶ Start trip, the trip shows as on the water for 4 hours from its start.",
      "When the last person ends their Start trip, the trip moves to Past trips in Community → Trips."
    ] },
    { id: "2026-10-31b", title: "▶ Start trip joins your planned trip", items: [
      "Planned trips you're going on now have ▶ Start trip on the trip card, from 1 hour before the start.",
      "Press ▶ Start trip at the planned spot and it joins the trip by itself. Somewhere else, it asks \"Joining Sam's trip?\" — tap Yes, or No, just me.",
      "Once you've joined, moving to another spot doesn't break the trip."
    ] },
    { id: "2026-10-31a", title: "🗓 Planned trips show as \"On the water now\"", items: [
      "Once a planned trip's start time comes, it shows in the \"On the water now\" row on Home, named for the spot. Tap it to see the trip.",
      "Friends going on the trip count toward \"friends fishing\". Trips later in the day show up when they start."
    ] },
    { id: "2026-10-30d", title: "📤 Share a planned trip", items: [
      "Every planned trip now has 📤 Share: send it by text, email, WhatsApp or any chat app. It says when, where, your note, how many are going and has a link that opens the trip in the app.",
      "Right after you post a plan, tap \"📤 Share it\" next to \"Plan posted\"."
    ] },
    { id: "2026-10-30c", title: "⚡ Faster start", items: [
      "The app now gets your settings, friends, alerts, plans and other small lists in one go when it opens, instead of asking for each one separately.",
      "The fishing rules are kept on your phone and only downloaded again when they change."
    ] },
    { id: "2026-10-30b", title: "⚡ Less downloading", items: [
      "Profile pictures are now kept on your phone, like catch photos, so screens with people on them load faster and use less data.",
      "Boat-ramp lists, fishing-rule areas and 📚 Learn cards are only downloaded again when they have really changed."
    ] },
    { id: "2026-10-30a", title: "🪢 Knot and rig pictures now show", items: [
      "The new pictures on the Palomar, Albright and Nail knot cards and the Carolina, Texas and Drop-shot rigs were hidden behind the phone's old saved copy. App updates now refresh the 📚 Learn cards straight away."
    ] },
    { id: "2026-10-29f", title: "🪢 Pictures for knots and rigs", items: [
      "📚 Learn: the Palomar, Albright and Nail knot cards now show a picture, and so do the Carolina, Texas and Drop-shot rigs.",
      "Each picture is free to use and shows who made it, its licence and a link to where it came from. The other cards stay text only for now."
    ] },
    { id: "2026-10-29e", title: "🎯 Smarter spot scores", items: [
      "A spot's \"Fishing here now\" number now counts the fish caught there: it goes up when today looks like the times they bit.",
      "It also counts the season for those fish and the water temperature, and tap Why? to see each reason.",
      "Night scores lower, and lakes and canals are no longer held back for having no tide."
    ] },
    { id: "2026-10-29d", title: "👥 Finding people is easier", items: [
      "The 🔍 search at the top now finds anyone in the app by name or @username. Tap them to see their page and add them as a friend.",
      "New members can be found as soon as they are approved, even before they open the app."
    ] },
    { id: "2026-10-29c", title: "🔔 Tidier alerts", items: [
      "New alerts now show as a red number on the 🔔 bell next to the gear. Tap the bell to open them.",
      "Tap ✕ on an alert to clear it, or 🧹 Clear all to empty the list."
    ] },
    { id: "2026-10-29b", title: "🐠 Your tank, your decorations", items: [
      "Tanks no longer get decorations by themselves. Get pieces in the 🛍 Shop, then tap 🎨 Customize to place them where you like."
    ] },
    { id: "2026-10-29a", title: "📷 Camera fix", items: [
      "If the camera screen stays black, the app now starts the camera again by itself. If it is still black, tap the message to try again."
    ] },
    { id: "2026-10-28i", title: "🎨 Fresh icons and tank decorations", items: [
      "Icons are now filled and in colour, so they are easier to see outside (the ⚙️ gear stays as it was).",
      "Tank decorations are little colour drawings instead of plain icons.",
      "The map has no top bar any more: more room for the map. Help is now in ⋯ More."
    ] },
    { id: "2026-10-28h", title: "👀 Admins can hide a sighting", items: [
      "Admins have a new 👀 Sightings tab: they can hide a rude or fake 🌎 Public sighting. Its owner gets an alert with the reason and still sees it in Profile → Sightings."
    ] },
    { id: "2026-10-28g", title: "🏪 Business pages grow up", items: [
      "Shops, charters and guides can now show hours, address, phone, website, photos and what they offer, plus a map pin with Directions.",
      "Pages can post fishing reports and what's in stock. Follow a page to see them, and get an alert from ✔ verified shops (at most 1 a day).",
      "Every page with a pin lists the official ramps, piers and parks nearby under 🎣 Fishing near here.",
      "Something looks fake? Tap ⚑ Report this page and the admin will check it."
    ] },
    { id: "2026-10-28f", title: "✏️ A tidier Edit profile page", items: [
      "Your picture and who can see your page are now at the top, then About you, Home waters and Your page.",
      "One Save button at the bottom saves everything (it used to be two), and the long explanations tuck under a small ⓘ.",
      "Labels now sit above their boxes, so Tagline and Favorite fish no longer get squashed."
    ] },
    { id: "2026-10-28e", title: "⚙️ Settings and Edit are now separate", items: [
      "A gear icon now sits next to the Help icon at the top of every page. Tap it for Settings, alerts, privacy and the rest.",
      "On your Profile page the old Settings & edit button is now just Edit, and it opens the profile editor. The gear is on your Profile too."
    ] },
    { id: "2026-10-28d", title: "🦈 Sharks, gar, rays, eels and puffers in your tank", items: [
      "Sharks now have a pointed nose and a tall tail, gar and needlefish a long beak, rays are flat diamonds, eels wavy, and puffers round.",
      "Spotted seatrout are speckled, and peacock bass have their dark tail spot."
    ] },
    { id: "2026-10-28c", title: "🦀 Crabs, shrimp & squid look like themselves", items: [
      "In your 🐠 tank, crabs now have a wide shell and claws, shrimp and crayfish a curved body, and squid trailing tentacles (they used to be drawn as fish).",
      "Porgies, grunts, whiting, toadfish, walleye, scamp and rock hind now have their own colors instead of a random one."
    ] },
    { id: "2026-10-28b", title: "🦐 Shrimp, crabs & other bait collection", items: [
      "A third bait collection: photograph a Shrimp, Blue crab, Fiddler crab, Sand flea (mole crab), Hermit crab, Crayfish and Squid and you earn 🪙 150 + 💎 2 once. You log them like any catch (they are not fish, so no weight guess or rank, and they stay out of the fish games).",
      "Each has a 📚 Learn card (shrimp, blue crab, crayfish and squid from FWC, NOAA or USGS pages; the others are general advice) with a reminder to check your state's rules before you keep any. They swim in your tank for now as fish-shaped stand-ins until proper pictures are drawn."
    ] },
    { id: "2026-10-28a", title: "🐟 Freshwater bait collection", items: [
      "A second bait collection: photograph a Golden shiner, Threadfin shad, Gizzard shad, Eastern mosquitofish, Fathead minnow, Emerald shiner, Alewife and Creek chub (all 8) and you earn 🪙 150 + 💎 2 once. Four of them live up north, so this one needs a trip or a friend's photo spot.",
      "Each has a 📚 Learn card with its USGS or Texas Parks & Wildlife source and a reminder to check your state's live-bait rules. Several Learn cards also got a free drawing (menhaden, ballyhoo, bay anchovy, cigar minnow, golden shiner, gizzard shad, fathead minnow, alewife and mosquitofish)."
    ] },
    { id: "2026-10-27k", title: "🐟 Saltwater bait collection", items: [
      "A new collection: catch a photographed Pinfish, Mullet, Mojarra, Scaled sardine (pilchard), Spanish sardine, Threadfin herring, Menhaden, Ballyhoo, Bay anchovy and Cigar minnow and you earn 🪙 150 + 💎 2 once. Pinfish still counts in Beach & pier too.",
      "All of them are in the species suggestions when you log a catch, have a Seasons card, a picture in the tanks and a 📚 Learn card (most from FWC's species pages; threadfin herring is general advice)."
    ] },
    { id: "2026-10-27j", title: "⏰ Bite window heads-up", items: [
      "New phone alert in Settings → Phone alerts: “Bite window soon”. When a spot you follow ⭐ has a strong window starting in 1–2 hours, you get one heads-up (at most one a day). It's off until you tick it.",
      "It uses the same tide, wind, pressure and light as the 0–10 score, stays quiet on ordinary days, and respects your quiet hours."
    ] },
    { id: "2026-10-27i", title: "🖼 Drawings on the Learn fish cards", items: [
      "Open 📚 Learn → Fish and tap a fish: most cards now have a drawing or painting at the top (no photos), with who made it, its licence and a link to the source under it.",
      "The art comes from free sources only (mostly U.S. Fish & Wildlife Service and NOAA, plus older public-domain drawings). About 30 fish have no free drawing yet and keep their little icon."
    ] },
    { id: "2026-10-27h", title: "🎣 Fishing score on every spot", items: [
      "Every spot card now shows “Fishing here now: 7/10” with a Why? button (tide, wind, pressure, moon and light for that spot).",
      "Planning a trip shows the score for your chosen spot at the day and time you pick, and for each suggested spot. Beyond about 3 days it uses tide, moon and light only."
    ] },
    { id: "2026-10-27g", title: "🖼 Pictures in the feed", items: [
      "Posts, comments and the trip circles on Community now show the person's profile picture instead of just a letter. If someone has no picture, or their page isn't open to you, you still see their first letter."
    ] },
    { id: "2026-10-27f", title: "🗂 Spots by state · Best spots open up", items: [
      "Your saved spots are now grouped by state. Tap a state's name to fold it away, so you can look at only Florida. Your phone remembers which are folded.",
      "Tap a row in 🏆 Best spots today and that spot's card opens right underneath, just like a saved spot."
    ] },
    { id: "2026-10-27e", title: "👀 Log a sighting", items: [
      "Saw something but didn't catch it — a tarpon rolling, a manatee, a bait school? Tap 👀 Log a sighting on a spot, on its map pop-up, or in Quick catch.",
      "Choose who sees it (only you, friends or public). Sightings never show as pins; they add to the \"seen nearby\" lines on spots and fish pages. Your own are under Profile → Sightings.",
      "🪙 A public sighting with a photo you just took earns 1 coin (10 a day at most)."
    ] },
    { id: "2026-10-27d", title: "Share a trip with a link", items: [
      "📤 Share on a planned trip now sends a link. When a friend taps it, the app opens right on that trip so they can tap \"I'm in\" and get directions.",
      "Only friends of the person who planned the trip can open it."
    ] },
    { id: "2026-10-27c", title: "Trips: Directions, Share and map", items: [
      "Planned trips in the Feed now have 📍 Directions and 📤 Share, so you can send a friend the time, spot and directions.",
      "The trip review now shows the map with the spot even when no catches were logged yet.",
      "Catches you add from a gallery photo now show as dots on the trip map too, using the place saved in the photo."
    ] },
    { id: "2026-10-27b", title: "New look for other people's profiles", items: [
      "Other people's profile pages now look like yours: header image, round picture, name, bio and counts, with Add friend / Message on the right."
    ] },
    { id: "2026-10-27a", title: "Header images on other people's profiles", items: [
      "If someone picked a header image for their profile, you now see it at the top of their page (only when you are allowed to open their profile)."
    ] },
    { id: "2026-10-26f", title: "✅ Official ramps in Pennsylvania, Mississippi and Colorado", items: [
      "✅ Official public spots now show boat ramps straight from the state agency in Pennsylvania (Fish & Boat Commission), Mississippi (Wildlife, Fisheries & Parks) and Colorado (state parks and wildlife areas). Only public, open ramps; tap a pin to see which agency it comes from."
    ] },
    { id: "2026-10-26e", title: "Good days calendar 📆", items: [
      "New “Good days” button on Home opens a month calendar. Every day has a 0–10 score from the moon and the tide (new and full moon, moon feeding times at sunrise and sunset, big tide swings).",
      "Tap a day to see why, plus sunrise, sunset and the tide times. Use the arrows to look at other months. It can't know the wind or weather that far ahead, so use “Fishing right now” on Home for today."
    ] },
    { id: "2026-10-26d", title: "Photo knows the spot 📍", items: [
      "When you log a catch from a photo that was taken at a different one of your spots, a button now offers to log it there instead.",
      "Time and place were already filled from the photo; the photo's location is only used to find the spot and is not kept anywhere new."
    ] },
    { id: "2026-10-26c", title: "Tomorrow looks good 🌅", items: [
      "A new evening phone alert tells you when tomorrow looks better than usual at your favourite spot, with the best time and a 0–10 score.",
      "Turn it on in Settings → Phone alerts. Follow a spot with ⭐ to make it a favourite."
    ] },
    { id: "2026-10-26b", title: "Weekly challenges 🎯", items: [
      "Compete now has 3 new challenges every week. Each one you finish pays 🪙 coins.",
      "Finish all 3 before Sunday night for 💎 2 gems, plus new badges for full weeks.",
      "Only catches with a photo count."
    ] },
    { id: "2026-10-26a", title: "Today's fishing score", items: [
      "Home now shows one number from 0 to 10 for how good fishing looks right now, from the tide, wind, pressure, moon and time of day.",
      "Tap it to see what's helping and what's hurting."
    ] },
    { id: "2026-10-25h", title: "Bottom bar fits your phone", items: [
      "The bottom bar now sizes itself to your phone, so the round corners of newer iPhones no longer cut off the first and last buttons."
    ] },
    { id: "2026-10-25g", title: "Header image on your Profile + bottom bar fix", items: [
      "On your Profile, tap the camera on the cover to pick a header image (the trash button removes it). Only people who are allowed to see your profile can see it.",
      "The bottom bar now leaves room for the iPhone home bar, so the button labels are no longer cut off."
    ] },
    { id: "2026-10-25f", title: "Play, Compete and Stats match the new look", items: [
      "Each of these pages now has its own small header (title, search, help, your picture) instead of the big Fishing Map header, and the cards are flat sections instead of boxes inside boxes.",
      "Everything still works the same."
    ] },
    { id: "2026-10-25e", title: "Your own Profile page", items: [
      "Tap your picture (top right) and you now land on your Profile: your name, @handle, home waters, what you catch most, and counts of fish, trips and friends.",
      "Under that are your best catches, a My tank shortcut, and tabs for your Catches (a photo grid), Spots, Trips and Badges.",
      "Settings, alerts, privacy and everything else are one tap away on the gear icon next to Help."
    ] },
    { id: "2026-10-25d", title: "A cleaner Community screen", items: [
      "Community now has its own header with search, friends and groups, messages and your picture. Switch between My circle and Public with the two tabs.",
      "Who's going is a row of circles: tap + to plan a trip, tap a friend's circle to see their trip, tap Past trips for your old ones.",
      "Catches are plain posts now: picture, name, the fish, a grey line with the details, the photo, then cheer, comment and share. Share only shows on catches their owner made Public, and it sends just the fish, never the place."
    ] },
    { id: "2026-10-25c", title: "A cleaner Home screen", items: [
      "Home now reads top to bottom: who is on the water (and Heading out), one line for alerts, tide and weather with a tide line, a single Start trip button, then Plan a trip, Learn and your best spots.",
      "Weather and red tide alerts are now one tappable line (tap View for the full list). Best spots show a number, the reason, and the best time. Tap How it's ranked for the details."
    ] },
    { id: "2026-10-25b", title: "New bottom bar and + button", items: [
      "The bottom bar is lighter now: grey line icons, and the tab you are on turns dark and bold with a filled icon.",
      "The round + button (log a catch) is a little smaller and sits just above the bar."
    ] },
    { id: "2026-10-25a", title: "A cleaner look: line icons", items: [
      "The little pictures next to words (pins, fish, trophies, tabs and buttons) are now simple line icons instead of colorful emoji. Everything works the same; it just looks calmer and more consistent.",
      "Behind the scenes the app also got a shared set of colors so the next screens can match."
    ] },
    { id: "2026-10-23m", title: "📖 Your own trips show in Community → Trips", items: [
      "A trip you start with ▶ Start trip and end now shows up under My past trips, even if you never planned it. Tap it to see when you fished, for how long, the catches you logged, and a map with the spot and a dot for each catch that has a GPS stamp.",
      "Before, only planned trips were listed there, so a solo trip with catches showed an empty list."
    ] },
    { id: "2026-10-23l", title: "🐟 Mojarra fish card", items: [
      "📚 Learn → Fish has a Mojarra card (the small silvery baitfish). We found no official page for it, so it is marked “general advice” and shows no source."
    ] },
    { id: "2026-10-23k", title: "🔧 Learn: fixed links and 3 more fish", items: [
      "State agency links that had moved or stopped working (about 15 states) now go to the agency's current fishing and licence pages.",
      "Fish has three more cards from official pages: knobbed porgy, red porgy and rock hind. A few general-advice lines were corrected."
    ] },
    { id: "2026-10-23j", title: "🐟 22 more freshwater fish cards", items: [
      "📚 Learn → Fish has 22 more freshwater fish: white, blue and flathead catfish, bullheads, gar, oscar, peacock bass, tilapia, Mayan cichlid, walking catfish, clown knifefish and more.",
      "Sixteen use an official page (FWC or USGS) with a source link and date on the card. Six had no official page we could read (bullseye snakehead, flat, snail and spotted bullhead, headwater catfish, longnose gar), so they are marked “general advice” and show no source."
    ] },
    { id: "2026-10-23i", title: "🐟 24 more fish cards", items: [
      "📚 Learn → Fish has 24 more saltwater fish, including mullet, whiting, triggerfish, spadefish, blue runner, little tunny, catfish, pinfish, five kinds of shark, sand seatrout, black and red grouper, scamp and lionfish.",
      "Twenty-one use an official FWC page (source link and date on the card). Grunts, bar jack and gulf toadfish had no official page we could read, so they are marked “general advice” and show no source."
    ] },
    { id: "2026-10-23h", title: "🐟 15 more fish cards", items: [
      "📚 Learn → Fish has 15 more saltwater fish: crevalle jack, goliath grouper, tripletail, permit, great barracuda, wahoo, mutton, lane and cubera snapper, hogfish, blackfin and yellowfin tuna, sailfish, bonefish and ladyfish.",
      "Thirteen use an official FWC page (source link and date on the card). Bonefish and ladyfish had no official page we could read, so they are marked “general advice” and show no source."
    ] },
    { id: "2026-10-23g", title: "💬 Learn: general advice fills the gaps", items: [
      "Fish cards now have a “General advice” block for what the official page does not say (where it lives, best time, baits, rigs, tips, look-alikes). It is labelled as written for this app, not from the official source.",
      "Bait & lures has 12 more cards (plastic worms, crankbaits, nightcrawlers, chum and more) marked “general advice”. Cards with a source link still come from official pages. Size, bag and season still only come from the rules."
    ] },
    { id: "2026-10-23f", title: "🔎 Learn: one search for everything", items: [
      "At the top of 📚 Learn, “Search all of Learn” finds fish, rigs, baits & lures and knots by name or nickname. Tap a result to open its card.",
      "A fish card now lists the bait & lure cards that name it, and a rig card lists the fish cards that point to it."
    ] },
    { id: "2026-10-23e", title: "📍 Learn: State info", items: [
      "In 📚 Learn, tap 📍 State info for the chosen state: its fish & wildlife agency with rules and licence links, how many rules we have on file and when they were checked, the agency's boat-ramp count, and the NOAA tide and water-temperature stations built into the app.",
      "Each item shows its source and the date we checked it. Anything we have no official source for is left out."
    ] },
    { id: "2026-10-23d", title: "🎣 Learn: Bait & lures", items: [
      "In 📚 Learn, tap 🎣 Bait & lures to see baits and lures (live shrimp, live baitfish, jigs, spoons and more). Every line comes from an official FWC page and has a link to it, plus the date we checked.",
      "A bait or lure is only listed when an official page names it. Tap a fish under a card to open that fish."
    ] },
    { id: "2026-10-23c", title: "🐟 Fish cards now come from official sources", items: [
      "The long fish cards in 📚 Learn now use facts from the Florida Fish & Wildlife (FWC) species profiles, NOAA Fisheries, the Minnesota DNR and the USGS. Each card ends with a link to its source and the date we checked it.",
      "If the official page does not say something (for example baits), the card leaves it out instead of guessing. Handling advice for saltwater fish is from FWC. Knots and rigs are still our own general advice and say so."
    ] },
    { id: "2026-10-23b", title: "🪝 Learn: Rigs", items: [
      "In 📚 Learn, tap 🪝 Rigs for 8 starter rigs (Carolina, Texas, drop-shot, fish-finder, pompano, knocker, free-line live bait, popping cork). Each card lists what you need and the steps, and its knot is a tap that opens the knot card.",
      "On a fish card, a rig name with › opens that rig. General advice only."
    ] },
    { id: "2026-10-23a", title: "🪢 Learn: Knots", items: [
      "In 📚 Learn, tap 🪢 Knots for 8 starter knots (Palomar, improved clinch, uni, loop knot, Albright, double uni, nail knot, blood knot). Search by name, then follow the numbered steps. Pictures are coming later.",
      "General advice only — practise with a spare piece of line before you need it."
    ] },
    { id: "2026-10-22s", title: "🐟 Learn: Fish cards", items: [
      "In 📚 Learn, tap 🐟 Fish for a list of fish you can search by name. Each long card shows that fish’s size, bag and closed season for the state you picked, plus where it lives, habits, best time and tide, baits, rigs, tips, look-alikes and how to release it.",
      "Sizes and bag limits come only from our rules list; the rest is general advice, marked as such. Always confirm with the state agency."
    ] },
    { id: "2026-10-22r", title: "📚 Learn page (first piece: fishing rules for any state)", items: [
      "New 📚 Learn card on Home. Pick any state (it starts on the one you are in; 📍 Here brings you back) and read that state’s fishing rules: size, bag and closed seasons for each fish we have, the date each rule was checked, and links to the state’s wildlife agency and fishing licence.",
      "It also tells you how many closed (no-fishing) areas we have for the state. Always a guide only — confirm with the agency. Fish, rigs, bait & lures, knots and state info are coming next."
    ] },
    { id: "2026-10-22q", title: "ℹ️ Special fishing rules note", items: [
      "A spot inside an area where fishing is restricted but not banned (like the Florida Keys National Marine Sanctuary) now shows an ℹ️ note: “special fishing rules may apply”. Tap it for the rule and who manages the area. It shows on spot cards, Home, Plan a trip and Find new water.",
      "Areas where fishing is banned still show the red 🚫 warning. These outlines are rough (about a mile), so always read the area's rules."
    ] },
    { id: "2026-10-22p", title: "⚡ Faster official ramps outside Florida", items: [
      "Official ramps from the 35 state lists now load almost at once: each state's list is saved in the app itself instead of waiting on the state's website. Same ramps, same rules (public and open only), same agency credit on the card.",
      "If a list ever can't be read, the app asks the state's website like before."
    ] },
    { id: "2026-10-22o", title: "✅ Official ramps in 35 states + tide stations everywhere", items: [
      "✅ Official public spots now show boat ramps straight from the state wildlife / natural-resources agency lists in 35 states (Maine to Texas, Washington and Oregon, and most states in between). Only ramps the agency lists as public and open are shown; closed, private, club and marina ramps are left out. Tap a pin to see which agency it comes from.",
      "States without a list we could use (like Pennsylvania, Illinois and California) keep the OpenStreetMap ramps, still only the clearly public ones. Florida looks exactly the same.",
      "Every coastal state now has its tide stations and water-temperature stations built in, so tides and water temperature load faster and from the closest station. Cold-water readings (30s °F up north) are no longer thrown out."
    ] },
    { id: "2026-10-22n", title: "🕒 Times use the spot's own time zone", items: [
      "Tide times, the hour-by-hour forecast, sunrise and sunset, the moon and the weather now follow the clock where the spot is — Central, Mountain, Pacific (Arizona has no daylight saving) — not the clock on your phone. Looking at a Texas or California spot from Florida shows its own time.",
      "Florida looks exactly the same (the Panhandle west of the Apalachicola River uses Central time, like the people there)."
    ] },
    { id: "2026-10-22m", title: "✅ Only public ramps and piers outside Florida", items: [
      "Outside Florida, ✅ Official public spots and Find new water now show only boat ramps and piers that the map clearly marks as public — a park, public access, a city, county, state or federal place, or tagged public / fishing. Docks behind houses, HOA, club, condo and \"private\" places are left out, and so is anything we can't be sure about. Florida looks exactly the same."
    ] },
    { id: "2026-10-22l", title: "〰 Lake depth and 🏞 public lakes in more states", items: [
      "〰 Depth lines now show lake depths (in blue) in Minnesota, Michigan, Indiana, Nebraska, New Jersey, Massachusetts, New Hampshire, North Dakota, West Virginia and Washington — from each state's own lake surveys. Zoom in on a lake and tap near a line to read its depth.",
      "🏞 Public lakes now also shows the state's public fishing water in North Carolina, West Virginia, Virginia, Kentucky, New Jersey, Minnesota, Michigan, Indiana, Nebraska, Montana and New Mexico. Tap one for directions or + Add to my spots. Florida is unchanged."
    ] },
    { id: "2026-10-22k", title: "📷 Photos load faster", items: [
      "Photos are now saved on your phone after the first look, and lists, the feed and the games show a small copy. Tap a photo to see it full size, just like before. Uses less data, and photos show up even with a weak signal."
    ] },
    { id: "2026-10-22j", title: "🎮 Games and 🚫 zones outside Florida", items: [
      "Outside Florida, Guess the fish now uses that region's fish, with iNaturalist photos from near you first (then the rest of the US), and Fishing bingo uses your region's Seasons fish — lakes and rivers count too. In Florida both games are unchanged.",
      "The map's 🚫 Protected zones layer now shows the dashed \"other rules apply\" outlines (sanctuaries, refuges, reserves) in other states too, from NOAA's national list. Tap one to see its fishing rules. Florida looks the same as before."
    ] },
    { id: "2026-10-22i", title: "🚫 No-fishing zones and ✅ ramps everywhere", items: [
      "The no-fishing zones check now covers the whole continental US: about 160 more no-take and closed areas from NOAA's national list (California's marine reserves, Puget Sound, Maine refuges and more). Spots, Boat mode and Quick catch warn you the same way as in Florida.",
      "Outside Florida, the ✅ Official public spots map layer now shows boat ramps and piers from OpenStreetMap for the part of the map on your screen. Tap a pin to see how sure we are it is public — it is a volunteer map, so look before you go. Florida is unchanged."
    ] },
    { id: "2026-10-22h", title: "🗺 Rules in every state", items: [
      "Kansas, Nebraska, Massachusetts, Rhode Island and Maine now have size, bag and closed-date rules, and Michigan, Wisconsin and Indiana now have trout and salmon rules. Every state now has rules for its main fish, each with the date we checked it.",
      "Where a rule changes by area (Lake Superior vs. inland streams, north vs. south of Cape Cod), the app shows the stricter one and explains the rest. Always check the state's own rules before keeping a fish."
    ] },
    { id: "2026-10-22g", title: "🌊 The Pacific coast", items: [
      "Fishing in Washington, Oregon or California? The Seasons tab now has fish for those waters: Chinook and coho salmon, rockfish, lingcod, cabezon and greenling, California and Pacific halibut, kelp and sand bass, sheephead, surfperch, leopard shark, albacore, yellowtail, white seabass and Dungeness crab, plus steelhead, trout, kokanee, bass, walleye, stripers, sturgeon, catfish and panfish.",
      "Size, bag and closed-date rules are in for all three states, each with the date we checked it. Where a rule changes by area or water (Puget Sound vs. the ocean, one zone vs. another), the app shows the stricter one and explains the rest. Crabs get no size check yet, because their size is measured across the shell."
    ] },
    { id: "2026-10-22f", title: "🏔 The Mountain West", items: [
      "Fishing in Montana, Idaho, Wyoming, Colorado, Utah, Nevada, Arizona or New Mexico? The Seasons tab now has fish for those waters: rainbow, brown, cutthroat, brook and lake trout, kokanee, whitefish and grayling, largemouth and smallmouth bass, walleye, pike, tiger muskie, stripers and wipers, catfish, crappie, perch and sunfish.",
      "Size, bag and closed-date rules are in for all eight states, each with the date we checked it. Where a state's rule changes by district or water, the app shows the stricter one and explains the rest."
    ] },
    { id: "2026-10-22e", title: "🌾 Kansas to West Virginia", items: [
      "Fishing in Kansas, Nebraska, the Dakotas, Oklahoma, Arkansas, Kentucky, Tennessee or West Virginia? The Seasons tab now has fish for those waters: largemouth, smallmouth and spotted bass, walleye and sauger, pike, muskie, crappie, white bass and stripers, catfish, trout, perch, sunfish and paddlefish.",
      "Size, bag and closed-date rules are in for South Dakota, North Dakota, Oklahoma, Arkansas, Kentucky, Tennessee and West Virginia, each with the date we checked it. Kansas and Nebraska rules are not in yet: the app says so and points you to the state agency."
    ] },
    { id: "2026-10-22d", title: "🌽 Ohio to Missouri", items: [
      "Fishing in Ohio, Michigan, Indiana, Illinois, Wisconsin, Minnesota, Iowa or Missouri? The Seasons tab now has fish for those waters: bass, walleye, pike, muskie, trout, salmon and steelhead, perch, crappie, sunfish, white bass and catfish.",
      "Size, bag and closed-date rules are in for the main fish in each state, each with the date we checked it. Where a rule changes by month or by lake, the stricter number shows and the note has the rest, so always check your lake."
    ] },
    { id: "2026-10-22c", title: "🦞 New York to Maine", items: [
      "Fishing in New York, Connecticut, Rhode Island, Massachusetts, New Hampshire, Vermont or Maine? The Seasons tab now has fish for those waters: striped bass, fluke, black sea bass, scup, tautog, cod, bass, pike, walleye, trout and more.",
      "Size, bag and closed-date rules are in for New York, Connecticut and Vermont (and New Hampshire haddock), each with the date we checked it. Massachusetts, Rhode Island and Maine rules are not in yet: the app says so and points you to the state agency."
    ] },
    { id: "2026-10-22b", title: "🦀 Virginia to New Jersey", items: [
      "Fishing in Virginia, Maryland, Delaware, New Jersey, Pennsylvania or D.C.? The Seasons tab now has fish for those waters: striped bass, fluke, black sea bass, tautog, bluefish, bass, walleye, trout and more.",
      "Size, bag and closed-date rules are in for the main fish in each state (each shows the date we checked it and the agency to confirm with). Where a rule changes by water or by month, the stricter number shows and the note explains the rest."
    ] },
    { id: "2026-10-22a", title: "🧠 Help improve Fish ID", items: [
      "New optional box in Settings → Your data. Tick it and photos from your Friends and Public catches, with the fish name you saved, can help train our own Fish ID someday.",
      "It is off until you tick it. Private catches are never used. Untick it, or delete a catch or your account, and those photos are out."
    ] },
    { id: "2026-10-21d", title: "🛢 Texas and Louisiana", items: [
      "Fishing in Texas or Louisiana? The Seasons tab now has Gulf fish: redfish, speckled trout, flounder, black drum, sheepshead, tarpon, kingfish, bass, crappie and catfish.",
      "Texas size and bag rules are in for those fish (each shows the date we checked it). Louisiana size and bag rules are in too, and for fish without a rule the app says so and links the agency."
    ] },
    { id: "2026-10-21c", title: "⚖️ Better weight guesses", items: [
      "When you log only a length, the ≈ weight now comes from published fish studies for each kind of fish, so it is closer than before.",
      "Your earlier ≈ weights were updated to the new guesses. Weights you typed in yourself were not changed.",
      "More fish get a guess now, like puffers, mojarra, porkfish, warmouth, grunts, porgies and triggerfish, plus fish from the rest of the US (trout, walleye, pike, stripers…)."
    ] },
    { id: "2026-10-21b", title: "📸 Games use members' photos", items: [
      "Guess the fish, How long is it? and Keeper or release? now show real catch photos that members set to 🌎 Public, with their name under each one.",
      "Want your fish in the games? Set a catch with a photo to 🌎 Public."
    ] },
    { id: "2026-10-21a", title: "🎮 Three new games", items: [
      "🔍 Guess the fish: name 5 fish from real Florida photos each day.",
      "📏 How long is it?: guess a fish's length next to a dollar bill. The closer you get, the more points.",
      "🎲 Fishing bingo: a new card every month that fills in by itself from your catches and trips.",
      "🔥 Finish any daily game to start a streak."
    ] },
    { id: "2026-10-20l", title: "🎮 Games", items: [
      "🎮 Play › Races is now Games, with a new daily quiz: Keeper or release?"
    ] },
    { id: "2026-10-20k", title: "🧹 Tidier Me page", items: [
      "The small grey line under Clubs & businesses and Colors now sits on its own line under the name, instead of running into it."
    ] },
    { id: "2026-10-20j", title: "🏷 Name your tanks", items: [
      "Give any tank a name (up to 24 letters) with ✏️ Name this tank. It shows on the brass plaque, and friends see it on your profile.",
      "Coming soon: up to 5 tanks. In an extra tank you pick which of your best catches swim there with 🐟 Choose fish (a Snook-only tank, say). Getting one isn't open yet — look for 🏴‍☠️ More tanks under your tanks."
    ] },
    { id: "2026-10-20i", title: "🥇 Ties share a place", items: [
      "On a tournament's page, two people with the same catch now share the same place: two 34″ fish are both 1st (both get 🥇), and the next one is 3rd.",
      "Your own line says who you're tied with, and the team list works the same way."
    ] },
    { id: "2026-10-20h", title: "📊 Leaderboards on Compete", items: [
      "New third tab on 🏁 Compete: 📊 Leaderboards. Every live or starting-soon tournament gets one card with its top 3 and your place, so you can see every race without opening each one.",
      "Your friend contests have their own group underneath. The ones you're in come first, then the ones ending soonest.",
      "Tap Longest / Heaviest on a card to switch its board. Not in a tournament yet? Tap Join right on the card. Tap anywhere else on a card to open its full page."
    ] },
    { id: "2026-10-20g", title: "🐠 Tanks with a nicer finish", items: [
      "Each tank now sits in a cabinet with glass shine, an air stone sending up bubbles, and a name plaque, for example \"Saltwater tank · 6 fish\".",
      "Shop items show their price on the picture.",
      "My fish cards have a colored rim for their rank: gray Common, green Uncommon, blue Rare, purple Epic, gold Legendary.",
      "Only the looks changed: same coins, same shop, same rules."
    ] },
    { id: "2026-10-20f", title: "🗺 A full-screen map with search", items: [
      "The Map now fills the whole screen, so the page never scrolls while you pan and pinch.",
      "New 🔍 Search the map box at the top: type one of your spot names and tap it, or press Search to find towns, parks, piers and ramps. Tap a place to fly there; its pop-up has + Add a spot here.",
      "🗂 Layers, ◎ Show me and ⋯ More float on the right. More holds Find new water, List of spots, Boat mode, Map key and Save map for offline.",
      "Layer notes and the map key are now inside 🗂 Layers. An orange dot on Layers means there is a note to read."
    ] },
    { id: "2026-10-20e", title: "🏠 A tidier Home", items: [
      "Your spots are now one short line each: a colored dot for the water, the name, and when you last caught a fish there (or the distance when you sort by Nearest).",
      "Tap a spot to open its full card with everything as before: conditions, directions, notes, Edit, 3-day outlook, photos and catches. Tap again to close it.",
      "Tap the 🏆 Best spots today title to fold it away. Folded, it still shows today's #1 spot. Your phone remembers your choice."
    ] },
    { id: "2026-10-20d", title: "🐠 Your tank comes first", items: [
      "Play now opens straight onto your fish: the tank is bigger and starts near the top.",
      "Your coins and gems are small pills next to the Play title. Tanks, Lagoon, Pond and Shop are one row of buttons, with 🔇 sound at the end.",
      "Tap ⓘ for how the tank works, today's coins and how to earn coins and gems."
    ] },
    { id: "2026-10-20c", title: "🏆 Leaderboard first in tournaments", items: [
      "Open a tournament or contest and the leaderboard is at the top: a 🥇🥈🥉 podium, places 4 to 6, and your own place with how far behind the next person you are.",
      "Switch between boards (Longest, Heaviest, Most fish…) with the chips. Tap “Show the whole board” to see everyone.",
      "Rules, prizes, entrants and your catches are folded under “Details, rules and entrants”. Tap it to open."
    ] },
    { id: "2026-10-20b", title: "🎒 A tidier tackle box", items: [
      "Stats › Tackle now groups your gear: Baits, Lures, Spear, net and bow, Rods and line. Each item shows how many fish it caught, the average length and the fish it catches most.",
      "New kinds: 🔱 Spear (speargun or pole spear), 🕸 Cast net and 🏹 Bow. They count fish like baits do: write the same name in “Bait / lure” when you log a catch.",
      "Tap + Add tackle to add gear and pick its kind with a picture. Remove is now inside ⋯ so it can't be tapped by accident."
    ] },
    { id: "2026-10-20a", title: "⚙ Tidier public feed filters", items: [
      "Community › Public now shows only 📍 Local / 🌎 Global and one ⚙ Filters button above the catches, so the catches start higher up.",
      "Tap ⚙ Filters for time, fish, water, photos and ranked. The number on the button shows how many filters are on."
    ] },
    { id: "2026-10-18e", title: "📜 Terms page", items: [
      "There is now a Terms page (a draft, in plain words) next to the Privacy page: who may join, playing fair, your content, and what the owner can do.",
      "When you ask for access you now tick “I agree to the Terms and Privacy page, and I am 18 or older.”"
    ] },
    { id: "2026-10-18d", title: "✅ Boat ramps now live under Official public spots", items: [
      "The old ⛵ Boat ramps switch is gone. Ramps now show under ✅ Official public spots, together with piers, parks and places added by admins.",
      "Only ramps FWC lists as open to the general public show now — closed, restricted and private ramps no longer appear."
    ] },
    { id: "2026-10-18c", title: "✅ Go, save or fish an official spot", items: [
      "Tap an official spot on the map and its card now has three buttons: Directions, Save as my spot, and Start a trip here.",
      "Saving makes a private spot of your own (you can edit it any time). If you already have a spot there, the card says ✓ Saved."
    ] },
    { id: "2026-10-18b", title: "⛵ More about each official ramp", items: [
      "Tap an official boat ramp on the map and, a moment later, extra lines appear from FWC: whether it is open, its condition, the dock, amenities, phone and address.",
      "No signal? The card still opens, just without those extra lines."
    ] },
    { id: "2026-10-18a", title: "✅ Pick which official spots to show", items: [
      "With Official public spots switched on, four buttons appear under it in Map › Layers: Ramps, Piers & jetties, Parks and Admin-added.",
      "Tap a button to hide or show that kind on the map. All four start on."
    ] },
    { id: "2026-10-17b", title: "✅ Tap an official spot", items: [
      "On the map, tap a green official-spot pin to see its card: what it is, the county, where the information comes from, and ramp details like lanes, fee and hours.",
      "A red 🚫 line shows if the spot is inside a no-fishing area."
    ] },
    { id: "2026-10-17a", title: "✅ Official public spots on the map", items: [
      "Map › Layers has a new first switch: Official public spots. It shows boat ramps, piers, parks and places an admin added as green pins.",
      "Zoom in a little (about city-size) to see them. Check before you go: the lists are for reference only."
    ] },
    { id: "2026-10-16d", title: "🌊 Weather page fixes", items: [
      "Scrolling back up on the Weather, tides & moon page no longer refreshes the app and throws you back to Home.",
      "The pressure trend (rising, falling or steady) now shows up more reliably."
    ] },
    { id: "2026-10-16c", title: "🚫 Warnings, renames and cups", items: [
      "🚫 Spots inside a no-fishing area now show a red warning on Home (best spots), Find new water and Plan a trip. The spot stays in the list.",
      "✏️ Club and business pages can ask for a new name. The admin approves it.",
      "🏆 Win an official tournament and you now get a message about your trophy cup. Tournament screens list the prizes.",
      "Small wording fixes: screens now say \"spot\" where they meant a fishing spot."
    ] },
    { id: "2026-10-16b", title: "❓ A quick intro on every screen", items: [
      "🧭 The first time you open Home, Map, Play, Compete, Community, Stats and the Me page, a short card shows what the screen is for. Tap Got it and it won't come back by itself.",
      "❓ Want it again? Tap the ? at the top right, next to your picture, and the card for the screen you're on pops back up.",
      "🐟 After your first photo, a one-time tip shows how Fish ID and measuring work."
    ] },
    { id: "2026-10-16a", title: "🌊 Tides and water temperature in the Panhandle", items: [
      "🌊 Spots from Steinhatchee and Apalachicola west through Panama City, Destin and Pensacola to the Alabama line now use a nearby tide station right away.",
      "🌡 Water temperature comes from real sensors at Apalachicola, Panama City, Panama City Beach and Pensacola.",
      "🕐 Tide times are now exact on any phone, even when the spot is in a different time zone (the western Panhandle is on Central time)."
    ] },
    { id: "2026-10-15n", title: "🌊 Tides and water temperature up the Atlantic coast", items: [
      "🌊 Spots from Stuart to Fernandina Beach now use a nearby tide station right away, including Fort Pierce, Sebastian, Cocoa Beach, Daytona, St. Augustine and Jacksonville.",
      "🌡 Around Jacksonville the water temperature now comes from real sensors at Mayport and on the St. Johns River."
    ] },
    { id: "2026-10-15m", title: "🔍 Fish ID knows more fish", items: [
      "🔍 Fish ID now knows the Gulf coast and Keys fish (bonefish, cubera snapper, tunas, lionfish, sand seatrout and the sharks) and the different catfish kinds.",
      "It also knows which part of Florida the spot is in, so a fish caught in the Keys or on the Gulf coast gets better guesses."
    ] },
    { id: "2026-10-15l", title: "🎨 Pick your colors", items: [
      "Tap your picture → Colors to choose from 16 free color palettes, like Deep Sea, Mahi, Redfish, Coral Reef or the dark Night Bite. Only the colors change; everything stays where it was.",
      "Your choice is saved to your account, so your other phone or computer uses it too. Original brings back the usual colors."
    ] },
    { id: "2026-10-15k", title: "✅ More official places", items: [
      "Local parks and piers that the state lists missed can now be added as ✅ Official places, so Quick catch uses their name, Find new water lists them, and Directions take you to the real spot."
    ] },
    { id: "2026-10-15j", title: "📍 Public places show their real spot", items: [
      "When a member's Public spot sits at a known public place — an official boat ramp, park or pier — everyone now sees that place's real location, so Directions take you to the right spot.",
      "Other public spots are still shown only roughly (within about ¼ mile) to protect secret spots. On the map those pop-ups now say so and no longer offer Directions, because they would lead you to the wrong place.",
      "The privacy page was rewritten to match how sharing works today."
    ] },
    { id: "2026-10-15i", title: "🚫 No-fishing zones check", items: [
      "Spots, Quick catch and Boat mode now warn you when you are inside, or within half a mile of, an area where fishing is not allowed or the public is kept out: the Florida Keys sanctuary preservation areas, ecological reserves and research-only areas, the Dry Tortugas reserves, closed wildlife refuges and manatee no-entry zones.",
      "A spot inside one gets a red chip on its card (tap it for the rule and a link). Boat mode shows a red line while you are inside and an amber one when you are close. It works offline: the list is saved on your phone for a week.",
      "On the Map, 🚫 Protected zones now draws those closed areas in solid red (orange = closed to the public) above the dashed outlines of areas with other rules, and the pop-up finally shows each area's real fishing rule.",
      "It is a heads-up, not legal advice: state parks, other refuges, seasonal closures and local rules are not all on the list, so no warning never means \"allowed\". Check FWC / NOAA before you fish."
    ] },
    { id: "2026-10-15h", title: "🚤 Shore, pier, flat or boat", items: [
      "Two new spot types: Flat (shallow sand or grass) and Boat spot (reef, wreck, channel). Pick them when you add or edit a spot, and filter by them on the Spots list.",
      "Best spot today, the 3-day outlook and trip suggestions now judge a spot the way you fish it. Boat spots use the by-boat seasons and lose points for chop (wind from about 15 mph); flats like light wind and moving tide; piers, jetties and bridges sit between shore and boat.",
      "When wind makes a spot hard to fish you'll see a short warning line. Docks, seawalls, ramps and shore spots are scored exactly as before."
    ] },
    { id: "2026-10-15g", title: "📏 Fishing rules for your coast", items: [
      "Florida's size, bag and season rules are different on the Atlantic, in the Keys and on the Gulf. The Seasons tab and the keeper check now use the rules for the coast you are on.",
      "🗓 Seasons tab: new row of coast buttons under the month. “📍 Where I am” follows you; tap Atlantic, Keys or a Gulf area to see its rules instead (snook, red snapper, amberjack, grouper and more).",
      "📏 When you log a catch, the keeper check uses the coast of the spot you picked, and says which coast the rule is for. Change the spot and the answer changes with it.",
      "Near the Keys, or north of Palm Beach County, the app tells you some rules depend on exactly where you are. Always confirm with FWC."
    ] },
    { id: "2026-10-15f", title: "🔴 Red tide warnings", items: [
      "🗺 New map layer: Layers → 🔴 Red tide. Every water sample from the last 8 days, from Florida's Fish and Wildlife Research Institute (FWC), as a dot: grey none · yellow very low · orange low · red-orange medium · dark red high. Tap a dot for the details.",
      "🟠 A heads-up banner at the top of Home and the Map (and a line in Boat mode) when there is a medium or high sample within 15 miles of where you are. It says how far away and how old the sample is. Tap it for details, to see it on the map, or to hide it for today.",
      "🔔 Settings → Phone alerts → 🔴 Red tide: an evening alert when medium or high red tide shows up near where you fish (once every 3 days at most while it lasts). Quiet hours apply.",
      "Samples are patchy: one dot is one spot on one day, and a clear dot doesn't mean the whole area is clear. Always check FWC's own map before you go."
    ] },
    { id: "2026-10-15e", title: "🦈 Gulf and Keys fish, and sharks", items: [
      "🐟 13 new fish in the Seasons tab, each with best months, water temperature, tips and the rules we could confirm: bonefish, cubera snapper, blackfin and yellowfin tuna, bar jack, horse-eye jack, lionfish, five sharks (blacktip, bull, bonnethead, nurse and lemon), and sand seatrout (a Gulf coast fish, listed with where it lives).",
      "🦈 Shark rules in short, from FWC: 1 shark per person, shore anglers need FWC's free shark permit, circle hooks with natural bait, lemon sharks must be released, bull and nurse sharks need 54\" fork length. Always check FWC too.",
      "🏅 Every new fish can be logged from the catch form, drawn in your tank, and ranked with a Power number and tier. Any other shark you log (hammerhead, spinner, tiger…) gets a basic rank as \"Shark\".",
      "🏆 New fish also count in your Collections, so a group you had finished may show one or two fish still to catch."
    ] },
    { id: "2026-10-15d", title: "✅ Official public spots on the Gulf coast and in the Keys", items: [
      "🧭 Find new water now lists official public boat ramps, fishing piers and parks for the Gulf coast (Naples up to Clearwater and Tampa Bay) and the Keys, not just South Florida. They show a ✅ Official badge, and the details tell you the number of lanes, whether there's a fee, the hours and who runs the place.",
      "When you travel, Find new water looks around where you are instead of around your home spots. The official spots for the area you're in load as you go, so nothing is slow to start.",
      "Quick catch names a new spot after the official ramp or pier you're standing at, anywhere on the Gulf coast or in the Keys."
    ] },
    { id: "2026-10-15c", title: "🌊 Tides and water temperature on the Gulf coast and in the Keys", items: [
      "Tide stations are now built in from Key Largo to Key West, up the Everglades and the whole Gulf coast to Cedar Key (Naples, Fort Myers, Sarasota, Tampa Bay, Clearwater and more), so tides appear right away — no waiting, and they work with a weak signal.",
      "Real water-temperature sensors added at Fort Myers, Tampa Bay (St. Petersburg and Port Manatee), Clearwater Beach and Cedar Key. A sensor up a river or inside a bay only counts for water close to it; elsewhere you still get the ocean estimate.",
      "Where the ocean estimate has no number (shallow bays, back-country), the app now tries NOAA's satellite map. Real summer readings up to 96°F are kept — shallow Gulf and Florida Bay water does get that hot.",
      "The 🌊 water line on Home now follows you: it shows the water where you are (or your home waters), and compares with the sensors nearest you instead of always Lake Worth and Virginia Key."
    ] },
    { id: "2026-10-15b", title: "📍 Local feed follows you — and a 🏠 Home feed when you travel", items: [
      "Community → Feed → 🌎 Public: 📍 Local now shows public catches within 25 miles of where you actually are (the same spot the tide and weather follow). If you haven't shared your location, it uses your home waters and offers a “Use where I am now” button.",
      "Away from your home waters? A 🏠 Home chip appears next to Local and Global. Tap it to keep up with catches back home while you're on the road. It goes away when you're home again."
    ] },
    { id: "2026-10-15a", title: "🏠 Home waters — and the app notices when you travel", items: [
      "Me → Profile now has a Home waters picker (Pompano, Miami, the Keys, Naples, Fort Myers, Sarasota, Tampa Bay and more), or tap “Use where I am now”. It's private — only you see the exact point.",
      "Allow your location and the top of Home (tide, wind, pressure, moon) follows where you actually are. Heading to Tampa? You'll see Tampa's tide station and weather, and the title line says 📍 where you are and your home waters.",
      "If NOAA has no tide station within 25 miles, the app says so instead of showing a far-away tide."
    ] },
    { id: "2026-10-14u", title: "🔔 Follow a club or business", items: [
      "Open a page (Me → Clubs & businesses) and tap “Follow this page”. You then get a phone alert when it opens a tournament, when a repeating one starts a new round, and about an hour before one starts if you haven't joined yet.",
      "Pages you don't follow stay quiet — you can still see and join their tournaments any time. The admin's own tournaments still tell everyone.",
      "A page's screen now lists its tournaments (tap one to open it) and shows how many people follow it."
    ] },
    { id: "2026-10-14t", title: "🏁 Run tournaments as your club or business", items: [
      "If you have an approved page (Me → Clubs & businesses), open it and tap “Run tournaments as this page” — or pick it under “Hosting as” in 🏁 Compete → 🏆 Tournaments.",
      "Then create a tournament as the page: a single one, or one that repeats every week, month or year. Players see “run by” your page, and you can see who has entered and cancel your own.",
      "You aren't entered in your own tournament automatically — tap Join if you want to compete. Page tournaments don't pay coins or trophies and aren't in the Hall of Fame; those stay for the admin's tournaments."
    ] },
    { id: "2026-10-14s", title: "🏷 Clubs & businesses", items: [
      "New in Me → Clubs & businesses: ask for a page for your fishing club or your shop, charter or guide service. The admin approves it, then everyone can find it in the list.",
      "You can run as many clubs as you like. Each person can have one business page to start with — if you run a second business, ask the admin.",
      "You can add a picture, a colour, a short about text and your area to your page. Running tournaments as a page and following pages are coming next."
    ] },
    { id: "2026-10-14r", title: "💬 Tap a name in Messages", items: [
      "In your Messages list, tap a friend's name to open their profile — tap anywhere else on the row to open the chat, as before."
    ] },
    { id: "2026-10-14q", title: "📲 Your lists follow you, more tappable names", items: [
      "★ Want to try and ✕ Not interested on suggested spots now sync across all your devices — set them on your phone, see them on your computer. They're private to you.",
      "Tap a person's name on a fish's species page (longest / heaviest / strongest) or in a photo's caption to open their profile."
    ] },
    { id: "2026-10-14p", title: "🗺 Tidier Map, tappable names, smarter suggestions", items: [
      "The Map page is tidier: one row of buttons, the colour key is folded away under “Map key”, and the doubled-up Boat mode / layer buttons are gone.",
      "Tap a person's name (comments, trip plans, contests, spot cards, what's-biting pop-ups) to open their profile.",
      "Suggested spots in Find new water now tell you how sure we are (✅ Public · 🟡 Likely · ⚠ Check access). Tap one for details, then ☆ Want to try, ✕ Not interested, or + Add to my spots in one tap (saved privately — edit any time). Your want-to-try list and hidden spots are kept on this phone."
    ] },
    { id: "2026-10-14o", title: "✨ Find remembers, friendlier empty screens", items: [
      "🔍 Find now keeps your last few searches as tap-to-repeat chips (with a Clear button).",
      "Empty screens (no spots matching a filter, no records yet, nothing found) now have a button for the obvious next step.",
      "Bigger tap targets and long names wrap properly on the Me page and in Find."
    ] },
    { id: "2026-10-14n", title: "🙂 Your Me page + 🔍 Find anything", items: [
      "Tap your picture (top right) to open your Me page. Alerts, phone alerts & quiet hours, fishing license, privacy, offline maps, Home Screen help, your data, What's new and Report a problem are each one tap away. Your profile is now just your profile (tap Edit).",
      "🔍 Find anything (top right) searches your spots, fish, friends and catches in one go — and the app's own features too. Try “license”, “race” or “quiet hours”.",
      "Your picture is hidden on the Map so it doesn't cover the pins."
    ] },
    { id: "2026-10-14m", title: "📊 Stats and 👥 Community, tidied into tabs", items: [
      "📊 Stats now has tabs along the top: Insights · Records · Seasons · Species · Tackle. Records also holds your Year in review & badges, Species has 🐟 My fish and a page for every fish, and Tackle is your tackle box.",
      "👥 Community now has tabs too: Feed · Trips · Friends · Messages · Groups. The Feed keeps “Who's going?” and the My circle / Public switch; your past trips moved to Trips.",
      "Red numbers on Friends and Messages show waiting friend requests and unread messages."
    ] },
    { id: "2026-10-14l", title: "🏠 Shorter Home, tidier Map", items: [
      "Home is now short: today's tide, wind, water and moon in one strip (tap it for the full weather, tides and moon), quick buttons ▶ Start trip · 🛟 Heading out · 📅 Plan a trip, then Best spot today and your spots.",
      "Suggested spots and Public lakes moved to the Map: tap 🧭 Find new water.",
      "The row of map buttons is now one 🗂 Layers button. Open it and flip switches for what's biting, reefs, depth lines, water temperature and more — grouped as Fishing, On the water, and Getting there & rules."
    ] },
    { id: "2026-10-14k", title: "🧭 New bottom bar", items: [
      "The bottom bar now has 🏠 Home · 🗺 Map · 🐠 Play · 🏆 Compete · 👥 Community · 📊 Stats.",
      "🐠 Play holds the games: your Tank, 🐟 My fish and 🏁 Fish race, with your coins on top.",
      "🏆 Compete holds every tournament and contest (they left Community).",
      "Log a catch with the round ＋ button at the bottom right — it's on every screen."
    ] },
    { id: "2026-10-14j", title: "🗑 Delete my account", items: [
      "Settings → Your data → 🗑 Delete my account. It shows what will be removed and offers to download your catches and spots first.",
      "It asks twice (the second time you type DELETE). Friends' catches at your spots are kept — the spot passes to the friend who fished it most."
    ] },
    { id: "2026-10-14i", title: "〰 Depth lines", items: [
      "〰 New map button Depth lines: the ocean's depth lines (3, 6, 13, 20, 33, 66, 98 ft and deeper) — good for finding reef edges and drop-offs.",
      "Zoom in on a lake FWC has surveyed (Palm Beach County and north) to see its 1-foot depth lines. There's no free depth data for Broward lakes or the canals yet.",
      "Tap near a line to read its depth. A guide only — not for navigation."
    ] },
    { id: "2026-10-14h", title: "🏞 Public lakes from FWC", items: [
      "🏞 Spots now has \"Public lakes near you\": lakes Florida stocks and manages for fishing (FWC Fish Management Areas), closest first. Tap + Add to save one.",
      "On the map, 🏞 Public lakes (FWC) shows those lakes in green, and when you zoom in, the brush piles FWC sinks in lakes (fish attractors).",
      "New spot type: Shore / bank."
    ] },
    { id: "2026-10-14g", title: "🌎 Local & Global feeds", items: [
      "🌎 Feed → Public now has two feeds: 📍 Local (public catches within 25 miles of where you are) and 🌎 Global (everyone's).",
      "Both have the same filters: 24 h / 7 days / 30 days / all, which fish, salt / brackish / fresh water, 📷 photos only and 🏅 ranked only. Your choices are remembered on this phone."
    ] },
    { id: "2026-10-14f", title: "📸 Right spot?", items: [
      "📸 When you log a catch, the app checks where the photo was taken (or where you are). If the spot you picked is more than half a mile away, it says so and offers a one-tap fix — the nearer saved spot, or a new spot right there.",
      "If you save it far away anyway, it asks once to be sure. No more catches pinned to the wrong water."
    ] },
    { id: "2026-10-14e", title: "📩 Send a spot to a friend", items: [
      "📩 On any of your spots, tap \"Send to a friend\" and pick who. Only that friend sees its exact pin and notes — even if it's a 🔒 private spot — and they get a message from you.",
      "Changed your mind? Tap \"✓ Shared · Stop\" and it disappears from their map. Your catches there keep their own privacy either way."
    ] },
    { id: "2026-10-14d", title: "⏰ Best times per fish, 👑 King of the spot", items: [
      "⏰ In a spot's 3-day outlook, pick a fish (Snook, Mangrove snapper…) to see the best hours for that fish — scored from when your group caught it, plus whether it's a good month and the water's the right temperature.",
      "👑 Each spot now shows its King: the biggest fish and the strongest (Power) logged there by you and your friends. Beat it!"
    ] },
    { id: "2026-10-14c", title: "🎣 Biting now", items: [
      "🎣 New on the Map: \"Biting now\". Orange dots show where fish were caught lately — by you, your friends, and public catches — bigger dot = more fish, white ring = last 2 days.",
      "Pick 3 days, a week, 2 weeks or a month, and tap a fish (Snook, Mangrove…) to see only that kind. Tap a dot for what was caught, how big, by whom and when.",
      "Strangers' spots still show only as an approximate area, so nobody's honey hole gets burned."
    ] },
    { id: "2026-10-14b", title: "🐟 Fish pages, 🎫 license reminder", items: [
      "🐟 Every fish now has its own page: tap a fish name in Seasons (or 📖 About on a card in My fish). It shows when to catch it, the rules, and what's working for your group — best tide, time, baits and spots, the biggest one so far — plus its race stats.",
      "🎫 Settings → Fishing license: add your license and the date it ends. You'll get a phone alert 2 weeks before and when it runs out, and a reminder on Home.",
      "🐞 Settings → Report a problem: tell Richard what went wrong. It can include the app version and recent error messages, so it's easier to fix."
    ] },
    { id: "2026-10-14a", title: "👥 Race your friends", items: [
      "👥 New in Stats → 🏁 Fish race: \"Race friends\". Open a race (pick the class, the entry fee and when it starts), and your friends get a phone alert to join with one of their fish.",
      "Everyone pays the same entry fee. The pot goes 🥇 60% · 🥈 30% · 🥉 10%. The race starts when 5 fish are in, when the host presses Start, or at the start time.",
      "Changed your mind? Leave before the start and your fee comes back. If fewer than 2 fish show up, the race is cancelled and everyone is refunded. Tap ▶ Watch the race to see how it went."
    ] },
    { id: "2026-10-13f", title: "🏁 Fish race", items: [
      "🏁 New on the Stats tab: Fish race. Pick one of your ranked fish and race it against 4 others in a straight line.",
      "Class races keep it fair: every fish has a class from its speed (⚡ S fastest … 🐢 C slowest), and you only race fish of your class — no mahi against a bluegill. 🪙 10 per win.",
      "🌎 Open race: any fish can enter, so the fast kinds usually win. 🪙 20 per win. Coins are paid for up to 3 wins a day."
    ] },
    { id: "2026-10-13e", title: "🐱 Catfish", items: [
      "🐱 14 more catfish: white catfish, brown, yellow, black, flat, snail and spotted bullheads, walking catfish, sailfin catfish (pleco), brown hoplo, blue and flathead catfish, headwater catfish — and gafftopsail now has its own entry, separate from hardhead.",
      "Each one can be picked when you log a catch, gets a weight estimate, a Power rank and its own look in the tank. Seasons has the Florida rules and tips; catfish that don't live around South Florida are marked 📍 and listed last.",
      "Walking catfish: Florida only lets you keep it dead — it's illegal to keep or move one alive."
    ] },
    { id: "2026-10-13d", title: "🐟 My fish", items: [
      "🐟 New “My fish” card at the top of Stats: your best fish of each kind as collection cards with tier colors and Power. Tap a card to see its Strength, Speed and Stamina. Sort by Strongest, Newest or A–Z. Your collection power adds up all your best fish."
    ] },
    { id: "2026-10-13c", title: "🏅 Fish power", items: [
      "🏅 Photographed catches with a length now have a rank: a tier (Common to Legendary), a Power number, and Strength / Speed / Stamina. You'll see it when you tap a fish in your tank, on catch lines in the feed and spot lists, in photo captions, and on a new “Strongest fish (Power)” board under Records. Add a photo to a fish to give it a rank."
    ] },
    { id: "2026-10-13b", title: "🔎 Species suggestions", items: [
      "🔎 In Quick catch, type a few letters in “Other species” and tappable fish names now appear right under the box — it works after picking a photo from your camera roll too."
    ] },
    { id: "2026-10-13a", title: "🐟 14 more fish", items: [
      "🐟 New fish in the app: flounder, tripletail, hogfish, greater amberjack, Atlantic spadefish, blue runner, little tunny (bonito), hardhead catfish, pinfish, black crappie, channel catfish, Florida gar, oscar and tilapia.",
      "📅 Each one has a Seasons card with best months, spawning, water-temperature and tips; flounder, tripletail, hogfish and amberjack also have size and season rules in the keeper checker. Always double-check with FWC.",
      "🐠 They swim in your tank with their own look, and weights are guessed from length like the others. The catch form also now suggests more fish as you type.",
      "📐 On the 📊 Stats page, the Spot and Species pickers in Catch insights now stay inside the card."
    ] },
    { id: "2026-10-12f", title: "♿ Easier map for everyone", items: [
      "📋 The map has a new “See as a list” button that jumps to your spots as a plain list.",
      "📍 When you're placing a spot, “Use map center” puts it exactly where the map is centred — no tap needed.",
      "⌨️ Screen readers and keyboards can now reach every map pin, hear its name, and open its details. The map's on/off buttons now say whether they're on."
    ] },
    { id: "2026-10-12e", title: "🔊 Tank sounds", items: [
      "🔊 The 🐠 Tank tab has a new Sound button. Sound starts OFF — tap it to turn on a soft water hum, bubbles, food plops, nibbles, the treasure chest creaking open, and a little “ding” when you earn coins.",
      "🔇 Tap the same button any time to mute. It remembers your choice on this phone, and it's in full screen too. Silent mode on your phone still wins."
    ] },
    { id: "2026-10-12d", title: "🛍 Tank shop and 🎨 Customize", items: [
      "🛍 There's a new Shop tab in 🐠 Tank. Spend coins on gravel colors, driftwood, plants, rocks, coral and shells — and gems on the diver and the treasure chest (it opens and blows bubbles!).",
      "🎨 Tap Customize on a tank to pick your gravel and place your pieces, in front of or behind the fish. Your free decorations stay too.",
      "👀 Friends see your decorated tanks on your profile page. Trophy cups are only won in official tournaments."
    ] },
    { id: "2026-10-12c", title: "🪙 Coins and 💎 gems", items: [
      "🪙 Log a catch with a photo and earn 2 coins (3 if you measure it), up to 50 a day. A brand-new species pays 40, a new personal best 25, and finishing a collection 150.",
      "💎 Gems are earned only: 2 for finishing a collection, and 3 / 2 / 1 for 1st / 2nd / 3rd in an official tournament (plus 200 / 120 / 80 coins). They're never for sale.",
      "👀 Your balance and a “how do I earn” list are at the top of the 🐠 Tank tab. The shop to spend them in is coming next."
    ] },
    { id: "2026-10-12b", title: "👥 Teams in contests", items: [
      "👥 When you make a contest or tournament there's a new Teams choice: individuals only, teams allowed (a team board plus a separate individual board), or teams only.",
      "🏁 Teams are your groups — the group owner enters the team, and each member taps Join so their catches count. Repeating contests keep the choice every round."
    ] },
    { id: "2026-10-12b", title: "🐠 Tap the water, weather moods", items: [
      "👆 Tap the water in your tank, pond or lagoon and the fish nearby dart away from a little ripple. Tap a fish and it wiggles while its details open.",
      "🌦 The fish now have moods that follow the weather where you are: lively and hungry when the pressure is falling, nervous and low when it's windy, lazy on a hot afternoon, sleepy at night. A line under each tank tells you how they feel."
    ] },
    { id: "2026-10-12a", title: "📍 Official public spots", items: [
      "📍 The app now knows about ~340 official public places in Broward, Palm Beach and Miami-Dade: boat ramps, fishing piers and parks where you can fish.",
      "📸 When you do a Quick catch at one of them with no saved spot nearby, the new spot is named after it (like “Pompano Fishing Pier”) and marked as public access."
    ] },
    { id: "2026-10-11j", title: "📏 Measuring screen fixed", items: [
      "📏 The whole photo now fits on the measuring screen — nothing is cut off, so you can always reach the blue reference dots.",
      "🔍 Zoom ＋ −, Fit, and new ↶ ↷ turn buttons now sit in a row under the photo, so they never cover your dots. Turning keeps your dots on the right spots, and the catch photo is saved the right way up."
    ] },
    { id: "2026-10-11i", title: "🍤 Feed them by hand", items: [
      "🍤 Tap \"Feed the fish\" on a tank, then touch and drag inside it: you hold a pinch of food and hungry fish swim over to nibble it from your fingertip.",
      "😋 A fish that has eaten its fill backs off for a while so everyone gets a turn. Let go and the flakes sprinkle down for the fish to catch. Works in full screen too."
    ] },
    { id: "2026-10-11h", title: "🐟 Fish notice each other", items: [
      "🐟 Fish of the same kind now swim together in schools (look in the pond and lagoon), and every fish keeps a little room from the others.",
      "🦈 Now and then a big fish chases a much smaller one, which bolts away — nobody gets hurt. Fish in the back can swim behind the ones in front."
    ] },
    { id: "2026-10-11g", title: "🏊 Swimming + full screen", items: [
      "🏊 Your fish now swim around the whole tank on their own, turn around, and some stay deeper in the back than others. The pond and lagoon fish swim too.",
      "⛶ New Full screen button on your tanks, pond and lagoon. Tap a fish to see it; close with the ✕ button."
    ] },
    { id: "2026-10-11f", title: "🐟 Fish that move", items: [
      "🐟 The fish in your tank now swish their tails, flutter their fins, sway and blink — each one a little differently.",
      "This is the first step toward a full aquarium: swimming, feeding by hand and more are coming."
    ] },
    { id: "2026-10-11e", title: "🎁 Tank extras", items: [
      "🌿 Your tanks earn decorations as they fill up — seaweed, shells, an anchor, coral and finally a castle. Friends see them on your profile page too.",
      "🍤 Tap \"Feed the fish\" on the Tank tab for a little show."
    ] },
    { id: "2026-10-11d", title: "🏆 Collections", items: [
      "🏆 The Tank tab now shows how many fish you've caught from each group: inshore, beach & pier, offshore and freshwater. Tap a group to see which ones you still need.",
      "🏅 Catch them all in a group to complete it. Your friends can see your collections on your profile page."
    ] },
    { id: "2026-10-11c", title: "✨ New best!", items: [
      "✨ When a catch beats your best fish of that kind, a little celebration pops up — and the old fish moves to your pond or lagoon.",
      "🐠 The first fish of a new kind gets a welcome to your tank too."
    ] },
    { id: "2026-10-11b", title: "🐠 Tanks on profile pages", items: [
      "🐠 Your tank now shows on your profile page, and you can see your friends' tanks on theirs.",
      "🔒 Only catches the viewer is already allowed to see count — private catches never show, and spots aren't named."
    ] },
    { id: "2026-10-11", title: "🐠 Your fish tank", items: [
      "🐠 New Tank page (Stats → 🐠 Tank): your heaviest catch of each species swims in a saltwater or freshwater tank — length breaks a tie.",
      "🏞 Every smaller catch of the same species goes to its own page — freshwater fish to your pond, saltwater fish to your 🌴 lagoon. Switch with 🐠 Tanks / 🌴 Lagoon / 🏞 Pond. Tap a fish to see its size, date and spot.",
      "Beat your best and the new fish takes its place in the tank — the old one moves to the pond."
    ] },
    { id: "2026-10-10g", title: "Easier to tap and read", items: [
      "👆 Buttons, menus and drop-downs are now at least thumb-sized, so they're harder to miss.",
      "🌙 In dark mode, the main buttons now have dark text on the light teal, so they're easier to read."
    ] },
    { id: "2026-10-10f", title: "Clearer when the signal drops", items: [
      "↻ If tides, weather, spots, the feed or trips can't load, you now see what failed and a “Try again” button.",
      "📶 The no-signal bar explains that you're seeing a saved copy, and you get a “✓ Back online” note when it returns."
    ] },
    { id: "2026-10-10e", title: "Nicer pop-ups", items: [
      "💬 “Are you sure?” questions (delete, remove, block, leave…) now appear inside the app with clear buttons, instead of the plain browser box.",
      "📝 Short notices like “Couldn't save — check your signal” now slide up and fade by themselves; tap one to close it."
    ] },
    { id: "2026-10-10d", title: "Friendlier empty screens", items: [
      "👋 Empty lists (no spots, catches, trips, friends or messages yet) now have a button for the obvious next step."
    ] },
    { id: "2026-10-10c", title: "Opens where you left off", items: [
      "↩️ The app now reopens on the tab you were last using (Map, Stats, Community…). Your spot filters and sort were already remembered."
    ] },
    { id: "2026-10-10b", title: "New Settings page", items: [
      "⚙️ Tap your picture (top right) → Settings. Phone alerts and quiet hours, photo saving, exporting your data and “What's new” now live there.",
      "🙂 Your Profile screen is now just your profile and profile page."
    ] },
    { id: "2026-10-10", title: "A cleaner Home screen", items: [
      "🌤 New “right now” strip at the top of Home: tide, wind, water temperature and moon in four tiles. Tap one for the full details.",
      "🎣 Best spots today and Your spots now come first; the long weather, moon and tide-time cards are tucked under “More conditions & tide times”.",
      "ℹ️ The long “how is this ranked?” explanation is folded away — tap it if you're curious."
    ] },
    { id: "2026-10-09b", title: "Contests vs Tournaments", items: [
      "🎣 Contests are for friends — anyone can start one: for a trip (new “🏁 Start a contest” button on a planned trip), or repeating every week, month or year.",
      "🏆 Tournaments are official events — only admins can create them for now (clubs and brands later). Anyone can join an open one.",
      "📅 A single run can now last up to a year. Find it all under Feed → 🏁 Compete.",
      "✋ A contest made from a trip enters everyone going automatically — and anyone who taps “I'm in” later.",
      "📍 A contest made from a trip only counts catches at the trip spot (within a mile).",
      "👥 Groups (Feed → 👥 Groups): make a team of friends with its own picture, colour, member list, team leaderboard, chat and a trophy case you fill in yourself. Invites go to friends only.",
      "🧭 New bottom bar: Home, Map, Log (the big camera button), Community and Stats. Your Profile, Alerts, Invite, Refresh and Sign out are now under your profile picture at the top right. Friends and Messages live in Community.",
      "✂️ Crop your profile or group picture before saving — drag and zoom, with a round preview.",
      "🏁 Teams can enter contests together: the group owner taps “Enter as a team” on a contest, each member taps Join, and the team board combines everyone who joined.",
      "🎣 A catch can now have several photos — tap “➕ Add more photos of this catch” (up to 30 in total).",
      "🪪 Profile pages: add a picture, a tagline, a page color, 📌 pin a catch at the top and build a ⭐ showcase of trophies, badges and achievements (Profile → Your profile page). Choose who can see it: everyone, friends only, or just you — others see a blurred page with a friend-request button.",
      "💡 Planning a trip now shows “Suggested spots” for the day and time you pick — the top 3, with why (tides, past catches, season, wind) and a button to use one.",
      "🗑 You can now delete a spot you added (Edit → Delete this spot). There's a few seconds to Undo, and it won't delete if friends have catches there.",
      "📷 Add up to 30 photos of a spot in one go — pick them all at once and watch the counter.",
      "🔍 Measure tool: tap “Find the bill / card / can / ruler for me” and it finds a dollar bill, card, soda/beer can or a ruler / measuring sticker and puts the blue dots on it (first use downloads a ~10 MB helper once). It runs by itself on later photos.",
      "💾 Photos you take with the app's camera are now kept: Android saves a copy to your phone automatically, iPhone shows a one-tap “Save to Photos”, and Profile → 📷 Photos taken in the app keeps the last 14 days.",
      "🗑 Deleting a catch now deletes its photos too (after the 8-second Undo).",
      "📷 Each spot now has two photo places: photos of the spot itself, and photos from catches logged there. Cancelling a trip also cancels its contest.",
      "🔗 Trip and contest are linked both ways: the 📖 trip review shows the contest standings, and the contest page has “📖 See the trip” so you can look back at everyone's catches.",
    ] },
    { id: "2026-10-09", title: "October 9 update", items: [
      "🗺 Plan a trip: tap “Find a spot on the map”, tap a pin, then “Use this spot” — you come right back to your plan with it chosen.",
      "🎣 Weekly summary — a Sunday-evening alert with your week's fish, species, trips and biggest catch (Profile → Phone alerts).",
      "📏 Camera measure — Quick catch and the catch form can measure from a live camera with a level guide, magnifier dots and a reference (bill, card, ruler). Pinch to zoom, nudge dots with arrows, and optionally keep the lines on the photo.",
      "🎒 Tackle box (Insights tab) — your private gear list with stats per bait/lure, and your baits pop up as suggestions when you log. After 🔍 Identify fish there's a “Next: measure it” button that leads to the keeper check.",
      "🛟 Check-in with a buddy + ⛈️ severe weather alerts for where you fish.",
      "⭐ Follow spots for morning-bite alerts, and a 📏 keeper-size checker while you log a catch.",
      "🏆 Hall of Fame, 📤 share cards, a 🔔 alerts inbox, and a year-in-review with badges.",
      "🔍 Search and sort your spots, ↶ undo a delete, ⬇ export your catches, and save a map area for offline.",
      "🚩 Posts reported 3 times are blurred with a warning (tap to view anyway) until the admin checks them."] }
  ];
  // Seen = the newest id shown to you, kept on this phone (fm-wn) AND on your account (app_prefs.wn_seen, setup/128, v259) — so a new phone doesn't replay the whole list.
  let wnAcct = null;   // the account's copy, read once at start
  const wnLocal = () => { try { return localStorage.getItem("fm-wn"); } catch (e) { return null; } };
  const wnSeen = () => { const a = wnLocal(), b = wnAcct; return a && b ? (a > b ? a : b) : (a || b || null); };
  function wnShow(all) {
    const seen = wnSeen(), list = all ? WHATS_NEW : WHATS_NEW.filter(e => seen && e.id > seen);
    const box = $("wn-body"); box.innerHTML = "";
    (list.length ? list : WHATS_NEW.slice(0, 1)).forEach(e => { box.appendChild(el("h3", null, e.title)); const ul = el("ul"); e.items.forEach(t => ul.appendChild(el("li", null, t))); box.appendChild(ul); });
    $("whatsnew").hidden = false; $("whatsnew").querySelector(".wn-card").scrollTop = 0;
    const x = $("wn-x"); if (x) x.focus({ preventScroll: true });
  }
  async function wnSaveAcct(id) {
    if (!db || !me || !id || (wnAcct && wnAcct >= id)) return;
    try { const { error } = await db.from("app_prefs").upsert({ user_id: me.id, wn_seen: id, updated_at: new Date().toISOString() }, { onConflict: "user_id" }); if (!error) wnAcct = id; } catch (e) { /* the phone still remembers */ }
  }
  function wnDone() {
    const was = !$("whatsnew").hidden; $("whatsnew").hidden = true;
    if (!WHATS_NEW.length) return; const id = WHATS_NEW[0].id;
    try { localStorage.setItem("fm-wn", id); } catch (e) { /* fine */ }
    wnSaveAcct(id);
    return was;
  }
  async function wnCheck() {
    if (!me || !WHATS_NEW.length) return;
    try {
      const { data } = await bootTake("app_prefs", () => db.from("app_prefs").select("palette,wn_seen").eq("user_id", me.id).maybeSingle(), true);
      wnAcct = data && data.wn_seen || null;
    } catch (e) { /* use this phone's copy */ }
    if (!$("welcome").hidden) { wnDone(); return; }                  // brand-new people get the welcome tour instead, and never the old updates
    const seen = wnSeen(), newest = WHATS_NEW[0].id;
    if (seen && seen >= newest) { if (!wnAcct || wnAcct < newest) wnSaveAcct(newest); return; }   // seen here already: put it on the account too
    wnShow(false);   // with no record anywhere this shows only the newest update; otherwise every one you haven't seen
  }
  $("wn-ok").addEventListener("click", wnDone);
  $("wn-x").addEventListener("click", wnDone);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("whatsnew").hidden) wnDone(); });
  $("wn-open").addEventListener("click", () => wnShow(true));

  // ---- Refreshing (the home-screen app has no reload button) ----
  function refreshApp() {
    $("ptr").style.height = "44px"; $("ptr-text").textContent = "Refreshing…"; $("ptr-icon").textContent = "↻";
    location.reload();
  }
  $("refresh-btn").addEventListener("click", refreshApp);

  // Is the person in the middle of typing or logging something? Then never reload on them.
  function busy() {
    return !$("qc").hidden || !!($("bc") && !$("bc").hidden) || !$("spot-form").hidden || !!openCatchSpot || !$("viewer").hidden || !!placing ||
      (document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
  }

  // Pull down from the top of the page to refresh (not on the map, camera or photo viewer)
  (function pullToRefresh() {
    const ptr = $("ptr"), PULL = 80;
    let startY = null, dist = 0;
    // Full-screen pages (like Weather, tides & moon) scroll inside themselves, so the page's own scroll is always 0.
    // A downward swipe there is just scrolling back up, never a refresh.
    function inScrolledBox(el) {
      for (; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
        if (el.scrollTop > 0) return true;
      }
      return false;
    }
    document.addEventListener("touchstart", e => {
      if (window.scrollY > 0 || busy() || e.target.closest("#map, #qc, #bc, #viewer, #cond-more.as-sheet, select, input, textarea") || inScrolledBox(e.target)) { startY = null; return; }
      startY = e.touches[0].clientY; dist = 0;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (startY == null) return;
      dist = e.touches[0].clientY - startY;
      if (dist <= 0 || window.scrollY > 0) { ptr.style.height = "0"; return; }
      ptr.classList.add("pulling");
      ptr.style.height = Math.min(70, dist * 0.5) + "px";
      ptr.classList.toggle("ready", dist > PULL);
      $("ptr-text").textContent = dist > PULL ? "Release to refresh" : "Pull to refresh";
    }, { passive: true });
    document.addEventListener("touchend", () => {
      if (startY == null) return;
      ptr.classList.remove("pulling");
      if (dist > PULL && !busy()) refreshApp();
      else { ptr.style.height = "0"; ptr.classList.remove("ready"); }
      startY = null;
    });
  })();

  // Coming back to the app after a while: load fresh tides, weather and spots
  let hiddenAt = null;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { hiddenAt = Date.now(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 15 * 60000 && navigator.onLine && !busy()) refreshApp();
  });

  // Water temperature for the "area now" on the weather card (js/99 starts it after your home waters are known;
  // js/29 calls hwAfterMove when you travel, so the line follows you instead of staying on Pompano).
  let waterLineRun = 0;
  function showAreaWater() {
    const run = ++waterLineRun, line = $("wx-water"), lat = LAT, lng = LNG;
    line.textContent = "";
    const job = waterTempNow(lat, lng);
    job.then(v => { if (run === waterLineRun) line.textContent = `🌊 Water ${Math.round(v.f)}°F (${v.label})`; }, () => {});
    // the two nearest real sensors (within 60 miles of the area now), for comparison
    Promise.allSettled(wtNearest(lat, lng, 2, 60).map(st => fetch("https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=water_temperature&application=fishing_map" +
      `&date=latest&station=${st.id}&units=english&time_zone=lst_ldt&format=json`).then(r => r.json()).then(d => ({ st, v: parseFloat(d.data && d.data[0] && d.data[0].v) }))))
      .then(rs => {
        const ok = rs.filter(r => r.status === "fulfilled" && okTemp(r.value.v)).map(r => `${r.value.st.name} ${Math.round(r.value.v)}°F`);
        if (ok.length) job.then(() => { if (run === waterLineRun) line.textContent += ` · ${ok.join(" · ")}`; }, () => { if (run === waterLineRun) line.textContent = "🌊 Water: " + ok.join(" · "); });
      });
  }
  function hwAfterMove() {
    showAreaWater();
    // Find new water follows you when you're away from home: look around the new area (not before the first load of the spots)
    if (typeof loadSpots !== "undefined" && loadSpots.suggStarted && typeof loadSuggestions === "function") loadSuggestions();
  }

  // Keep a copy of the app on the phone so it opens with no signal
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
