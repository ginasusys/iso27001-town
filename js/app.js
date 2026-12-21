(function () {
"use strict";
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const U = Object.fromEntries(UNITS.map(u => [u.id, u]));
const KEY = "isms27001_v1";
const DAILY_N = 20;

// ---------- 日期 ----------
const pad = n => String(n).padStart(2, "0");
const dstr = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => dstr(new Date());
const addDays = (s, n) => { const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return dstr(d); };
const daysBetween = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5);

// ---------- 儲存 ----------
let S = load();
function load() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
  return Object.assign({ examDate: "2027-01-20", track: "all", stats: {}, daily: {}, mocks: [], started: today() }, s);
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }

// ---------- 亂數 ----------
function seeded(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return () => { h = Math.imul(h ^ h >>> 16, 2246822507); h = Math.imul(h ^ h >>> 13, 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; }
function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------- 題庫 ----------
const QS = [];
QBANK.forEach((q, i) => QS.push({ id: "h" + i, u: q[0], tr: q[1], q: q[2], o: q[3], e: q[4], ref: q[5], gen: false }));
(function genAnnex() {
  const unitOf = { "5": 9, "6": 10, "7": 11, "8": 12 };
  const byTheme = {};
  CONTROLS.forEach(c => (byTheme[c[0].split(".")[0]] ||= []).push(c));
  const themeNames = Object.values(THEMES);
  CONTROLS.forEach((c, idx) => {
    const t = c[0].split(".")[0], list = byTheme[t], i = list.indexOf(c), u = unitOf[t];
    const pick = k => list[(i + k) % list.length];
    QS.push({ id: "gt" + c[0], u, tr: "", gen: true, ref: "A." + c[0],
      q: `附錄 A 控制「${c[1]}」（${c[2]}）屬於哪一個主題？`,
      o: [THEMES[t], ...themeNames.filter(n => n !== THEMES[t])], e: `A.${c[0]} 屬於${THEMES[t]}。重點：${c[4]}` });
    QS.push({ id: "gn" + c[0], u, tr: "", gen: true, ref: "A." + c[0],
      q: `「${c[4]}」——這是附錄 A 哪一項控制的重點？`,
      o: [`A.${c[0]} ${c[1]}`, ...[3, 7, 12].map(k => pick(k)).map(x => `A.${x[0]} ${x[1]}`)], e: `答案是 A.${c[0]} ${c[1]}（${c[2]}）。` });
    if (c[3]) {
      const olds = CONTROLS.filter(x => !x[3]);
      const r = seeded(c[0]);
      const d = shuffle(olds, r).slice(0, 3);
      QS.push({ id: "gw" + c[0], u, tr: "", gen: true, ref: "A." + c[0],
        q: "下列哪一項是 ISO/IEC 27001:2022 附錄 A「新增」的控制？",
        o: [`A.${c[0]} ${c[1]}`, ...d.map(x => `A.${x[0]} ${x[1]}`)], e: `A.${c[0]} ${c[1]} 是 2022 新增的 11 項控制之一（5.7、5.23、5.30、7.4、8.9、8.10、8.11、8.12、8.16、8.23、8.28）。` });
    }
  });
})();
const QI = Object.fromEntries(QS.map(q => [q.id, q]));

const TRACKS = { all: "全部（綜合）", F: "Foundation 基礎", LI: "Lead Implementer 主導導入", LA: "Lead Auditor 主導稽核", IA: "內部稽核員" };
function inTrack(q, tr = S.track) {
  if (tr === "all" || !q.tr) return true;
  if (tr === "F") return false;
  if (tr === "LI") return q.tr === "LI";
  if (tr === "LA") return q.tr === "LA" || q.tr === "IA";
  if (tr === "IA") return q.tr === "LA" || q.tr === "IA";
  return true;
}

// ---------- 作答統計（簡易間隔複習 Leitner） ----------
const GAP = [1, 2, 4, 7, 14, 30];
function record(id, ok) {
  const s = S.stats[id] ||= { s: 0, c: 0, w: 0, box: 0 };
  s.s++; s.last = today();
  if (ok) { s.c++; s.box = Math.min(s.box + 1, 5); }
  else { s.w++; s.box = 0; s.wrongAt = today(); }
  s.due = addDays(today(), GAP[s.box]);
  save();
}
const isWrongBook = id => { const s = S.stats[id]; return s && s.w > 0 && s.box < 3; };
function unitStat(uid) {
  let seen = 0, c = 0, tot = 0, ans = 0;
  QS.forEach(q => { if (q.u !== uid) return; tot++; const s = S.stats[q.id]; if (s) { seen++; c += s.c; ans += s.s; } });
  return { seen, tot, acc: ans ? c / ans : null, ans };
}

// ---------- 導覽 ----------
let quiz = null, timerId = null;
function show(view) {
  if (quiz && quiz.mode === "exam" && view !== "quiz" && !quiz.finished && !confirm("模擬考進行中，離開將放棄本次作答，確定？")) return;
  if (view !== "quiz") { clearInterval(timerId); if (quiz && !quiz.finished && quiz.mode === "exam") quiz = null; }
  $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-" + view));
  $$(".tabs button").forEach(b => b.classList.toggle("active", b.dataset.view === view));
  const r = { map: renderMap, daily: renderDaily, mock: renderMock, review: renderReview, annex: renderAnnex, stats: renderStats }[view];
  if (r) r();
  if (view !== "quiz") history.replaceState(null, "", "#" + view);
  window.scrollTo(0, 0);
}
$$(".tabs button").forEach(b => b.onclick = () => show(b.dataset.view));

// ---------- 倒數 ----------
function renderCountdown() {
  const n = daysBetween(today(), S.examDate);
  $("#countdown").textContent = n > 0 ? `🎯 距考試 ${n} 天` : n === 0 ? "🎯 今天考試，加油！" : "🎯 設定考試日";
}
$("#countdown").onclick = () => modal(`<h3>設定考試日期</h3><p class="muted">倒數天數、每日進度熱力圖會依此日期計算。</p>
  <input type="date" id="ed" value="${S.examDate}"><div class="row" style="margin-top:14px"><button class="btn" id="eds">儲存</button><button class="btn ghost" onclick="this.closest('.modal').hidden=true">取消</button></div>`,
  () => $("#eds").onclick = () => { S.examDate = $("#ed").value || S.examDate; save(); renderCountdown(); closeModal(); });
function modal(html, after) { $("#modalBox").innerHTML = html; $("#modal").hidden = false; after && after(); }
function closeModal() { $("#modal").hidden = true; }
$("#modal").onclick = e => { if (e.target.id === "modal") closeModal(); };

// ---------- 辭典搜尋 ----------
$("#gq").oninput = e => {
  const k = e.target.value.trim().toLowerCase(), box = $("#gres");
  if (!k) { box.classList.remove("show"); return; }
  const hits = GLOSSARY.filter(g => (g[0] + g[1] + g[2]).toLowerCase().includes(k)).slice(0, 8);
  const ch = CONTROLS.filter(c => (c[0] + c[1] + c[2]).toLowerCase().includes(k)).slice(0, 5);
  box.innerHTML = hits.map(g => `<div><b>${esc(g[0])}</b> <small>${esc(g[1])}</small>${esc(g[2])}<small>📍 ${esc(U[g[3]].name)}</small></div>`).join("")
    + ch.map(c => `<div><b>A.${c[0]} ${esc(c[1])}</b>${c[3] ? '<span class="new">2022新增</span>' : ""}<small>${esc(c[2])}</small>${esc(c[4])}</div>`).join("")
    || `<div class="muted">找不到「${esc(k)}」</div>`;
  box.classList.add("show");
};
document.addEventListener("click", e => { if (!e.target.closest(".search")) $("#gres").classList.remove("show"); });

// ---------- 地圖 ----------
function bldSVG(u) {
  const c = u.color, W = "#fbf6ec", D = "#e3d8c4";
  const win = (x, y, w = 12, h = 14) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#bcd6ee" stroke="#8aa9c6"/>`;
  const wins = (x0, y0, cols, rows, dx = 20, dy = 22) => { let s = ""; for (let r = 0; r < rows; r++) for (let k = 0; k < cols; k++) s += win(x0 + k * dx, y0 + r * dy); return s; };
  const door = (x, y, w = 16, h = 22) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#8a5a3c"/>`;
  switch (u.kind) {
    case "gate": return `<rect x="-60" y="-80" width="30" height="80" fill="${W}" stroke="${D}"/><rect x="30" y="-80" width="30" height="80" fill="${W}" stroke="${D}"/>
      <path d="M-64,-80 l4,-12 h30 l4,12z M26,-80 l4,-12 h30 l4,12z" fill="${c}"/><path d="M-30,-60 h60 v60 h-14 a16,20 0 0 0 -32,0 h-14z" fill="${W}" stroke="${D}"/>
      <rect x="-30" y="-68" width="60" height="10" fill="${c}"/>${win(-52, -60)}${win(40, -60)}<text x="0" y="-74" text-anchor="middle" font-size="20">🏰</text>`;
    case "tower": return `<rect x="-18" y="-110" width="36" height="110" fill="${W}" stroke="${D}"/><rect x="-28" y="-122" width="56" height="14" rx="3" fill="${c}"/>
      <path d="M-22,-122 L0,-150 L22,-122z" fill="${c}" opacity=".85"/>${win(-6, -95)}${win(-6, -65)}${door(-8, -22)}<circle cx="0" cy="-136" r="5" fill="#fff"/>`;
    case "hall": return `<rect x="-62" y="-62" width="124" height="62" fill="${W}" stroke="${D}"/><path d="M-70,-62 L0,-100 L70,-62z" fill="${c}"/>
      ${[-48, -24, 0, 24, 48].map(x => `<rect x="${x - 5}" y="-58" width="10" height="56" fill="#fff" stroke="${D}"/>`).join("")}<rect x="-70" y="-4" width="140" height="6" fill="${D}"/><text x="0" y="-70" text-anchor="middle" font-size="18">🏛️</text>`;
    case "spire": return `<rect x="-34" y="-70" width="68" height="70" fill="${W}" stroke="${D}"/><rect x="-16" y="-120" width="32" height="50" fill="${W}" stroke="${D}"/>
      <path d="M-22,-120 L0,-168 L22,-120z" fill="${c}"/><path d="M-40,-70 L0,-92 L40,-70z" fill="${c}" opacity=".8"/>${wins(-24, -56, 3, 2)}${win(-6, -110)}<text x="0" y="-126" text-anchor="middle" font-size="14">⚖️</text>`;
    case "school": return `<rect x="-70" y="-60" width="140" height="60" fill="${W}" stroke="${D}"/><path d="M-78,-60 L0,-96 L78,-60z" fill="${c}"/>
      <circle cx="0" cy="-72" r="11" fill="#fff" stroke="${D}"/><path d="M0,-72 v-7 M0,-72 h5" stroke="#555" stroke-width="2"/>${wins(-58, -48, 2, 2)}${wins(22, -48, 2, 2)}${door(-9, -24, 18, 24)}`;
    case "factory": return `<rect x="-66" y="-56" width="132" height="56" fill="${W}" stroke="${D}"/><path d="M-66,-56 l22,-24 v24 l22,-24 v24 l22,-24 v24 l22,-24 v24z" fill="${c}"/>
      <rect x="40" y="-110" width="14" height="54" fill="#9b9488"/><circle cx="47" cy="-122" r="8" fill="#ddd" opacity=".8"/><circle cx="58" cy="-136" r="10" fill="#e8e8e8" opacity=".7"/>${wins(-56, -42, 4, 1, 24)}<rect x="-14" y="-28" width="28" height="28" fill="#8a7a66"/>`;
    case "dome": return `<rect x="-52" y="-46" width="104" height="46" fill="${W}" stroke="${D}"/><path d="M-44,-46 a44,44 0 0 1 88,0z" fill="${c}"/>
      <rect x="-5" y="-92" width="10" height="30" fill="#444" transform="rotate(30 0 -60)"/>${wins(-40, -34, 4, 1, 22)}<text x="0" y="-52" text-anchor="middle" font-size="16">📡</text>`;
    case "workshop": return `<rect x="-48" y="-52" width="96" height="52" fill="${W}" stroke="${D}"/><path d="M-56,-52 L0,-90 L56,-52z" fill="${c}"/>
      <rect x="-30" y="-36" width="34" height="36" fill="#8a7a66"/>${win(18, -40, 16, 16)}<text x="0" y="-60" text-anchor="middle" font-size="18">🛠️</text>`;
    case "office": return `<rect x="-40" y="-130" width="80" height="130" fill="${W}" stroke="${D}"/><rect x="-44" y="-138" width="88" height="10" fill="${c}"/>
      ${wins(-30, -120, 3, 4, 22, 24)}${door(-9, -24, 18, 24)}<rect x="-40" y="-26" width="80" height="4" fill="${c}"/>`;
    case "house": return `<rect x="-46" y="-50" width="92" height="50" fill="${W}" stroke="${D}"/><path d="M-56,-50 L0,-92 L56,-50z" fill="${c}"/>
      ${win(-34, -38, 14, 14)}${win(20, -38, 14, 14)}${door(-8, -24)}<rect x="22" y="-90" width="10" height="22" fill="#a66"/>`;
    case "castle": return `<rect x="-56" y="-70" width="112" height="70" fill="#d9d4ca" stroke="#bdb6a8"/>
      ${[-56, -32, -8, 16, 40].map(x => `<rect x="${x}" y="-82" width="16" height="12" fill="#d9d4ca" stroke="#bdb6a8"/>`).join("")}
      <rect x="-70" y="-100" width="26" height="100" fill="#cfc9bd" stroke="#bdb6a8"/><rect x="44" y="-100" width="26" height="100" fill="#cfc9bd" stroke="#bdb6a8"/>
      <path d="M-74,-100 L-57,-124 L-40,-100z M40,-100 L57,-124 L74,-100z" fill="${c}"/><path d="M-16,0 v-30 a16,16 0 0 1 32,0 v30z" fill="#5c4a3a"/><text x="0" y="-44" text-anchor="middle" font-size="20">🔐</text>`;
    case "datacenter": return `<rect x="-60" y="-70" width="120" height="70" rx="4" fill="#e9f2f2" stroke="#b6cccc"/><rect x="-60" y="-78" width="120" height="10" fill="${c}"/>
      ${[-48, -24, 0, 24].map(x => `<rect x="${x}" y="-62" width="18" height="56" rx="2" fill="#2d4a4a"/><circle cx="${x + 5}" cy="-54" r="2" fill="#5f5"/><circle cx="${x + 12}" cy="-54" r="2" fill="#fc5"/>`).join("")}
      <path d="M40,-78 v-34 M30,-104 l10,-8 l10,8" stroke="#555" stroke-width="3" fill="none"/>`;
    case "court": return `<rect x="-66" y="-60" width="132" height="60" fill="${W}" stroke="${D}"/><path d="M-74,-60 L0,-98 L74,-60z" fill="${c}"/>
      ${[-50, -30, -10, 10, 30, 50].map(x => `<rect x="${x - 4}" y="-56" width="8" height="54" fill="#fff" stroke="${D}"/>`).join("")}<text x="0" y="-68" text-anchor="middle" font-size="18">⚖️</text>`;
    case "barn": return `<path d="M-56,0 v-56 l20,-24 h72 l20,24 v56z" fill="${c}"/><rect x="-46" y="-50" width="92" height="50" fill="${W}" opacity=".25"/>
      <path d="M-20,0 v-34 h40 v34 M-20,-34 l40,34 M20,-34 l-40,34" stroke="#fff" stroke-width="3" fill="none"/><text x="0" y="-60" text-anchor="middle" font-size="18">🧭</text>`;
    case "exam": return `<rect x="-70" y="-74" width="140" height="74" fill="#fff8e6" stroke="#e7cf96"/><path d="M-80,-74 L0,-118 L80,-74z" fill="#d0543f"/>
      ${wins(-56, -60, 5, 2, 24, 24)}<path d="M-14,0 v-26 h28 v26" fill="#8a5a3c"/><text x="0" y="-84" text-anchor="middle" font-size="18">🎓</text>`;
  }
  return "";
}
function smoothPath(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`;
  }
  return d;
}
const EXAM_HALL = { x: 900, y: 170 };
function mastery(uid) {
  const s = unitStat(uid);
  if (!s.ans) return { fill: "#e6e1d6", label: "未練習" };
  if (s.acc >= .8 && s.seen >= Math.min(10, s.tot)) return { fill: "#4caf7a", label: `正確率 ${Math.round(s.acc * 100)}%` };
  return { fill: "#f2b84b", label: `正確率 ${Math.round(s.acc * 100)}%` };
}
function renderMap() {
  const pts = ROUTE.map(id => [U[id].x, U[id].y + 14]).concat([[EXAM_HALL.x, EXAM_HALL.y + 14]]);
  const trees = [[60, 520], [235, 720], [430, 730], [660, 740], [860, 740], [1060, 745], [1250, 720], [1260, 300], [1040, 300], [640, 290], [420, 300], [60, 250], [130, 120], [380, 80], [700, 60], [1100, 90], [1230, 160], [840, 300], [200, 300]];
  let svg = `<defs><filter id="sh" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="4" stdDeviation="4" flood-opacity=".18"/></filter>
    <pattern id="grass" width="40" height="40" patternUnits="userSpaceOnUse"><rect width="40" height="40" fill="#cfe5b4"/><circle cx="8" cy="10" r="1.6" fill="#b8d79a"/><circle cx="28" cy="30" r="1.6" fill="#b8d79a"/></pattern></defs>
    <rect x="20" y="20" width="1260" height="760" rx="60" fill="#e6cfa6"/><rect x="30" y="24" width="1240" height="742" rx="56" fill="url(#grass)"/>
    <path d="M1270,250 C1180,260 1100,250 1040,280 S960,330 900,300 S800,250 760,270" stroke="#9fd0ea" stroke-width="26" fill="none" stroke-linecap="round" opacity=".9"/>
    <ellipse cx="700" cy="270" rx="70" ry="30" fill="#9fd0ea"/>
    <path d="${smoothPath(pts)}" stroke="#f4e6c8" stroke-width="34" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${smoothPath(pts)}" stroke="#e2cfa6" stroke-width="2" stroke-dasharray="10 12" fill="none"/>`;
  svg += trees.map(([x, y]) => `<g transform="translate(${x},${y})"><rect x="-3" y="-6" width="6" height="14" fill="#8a6a4a"/><circle cx="0" cy="-16" r="15" fill="#8cc270"/><circle cx="-6" cy="-20" r="7" fill="#a3d389"/></g>`).join("");
  // 考場
  svg += `<g class="bld" tabindex="0" role="button" aria-label="認證考場：模擬考" data-exam="1" transform="translate(${EXAM_HALL.x},${EXAM_HALL.y})">
    <ellipse cx="0" cy="6" rx="92" ry="18" fill="#f4d7cf"/><g filter="url(#sh)">${bldSVG({ kind: "exam" })}</g>
    <g transform="translate(0,-142)"><rect class="pill" x="-70" y="-16" width="140" height="32" rx="16" fill="#fff" filter="url(#sh)"/><circle cx="-52" cy="0" r="11" fill="#d0543f"/><text x="-52" y="4" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">🎓</text><text x="8" y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#2b2a33">認證考場</text></g></g>`;
  UNITS.forEach(u => {
    const m = mastery(u.id), tall = { tower: 150, spire: 168, office: 138, castle: 124, factory: 136 }[u.kind] || 110;
    svg += `<g class="bld" tabindex="0" role="button" aria-label="第 ${u.id} 站 ${u.name}：${u.sub}，${m.label}" data-id="${u.id}" transform="translate(${u.x},${u.y})">
      <ellipse cx="0" cy="6" rx="84" ry="17" fill="${m.fill}" opacity=".85"/><g filter="url(#sh)">${bldSVG(u)}</g>
      <g transform="translate(0,${-tall - 22})"><rect class="pill" x="-74" y="-16" width="148" height="32" rx="16" fill="#fff" filter="url(#sh)"/>
      <circle cx="-56" cy="0" r="11" fill="${u.color}"/><text x="-56" y="4" text-anchor="middle" fill="#fff" font-size="12" font-weight="800">${u.id}</text>
      <text x="8" y="5" text-anchor="middle" font-size="14" font-weight="700" fill="#2b2a33">${u.name}</text></g>
      <text x="0" y="30" text-anchor="middle" font-size="12" fill="#5d5548">${u.sub.length > 16 ? u.sub.slice(0, 16) + "…" : u.sub}</text></g>`;
  });
  const sv = $("#map"); sv.innerHTML = svg;
  $$(".bld", sv).forEach(g => {
    const go = () => g.dataset.exam ? show("mock") : openPanel(+g.dataset.id);
    g.onclick = go; g.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } };
  });
}

// ---------- 單元面板 ----------
let panelTab = "pts";
function openPanel(id, tab) {
  const u = U[id]; panelTab = tab || panelTab;
  const st = unitStat(id), p = $("#panel");
  const tabs = [["pts", "秒懂"], ["cl", u.annex ? "控制清單" : "條文拆解"], ["an", "比喻卡"], ["tr", "考點陷阱"], ["go", "練習 ✏️"]];
  let body = "";
  if (panelTab === "pts") body = `<div class="hook">💡 ${esc(u.hook)}</div><h4>本站重點</h4><ul>${u.points.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  if (panelTab === "cl") body = u.annex
    ? `<p class="muted">${esc(THEMES[u.annex])}，共 ${CONTROLS.filter(c => c[0].startsWith(u.annex + ".")).length} 項。<span class="new">2022新增</span> 必考！</p>` + CONTROLS.filter(c => c[0].startsWith(u.annex + ".")).map(c => `<div class="ctrl"><span class="no">A.${c[0]}</span><span><b>${esc(c[1])}</b>${c[3] ? '<span class="new">2022新增</span>' : ""}</span><small>${esc(c[2])}｜${esc(c[4])}</small></div>`).join("")
    : u.clauses.map(c => `<div class="cl"><b>${esc(c[0])}</b><br>${esc(c[1])}</div>`).join("");
  if (panelTab === "an") body = `<div class="analogy">🃏 ${esc(u.analogy)}</div>`;
  if (panelTab === "tr") body = u.traps.map(t => `<div class="trap">${esc(t)}</div>`).join("");
  if (panelTab === "go") {
    const pool = QS.filter(q => q.u === id), wrong = pool.filter(q => isWrongBook(q.id)).length;
    body = `<p>本單元題庫 <b>${pool.length}</b> 題，已練過 <b>${st.seen}</b> 題，正確率 <b>${st.acc == null ? "—" : Math.round(st.acc * 100) + "%"}</b>，錯題本中 <b>${wrong}</b> 題。</p>
      <div class="row"><button class="btn" id="pu10">練 10 題</button><button class="btn ghost" id="punew">只練沒做過的</button>${wrong ? `<button class="btn warn" id="puw">複習本單元錯題</button>` : ""}</div>`;
  }
  p.innerHTML = `<div class="ph" style="background:${u.color}"><small>第 ${u.id} 站｜${esc(u.sub)}</small><h2>${u.icon} ${esc(u.name)}</h2><button class="x" aria-label="關閉">✕</button></div>
    <div class="ptabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === panelTab ? "on" : ""}">${n}</button>`).join("")}</div>
    <div class="pbody">${body}<div class="row" style="justify-content:space-between;margin-top:18px">
    <button class="btn ghost" ${id === 1 ? "disabled" : ""} data-nav="${id - 1}">← 上一站</button><span class="muted">${id} / ${UNITS.length}</span><button class="btn ghost" ${id === UNITS.length ? "disabled" : ""} data-nav="${id + 1}">下一站 →</button></div></div>`;
  p.hidden = false;
  $(".x", p).onclick = () => p.hidden = true;
  $$(".ptabs button", p).forEach(b => b.onclick = () => openPanel(id, b.dataset.t));
  $$("[data-nav]", p).forEach(b => b.onclick = () => openPanel(+b.dataset.nav));
  if (panelTab === "go") {
    const pool = QS.filter(q => q.u === id);
    const hand = shuffle(pool.filter(q => !q.gen)), gen = shuffle(pool.filter(q => q.gen));
    $("#pu10").onclick = () => startQuiz({ title: `第 ${id} 站｜${u.name}`, ids: hand.concat(gen).slice(0, 10).map(q => q.id), mode: "practice" });
    $("#punew").onclick = () => { const n = pool.filter(q => !S.stats[q.id]); if (!n.length) return alert("本單元題目都做過了！"); startQuiz({ title: `第 ${id} 站｜新題`, ids: shuffle(n).slice(0, 10).map(q => q.id), mode: "practice" }); };
    const w = $("#puw"); if (w) w.onclick = () => startQuiz({ title: `第 ${id} 站｜錯題複習`, ids: shuffle(pool.filter(q => isWrongBook(q.id))).slice(0, 20).map(q => q.id), mode: "practice" });
  }
  p.scrollTop = 0;
}

// ---------- 每日 20 題 ----------
function buildDaily(date) {
  const rnd = seeded("daily" + date);
  const pool = QS.filter(q => inTrack(q));
  const picked = new Set(), add = q => { if (picked.size < DAILY_N && !picked.has(q.id)) picked.add(q.id); };
  // 1) 到期錯題 / 待複習（最多 8）
  shuffle(pool.filter(q => { const s = S.stats[q.id]; return s && s.due <= date && s.box < 5; }), rnd)
    .sort((a, b) => S.stats[a.id].box - S.stats[b.id].box).slice(0, 8).forEach(add);
  // 2) 新題：依單元輪流挑，優先人工題
  const fresh = shuffle(pool.filter(q => !S.stats[q.id] && !q.gen), rnd);
  const byU = {}; fresh.forEach(q => (byU[q.u] ||= []).push(q));
  const order = shuffle(Object.keys(byU), rnd);
  let guard = 0;
  while (picked.size < DAILY_N - 4 && guard++ < 200) { let any = false; for (const k of order) { const q = byU[k].shift(); if (q) { add(q); any = true; } if (picked.size >= DAILY_N - 4) break; } if (!any) break; }
  // 3) 附錄 A 記憶題 4 題
  shuffle(pool.filter(q => q.gen && !S.stats[q.id]), rnd).slice(0, 4).forEach(add);
  // 4) 補滿：正確率低的舊題 → 任意
  pool.filter(q => S.stats[q.id]).sort((a, b) => (S.stats[a.id].c / S.stats[a.id].s) - (S.stats[b.id].c / S.stats[b.id].s)).forEach(add);
  shuffle(pool, rnd).forEach(add);
  const ids = shuffle([...picked], rnd);
  return { ids, orders: ids.map(id => shuffle([0, 1, 2, 3], rnd)), answers: {}, done: false };
}
function renderDaily() {
  const d = today(), rec = S.daily[d];
  const streak = calcStreak();
  const doneCount = rec ? Object.keys(rec.answers).length : 0;
  const due = QS.filter(q => { const s = S.stats[q.id]; return s && s.due <= d && s.box < 5; }).length;
  $("#view-daily").innerHTML = `<div class="card"><h2>📅 今日任務 ${d}</h2>
    <p class="muted">每天 ${DAILY_N} 題：到期的錯題優先複習（間隔重複），再從每個單元挑新題，加上 4 題附錄 A 記憶題。題組由日期決定，中途離開也能續做。</p>
    <div class="grid">
      <div class="tile"><div class="muted">今日進度</div><div class="big">${doneCount} / ${DAILY_N}</div>${rec && rec.done ? `<div class="pass">✅ 完成！得分 ${rec.score}/${DAILY_N}</div>` : ""}</div>
      <div class="tile"><div class="muted">連續打卡</div><div class="big">🔥 ${streak} 天</div></div>
      <div class="tile"><div class="muted">今日到期待複習</div><div class="big">${due}</div></div>
      <div class="tile"><div class="muted">出題範圍</div><div style="font-weight:700;margin-top:6px">${TRACKS[S.track]}</div><small class="muted">可在「進度」頁切換</small></div>
    </div>
    <div class="row" style="margin-top:16px"><button class="btn" id="dgo">${!rec ? "開始今日 20 題" : rec.done ? "查看今日解析" : "繼續作答"}</button>
    ${rec && rec.done ? `<button class="btn ghost" id="dmore">再來 20 題（加練）</button>` : ""}</div></div>
    <div class="card"><h3>🗓 備考日曆</h3><p class="muted">深綠＝完成每日 20 題、淺綠＝有作答、紅＝考試日</p><div class="heat">${heatmap()}</div></div>`;
  $("#dgo").onclick = () => {
    if (!S.daily[d]) { S.daily[d] = buildDaily(d); save(); }
    const r = S.daily[d];
    startQuiz({ title: `每日 20 題｜${d}`, ids: r.ids, orders: r.orders, mode: "practice", daily: d, answers: r.answers, review: r.done });
  };
  const m = $("#dmore");
  if (m) m.onclick = () => { const b = buildDaily(d + "-extra-" + Date.now()); startQuiz({ title: "加練 20 題", ids: b.ids, orders: b.orders, mode: "practice" }); };
}
function calcStreak() {
  let n = 0, d = today();
  if (!(S.daily[d] && S.daily[d].done)) d = addDays(d, -1);
  while (S.daily[d] && S.daily[d].done) { n++; d = addDays(d, -1); }
  return n;
}
function heatmap() {
  const start = [S.started, ...Object.keys(S.daily)].sort()[0] || today();
  const end = S.examDate > today() ? S.examDate : addDays(today(), 14);
  let out = "", d = start, guard = 0;
  while (d <= end && guard++ < 400) {
    const r = S.daily[d], cls = d === S.examDate ? "exam" : r && r.done ? "d2" : r && Object.keys(r.answers).length ? "d1" : "";
    out += `<div class="${cls} ${d === today() ? "today" : ""}" title="${d}${r && r.done ? " ✔ " + r.score + "/20" : ""}">${+d.slice(8)}</div>`;
    d = addDays(d, 1);
  }
  return out;
}

// ---------- 模擬考 ----------
const MOCKS = [
  { k: "quick", name: "⚡ 快速小考", n: 20, min: 30, desc: "20 題／30 分鐘，綜合範圍，適合通勤。", units: null, tr: "all" },
  { k: "F", name: "🌱 Foundation 模擬", n: 40, min: 60, desc: "40 題／60 分鐘。條款 4～10 與附錄 A 概念。", units: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], tr: "F" },
  { k: "IA", name: "🔍 內部稽核員模擬", n: 50, min: 90, desc: "50 題／90 分鐘。條款要求＋稽核實務。", units: [1, 2, 3, 4, 5, 6, 7, 8, 13], tr: "IA", boost: { 13: 3 } },
  { k: "LI", name: "🧭 Lead Implementer 模擬", n: 80, min: 180, desc: "80 題／180 分鐘。重點在風險評鑑、SoA、導入專案。", units: null, tr: "LI", boost: { 4: 2.5, 14: 3, 7: 1.5 } },
  { k: "LA", name: "⚖️ Lead Auditor 模擬", n: 80, min: 180, desc: "80 題／180 分鐘。重點在稽核原則、驗證流程、不符合判定。", units: null, tr: "LA", boost: { 13: 4, 7: 1.5, 8: 1.5 } }
];
function buildMock(m) {
  let pool = QS.filter(q => inTrack(q, m.tr) && (!m.units || m.units.includes(q.u)));
  const hand = pool.filter(q => !q.gen), gen = pool.filter(q => q.gen);
  const nGen = Math.round(m.n * .15), nHand = m.n - nGen;
  // 依權重抽人工題
  const weighted = shuffle(hand).map(q => ({ q, w: Math.random() ** (1 / ((m.boost && m.boost[q.u]) || 1)) })).sort((a, b) => b.w - a.w).map(x => x.q);
  const ids = weighted.slice(0, nHand).concat(shuffle(gen).slice(0, m.n - Math.min(nHand, weighted.length))).map(q => q.id);
  return shuffle(ids);
}
function renderMock() {
  const hist = S.mocks.slice(-8).reverse();
  $("#view-mock").innerHTML = `<div class="card"><h2>⏱ 認證考場</h2>
    <p class="muted">模擬正式考試：限時、作答中不顯示對錯、交卷後看分數與解析。及格門檻以 <b>70%</b> 計（PECB Lead 級與多數驗證機構常見標準；實際規定以你的考試機構為準）。</p>
    <div class="grid">${MOCKS.map(m => `<div class="tile mockopt" data-k="${m.k}" tabindex="0" role="button"><b>${m.name}</b><p class="muted" style="margin:6px 0 0">${m.desc}</p></div>`).join("")}</div></div>
    <div class="card"><h3>📜 最近成績</h3>${hist.length ? `<table class="u"><tr><th>日期</th><th>類型</th><th>分數</th><th>結果</th></tr>${hist.map(h => `<tr><td>${h.date}</td><td>${esc(h.name)}</td><td>${h.score}/${h.total}（${Math.round(h.score / h.total * 100)}%）</td><td class="${h.pass ? "pass" : "fail"}">${h.pass ? "通過" : "未通過"}</td></tr>`).join("")}</table>` : '<p class="muted">還沒有模擬考紀錄。建議考前兩週每週至少一次完整模擬。</p>'}</div>`;
  $$(".mockopt").forEach(el => {
    const go = () => { const m = MOCKS.find(x => x.k === el.dataset.k); if (!confirm(`開始「${m.name}」？\n${m.n} 題，限時 ${m.min} 分鐘。`)) return; startQuiz({ title: m.name, ids: buildMock(m), mode: "exam", limit: m.min * 60, mock: m }); };
    el.onclick = go; el.onkeydown = e => { if (e.key === "Enter") go(); };
  });
}

// ---------- 錯題本 ----------
let reviewFilter = 0;
function renderReview() {
  const list = QS.filter(q => isWrongBook(q.id)).sort((a, b) => (S.stats[b.id].wrongAt || "").localeCompare(S.stats[a.id].wrongAt || ""));
  const shown = reviewFilter ? list.filter(q => q.u === reviewFilter) : list;
  const units = [...new Set(list.map(q => q.u))].sort((a, b) => a - b);
  $("#view-review").innerHTML = `<div class="card"><h2>📕 錯題本（${list.length}）</h2>
    <p class="muted">答錯的題目會自動收進來；之後連續答對 3 次（間隔 1→2→4 天）就會「畢業」離開錯題本。</p>
    <div class="filter"><button data-f="0" class="${!reviewFilter ? "on" : ""}">全部</button>${units.map(u => `<button data-f="${u}" class="${reviewFilter === u ? "on" : ""}">${u}. ${U[u].name}（${list.filter(q => q.u === u).length}）</button>`).join("")}</div>
    <div class="row"><button class="btn warn" id="rgo" ${shown.length ? "" : "disabled"}>練習這些錯題（最多 20 題）</button></div></div>
    ${shown.map(q => `<div class="card"><span class="qtag" style="background:${U[q.u].color}">${q.u}. ${U[q.u].name}</span><small class="muted">錯 ${S.stats[q.id].w} 次｜對 ${S.stats[q.id].c} 次</small>
      <div class="qtext" style="font-size:16px">${esc(q.q)}</div><div class="exp"><b>✅ ${esc(q.o[0])}</b><br>${esc(q.e)}<div class="ref">📖 ${esc(q.ref)}</div></div></div>`).join("") || '<div class="card muted">目前沒有錯題 🎉</div>'}`;
  $$("[data-f]").forEach(b => b.onclick = () => { reviewFilter = +b.dataset.f; renderReview(); });
  $("#rgo").onclick = () => startQuiz({ title: "錯題複習", ids: shuffle(shown).slice(0, 20).map(q => q.id), mode: "practice" });
}

// ---------- 附錄 A ----------
let annexF = "all";
function renderAnnex() {
  const f = annexF, list = CONTROLS.filter(c => f === "all" || (f === "new" ? c[3] : c[0].startsWith(f + ".")));
  $("#view-annex").innerHTML = `<div class="card"><h2>📋 附錄 A 控制措施總表（93 項）</h2>
    <p class="muted">2022 版四大主題：組織 37／人員 8／實體 14／技術 34；新增 11 項。用搜尋框也能查控制名稱。</p>
    <div class="filter">${[["all", "全部 93"], ["5", "A.5 組織 37"], ["6", "A.6 人員 8"], ["7", "A.7 實體 14"], ["8", "A.8 技術 34"], ["new", "2022 新增 11"]].map(([k, n]) => `<button data-a="${k}" class="${f === k ? "on" : ""}">${n}</button>`).join("")}</div>
    ${list.map(c => `<div class="ctrl"><span class="no">A.${c[0]}</span><span><b>${esc(c[1])}</b>${c[3] ? '<span class="new">2022新增</span>' : ""}</span><small>${esc(c[2])}｜${esc(c[4])}</small></div>`).join("")}</div>`;
  $$("[data-a]").forEach(b => b.onclick = () => { annexF = b.dataset.a; renderAnnex(); });
}

// ---------- 進度 ----------
function renderStats() {
  const seen = Object.keys(S.stats).filter(id => QI[id]).length;
  let ans = 0, cor = 0; Object.values(S.stats).forEach(s => { ans += s.s; cor += s.c; });
  const days = Object.values(S.daily).filter(r => r.done).length;
  const left = daysBetween(today(), S.examDate);
  const remainNew = QS.filter(q => !S.stats[q.id] && inTrack(q)).length;
  $("#view-stats").innerHTML = `<div class="card"><h2>📈 學習進度</h2>
    <div class="grid">
      <div class="tile"><div class="muted">已練題數</div><div class="big">${seen} / ${QS.length}</div></div>
      <div class="tile"><div class="muted">總正確率</div><div class="big">${ans ? Math.round(cor / ans * 100) + "%" : "—"}</div></div>
      <div class="tile"><div class="muted">完成每日任務</div><div class="big">${days} 天</div></div>
      <div class="tile"><div class="muted">錯題本</div><div class="big">${QS.filter(q => isWrongBook(q.id)).length}</div></div>
    </div>
    ${left > 0 ? `<p>距考試 <b>${left}</b> 天，目前範圍內還有 <b>${remainNew}</b> 題沒做過；每天 20 題約 <b>${Math.ceil(remainNew / 16)}</b> 天可全部做過一輪（每天約 16 題新題＋4 題複習）。</p>` : ""}
    </div>
    <div class="card"><h3>各單元掌握度</h3><table class="u"><tr><th>單元</th><th>已練/題數</th><th>正確率</th><th style="width:30%"></th></tr>
    ${UNITS.map(u => { const s = unitStat(u.id), a = s.acc == null ? 0 : s.acc; return `<tr><td><a href="#" data-u="${u.id}">${u.id}. ${u.name}</a> <small class="muted">${esc(u.sub)}</small></td><td>${s.seen}/${s.tot}</td><td>${s.acc == null ? "—" : Math.round(a * 100) + "%"}</td><td><div class="meter"><i style="width:${s.seen / s.tot * 100}%;background:${a >= .8 ? "#4caf7a" : a >= .6 ? "#f2b84b" : "#d0543f"}"></i></div></td></tr>`; }).join("")}</table></div>
    <div class="card"><h3>⚙️ 設定</h3>
      <p><label>出題範圍（影響每日題目）：<select id="trk">${Object.entries(TRACKS).map(([k, v]) => `<option value="${k}" ${S.track === k ? "selected" : ""}>${v}</option>`).join("")}</select></label></p>
      <p class="muted">「全部」會混合所有題目；選 Foundation 會排除稽核與導入專門題。</p>
      <p>進度存在這台裝置的瀏覽器中。換手機/電腦時可匯出再匯入：</p>
      <div class="row"><button class="btn ghost" id="exp">⬇️ 匯出進度</button><label class="btn ghost">⬆️ 匯入進度<input type="file" id="imp" accept=".json" hidden></label><button class="btn ghost" id="rst" style="color:#d0543f">重設全部進度</button></div></div>`;
  $("#trk").onchange = e => { S.track = e.target.value; save(); };
  $$("[data-u]").forEach(a => a.onclick = e => { e.preventDefault(); show("map"); openPanel(+a.dataset.u, "pts"); });
  $("#exp").onclick = () => { const b = new Blob([JSON.stringify(S)], { type: "application/json" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `isms27001-progress-${today()}.json`; a.click(); };
  $("#imp").onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { const d = JSON.parse(t); if (!d.stats) throw 0; S = Object.assign(load(), d); save(); renderStats(); renderCountdown(); alert("匯入完成！"); } catch (_) { alert("檔案格式不正確"); } }); };
  $("#rst").onclick = () => { if (confirm("確定要清除所有作答紀錄？此動作無法復原。")) { localStorage.removeItem(KEY); S = load(); save(); renderStats(); } };
}

// ---------- 作答引擎 ----------
function startQuiz(o) {
  if (!o.ids.length) return alert("沒有可練習的題目");
  quiz = { ...o, cur: 0, orders: o.orders || o.ids.map(() => shuffle([0, 1, 2, 3])), answers: o.answers || {}, flags: {}, start: Date.now(), finished: !!o.review };
  if (o.mode === "practice" && !o.review) { const f = o.ids.findIndex((_, i) => quiz.answers[i] == null); quiz.cur = f < 0 ? 0 : f; }
  $("#panel").hidden = true;
  $$(".view").forEach(v => v.classList.toggle("active", v.id === "view-quiz"));
  $$(".tabs button").forEach(b => b.classList.remove("active"));
  clearInterval(timerId);
  if (o.mode === "exam") timerId = setInterval(tick, 1000);
  renderQuiz();
}
function tick() {
  const left = quiz.limit - Math.floor((Date.now() - quiz.start) / 1000), el = $("#tmr");
  if (left <= 0) { clearInterval(timerId); alert("時間到！自動交卷。"); finishExam(); return; }
  if (el) { el.textContent = `⏱ ${Math.floor(left / 60)}:${pad(left % 60)}`; el.classList.toggle("low", left < 300); }
}
function renderQuiz() {
  const z = quiz, i = z.cur, q = QI[z.ids[i]], ord = z.orders[i], a = z.answers[i];
  const exam = z.mode === "exam" && !z.finished, reveal = !exam && a != null;
  const answered = Object.keys(z.answers).length;
  let opts = ord.map((oi, k) => {
    let cls = "opt";
    if (reveal) { if (oi === 0) cls += " right"; else if (oi === a) cls += " wrong"; }
    else if (a === oi) cls += " sel";
    return `<button class="${cls}" data-o="${oi}" ${reveal ? "disabled" : ""}><span class="k">${"ABCD"[k]}</span>${esc(q.o[oi])}</button>`;
  }).join("");
  const exp = reveal ? `<div class="exp">${a === 0 ? "<b class='pass'>✅ 答對了！</b>" : `<b class="fail">❌ 答錯了</b>，正確答案：<b>${"ABCD"[ord.indexOf(0)]}. ${esc(q.o[0])}</b>`}<br>${esc(q.e)}<div class="ref">📖 出處：${esc(q.ref)}</div></div>` : "";
  const last = i === z.ids.length - 1;
  $("#view-quiz").innerHTML = `<div class="card">
    <div class="qhead"><b>${esc(z.title)}</b><span class="row">${z.mode === "exam" && !z.finished ? `<span class="timer" id="tmr">⏱</span>` : ""}<span class="muted">第 ${i + 1} / ${z.ids.length} 題</span><button class="btn ghost" id="qx">離開</button></span></div>
    <div class="bar"><i style="width:${answered / z.ids.length * 100}%"></i></div>
    <span class="qtag" style="background:${U[q.u].color}">${q.u}. ${U[q.u].name}</span>${q.tr ? `<span class="qtag" style="background:#555">${{ LA: "稽核", LI: "導入", IA: "內稽" }[q.tr]}</span>` : ""}${q.gen ? `<span class="qtag" style="background:#999">附錄A記憶</span>` : ""}
    <div class="qtext">${esc(q.q)}</div>${opts}${exp}
    <div class="row" style="justify-content:space-between;margin-top:16px">
      <button class="btn ghost" id="qp" ${i === 0 ? "disabled" : ""}>← 上一題</button>
      ${exam ? `<button class="btn ghost" id="qf">${z.flags[i] ? "🚩 取消標記" : "🚩 標記"}</button>` : ""}
      ${last ? (exam ? `<button class="btn ok" id="qs">交卷</button>` : `<button class="btn ok" id="qd" ${reveal || z.finished ? "" : "disabled"}>完成</button>`) : `<button class="btn" id="qn">下一題 →</button>`}
    </div>
    ${z.mode === "exam" || z.finished ? `<div class="navdots">${z.ids.map((_, k) => `<button data-j="${k}" class="${z.answers[k] != null ? "done" : ""} ${k === i ? "cur" : ""} ${z.flags[k] ? "flag" : ""}">${k + 1}</button>`).join("")}</div>${exam ? `<p class="muted" style="font-size:13px">已作答 ${answered} 題，未作答 ${z.ids.length - answered} 題。🚩＝標記待檢查</p>` : ""}` : ""}
  </div>`;
  if (exam) tick();
  $$(".opt").forEach(b => b.onclick = () => choose(+b.dataset.o));
  $("#qx").onclick = () => { if (z.mode === "exam" && !z.finished && !confirm("模擬考進行中，離開將放棄本次作答，確定？")) return; clearInterval(timerId); const back = z.daily ? "daily" : z.mock ? "mock" : "map"; quiz = null; show(back); };
  const nav = d => { z.cur += d; renderQuiz(); window.scrollTo(0, 0); };
  if ($("#qp")) $("#qp").onclick = () => nav(-1);
  if ($("#qn")) $("#qn").onclick = () => nav(1);
  if ($("#qf")) $("#qf").onclick = () => { z.flags[i] = !z.flags[i]; renderQuiz(); };
  if ($("#qs")) $("#qs").onclick = () => { const un = z.ids.length - answered; if (confirm(un ? `還有 ${un} 題未作答，確定交卷？` : "確定交卷？")) finishExam(); };
  if ($("#qd")) $("#qd").onclick = finishPractice;
  $$("[data-j]").forEach(b => b.onclick = () => { z.cur = +b.dataset.j; renderQuiz(); });
}
function choose(oi) {
  const z = quiz, i = z.cur;
  if (z.finished) return;
  if (z.mode === "exam") { z.answers[i] = oi; renderQuiz(); return; }
  if (z.answers[i] != null) return;
  z.answers[i] = oi;
  record(z.ids[i], oi === 0);
  if (z.daily) { const r = S.daily[z.daily]; r.answers = z.answers; if (Object.keys(r.answers).length === r.ids.length) { r.done = true; r.score = Object.values(r.answers).filter(x => x === 0).length; } save(); renderCountdown(); }
  renderQuiz();
}
function finishPractice() {
  const z = quiz, n = z.ids.length, c = Object.values(z.answers).filter(x => x === 0).length;
  z.finished = true;
  showResult(`${c} / ${n}`, c / n >= .7, z, null);
}
function finishExam() {
  clearInterval(timerId);
  const z = quiz; z.finished = true;
  z.ids.forEach((id, i) => record(id, z.answers[i] === 0));
  const c = z.ids.filter((_, i) => z.answers[i] === 0).length, n = z.ids.length, pass = c / n >= .7;
  const used = Math.round((Date.now() - z.start) / 60000);
  S.mocks.push({ date: today(), name: z.title, score: c, total: n, pass, min: used }); save();
  showResult(`${c} / ${n}`, pass, z, used);
}
function showResult(score, pass, z, used) {
  const byU = {};
  z.ids.forEach((id, i) => { const u = QI[id].u; byU[u] ||= [0, 0]; byU[u][1]++; if (z.answers[i] === 0) byU[u][0]++; });
  const [sc, st] = score.split("/").map(Number), pct = Math.round(sc / st * 100);
  $("#view-quiz").innerHTML = `<div class="card" style="text-align:center"><h2>${esc(z.title)}｜結果</h2>
    <div class="result-big ${pass ? "pass" : "fail"}">${pct}%</div><p>${score} 題答對${used != null ? `｜用時 ${used} 分鐘` : ""}</p>
    <p class="${pass ? "pass" : "fail"}"><b>${pass ? "🎉 達到 70% 及格線！" : "💪 還沒到 70%，看完解析把錯題補起來"}</b></p>
    <div class="row" style="justify-content:center"><button class="btn" id="rv">逐題看解析</button><button class="btn ghost" id="rb">回到${z.daily ? "今日任務" : z.mock ? "考場" : "地圖"}</button></div></div>
    <div class="card"><h3>各單元表現</h3><table class="u">${Object.entries(byU).sort((a, b) => a[0] - b[0]).map(([u, [c, n]]) => `<tr><td>${u}. ${U[u].name}</td><td>${c}/${n}</td><td style="width:40%"><div class="meter"><i style="width:${c / n * 100}%;background:${c / n >= .8 ? "#4caf7a" : c / n >= .6 ? "#f2b84b" : "#d0543f"}"></i></div></td></tr>`).join("")}</table>
    <p class="muted">答錯的題目已自動加入錯題本。</p></div>`;
  $("#rv").onclick = () => { z.cur = 0; renderQuiz(); };
  $("#rb").onclick = () => { const v = z.daily ? "daily" : z.mock ? "mock" : "map"; quiz = null; show(v); };
}

// ---------- 鍵盤 ----------
document.addEventListener("keydown", e => {
  if (!quiz || !$("#view-quiz").classList.contains("active") || e.target.tagName === "INPUT") return;
  const k = e.key.toUpperCase(), idx = "ABCD1234".indexOf(k);
  if (idx >= 0 && $$(".opt")[idx % 4] && !$$(".opt")[idx % 4].disabled) $$(".opt")[idx % 4].click();
  else if (e.key === "ArrowRight" && $("#qn")) $("#qn").click();
  else if (e.key === "ArrowLeft" && $("#qp") && !$("#qp").disabled) $("#qp").click();
});

// ---------- 啟動 ----------
renderCountdown();
const start = location.hash.slice(1);
show(["map", "daily", "mock", "review", "annex", "stats"].includes(start) ? start : "map");
if (!localStorage.getItem(KEY + "_seen")) {
  localStorage.setItem(KEY + "_seen", "1");
  modal(`<h3>🛡️ 歡迎來到 ISMS 資安小鎮</h3>
    <p>14 棟建築＝14 個單元，沿著道路 1→14 依 PDCA 順序學習：條款 4～10 → 附錄 A 四大主題 → 稽核實務 → 導入專案，終點是<b>認證考場</b>（模擬考）。</p>
    <p>每天到「📅 每日 20 題」打卡；答錯的題目會依間隔重複排程回來考你，直到你真的記住。</p>
    <p class="muted">先設定你的考試日期吧：</p><input type="date" id="ed0" value="${S.examDate}">
    <div class="row" style="margin-top:14px"><button class="btn" id="ok0">開始備考</button></div>`,
    () => $("#ok0").onclick = () => { S.examDate = $("#ed0").value || S.examDate; save(); renderCountdown(); closeModal(); });
}
})();
