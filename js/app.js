const API = "api";

const MAX_SCORES = {
  logical: 25, comp_thinking: 20, mathematics: 15,
  interest: 15, persistence: 15, readiness: 10,
};

const FIELD_LABELS_I18N = {
  logical: { en: "Logical Thinking", zh: "逻辑思维" },
  comp_thinking: { en: "Computational Thinking", zh: "计算思维" },
  mathematics: { en: "Mathematical Aptitude", zh: "数学能力" },
  interest: { en: "Computing Interest", zh: "计算机兴趣" },
  persistence: { en: "Problem-solving Persistence", zh: "解题毅力" },
  readiness: { en: "Learning Readiness", zh: "学习准备度" },
};

const ROLE_LABELS = {
  admin: { en: "Admin", zh: "管理员" },
  leader: { en: "Programme Leader", zh: "课程主任" },
  counsellor: { en: "Counsellor", zh: "招生辅导员" },
  lecturer: { en: "Lecturer", zh: "讲师" },
};

function fieldLabel(k) {
  const item = FIELD_LABELS_I18N[k];
  return item ? t(item.en, item.zh) : k;
}

function roleLabel(role) {
  const item = ROLE_LABELS[role];
  return item ? t(item.en, item.zh) : role;
}

let currentUser = null;
let RUBRIC = null; // from api/rubric.php: {dim: {max, levels: [{level, en, zh, min, max, descriptor_en, descriptor_zh}]}}

// UI convenience only: the API enforces the same role rules
function can(...roles) {
  return !!currentUser && roles.includes(currentUser.role);
}

// Top-level Tab Switching (Option 3 Suitability vs Enrolled Competency vs Staff Accounts)
document.querySelectorAll(".tab-btn[data-tab]").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => { p.style.display = "none"; p.classList.remove("active"); });
    btn.classList.add("active");
    const target = document.getElementById(btn.dataset.tab);
    if (target) {
      target.style.display = "block";
      target.classList.add("active");
    }
    document.getElementById("headerStatsSuitability").style.display = btn.dataset.tab === "suitabilityTab" ? "flex" : "none";
    document.getElementById("headerStatsCompetency").style.display = btn.dataset.tab === "competencyTab" ? "flex" : "none";
  });
});

let radarChart = null;
let progressionChart = null;

function esc(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function goToLogin() {
  location.replace("login.html");
}

async function apiGet(url) {
  const res = await fetch(url);
  if (res.status === 401) { goToLogin(); throw new Error("Not logged in"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `GET ${url} → ${res.status}`);
  return data;
}

async function apiSend(url, method, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (res.status === 401) { goToLogin(); throw new Error("Not logged in"); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${method} ${url} → ${res.status}`);
  return data;
}

function badgeHTML(grade) {
  if (!grade) return "—";
  const cls = String(grade).replace(/[^a-zA-Z0-9]/g, '');
  return `<span class="badge ${cls}">${esc(splitBi(grade))}</span>`;
}

// ---------- Evidence-based rubric fields (shared with suitability.js) ----------
function rubricLevel(k, level) {
  return RUBRIC[k].levels.find(l => String(l.level) === String(level)) || null;
}

function levelForScore(k, v) {
  if (Number.isNaN(v)) return null;
  return RUBRIC[k].levels.find(l => v >= l.min && v <= l.max) || null;
}

function applyRubricLevel(prefix, k) {
  const lvl = rubricLevel(k, document.getElementById(`${prefix}_lvl_${k}`).value);
  const inp = document.getElementById(`${prefix}_${k}`);
  inp.min = lvl ? lvl.min : 0;
  inp.max = lvl ? lvl.max : RUBRIC[k].max;
  document.getElementById(`${prefix}_desc_${k}`).textContent = lvl ? t(lvl.descriptor_en, lvl.descriptor_zh) : "";
}

function buildRubricFields(containerId, prefix, force = false) {
  const wrap = document.getElementById(containerId);
  if (!wrap || !RUBRIC || (!force && wrap.hasChildNodes())) return;
  wrap.innerHTML = Object.entries(RUBRIC).map(([k, dim]) => `
    <div class="rubric-row">
      <strong>${esc(fieldLabel(k))} <small>(0–${dim.max})</small></strong>
      <div class="rubric-inputs">
        <select id="${prefix}_lvl_${k}" required aria-label="${esc(fieldLabel(k))}: ${esc(t("rubric level", "评分等级"))}">
          <option value="">${esc(t("— Rubric level —", "— 选择评分等级 —"))}</option>
          ${dim.levels.map(l => `<option value="${l.level}">${l.level} · ${esc(t(l.en, l.zh))} (${l.min}–${l.max})</option>`).join("")}
        </select>
        <input type="number" id="${prefix}_${k}" min="0" max="${dim.max}" step="0.25" required aria-label="${esc(fieldLabel(k))}: ${esc(t("score", "分数"))}">
      </div>
      <div class="rubric-desc" id="${prefix}_desc_${k}"></div>
      <textarea id="${prefix}_ev_${k}" rows="2" minlength="10" maxlength="1000" required
        aria-label="${esc(fieldLabel(k))}: ${esc(t("evidence", "评分依据"))}"
        placeholder="${esc(t("Evidence: what did you observe, or which work shows this level? (min 10 characters)", "评分依据：观察到的表现或作品（至少 10 字）"))}"></textarea>
      <details>
        <summary>${esc(t("Full rubric", "完整评分标准"))}</summary>
        <ul>${dim.levels.map(l => `<li><strong>${esc(t(l.en, l.zh))} (${l.min}–${l.max}):</strong> ${esc(t(l.descriptor_en, l.descriptor_zh))}</li>`).join("")}</ul>
      </details>
    </div>
  `).join("");

  Object.keys(RUBRIC).forEach(k => {
    const sel = document.getElementById(`${prefix}_lvl_${k}`);
    const inp = document.getElementById(`${prefix}_${k}`);
    sel.addEventListener("change", () => applyRubricLevel(prefix, k));
    // Typing a score picks the level it belongs to, so level and score never disagree
    inp.addEventListener("input", () => {
      const lvl = levelForScore(k, inp.value === "" ? NaN : Number(inp.value));
      if (lvl && String(lvl.level) !== sel.value) {
        sel.value = lvl.level;
        applyRubricLevel(prefix, k);
      }
    });
  });
}

function setRubricScore(prefix, k, value) {
  const inp = document.getElementById(`${prefix}_${k}`);
  if (!inp) return;
  inp.value = value;
  inp.dispatchEvent(new Event("input"));
}

function collectRubric(prefix) {
  const body = { evidence: {} };
  for (const k of Object.keys(RUBRIC)) {
    body[k] = Number(document.getElementById(`${prefix}_${k}`).value);
    body.evidence[k] = {
      level: Number(document.getElementById(`${prefix}_lvl_${k}`).value),
      note: document.getElementById(`${prefix}_ev_${k}`).value.trim(),
    };
  }
  return body;
}

function evidenceListHTML(evidence) {
  if (!evidence) return `<span class="cn-muted">${esc(t("No rubric evidence (recorded before rubrics)", "无评分依据（启用评分标准前的记录）"))}</span>`;
  return `<ul class="evidence-list">${Object.keys(MAX_SCORES).filter(k => evidence[k]).map(k => {
    const lvl = RUBRIC ? rubricLevel(k, evidence[k].level) : null;
    const lvlName = lvl ? t(lvl.en, lvl.zh) : `L${evidence[k].level}`;
    return `<li><strong>${esc(fieldLabel(k))}</strong> · ${esc(lvlName)}: ${esc(evidence[k].note)}</li>`;
  }).join("")}</ul>`;
}

// ---------- Enrolled students ----------
let allStudents = [];

async function loadStudents() {
  try {
    allStudents = await apiGet(`${API}/students.php`);
    renderStudentsTable();
  } catch (e) { console.error(e); }
}

function renderStudentsTable() {
  const onlyRisk = document.getElementById("filterAtRisk")?.checked;
  const students = onlyRisk ? allStudents.filter(s => s.at_risk) : allStudents;
  const tbody = document.querySelector("#studentTable tbody");
  if (!students || students.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center">${t("No students found.", "暂无学生记录。")}</td></tr>`;
    return;
  }
  const canDelete = can("admin", "leader");
  tbody.innerHTML = students.map(s => `
    <tr data-id="${s.id}" class="student-row" style="cursor:pointer;">
      <td>${esc(s.student_id)}</td>
      <td>${esc(s.name)}</td>
      <td>${esc(s.intake)}</td>
      <td>${s.index_score !== null && s.index_score !== undefined ? s.index_score : "—"}</td>
      <td>${badgeHTML(s.grade)}</td>
      <td>${canDelete ? `<button class="btn-delete" data-id="${s.id}">${t("Delete", "删除")}</button>` : "—"}</td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".student-row").forEach(tr => {
    tr.addEventListener("click", ev => {
      if (ev.target.closest("button")) return;
      showDetail(Number(tr.dataset.id), tr.children[1].textContent);
    });
  });
  tbody.querySelectorAll(".btn-delete").forEach(btn => {
    btn.addEventListener("click", ev => {
      ev.stopPropagation();
      deleteStudent(Number(btn.dataset.id));
    });
  });
}

document.getElementById("filterAtRisk")?.addEventListener("change", renderStudentsTable);

async function loadAnalytics() {
  try {
    const data = await apiGet(`${API}/analytics.php`);
    document.getElementById("totalStudents").textContent = data.total_students ?? 0;
    document.getElementById("totalAssess").textContent   = data.total_assessments ?? 0;
    document.getElementById("riskCount").textContent     = (data.risk_students || []).length;

    const bars = document.getElementById("avgBars");
    bars.innerHTML = `<p class="cn-muted">${esc(t(`Latest assessment of ${data.assessed_students ?? 0} student(s)`, `基于 ${data.assessed_students ?? 0} 名学生的最新评估`))}</p>` +
      Object.entries(data.avg || {}).map(([k, v]) => {
      const pct = Math.max(0, Math.min(100, Number(v) || 0));
      return `
        <div class="avg-bar">
          <div class="avg-label">${esc(fieldLabel(k))}</div>
          <div class="avg-track"><div class="avg-fill" style="width:${pct}%">${pct}%</div></div>
        </div>`;
    }).join("");
  } catch (e) { console.error(e); }
}

document.getElementById("studentForm").addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    student_id: document.getElementById("sid").value.trim(),
    name:       document.getElementById("sname").value.trim(),
    intake:     document.getElementById("intake").value.trim(),
  };
  if (!body.student_id || !body.name || !body.intake) return;
  try {
    await apiSend(`${API}/students.php`, "POST", body);
    e.target.reset();
    await loadStudents();
    await loadAnalytics();
  } catch (e) { alert(t("Failed to add student: ", "新增学生失败: ") + e.message); }
});

async function deleteStudent(id) {
  if (!confirm(t("Delete this student and all their scores?", "确定删除此学生及其所有成绩？"))) return;
  try {
    await apiSend(`${API}/students.php?id=${encodeURIComponent(id)}`, "DELETE");
    document.getElementById("detailSection").style.display = "none";
    document.getElementById("devSection").style.display = "none";
    await loadStudents();
    await loadAnalytics();
  } catch (e) { alert(t("Delete failed: ", "删除失败: ") + e.message); }
}

async function showDetail(studentId, name) {
  const section = document.getElementById("detailSection");
  section.style.display = "block";
  document.getElementById("detailName").textContent = name;
  document.getElementById("scoreStudentId").value = studentId;
  section.scrollIntoView({ behavior: "smooth" });
  buildRubricFields("scoreFields", "score");

  try {
    const history = await apiGet(`${API}/scores.php?student_id=${encodeURIComponent(studentId)}`);
    renderHistory(history);
    renderRadar(history);
    renderProgression(history);
    loadDevelopment(studentId);
  } catch (e) { console.error(e); }
}

function renderHistory(history) {
  const tbody = document.querySelector("#historyTable tbody");
  if (!history || history.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center">${t("No assessment records", "暂无评估记录")}</td></tr>`;
    return;
  }
  tbody.innerHTML = history.map(h => `
    <tr>
      <td>${esc(h.semester)}</td>
      <td><strong>${h.index}</strong></td>
      <td>${badgeHTML(h.grade)}</td>
      <td>${(h.remedial || []).map(esc).join("、") || "—"}</td>
      <td><details><summary>${esc(h.assessor_name || t("View", "查看"))}</summary>${evidenceListHTML(h.evidence)}</details></td>
    </tr>
  `).join("");
}

function renderRadar(history) {
  const labels = Object.keys(MAX_SCORES).map(k => fieldLabel(k));
  const datasets = [];
  const canvas = document.getElementById("radarChart");

  if (!history || history.length === 0) {
    if (radarChart) { radarChart.destroy(); radarChart = null; }
    return;
  }

  const maxByIndex = Object.keys(MAX_SCORES).map(k => MAX_SCORES[k]);
  const processData = (scores) => scores.map((raw, i) => Math.round((Number(raw) / maxByIndex[i]) * 1000) / 10);

  datasets.push({
    label: t("Earliest", "最早评估"),
    data: processData(history[0].scores),
    borderColor: "#f39c12",
    backgroundColor: "rgba(243,156,18,0.2)",
    fill: true,
  });

  if (history.length > 1) {
    datasets.push({
      label: t("Latest", "最新评估"),
      data: processData(history[history.length - 1].scores),
      borderColor: "#3498db",
      backgroundColor: "rgba(52,152,219,0.2)",
      fill: true,
    });
  }

  if (radarChart) { radarChart.destroy(); radarChart = null; }

  radarChart = new Chart(canvas.getContext("2d"), {
    type: "radar",
    data: { labels, datasets },
    options: {
      responsive: true,
      scales: { r: { beginAtZero: true, min: 0, max: 100, ticks: { stepSize: 20 } } },
      plugins: { legend: { position: "bottom" } }
    }
  });
}

function renderProgression(history) {
  const canvas = document.getElementById("progressionChart");
  if (!canvas) return;
  if (!history || history.length === 0) {
    if (progressionChart) { progressionChart.destroy(); progressionChart = null; }
    return;
  }
  if (progressionChart) { progressionChart.destroy(); progressionChart = null; }
  progressionChart = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: history.map(h => h.semester),
      datasets: [{
        label: "Competency Index / 综合指数",
        data: history.map(h => h.index),
        borderColor: "#16a085",
        backgroundColor: "rgba(22,160,133,0.18)",
        fill: true,
        tension: 0.25,
        pointRadius: 5
      }]
    },
    options: {
      responsive: true,
      scales: { y: { beginAtZero: true, min: 0, max: 100 } },
      plugins: { legend: { position: "bottom" } }
    }
  });
}

document.getElementById("scoreForm").addEventListener("submit", async e => {
  e.preventDefault();
  const studentId = Number(document.getElementById("scoreStudentId").value);
  const semester  = document.getElementById("semester").value.trim();
  if (!studentId || !semester) { alert(t("Please enter the semester", "请填写 Semester")); return; }

  try {
    await apiSend(`${API}/scores.php`, "POST", { student_id: studentId, semester, ...collectRubric("score") });
    e.target.reset();
    buildRubricFields("scoreFields", "score", true);
    document.getElementById("scoreStudentId").value = String(studentId);

    const history = await apiGet(`${API}/scores.php?student_id=${encodeURIComponent(studentId)}`);
    renderHistory(history);
    renderRadar(history);
    renderProgression(history);
    loadDevelopment(studentId);
    await loadStudents();
    await loadAnalytics();
    alert(t("Scores saved.", "成绩提交成功！"));
  } catch (e) { alert(t("Failed to save scores: ", "提交成绩失败: ") + e.message); }
});

document.getElementById("btnLogout").addEventListener("click", async () => {
  try { await apiSend(`${API}/login.php`, "DELETE"); } finally { goToLogin(); }
});

function renderUserBox() {
  document.getElementById("userName").textContent = currentUser.full_name;
  const tag = document.getElementById("userRole");
  tag.textContent = roleLabel(currentUser.role);
}

// Log in check first; everything else waits for it
const authReady = (async () => {
  applyI18n();
  currentUser = (await apiGet(`${API}/login.php`)).user;
  RUBRIC = await apiGet(`${API}/rubric.php`);
  renderUserBox();
  document.querySelectorAll("[data-roles]").forEach(el => {
    if (!el.dataset.roles.split(" ").includes(currentUser.role)) el.classList.add("role-hidden");
  });
  document.querySelector(".tab-btn[data-tab]:not(.role-hidden)")?.click();
  return currentUser;
})();

authReady.then(() => {
  if (!can("admin", "leader", "lecturer")) return;
  buildRubricFields("scoreFields", "score");
  loadStudents();
  loadAnalytics();
}).catch(e => console.error(e));

window.addEventListener("dcs:langchange", () => {
  if (!currentUser) return;
  renderUserBox();
  if (!can("admin", "leader", "lecturer")) return;
  buildRubricFields("scoreFields", "score", true);
  loadStudents();
  loadAnalytics();
});
