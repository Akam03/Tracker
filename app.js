(() => {
  "use strict";

  // ---------- Storage ----------
  const KEY = "daily-tracker-v1";
  const DEFAULT_CATEGORIES = ["Work", "Health", "Learning", "Personal", "Relationships", "Finance"];
  const MAX_BIG3 = 3;

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const d = JSON.parse(raw);
        if (d && typeof d === "object" && d.days) return { categories: DEFAULT_CATEGORIES, ...d };
      }
    } catch (e) { console.warn("Could not read saved data", e); }
    return { version: 1, categories: DEFAULT_CATEGORIES, days: {} };
  }
  let data = load();
  let saveTimer = null;
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(data));
        $("#saved-indicator").textContent = "All changes saved on this device.";
      } catch (e) {
        $("#saved-indicator").textContent = "⚠ Could not save. Export a backup to be safe.";
      }
    }, 250);
  }

  // ---------- Date helpers (local time, YYYY-MM-DD keys) ----------
  const pad = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseKey = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (k, n) => { const d = parseKey(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const todayKey = () => keyOf(new Date());
  const fmtLong = (k) => parseKey(k).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  const fmtShort = (k) => parseKey(k).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });

  // ---------- Day model ----------
  function getDay(k) { return data.days[k]; }
  function ensureDay(k) {
    if (!data.days[k]) data.days[k] = { goals: [], gratitude: ["", "", ""], mood: 0, energy: 0, win: "", lesson: "", notes: "" };
    return data.days[k];
  }
  function pruneDay(k) {
    const d = data.days[k];
    if (!d) return;
    const empty = !d.goals.length && d.gratitude.every((g) => !g.trim()) && !d.mood && !d.energy && !d.win && !d.lesson && !d.notes;
    if (empty) delete data.days[k];
  }
  const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

  function dayStats(d) {
    if (!d || !d.goals.length) return null;
    const total = d.goals.length;
    const score = d.goals.reduce((s, g) => s + (g.status === "done" ? 1 : g.status === "partial" ? 0.5 : 0), 0);
    const reviewed = d.goals.some((g) => g.status !== "pending");
    return { total, score, pct: score / total, reviewed, done: d.goals.filter((g) => g.status === "done").length };
  }
  const gratCount = (d) => (d ? d.gratitude.filter((g) => g.trim()).length : 0);

  // ---------- State ----------
  let selected = todayKey();
  let viewMonth = (() => { const d = parseKey(selected); return new Date(d.getFullYear(), d.getMonth(), 1); })();

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const h = (tag, attrs = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") el.className = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else if (v !== false && v != null) el.setAttribute(k, v === true ? "" : v);
    }
    for (const kid of kids.flat()) if (kid != null) el.append(kid);
    return el;
  };

  // ---------- Calendar ----------
  function renderCalendar() {
    $("#cal-title").textContent = viewMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const grid = $("#cal-grid");
    grid.replaceChildren();
    const first = new Date(viewMonth);
    const offset = (first.getDay() + 6) % 7; // Monday-first
    const start = new Date(first); start.setDate(1 - offset);
    const tk = todayKey();
    for (let i = 0; i < 42; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      if (i >= 35 && d.getMonth() !== viewMonth.getMonth()) break;
      const k = keyOf(d);
      const day = getDay(k);
      const st = dayStats(day);
      let cls = "cal-day";
      if (d.getMonth() !== viewMonth.getMonth()) cls += " out";
      if (st) cls += !st.reviewed ? " s0" : st.pct >= 1 ? " s3" : st.pct >= 0.5 ? " s2" : " s1";
      if (k === tk) cls += " today";
      if (k === selected) cls += " selected";
      const label = `${fmtLong(k)}${st ? `, ${st.done} of ${st.total} goals done` : ""}${gratCount(day) ? ", gratitude written" : ""}`;
      grid.append(h("button", { class: cls, "aria-label": label, title: label, onclick: () => select(k) },
        String(d.getDate()), gratCount(day) === 3 ? h("span", { class: "h" }, "♥") : null));
    }
  }

  // ---------- Day view ----------
  function relLabel(k) {
    const diff = Math.round((parseKey(k) - parseKey(todayKey())) / 86400000);
    if (diff === 0) return "Today";
    if (diff === 1) return "Tomorrow";
    if (diff === -1) return "Yesterday";
    return diff > 0 ? `In ${diff} days` : `${-diff} days ago`;
  }

  function renderDay() {
    const k = selected;
    const day = getDay(k);
    const isFuture = k > todayKey();
    $("#day-title").textContent = relLabel(k);
    $("#day-sub").textContent = fmtLong(k);

    // goals
    const st = dayStats(day);
    $("#goal-progress").textContent = st ? `${st.done}/${st.total} done · ${Math.round(st.pct * 100)}%` : "";
    $("#goal-hint").textContent = isFuture
      ? "Plan ahead: write the goals you want to hit. Star up to 3 as your Big 3 priorities."
      : k === todayKey()
        ? "At the end of the day, mark each goal Done, Partial or Missed."
        : "";
    const list = $("#goal-list");
    list.replaceChildren();
    const goals = day ? [...day.goals] : [];
    goals.sort((a, b) => (b.big3 ? 1 : 0) - (a.big3 ? 1 : 0));
    for (const g of goals) list.append(goalItem(g, isFuture));

    const unfinished = goals.filter((g) => g.status !== "done");
    $("#btn-carry").hidden = isFuture || !unfinished.length;
    const prev = getDay(addDays(k, -1));
    const prevUnfinished = prev ? prev.goals.filter((g) => g.status !== "done" && !g.carriedTo) : [];
    $("#btn-copy-prev").hidden = !prevUnfinished.length;
    $("#btn-copy-prev").textContent = `Bring ${prevUnfinished.length} unfinished from previous day`;

    // gratitude
    $$("[data-grat]").forEach((inp) => { inp.value = day ? day.gratitude[+inp.dataset.grat] || "" : ""; });
    const gc = gratCount(day);
    $("#grat-progress").textContent = gc ? `${gc}/3` : "";

    // reflection
    $$(".scale").forEach((sc) => {
      const v = day ? day[sc.dataset.scale] : 0;
      $$("button", sc).forEach((b) => { b.classList.toggle("on", +b.dataset.v === v); b.setAttribute("aria-pressed", +b.dataset.v === v); });
    });
    $$("[data-field]").forEach((el) => { el.value = day ? day[el.dataset.field] || "" : ""; });
  }

  function goalItem(g, isFuture) {
    const statusBtn = (s, label) => h("button", {
      "data-s": s, class: g.status === s ? "on" : "", "aria-pressed": g.status === s, title: label,
      onclick: () => { g.status = g.status === s ? "pending" : s; commit(); },
    }, label);
    const text = h("div", { class: "gtext", title: "Double-click to edit" }, g.text);
    text.addEventListener("dblclick", () => editGoal(text, g));
    return h("li", { class: `goal ${g.status}` },
      h("button", {
        class: `star ${g.big3 ? "on" : ""}`, title: g.big3 ? "Remove from Big 3" : "Mark as Big 3 priority",
        "aria-label": "Toggle Big 3 priority", onclick: () => toggleBig3(g),
      }, "★"),
      h("div", { class: "gbody" }, text,
        h("div", { class: "gmeta" },
          g.category ? h("span", { class: "tag" }, g.category) : null,
          g.carriedFrom ? h("span", { class: "tag carried", title: `Carried from ${fmtShort(g.carriedFrom)}` }, "↻ carried over") : null)),
      h("div", { class: "status" },
        isFuture ? null : [statusBtn("done", "Done"), statusBtn("partial", "Partial"), statusBtn("missed", "Missed")],
        h("button", { class: "del", title: "Delete goal", "aria-label": "Delete goal", onclick: () => deleteGoal(g) }, "×")));
  }

  function editGoal(el, g) {
    const inp = h("input", { type: "text", value: g.text, maxlength: 200 });
    el.replaceWith(inp);
    inp.focus(); inp.select();
    const done = (ok) => { if (ok && inp.value.trim()) g.text = inp.value.trim(); commit(); };
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") done(true); if (e.key === "Escape") done(false); });
    inp.addEventListener("blur", () => done(true));
  }

  function toggleBig3(g) {
    const day = getDay(selected);
    if (!g.big3 && day.goals.filter((x) => x.big3).length >= MAX_BIG3) {
      flash(`You can star up to ${MAX_BIG3} Big 3 priorities per day. Focus wins!`);
      return;
    }
    g.big3 = !g.big3; commit();
  }
  function deleteGoal(g) {
    const day = getDay(selected);
    day.goals = day.goals.filter((x) => x.id !== g.id);
    pruneDay(selected); commit();
  }

  function commit() { save(); renderAll(); }
  function renderAll() { renderCalendar(); renderDay(); renderStats(); renderNudge(); }

  function select(k) {
    selected = k;
    const d = parseKey(k);
    viewMonth = new Date(d.getFullYear(), d.getMonth(), 1);
    renderAll();
  }

  let flashTimer;
  function flash(msg) {
    const el = $("#saved-indicator");
    el.textContent = msg;
    clearTimeout(flashTimer);
    flashTimer = setTimeout(() => { el.textContent = "All changes saved on this device."; }, 3000);
  }

  // ---------- Stats ----------
  function streak(test) {
    // Count consecutive days ending today (or yesterday if today isn't done yet).
    let k = todayKey();
    if (!test(getDay(k))) k = addDays(k, -1);
    let n = 0;
    while (test(getDay(k))) { n++; k = addDays(k, -1); }
    return n;
  }

  function renderStats() {
    $("#st-plan-streak").textContent = streak((d) => d && d.goals.length > 0);
    $("#st-grat-streak").textContent = streak((d) => gratCount(d) === 3);

    let score = 0, total = 0;
    const cats = {};
    const tk = todayKey();
    for (let i = 0; i < 30; i++) {
      const d = getDay(addDays(tk, -i));
      const st = dayStats(d);
      if (!st || !st.reviewed) continue;
      score += st.score; total += st.total;
      for (const g of d.goals) {
        const c = g.category || "Other";
        cats[c] = cats[c] || { s: 0, t: 0 };
        cats[c].t++; cats[c].s += g.status === "done" ? 1 : g.status === "partial" ? 0.5 : 0;
      }
    }
    $("#st-rate").textContent = total ? `${Math.round((score / total) * 100)}%` : "–";

    const wc = $("#week-chart");
    wc.replaceChildren();
    for (let i = 6; i >= 0; i--) {
      const k = addDays(tk, -i);
      const st = dayStats(getDay(k));
      const pct = st && st.reviewed ? st.pct : 0;
      const label = parseKey(k).toLocaleDateString(undefined, { weekday: "short" });
      wc.append(h("div", { class: "wbar", title: `${fmtShort(k)}: ${st ? Math.round(st.pct * 100) + "%" : "no goals"}` },
        h("div", { class: `b ${pct ? "" : "empty"}`, style: `height:${Math.max(pct * 100, 3)}%` }),
        h("small", {}, label.slice(0, 2))));
    }

    const cc = $("#cat-chart");
    cc.replaceChildren();
    const entries = Object.entries(cats).sort((a, b) => b[1].t - a[1].t);
    if (!entries.length) cc.append(h("small", {}, "Review a few days to see which areas you're crushing."));
    for (const [c, v] of entries) {
      const p = Math.round((v.s / v.t) * 100);
      cc.append(h("div", { class: "cat-row", title: `${c}: ${v.s}/${v.t} goals` },
        h("span", {}, c), h("div", { class: "track" }, h("div", { class: "fill", style: `width:${p}%` })), h("span", { class: "pct" }, `${p}%`)));
    }
    renderMemory(false);
  }

  // Gratitude memory: resurfaces a random past gratitude entry
  let memoryShown = null;
  function renderMemory(force) {
    const tk = todayKey();
    const pool = [];
    for (const [k, d] of Object.entries(data.days)) {
      if (k >= tk) continue;
      d.gratitude.forEach((g) => { if (g.trim()) pool.push({ k, g }); });
    }
    const card = $("#memory-card");
    card.hidden = !pool.length;
    if (!pool.length) return;
    if (force || !memoryShown || !pool.some((p) => p.k === memoryShown.k && p.g === memoryShown.g)) {
      memoryShown = pool[Math.floor(Math.random() * pool.length)];
    }
    $("#memory-text").textContent = `“${memoryShown.g}”`;
    $("#memory-date").textContent = `${fmtLong(memoryShown.k)} · ${relLabel(memoryShown.k).toLowerCase()}`;
  }

  // ---------- Nudges ----------
  function renderNudge() {
    const el = $("#nudge");
    const hr = new Date().getHours();
    const tk = todayKey(), tom = addDays(tk, 1);
    const today = getDay(tk), tomorrow = getDay(tom);
    const tst = dayStats(today);
    let msg = null, action = null, label = "";
    if (hr >= 18 && tst && !tst.reviewed) { msg = "🌙 Evening check-in: how did today go? Review your goals."; label = "Review today"; action = () => select(tk); }
    else if (hr >= 18 && gratCount(today) < 3) { msg = "🙏 Don't forget your 3 gratitudes for today."; label = "Write them"; action = () => { select(tk); $('[data-grat="0"]').focus(); }; }
    else if (hr >= 17 && !(tomorrow && tomorrow.goals.length)) { msg = "📝 Set yourself up for tomorrow: plan your goals tonight."; label = "Plan tomorrow"; action = () => { select(tom); $("#goal-input").focus(); }; }
    else if (hr < 12 && !(today && today.goals.length)) { msg = "☀️ No goals set for today yet. What will make today a win?"; label = "Set goals"; action = () => { select(tk); $("#goal-input").focus(); }; }
    el.hidden = !msg;
    if (msg) el.replaceChildren(h("span", {}, msg), h("button", { class: "small", onclick: action }, label));
  }

  // ---------- Events ----------
  function initCategories() {
    const sel = $("#goal-cat");
    sel.replaceChildren(h("option", { value: "" }, "No category"), ...data.categories.map((c) => h("option", { value: c }, c)));
  }

  $("#goal-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const text = $("#goal-input").value.trim();
    if (!text) return;
    ensureDay(selected).goals.push({ id: uid(), text, category: $("#goal-cat").value, status: "pending", big3: false, createdAt: Date.now() });
    $("#goal-input").value = "";
    commit();
    $("#goal-input").focus();
  });

  $("#btn-carry").addEventListener("click", () => {
    const day = getDay(selected);
    const next = addDays(selected, 1);
    const moving = day.goals.filter((g) => g.status !== "done" && !g.carriedTo);
    if (!moving.length) { flash("Unfinished goals were already moved."); return; }
    const target = ensureDay(next);
    for (const g of moving) {
      target.goals.push({ id: uid(), text: g.text, category: g.category, status: "pending", big3: g.big3, carriedFrom: selected, createdAt: Date.now() });
      g.carriedTo = next;
      if (g.status === "pending") g.status = "missed";
    }
    save();
    flash(`Moved ${moving.length} goal${moving.length > 1 ? "s" : ""} to ${fmtShort(next)}.`);
    renderAll();
  });

  $("#btn-copy-prev").addEventListener("click", () => {
    const prevK = addDays(selected, -1);
    const prev = getDay(prevK);
    const moving = prev.goals.filter((g) => g.status !== "done" && !g.carriedTo);
    const target = ensureDay(selected);
    for (const g of moving) {
      target.goals.push({ id: uid(), text: g.text, category: g.category, status: "pending", big3: g.big3, carriedFrom: prevK, createdAt: Date.now() });
      g.carriedTo = selected;
    }
    commit();
  });

  $$("[data-grat]").forEach((inp) => inp.addEventListener("input", () => {
    ensureDay(selected).gratitude[+inp.dataset.grat] = inp.value;
    pruneDay(selected); save();
    renderCalendar(); renderStats();
    const gc = gratCount(getDay(selected));
    $("#grat-progress").textContent = gc ? `${gc}/3` : "";
    if (gc === 3 && +inp.dataset.grat === 2) flash("♥ Gratitude complete for the day.");
  }));

  $$("[data-field]").forEach((el) => el.addEventListener("input", () => {
    ensureDay(selected)[el.dataset.field] = el.value;
    pruneDay(selected); save();
  }));

  $$(".scale").forEach((sc) => sc.addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const day = ensureDay(selected);
    const v = +b.dataset.v;
    day[sc.dataset.scale] = day[sc.dataset.scale] === v ? 0 : v;
    pruneDay(selected); commit();
  }));

  $("#cal-prev").addEventListener("click", () => { viewMonth.setMonth(viewMonth.getMonth() - 1); renderCalendar(); });
  $("#cal-next").addEventListener("click", () => { viewMonth.setMonth(viewMonth.getMonth() + 1); renderCalendar(); });
  $("#day-prev").addEventListener("click", () => select(addDays(selected, -1)));
  $("#day-next").addEventListener("click", () => select(addDays(selected, 1)));
  $("#btn-today").addEventListener("click", () => select(todayKey()));
  $("#memory-next").addEventListener("click", () => renderMemory(true));

  document.addEventListener("keydown", (e) => {
    if (e.target.closest("input, textarea, select") || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowLeft") select(addDays(selected, -1));
    else if (e.key === "ArrowRight") select(addDays(selected, 1));
    else if (e.key.toLowerCase() === "t") select(todayKey());
    else if (e.key.toLowerCase() === "n") { e.preventDefault(); $("#goal-input").focus(); }
  });

  // Export / import
  $("#btn-export").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `daily-tracker-backup-${todayKey()}.json` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  $("#file-import").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const incoming = JSON.parse(await file.text());
      if (!incoming || typeof incoming.days !== "object") throw new Error("Not a tracker backup");
      if (!confirm("Replace your current data with this backup? (Export first if you want to keep a copy.)")) return;
      data = { version: 1, categories: DEFAULT_CATEGORIES, ...incoming };
      initCategories(); commit(); flash("Backup restored.");
    } catch (err) {
      alert("Could not import that file: " + err.message);
    }
  });

  // Theme
  const THEME_KEY = "daily-tracker-theme";
  function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
  try { applyTheme(localStorage.getItem(THEME_KEY)); } catch {}
  $("#btn-theme").addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme
      ? document.documentElement.dataset.theme === "dark"
      : matchMedia("(prefers-color-scheme: dark)").matches;
    const next = isDark ? "light" : "dark";
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch {}
  });

  // Keep "today" accurate if the page stays open past midnight
  let lastToday = todayKey();
  setInterval(() => { if (todayKey() !== lastToday) { lastToday = todayKey(); renderAll(); } else renderNudge(); }, 60000);

  initCategories();
  renderAll();
})();
