let suitabilityRadarChart = null;
let allApplicants = [];
let currentApplicantId = null;

function statusBadge(status) {
  if (status === "Leader Evaluated") return `<span class="badge status-leader">${t("Leader Evaluated", "主任已评估")}</span>`;
  if (status === "Screened") return `<span class="badge status-screened">${t("Screened", "已初筛")}</span>`;
  if (status === "Self-Assessed") return `<span class="badge status-self">${t("Self-Assessed", "已自测")}</span>`;
  return `<span class="badge status-pending">${t("Pending Screening", "待初筛")}</span>`;
}

function buildSuitabilityScoreInputs(containerId, prefix, force = false) {
  const wrap = document.getElementById(containerId);
  if (!wrap || (!force && wrap.hasChildNodes())) return;
  wrap.innerHTML = Object.entries(MAX_SCORES).map(([k, m]) => `
    <label class="score-row">
      <span>${esc(fieldLabel(k))} <small>(0–${m})</small></span>
      <input type="number" min="0" max="${m}" step="0.25" id="${prefix}_${k}" name="${k}" required>
    </label>
  `).join("");
}

// Subtab switching inside Applicant Workspace
document.querySelectorAll(".subtab-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".subtab-btn").forEach(b => b.classList.remove("active"));
    document.querySelectorAll(".subtab-panel").forEach(p => p.classList.remove("active"));
    btn.classList.add("active");
    const panel = document.getElementById(btn.dataset.subtab);
    if (panel) panel.classList.add("active");
  });
});

async function loadApplicants() {
  try {
    allApplicants = await apiGet(`${API}/applicants.php`);
    renderApplicantsTable();
  } catch (e) { console.error(e); }
}

function getFilteredApplicants() {
  const statusFilter = document.getElementById("filterStatus").value;
  const intakeFilter = document.getElementById("filterIntake").value;
  return allApplicants.filter(a => {
    const matchIntake = !intakeFilter || a.intended_intake === intakeFilter;
    if (!matchIntake) return false;
    if (statusFilter === "NEEDS_SUPPORT") {
      return a.readiness_score !== null && Number(a.readiness_score) < 65;
    }
    return !statusFilter || a.screening_status === statusFilter;
  });
}

function renderApplicantsTable() {
  const list = getFilteredApplicants();
  const tbody = document.querySelector("#applicantTable tbody");
  if (!list || list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" style="text-align:center">${t("No applicants found", "暂无申请人记录")}</td></tr>`;
    return;
  }
  tbody.innerHTML = list.map(a => `
    <tr data-id="${a.id}" class="applicant-row">
      <td><strong>${esc(a.applicant_code)}</strong></td>
      <td>${esc(a.name)}</td>
      <td>${esc(a.intended_intake)}</td>
      <td><small>${esc(a.math_background)} · ${esc(a.prior_coding)}</small></td>
      <td>${statusBadge(a.screening_status)}</td>
      <td>${a.readiness_score !== null ? `<strong>${a.readiness_score}</strong>/100` : "—"}</td>
      <td>${badgeHTML(a.category_bi || a.category)}</td>
      <td><small>${(a.remedial || []).map(esc).join(", ") || "—"}</small></td>
      <td><button type="button" class="btn-delete" data-id="${a.id}">${t("Delete", "删除")}</button></td>
    </tr>
  `).join("");

  tbody.querySelectorAll(".applicant-row").forEach(tr => {
    tr.addEventListener("click", ev => {
      if (ev.target.closest("button")) return;
      openApplicantWorkspace(Number(tr.dataset.id));
    });
  });
  tbody.querySelectorAll(".btn-delete").forEach(btn => {
    btn.addEventListener("click", async ev => {
      ev.stopPropagation();
      if (!confirm(t("Delete this applicant and all suitability records?", "确定删除此申请人及其评估记录？"))) return;
      try {
        await apiSend(`${API}/applicants.php?id=${encodeURIComponent(btn.dataset.id)}`, "DELETE");
        if (currentApplicantId === Number(btn.dataset.id)) {
          document.getElementById("applicantWorkspace").style.display = "none";
          currentApplicantId = null;
        }
        await loadApplicants();
        await loadSuitabilityAnalytics();
      } catch (e) { alert("Delete failed: " + e.message); }
    });
  });
}

document.getElementById("filterStatus").addEventListener("change", renderApplicantsTable);
document.getElementById("filterIntake").addEventListener("change", () => {
  renderApplicantsTable();
  loadSuitabilityAnalytics();
});

document.getElementById("btnExportCsv").addEventListener("click", () => {
  const list = getFilteredApplicants();
  if (!list.length) { alert(t("No records to export", "暂无可导出记录")); return; }
  const headers = ["Applicant ID", "Name", "Intended Intake", "Math Background", "Prior Coding", "Status", "Readiness Score", "Category", "Recommended Support"];
  const csvCell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = list.map(a => [
    a.applicant_code, a.name, a.intended_intake, a.math_background, a.prior_coding,
    a.screening_status, a.readiness_score ?? "", splitBi(a.category_bi || a.category || ""),
    (a.remedial || []).join("; ")
  ].map(csvCell).join(","));
  const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...rows].join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `DCS_Suitability_Applicants_${new Date().toISOString().slice(0,10)}.csv`;
  link.click();
  URL.revokeObjectURL(url);
});

document.getElementById("btnEnrolApplicant").addEventListener("click", async () => {
  if (!currentApplicantId) return;
  const app = allApplicants.find(a => a.id === currentApplicantId);
  const suggested = app ? app.applicant_code.replace(/^APP/i, "DCS") : "DCS2026001";
  const studentId = prompt(
    t(`Enrol ${app ? app.name : "applicant"} into Enrolled DCS Students.\nEnter new Student ID:`, `将 ${app ? app.name : "申请人"} 转入在校生看板。\n请输入新生学号：`),
    suggested
  );
  if (!studentId || !studentId.trim()) return;
  try {
    const res = await apiSend(`${API}/enrol.php`, "POST", { applicant_id: currentApplicantId, student_id: studentId.trim() });
    if (typeof loadStudents === "function") await loadStudents();
    if (typeof loadAnalytics === "function") await loadAnalytics();
    alert(t(`Enrolled successfully as ${res.student_id}!`, `已成功转入在校生看板，学号：${res.student_id}`));
  } catch (e) {
    alert(t("Enrol failed: ", "转入失败：") + e.message);
  }
});

async function loadSuitabilityAnalytics() {
  try {
    const intake = document.getElementById("filterIntake").value;
    const url = intake ? `${API}/suitability.php?intake=${encodeURIComponent(intake)}` : `${API}/suitability.php`;
    const data = await apiGet(url);

    const intakeSel = document.getElementById("filterIntake");
    const prevIntake = intakeSel.value;
    const intakes = data.intakes || [];
    intakeSel.innerHTML = `<option value="">${t("All Intakes", "全部入学季")}</option>` +
      intakes.map(i => `<option value="${esc(i)}">${esc(i)}</option>`).join("");
    if (intakes.includes(prevIntake)) intakeSel.value = prevIntake;

    document.getElementById("statApplicants").textContent = data.total_applicants ?? 0;
    document.getElementById("statEvaluated").textContent = data.evaluated_count ?? 0;
    document.getElementById("statSupport").textContent = (data.support_list || []).length;

    const cats = data.categories || { A: 0, B: 0, C: 0, D: 0 };
    document.getElementById("categoryPills").innerHTML = `
      <span class="cat-pill" style="color:#27ae60;">Cat A (80–100): ${cats.A}</span>
      <span class="cat-pill" style="color:#2980b9;">Cat B (65–79): ${cats.B}</span>
      <span class="cat-pill" style="color:#d68910;">Cat C (50–64): ${cats.C}</span>
      <span class="cat-pill" style="color:#c0392b;">Cat D (&lt;50): ${cats.D}</span>
    `;

    const bars = document.getElementById("suitabilityAvgBars");
    bars.innerHTML = Object.entries(data.avg_dimensions || {}).map(([k, v]) => {
      const pct = Math.max(0, Math.min(100, Number(v) || 0));
      return `
        <div class="avg-bar">
          <div class="avg-label"><span>${esc(fieldLabel(k))}</span><span>${pct}%</span></div>
          <div class="avg-track"><div class="avg-fill" style="width:${pct}%">${pct}%</div></div>
        </div>
      `;
    }).join("");
  } catch (e) { console.error(e); }
}

document.getElementById("applicantForm").addEventListener("submit", async e => {
  e.preventDefault();
  const body = {
    applicant_code: document.getElementById("appCode").value.trim(),
    name: document.getElementById("appName").value.trim(),
    intended_intake: document.getElementById("appIntake").value.trim(),
    math_background: document.getElementById("appMath").value,
    prior_coding: document.getElementById("appCoding").value,
    email: document.getElementById("appEmail").value.trim(),
    phone: document.getElementById("appPhone").value.trim(),
    counsellor_notes: document.getElementById("appNotes").value.trim(),
  };
  try {
    const res = await apiSend(`${API}/applicants.php`, "POST", body);
    e.target.reset();
    await loadApplicants();
    await loadSuitabilityAnalytics();
    if (res.id) openApplicantWorkspace(res.id);
  } catch (err) {
    alert(t("Failed to save applicant: ", "保存申请人失败：") + err.message);
  }
});

async function openApplicantWorkspace(applicantId) {
  currentApplicantId = applicantId;
  const ws = document.getElementById("applicantWorkspace");
  ws.style.display = "block";
  buildSuitabilityScoreInputs("csScoreFields", "cs");
  buildSuitabilityScoreInputs("ldScoreFields", "ld");

  document.getElementById("csApplicantId").value = applicantId;
  document.getElementById("ldApplicantId").value = applicantId;

  try {
    const data = await apiGet(`${API}/suitability.php?applicant_id=${encodeURIComponent(applicantId)}`);
    const a = data.applicant;
    document.getElementById("wsApplicantName").textContent = `${a.name} (${a.applicant_code})`;
    document.getElementById("wsApplicantMeta").innerHTML =
      `${t("Intake", "入学季")}: ${esc(a.intended_intake)} · ${t("Math", "数学")}: ${esc(a.math_background)} · ${t("Coding", "编程")}: ${esc(a.prior_coding)} · <a href="portal.html?code=${encodeURIComponent(a.applicant_code)}" target="_blank">${t("🔗 Open Applicant Portal Link", "🔗 打开申请人自测链接")}</a>`;

    if (data.latest && data.latest.raw_scores) {
      Object.entries(data.latest.raw_scores).forEach(([k, v]) => {
        const csInp = document.getElementById(`cs_${k}`);
        const ldInp = document.getElementById(`ld_${k}`);
        if (csInp && !csInp.value) csInp.value = v;
        if (ldInp) ldInp.value = v;
      });
      if (data.latest.practical_notes) {
        document.getElementById("ldPracticalNotes").value = data.latest.practical_notes;
      }
      if (data.latest.interest_choice) {
        document.getElementById("csInterestChoice").value = data.latest.interest_choice;
      }
    }

    renderApplicantReport(data);
    ws.scrollIntoView({ behavior: "smooth" });
  } catch (e) { console.error(e); }
}

function renderApplicantReport(data) {
  const container = document.getElementById("applicantReportCard");
  const a = data.applicant;
  const latest = data.latest;
  const history = data.history || [];

  if (!latest) {
    container.innerHTML = `
      <div style="text-align:center; padding:30px;">
        <h3>${t("No Suitability Assessment Recorded Yet", "尚未录入适应性评估")}</h3>
        <p class="cn-muted">${t(`Use Tab 1 or Tab 2 above to assess ${a.name}.`, `请使用上方第 1 或第 2 标签页为 ${a.name} 进行评估。`)}</p>
      </div>`;
    return;
  }

  const pctRows = Object.entries(latest.percentages || {}).map(([k, pct]) => `
    <div class="avg-bar">
      <div class="avg-label"><span>${esc(fieldLabel(k))}</span><span><strong>${pct}%</strong></span></div>
      <div class="avg-track"><div class="avg-fill" style="width:${pct}%">${pct}%</div></div>
    </div>
  `).join("");

  const historyRows = history.map(h => `
    <tr>
      <td>${esc(h.stage)}</td>
      <td>${esc(h.assessor_name)}</td>
      <td><strong>${h.readiness_score}/100</strong></td>
      <td>${badgeHTML(h.category_bi)}</td>
      <td><small>${esc(h.remarks || "—")}</small></td>
    </tr>
  `).join("");

  container.innerHTML = `
    <div class="report-top">
      <div>
        <h2>${t("ViTrox College · DCS Applicant Suitability Report", "ViTrox College · DCS 申请人适应性报告")}</h2>
        <p><strong>${t("Applicant", "申请人")}:</strong> ${esc(a.name)} (${esc(a.applicant_code)}) · <strong>${t("Intake", "入学季")}:</strong> ${esc(a.intended_intake)}</p>
        <p class="cn-muted">${t("Math", "数学背景")}: ${esc(a.math_background)} · ${t("Prior Coding", "编程经验")}: ${esc(a.prior_coding)} · ${t("Latest Stage", "最新阶段")}: ${esc(latest.stage)}</p>
      </div>
      <div class="score-hero">
        <div class="big-num">${latest.readiness_score}<span style="font-size:0.45em;color:#555;">/100</span></div>
        <div style="font-size:12px;margin-bottom:6px;">${t("Overall CS Readiness Score", "综合适配分")}</div>
        ${badgeHTML(latest.category_bi)}
      </div>
    </div>

    <div class="report-grid">
      <div>
        <h3>${t("📊 6-Dimension Readiness Profile", "📊 六大维度得分")}</h3>
        ${pctRows}
      </div>
      <div>
        <canvas id="suitabilityRadarChart" width="380" height="360"></canvas>
      </div>
    </div>

    <div class="outcome-box">
      <strong>${t("💡 Suggested Outcome & Early Support:", "💡 建议结果与早期辅导方案：")}</strong><br>
      ${esc(splitBi(latest.outcome))}
      ${latest.practical_notes ? `<br><br><strong>${t("💻 Practical Challenge Notes", "💻 实操挑战记录")} (${esc(latest.practical_task)}):</strong> ${esc(latest.practical_notes)}` : ""}
      ${latest.interest_choice ? `<br><strong>${t("🌟 Computing Interest", "🌟 计算机兴趣方向")}:</strong> ${esc(latest.interest_choice)}` : ""}
    </div>

    <h3>${t("📋 Assessment Stage History", "📋 评估阶段记录")}</h3>
    <table>
      <thead>
        <tr>
          <th>${t("Stage", "阶段")}</th>
          <th>${t("Assessor", "评估人")}</th>
          <th>${t("Score", "得分")}</th>
          <th>${t("Category", "等级")}</th>
          <th>${t("Remarks", "评语")}</th>
        </tr>
      </thead>
      <tbody>${historyRows}</tbody>
    </table>

    <div class="disclaimer-note">
      <strong>${t("Note (MQA & MBOT Alignment):", "说明（MQA 与 MBOT 指引）：")}</strong>
      ${t(
        "Proposed pilot thresholds are for internal admission counselling and early academic intervention only, not validated predictors of academic success or official MQA/MBOT admission criteria.",
        "本评估阈值仅用于内部入学辅导与早期学业支持，并非官方 MQA/MBOT 录取标准。"
      )}
    </div>
  `;

  const canvas = document.getElementById("suitabilityRadarChart");
  if (suitabilityRadarChart) { suitabilityRadarChart.destroy(); suitabilityRadarChart = null; }
  const labels = Object.keys(MAX_SCORES).map(k => fieldLabel(k));
  const datasets = history.map((h, idx) => ({
    label: h.stage,
    data: Object.keys(MAX_SCORES).map(k => h.percentages[k] ?? 0),
    borderColor: idx === 0 ? "#f39c12" : "#2a5298",
    backgroundColor: idx === 0 ? "rgba(243,156,18,0.18)" : "rgba(42,82,152,0.22)",
    fill: true
  }));

  suitabilityRadarChart = new Chart(canvas.getContext("2d"), {
    type: "radar",
    data: { labels, datasets },
    options: {
      responsive: true,
      scales: { r: { beginAtZero: true, min: 0, max: 100, ticks: { stepSize: 20 } } },
      plugins: { legend: { position: "bottom" } }
    }
  });
}

async function submitSuitabilityForm(stage, prefix, extra) {
  const applicantId = Number(document.getElementById(`${prefix}ApplicantId`).value);
  if (!applicantId) return;
  const body = { applicant_id: applicantId, stage, ...extra };
  for (const [k, m] of Object.entries(MAX_SCORES)) {
    const v = Number(document.getElementById(`${prefix}_${k}`).value);
    if (Number.isNaN(v) || v < 0 || v > m) {
      alert(`${fieldLabel(k)} must be between 0 and ${m}`);
      return;
    }
    body[k] = v;
  }
  try {
    await apiSend(`${API}/suitability.php`, "POST", body);
    await loadApplicants();
    await loadSuitabilityAnalytics();
    await openApplicantWorkspace(applicantId);
    document.querySelector('.subtab-btn[data-subtab="wsReport"]').click();
  } catch (e) {
    alert(t("Save failed: ", "提交失败：") + e.message);
  }
}

document.getElementById("counsellorScoreForm").addEventListener("submit", e => {
  e.preventDefault();
  submitSuitabilityForm("Counsellor Screening", "cs", {
    assessor_name: document.getElementById("csAssessor").value.trim(),
    interest_choice: document.getElementById("csInterestChoice").value.trim(),
    remarks: document.getElementById("csRemarks").value.trim(),
    practical_task: "Simple Student Grade Calculator",
  });
});

document.getElementById("leaderScoreForm").addEventListener("submit", e => {
  e.preventDefault();
  submitSuitabilityForm("DCS Leader Evaluation", "ld", {
    assessor_name: document.getElementById("ldAssessor").value.trim(),
    practical_task: document.getElementById("ldPracticalTask").value.trim(),
    practical_notes: document.getElementById("ldPracticalNotes").value.trim(),
    remarks: document.getElementById("ldRemarks").value.trim(),
  });
});

loadApplicants();
loadSuitabilityAnalytics();

window.addEventListener("dcs:langchange", () => {
  buildSuitabilityScoreInputs("csScoreFields", "cs", true);
  buildSuitabilityScoreInputs("ldScoreFields", "ld", true);
  renderApplicantsTable();
  loadSuitabilityAnalytics();
  if (currentApplicantId) openApplicantWorkspace(currentApplicantId);
});
