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

function fieldLabel(k) {
  const item = FIELD_LABELS_I18N[k];
  return item ? t(item.en, item.zh) : k;
}

// Top-level Tab Switching (Option 3 Suitability vs Enrolled Competency)
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach(p => { p.style.display = "none"; p.classList.remove("active"); });
    btn.classList.add("active");
    const target = document.getElementById(btn.dataset.tab);
    if (target) {
      target.style.display = "block";
      target.classList.add("active");
    }
    const isSuitability = btn.dataset.tab === "suitabilityTab";
    document.getElementById("headerStatsSuitability").style.display = isSuitability ? "flex" : "none";
    document.getElementById("headerStatsCompetency").style.display = isSuitability ? "none" : "flex";
  });
});

let radarChart = null;
let progressionChart = null;

function esc(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

async function apiGet(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GET ${url} → ${res.status}`);
  return res.json();
}

async function apiSend(url, method, body) {
  const opts = { method, headers: { "Content-Type": "application/json" } };
  if (body !== undefined) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${method} ${url} → ${res.status}`);
  return data;
}

function badgeHTML(grade) {
  if (!grade) return "—";
  const cls = String(grade).replace(/[^a-zA-Z0-9]/g, '');
  return `<span class="badge ${cls}">${esc(splitBi(grade))}</span>`;
}

function buildScoreFields(force = false) {
  const wrap = document.getElementById("scoreFields");
  if (!wrap || (!force && wrap.hasChildNodes())) return;
  wrap.innerHTML = Object.entries(MAX_SCORES).map(([k, m]) => `
    <label class="score-row">
      <span>${esc(fieldLabel(k))} <small>(0–${m})</small></span>
      <input type="number" min="0" max="${m}" step="0.5" id="score_${k}" name="${k}" required>
    </label>
  `).join("");
}

let allStudents = [];

async function loadStudents() {
  try {
    allStudents = await apiGet(`${API}/students.php`);
    renderStudentsTable();
  } catch (e) { console.error(e); }
}

function renderStudentsTable() {
  const onlyRisk = document.getElementById("filterAtRisk")?.checked;
  const students = onlyRisk
    ? allStudents.filter(s => s.index_score !== null && Number(s.index_score) < 50)
    : allStudents;
  const tbody = document.querySelector("#studentTable tbody");
  if (!students || students.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center">${t("No students found.", "暂无学生记录。")}</td></tr>`;
    return;
  }
  tbody.innerHTML = students.map(s => `
    <tr data-id="${s.id}" class="student-row" style="cursor:pointer;">
      <td>${esc(s.student_id)}</td>
      <td>${esc(s.name)}</td>
      <td>${esc(s.intake)}</td>
      <td>${s.index_score !== null && s.index_score !== undefined ? s.index_score : "—"}</td>
      <td>${badgeHTML(s.grade)}</td>
      <td><button class="btn-delete" data-id="${s.id}">${t("Delete", "删除")}</button></td>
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
    bars.innerHTML = Object.entries(data.avg || {}).map(([k, v]) => {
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
  } catch (e) { alert("新增学生失败: " + e.message); }
});

async function deleteStudent(id) {
  if (!confirm("确定删除此学生及其所有成绩？")) return;
  try {
    await apiSend(`${API}/students.php?id=${encodeURIComponent(id)}`, "DELETE");
    document.getElementById("detailSection").style.display = "none";
    await loadStudents();
    await loadAnalytics();
  } catch (e) { alert("删除失败: " + e.message); }
}

async function showDetail(studentId, name) {
  const section = document.getElementById("detailSection");
  section.style.display = "block";
  document.getElementById("detailName").textContent = name;
  document.getElementById("scoreStudentId").value = studentId;
  section.scrollIntoView({ behavior: "smooth" });
  buildScoreFields();

  try {
    const history = await apiGet(`${API}/scores.php?student_id=${encodeURIComponent(studentId)}`);
    renderHistory(history);
    renderRadar(history);
    renderProgression(history);
  } catch (e) { console.error(e); }
}

function renderHistory(history) {
  const tbody = document.querySelector("#historyTable tbody");
  if (!history || history.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center">暂无评估记录</td></tr>`;
    return;
  }
  tbody.innerHTML = history.map(h => `
    <tr>
      <td>${esc(h.semester)}</td>
      <td><strong>${h.index}</strong></td>
      <td>${badgeHTML(h.grade)}</td>
      <td>${(h.remedial || []).map(esc).join("、") || "—"}</td>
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
    label: "最早评估",
    data: processData(history[0].scores),
    borderColor: "#f39c12",
    backgroundColor: "rgba(243,156,18,0.2)",
    fill: true,
  });

  if (history.length > 1) {
    datasets.push({
      label: "最新评估",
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
  if (!studentId || !semester) { alert("请填写 Semester"); return; }

  const body = { student_id: studentId, semester };
  for (const [k, m] of Object.entries(MAX_SCORES)) {
    const input = document.getElementById(`score_${k}`);
    const v = input && input.value !== "" ? Number(input.value) : 0;
    if (Number.isNaN(v) || v < 0 || v > m) {
      alert(`${fieldLabel(k)} must be between 0–${m}`);
      if (input) input.focus();
      return;
    }
    body[k] = v;
  }

  try {
    await apiSend(`${API}/scores.php`, "POST", body);
    e.target.reset();
    document.getElementById("scoreStudentId").value = String(studentId);
    
    const history = await apiGet(`${API}/scores.php?student_id=${encodeURIComponent(studentId)}`);
    renderHistory(history);
    renderRadar(history);
    renderProgression(history);
    await loadStudents();
    await loadAnalytics();
    alert("成绩提交成功！");
  } catch (e) { alert("提交成绩失败: " + e.message); }
});

applyI18n();
buildScoreFields();
loadStudents();
loadAnalytics();

window.addEventListener("dcs:langchange", () => {
  buildScoreFields(true);
  loadStudents();
  loadAnalytics();
});