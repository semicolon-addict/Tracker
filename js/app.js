(() => {
const { DEF, SHAME, HYPE, OPEN } = WT;
const { localLoad, localSave, cloudConfigured, initCloud } = WT.storage;

/* ---------- helpers ---------- */
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const pad = (n) => String(n).padStart(2, "0");
const keyOf = (d) => "" + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
const dateOf = (k) => new Date(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8));
const addDays = (k, n) => { const d = dateOf(k); d.setDate(d.getDate() + n); return keyOf(d); };
const todayKey = () => keyOf(new Date());
const isWE = (k) => { const w = dateOf(k).getDay(); return w === 0 || w === 6; };
const mins = (t) => { const [h, m] = (t || "0:0").split(":"); return (+h) * 60 + (+m); };
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const hash = (s) => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const clone = (o) => JSON.parse(JSON.stringify(o));
const isDayKey = (k) => /^\d{8}$/.test(k);

/* ---------- state ---------- */
const loaded = localLoad();
const days = loaded.days;
let routine = loaded.routine;
let cloud = null, user = null, merged = false;
let cur = todayKey(), openId = null;

const tasksFor = (k) => [...((routine || DEF)[isWE(k) ? "weekend" : "weekday"])].sort((a, b) => mins(a.t) - mins(b.t));
const day = (k) => days[k] || (days[k] = { key: k, done: {} });

function scoreLive(k) {
  const ts = tasksFor(k), done = days[k]?.done || {};
  let tot = 0, got = 0, coreMiss = 0;
  for (const t of ts) { tot += +t.p || 0; if (done[t.id]) got += +t.p || 0; else if (t.c) coreMiss++; }
  return { tot, got, pct: tot ? Math.round(got / tot * 100) : 0, coreMiss };
}
const pctOf = (k) => { const d = days[k]; if (!d) return null; if (k === cur || d.pct == null) return scoreLive(k).pct; return d.pct; };

function setSync(txt, cls) { const s = $("sync"); s.className = cls || ""; s.querySelector("span").textContent = txt; }

/* ---------- saving ---------- */
const timers = {};
function persistDay(k) {
  const id = "d" + k;
  clearTimeout(timers[id]);
  timers[id] = setTimeout(() => {
    delete timers[id];
    const data = clone(days[k]);
    localSave(id, data);
    if (cloud && cloud.uid) {
      cloud.saveDay(k, data).then(() => setSync("Synced", "ok")).catch(() => setSync("Couldn't sync — saved here", "err"));
    }
  }, 400);
}
function persistRoutine() {
  localSave("routine", routine);
  if (cloud && cloud.uid) cloud.saveRoutine(clone(routine)).catch(() => setSync("Couldn't sync routine — saved here", "err"));
}
function saveDay(k) {
  const d = day(k), s = scoreLive(k);
  Object.assign(d, { key: k, pct: s.pct, got: s.got, tot: s.tot });
  persistDay(k);
}

/* ---------- render ---------- */
function render() { renderHead(); renderStats(); renderList(); renderHeat(); renderLogs(); renderHall(); renderSync(); tickClock(); }

function pick(good, n) { const a = good ? HYPE : SHAME; return a[(hash(cur) + n) % a.length]; }

function renderHead() {
  const d = dateOf(cur), tk = todayKey();
  $("date").textContent = d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
  const rel = cur === tk ? "Today" : cur === addDays(tk, -1) ? "Yesterday" : cur > tk ? "Upcoming" : "Looking back";
  $("kind").textContent = rel + " · " + (isWE(cur) ? "Weekend, class day" : "Office day");
  const s = scoreLive(cur);
  const doneN = Object.values(day(cur).done).filter(Boolean).length;
  let good = true, mood, quote;
  if (cur === tk) {
    const n = nowMin(); let exp = 0;
    for (const t of tasksFor(cur)) if (mins(t.t) + 30 <= n) exp += +t.p || 0;
    if (exp === 0 && s.got === 0) { mood = "Clean slate"; quote = OPEN; }
    else if (s.got >= exp) { mood = s.got > exp ? "Ahead by " + (s.got - exp) + " pts" : "On schedule"; quote = pick(true, doneN); }
    else { good = false; mood = "Behind by " + (exp - s.got) + " pts"; quote = pick(false, doneN); }
  } else if (cur > tk) { mood = "Not here yet"; quote = "Plans are free. Execution is what pays."; }
  else { good = s.pct >= 70; mood = good ? "Day won" : days[cur] ? "Day lost" : "Ghosted this day"; quote = pick(good, doneN); }
  $("pct").textContent = s.pct + "%";
  for (const id of ["pct", "mood", "quote", "prog"]) $(id).classList.toggle("low", !good);
  $("mood").textContent = mood;
  $("quote").textContent = quote;
  $("progB").style.width = s.pct + "%";
  document.title = (cur === tk ? s.pct + "% · " : "") + "WorkTracker";
}

function renderStats() {
  const tk = todayKey();
  let st = 0, k = tk;
  if ((pctOf(k) ?? 0) < 70) k = addDays(k, -1);
  while ((pctOf(k) ?? 0) >= 70) { st++; k = addDays(k, -1); }
  $("sStreak").textContent = st;
  const keys = Object.keys(days).filter(isDayKey).sort();
  let best = 0, run = 0, prev = null;
  for (const x of keys) {
    if ((pctOf(x) ?? 0) >= 70) { run = (prev && addDays(prev, 1) === x) ? run + 1 : 1; prev = x; best = Math.max(best, run); }
    else { run = 0; prev = null; }
  }
  $("sBest").textContent = Math.max(best, st);
  let sum = 0; for (let i = 0; i < 7; i++) sum += pctOf(addDays(tk, -i)) ?? 0;
  $("sAvg").textContent = Math.round(sum / 7) + "%";
  const all = [...DEF.weekday, ...DEF.weekend, ...(routine ? [...routine.weekday, ...routine.weekend] : [])];
  let apps = 0;
  for (const x of keys) { const dn = days[x].done || {}; for (const id in dn) if (dn[id]) { const t = all.find((z) => z.id === id); if (t && t.apps) apps += t.apps; } }
  $("sApps").textContent = apps;
  let won = 0; for (let i = 0; i < 84; i++) if ((pctOf(addDays(tk, -i)) ?? 0) >= 70) won++;
  $("heatSum").textContent = won + " of 84 days won";
}

function tickClock() {
  if (cur !== todayKey()) { $("clock").textContent = ""; return; }
  const ts = tasksFor(cur);
  const lo = ts.find((t) => /sleep|lights/i.test(t.id + " " + t.n)) || ts[ts.length - 1];
  const n = new Date(), end = new Date(n), m = mins(lo ? lo.t : "23:00");
  end.setHours(Math.floor(m / 60), m % 60, 0, 0);
  const sec = Math.floor((end - n) / 1000);
  if (sec > 0 && n.getHours() >= 4) { $("clock").textContent = Math.floor(sec / 3600) + "h " + pad(Math.floor(sec % 3600 / 60)) + "m until lights-out"; }
  else $("clock").textContent = "Past lights-out. Close the laptop.";
}

function renderList() {
  const tk = todayKey(), ts = tasksFor(cur), dn = day(cur).done, fut = cur > tk, n = nowMin();
  let nowId = null; if (cur === tk) for (const t of ts) if (mins(t.t) <= n) nowId = t.id;
  const s = scoreLive(cur);
  $("listH").textContent = cur === tk ? "Today's plan" : isWE(cur) ? "Weekend plan" : "Office-day plan";
  $("listSub").textContent = s.got + " / " + s.tot + " pts";
  $("list").innerHTML = ts.map((t) => {
    const done = !!dn[t.id];
    const miss = !done && !fut && t.c && (cur < tk || (cur === tk && mins(t.t) + 60 < n && t.id !== nowId));
    const isNow = t.id === nowId && !done;
    const showD = t.d && (isNow || openId === t.id);
    return `<div class="t${done ? " done" : ""}${isNow ? " now" : ""}${miss ? " miss" : ""}" data-row="${esc(t.id)}">
      <span class="tm">${esc(t.t)}</span>
      <input type="checkbox" data-id="${esc(t.id)}"${done ? " checked" : ""}${fut ? " disabled" : ""} aria-label="${esc(t.n)}">
      <span><div class="tt">${esc(t.n)}${t.c ? '<i class="c" title="Non-negotiable"></i>' : ""}</div>${showD ? `<div class="td">${esc(t.d)}</div>` : ""}</span></div>`;
  }).join("");
}

function renderHeat() {
  const tk = todayKey(), td = dateOf(tk);
  const mon = new Date(td); mon.setDate(td.getDate() - ((td.getDay() + 6) % 7) - 77);
  const names = ["M", "", "W", "", "F", "", "S"];
  let h = "";
  for (let r = 0; r < 7; r++) {
    h += `<span class="dl">${names[r]}</span>`;
    for (let c = 0; c < 12; c++) {
      const d = new Date(mon); d.setDate(mon.getDate() + c * 7 + r); const k = keyOf(d);
      if (k > tk) { h += `<span class="cell fut"></span>`; continue; }
      const p = pctOf(k);
      const bg = p == null || p === 0 ? "var(--soft)"
        : p >= 70 ? `color-mix(in srgb,var(--ink) ${Math.max(45, p)}%,var(--soft))`
        : `color-mix(in srgb,var(--red) ${Math.max(30, p + 20)}%,var(--soft))`;
      const label = d.toDateString() + ": " + (p == null ? "no data" : p + "%");
      h += `<button class="cell${k === cur ? " sel" : ""}" data-k="${k}" style="background:${bg}" aria-label="${label}" title="${label}"></button>`;
    }
  }
  $("heat").innerHTML = h;
}

const FIELDS = ["sleep", "nifty", "learned", "market", "excuse"];
function renderLogs() {
  const d = day(cur);
  for (const f of FIELDS) { const el = $(f); if (document.activeElement !== el) el.value = d[f] ?? ""; }
  const sl = parseFloat(d.sleep);
  $("sleepWarn").textContent = (!isNaN(sl) && sl < 5) ? "Under 5 hours. That's debt, not grind." : "";
  const filled = ["sleep", "nifty", "learned", "market"].filter((f) => String(d[f] ?? "").trim()).length;
  $("logSum").textContent = filled + " of 4 filled";
  const s = scoreLive(cur), open = s.coreMiss && cur <= todayKey();
  $("exSub").textContent = open
    ? s.coreMiss + " non-negotiable" + (s.coreMiss > 1 ? "s" : "") + " open. If you skip one, write the real reason."
    : "Skipped a non-negotiable? Write the real reason. It stays here.";
  $("jarSum").textContent = open ? s.coreMiss + " open" : "";
}

function renderHall() {
  const ks = Object.keys(days).filter((k) => isDayKey(k) && String(days[k].excuse || "").trim()).sort().reverse().slice(0, 8);
  $("hall").innerHTML = ks.length
    ? ks.map((k) => `<li><b>${esc(dateOf(k).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }))} · ${pctOf(k)}%</b>${esc(days[k].excuse)}</li>`).join("")
    : '<li class="empty">Empty. Keep it that way.</li>';
}

function renderSync() {
  if (!cloudConfigured) {
    $("syncText").textContent = "Cloud sync isn't set up, so everything is saved in this browser only. To sync your PC and phone, follow \"Turn on PC + phone sync\" in the README. Until then, use Export backup now and then.";
    $("syncSum").textContent = "this device only";
    $("signIn").hidden = $("signOut").hidden = true;
    return;
  }
  if (user) {
    $("syncText").textContent = "Signed in as " + (user.email || user.displayName || "you") + ". Every tick syncs to your other devices.";
    $("syncSum").textContent = "synced";
  } else {
    $("syncText").textContent = "Sign in with the same Google account on your PC and phone to keep them in sync. Ticks you make before signing in are uploaded when you do.";
    $("syncSum").textContent = "not signed in";
  }
  $("signIn").hidden = !!user;
  $("signOut").hidden = !user;
}

/* ---------- events ---------- */
$("list").addEventListener("change", (e) => {
  const id = e.target.dataset.id; if (!id) return;
  const d = day(cur); d.done = { ...d.done, [id]: e.target.checked };
  saveDay(cur); render();
});
$("list").addEventListener("click", (e) => {
  if (e.target.matches("input")) return;
  const row = e.target.closest(".t"); if (!row) return;
  openId = openId === row.dataset.row ? null : row.dataset.row;
  renderList();
});
for (const f of FIELDS) {
  $(f).addEventListener("input", (e) => {
    day(cur)[f] = e.target.value; saveDay(cur);
    if (f === "excuse") renderHall(); else renderLogs();
  });
}
const go = (k) => { cur = k; openId = null; render(); };
$("prev").onclick = () => go(addDays(cur, -1));
$("next").onclick = () => go(addDays(cur, 1));
$("today").onclick = () => go(todayKey());
$("heat").addEventListener("click", (e) => { const k = e.target.dataset && e.target.dataset.k; if (k) { go(k); scrollTo({ top: 0 }); } });
addEventListener("keydown", (e) => {
  if (e.target.closest("input,textarea,summary,button")) return;
  if (e.key === "ArrowLeft") $("prev").click();
  if (e.key === "ArrowRight") $("next").click();
});
setInterval(tickClock, 30000);
setInterval(() => { if (cur === todayKey()) { renderHead(); renderList(); } }, 60000);
// Roll over to the new day if the tab was left open overnight.
let lastToday = todayKey();
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && todayKey() !== lastToday) { if (cur === lastToday) cur = todayKey(); lastToday = todayKey(); render(); }
});

/* ---------- routine editor ---------- */
let tab = "weekday", draft = null;
const ensureDraft = () => { if (!draft) draft = clone(routine || DEF); };
function renderEd() {
  ensureDraft();
  $("tabWd").setAttribute("aria-pressed", tab === "weekday");
  $("tabWe").setAttribute("aria-pressed", tab === "weekend");
  $("erows").innerHTML = draft[tab].map((t, i) => `<div class="er" data-i="${i}">
    <input type="time" data-f="t" value="${esc(t.t)}" aria-label="Time">
    <input type="text" data-f="n" value="${esc(t.n)}" aria-label="Task">
    <input type="number" class="p" data-f="p" min="0" max="10" value="${+t.p || 0}" aria-label="Points">
    <label><input type="checkbox" data-f="c"${t.c ? " checked" : ""}> Must</label>
    <button class="x" data-del="${i}" aria-label="Delete task">×</button></div>`).join("");
}
const dirty = () => { $("eMsg").textContent = "Unsaved changes"; };
$("ed").addEventListener("toggle", () => { if ($("ed").open) { draft = null; renderEd(); } });
$("tabWd").onclick = () => { tab = "weekday"; renderEd(); };
$("tabWe").onclick = () => { tab = "weekend"; renderEd(); };
$("erows").addEventListener("input", (e) => {
  const row = e.target.closest(".er"), f = e.target.dataset.f; if (!row || !f) return;
  const t = draft[tab][+row.dataset.i];
  t[f] = f === "c" ? (e.target.checked ? 1 : 0) : f === "p" ? (+e.target.value || 0) : e.target.value;
  dirty();
});
$("erows").addEventListener("click", (e) => { const i = e.target.dataset.del; if (i != null) { draft[tab].splice(+i, 1); renderEd(); dirty(); } });
$("eAdd").onclick = () => { ensureDraft(); draft[tab].push({ id: (tab === "weekday" ? "w-" : "e-") + Date.now().toString(36), t: "20:00", n: "New task", d: "", p: 1, c: 0 }); renderEd(); dirty(); };
$("eSave").onclick = () => { ensureDraft(); routine = { weekday: draft.weekday, weekend: draft.weekend }; persistRoutine(); $("eMsg").textContent = "Saved."; render(); };
let resetArm = 0;
$("eReset").onclick = () => {
  if (!resetArm) { resetArm = 1; $("eReset").textContent = "Tap again to confirm"; setTimeout(() => { resetArm = 0; $("eReset").textContent = "Reset to default"; }, 4000); return; }
  resetArm = 0; $("eReset").textContent = "Reset to default";
  draft = clone(DEF); routine = clone(DEF); persistRoutine(); renderEd(); render();
  $("eMsg").textContent = "Back to default.";
};

/* ---------- backup ---------- */
$("exp").onclick = () => {
  const payload = { app: "WorkTracker", version: 1, exportedAt: new Date().toISOString(), routine, days };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "worktracker-backup-" + todayKey() + ".json";
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  $("bkMsg").textContent = "Backup downloaded.";
};
$("impFile").onchange = async (e) => {
  const f = e.target.files[0]; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    if (!j || typeof j.days !== "object") throw new Error("bad file");
    let n = 0;
    for (const k in j.days) {
      const v = j.days[k];
      if (!isDayKey(k) || !v || typeof v !== "object") continue;
      v.key = k; v.done = v.done && typeof v.done === "object" ? v.done : {};
      days[k] = v; localSave("d" + k, v);
      if (cloud && cloud.uid) cloud.saveDay(k, clone(v)).catch(() => {});
      n++;
    }
    if (j.routine && Array.isArray(j.routine.weekday) && Array.isArray(j.routine.weekend)) { routine = j.routine; persistRoutine(); }
    $("bkMsg").textContent = "Imported " + n + " day" + (n === 1 ? "" : "s") + ".";
    render();
  } catch (err) {
    $("bkMsg").textContent = "That file isn't a WorkTracker backup.";
  }
  e.target.value = "";
};

/* ---------- sync ---------- */
$("signIn").onclick = async () => {
  try { await cloud.signIn(); }
  catch (e) { setSync("Sign-in failed", "err"); $("syncText").textContent = "Sign-in failed: " + (e && e.code ? e.code : "unknown error") + ". Check that this site's domain is in Firebase → Authentication → Settings → Authorized domains."; }
};
$("signOut").onclick = () => cloud && cloud.signOut();

async function startCloud() {
  if (!cloudConfigured) { setSync("This device only"); return; }
  setSync("Connecting…");
  try {
    cloud = await initCloud({
      onUser(u) {
        user = u; merged = false;
        setSync(u ? "Syncing…" : "Not signed in", u ? "" : "err");
        renderSync();
      },
      onDays(remote, fromCache) {
        for (const k in remote) {
          if (!isDayKey(k) || timers["d" + k]) continue;
          days[k] = remote[k]; localSave("d" + k, remote[k]);
        }
        if (!fromCache && !merged) {
          merged = true;
          // First real snapshot after sign-in: upload days that only exist here.
          for (const k in days) if (isDayKey(k) && !remote[k] && days[k].done && Object.keys(days[k].done).length) cloud.saveDay(k, clone(days[k])).catch(() => {});
        }
        if (!fromCache) setSync("Synced", "ok");
        render();
      },
      onRoutine(r) {
        if (timers.routine) return;
        routine = r; localSave("routine", r); render();
      },
      onError() { setSync("Sync error — saved here", "err"); },
    });
  } catch (e) {
    setSync("Couldn't load sync — this device only", "err");
  }
}

/* ---------- boot ---------- */
render();
startCloud();
// Install-as-app support only works over http(s), not when opened as a file.
if (location.protocol.startsWith("http")) {
  const link = document.createElement("link");
  link.rel = "manifest"; link.href = "manifest.webmanifest";
  document.head.append(link);
}
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
  navigator.serviceWorker.register("./sw.js").catch(() => {});
}
})();
