// Individual student development profile + interventions (shown under the student detail)
const INTV_STATUS_LABELS = {
  "Planned": { en: "Planned", zh: "已计划" },
  "In Progress": { en: "In Progress", zh: "进行中" },
  "Completed": { en: "Completed", zh: "已完成" },
  "Cancelled": { en: "Cancelled", zh: "已取消" },
};
let devData = null;
let devStudentId = null;

function intvStatusLabel(s) {
  const item = INTV_STATUS_LABELS[s];
  return item ? t(item.en, item.zh) : s;
}

async function loadDevelopment(studentId) {
  const switching = studentId !== devStudentId;
  devStudentId = studentId;
  try {
    devData = await apiGet(`${API}/development.php?student_id=${encodeURIComponent(studentId)}`);
    document.getElementById("devSection").style.display = "block";
    document.getElementById("devStudentName").textContent = `${devData.student.name} (${devData.student.student_id})`;
    renderDevProfile();
    renderInterventions();
    // A different student gets an empty form, so nothing typed for one student is saved for another
    if (switching) resetInterventionForm(); else fillInterventionFormOptions();
  } catch (e) { console.error(e); }
}

function renderDevProfile() {
  const p = devData.profile;
  const box = document.getElementById("devProfile");
  if (!p) {
    box.innerHTML = `<p class="cn-muted">${esc(t("No assessment yet. Record a semester score to build the profile.", "暂无评估记录。录入学期成绩后即可生成发展档案。"))}</p>`;
    return;
  }
  const rows = p.dimensions.map(d => `
    <div class="avg-bar">
      <div class="avg-label"><span>${esc(fieldLabel(d.key))} <span class="dev-status l${d.level}">${esc(t(d.status_en, d.status_zh))}</span></span><span><strong>${d.pct}%</strong></span></div>
      <div class="avg-track"><div class="avg-fill" style="width:${Math.max(0, Math.min(100, d.pct))}%">${d.pct}%</div></div>
    </div>
  `).join("");
  // Weakest first, so what to strengthen is at the top
  const activities = [...p.dimensions].sort((a, b) => a.level - b.level || a.pct - b.pct).map(d => `
    <li><strong>${esc(fieldLabel(d.key))}</strong> <span class="dev-status l${d.level}">${esc(t(d.status_en, d.status_zh))}</span>:
      ${esc(t(d.activity_en, d.activity_zh))}
      ${d.level <= 2 ? `<button type="button" class="btn-secondary btn-plan" data-dim="${d.key}">${esc(t("＋ Plan intervention", "＋ 制定辅导计划"))}</button>` : ""}
    </li>
  `).join("");

  box.innerHTML = `
    <div class="report-top">
      <div>
        <p class="cn-muted">${esc(t(`Based on the latest assessment: ${p.semester}`, `基于最新评估：${p.semester}`))}</p>
        <p><strong>${esc(t(`${p.areas_to_strengthen} area(s) to strengthen`, `${p.areas_to_strengthen} 个需加强的维度`))}</strong></p>
      </div>
      <div class="score-hero">
        <div class="big-num">${p.index}<span style="font-size:0.45em;color:#555;">/100</span></div>
        <div style="font-size:12px;margin-bottom:6px;">${esc(t("Overall competency index", "综合能力指数"))}</div>
        ${badgeHTML(p.category_bi)}
      </div>
    </div>
    <div class="report-grid">
      <div>${rows}</div>
      <div>
        <h3>${esc(t("📌 Recommended development activities", "📌 建议发展活动"))}</h3>
        <ul class="dev-activities">${activities}</ul>
      </div>
    </div>
  `;
  box.querySelectorAll(".btn-plan").forEach(btn => btn.addEventListener("click", () => {
    const d = p.dimensions.find(x => x.key === btn.dataset.dim);
    resetInterventionForm();
    document.getElementById("intvDimension").value = d.key;
    document.getElementById("intvText").value = t(d.activity_en, d.activity_zh);
    document.getElementById("interventionForm").scrollIntoView({ behavior: "smooth", block: "center" });
    document.getElementById("intvTarget").focus();
  }));
}

function improvementHTML(i) {
  if (i.improvement !== null) {
    const sign = i.improvement > 0 ? "+" : "";
    const cls = i.improvement > 0 ? "improve-up" : (i.improvement < 0 ? "improve-down" : "");
    return `<span class="${cls}">${sign}${i.improvement} ${esc(t("pts", "分"))}</span><br><small>${i.baseline.pct}% (${esc(i.baseline.semester)}) → ${i.followup.pct}% (${esc(i.followup.semester)})</small>`;
  }
  if (i.baseline) return `<small>${esc(t(`Awaiting follow-up · baseline ${i.baseline.pct}% (${i.baseline.semester})`, `待跟进评估 · 基线 ${i.baseline.pct}%（${i.baseline.semester}）`))}</small>`;
  return `<small>${esc(t("No baseline (no assessment when planned)", "无基线（制定时尚无评估）"))}</small>`;
}

function renderInterventions() {
  const tbody = document.querySelector("#interventionTable tbody");
  const list = devData.interventions;
  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center">${esc(t("No interventions yet.", "暂无辅导记录。"))}</td></tr>`;
    return;
  }
  const canDelete = can("admin", "leader");
  tbody.innerHTML = list.map(i => {
    const notes = (i.progress_notes || "").split("\n").filter(Boolean);
    return `
      <tr data-id="${i.id}">
        <td>${esc(fieldLabel(i.dimension))}</td>
        <td>${esc(i.recommended_intervention)}</td>
        <td>${esc(i.responsible_name || "—")}</td>
        <td>${esc(i.target_date)}${i.overdue ? `<br><span class="overdue">${esc(t("Overdue", "已逾期"))}</span>` : ""}</td>
        <td>${esc(intvStatusLabel(i.status))}</td>
        <td>${notes.length ? (notes.length > 1
          ? `<details><summary>${esc(notes[0])}</summary>${notes.slice(1).map(n => `<div><small>${esc(n)}</small></div>`).join("")}</details>`
          : `<small>${esc(notes[0])}</small>`) : "—"}</td>
        <td>${improvementHTML(i)}</td>
        <td>
          <button type="button" class="btn-secondary btn-edit-intv">${esc(t("Update", "更新"))}</button>
          ${canDelete ? `<button type="button" class="btn-delete btn-del-intv">${esc(t("Delete", "删除"))}</button>` : ""}
        </td>
      </tr>`;
  }).join("");
  tbody.querySelectorAll(".btn-edit-intv").forEach(btn => btn.addEventListener("click", () => {
    editIntervention(Number(btn.closest("tr").dataset.id));
  }));
  tbody.querySelectorAll(".btn-del-intv").forEach(btn => btn.addEventListener("click", async () => {
    if (!confirm(t("Delete this intervention and its progress log?", "确定删除此辅导记录及其进度日志？"))) return;
    try {
      await apiSend(`${API}/development.php?id=${encodeURIComponent(btn.closest("tr").dataset.id)}`, "DELETE");
      loadDevelopment(devStudentId);
    } catch (e) { alert(t("Delete failed: ", "删除失败：") + e.message); }
  }));
}

function fillInterventionFormOptions() {
  const dimSel = document.getElementById("intvDimension");
  const prevDim = dimSel.value;
  dimSel.innerHTML = `<option value="">${esc(t("— Choose —", "— 请选择 —"))}</option>` +
    Object.keys(MAX_SCORES).map(k => `<option value="${k}">${esc(fieldLabel(k))}</option>`).join("");
  dimSel.value = prevDim;

  const respSel = document.getElementById("intvResponsible");
  const prevResp = respSel.value;
  respSel.innerHTML = `<option value="">${esc(t("— Choose —", "— 请选择 —"))}</option>` +
    devData.staff.map(s => `<option value="${s.id}">${esc(s.full_name)} (${esc(roleLabel(s.role))})</option>`).join("");
  // Default to the person filling the form when they can be responsible
  respSel.value = prevResp || (devData.staff.some(s => s.id === currentUser.id) ? String(currentUser.id) : "");

  document.querySelectorAll("#intvStatus option").forEach(o => { o.textContent = intvStatusLabel(o.value); });
}

function resetInterventionForm() {
  document.getElementById("interventionForm").reset();
  document.getElementById("intvId").value = "";
  document.getElementById("intvFollowupRow").style.display = "none";
  document.getElementById("btnCancelIntv").style.display = "none";
  document.getElementById("intvDimension").disabled = false;
  document.getElementById("intvFormTitle").textContent = t("➕ Plan an Intervention", "➕ 制定辅导计划");
  fillInterventionFormOptions();
}

function editIntervention(id) {
  const i = devData.interventions.find(x => x.id === id);
  if (!i) return;
  document.getElementById("intvId").value = i.id;
  document.getElementById("intvDimension").value = i.dimension;
  document.getElementById("intvDimension").disabled = true; // the baseline belongs to this dimension
  document.getElementById("intvText").value = i.recommended_intervention;
  document.getElementById("intvResponsible").value = i.responsible_user_id ?? "";
  document.getElementById("intvTarget").value = i.target_date;
  document.getElementById("intvStatus").value = i.status;
  document.getElementById("intvNote").value = "";

  // Follow-up choices: this student's assessments after the baseline
  const all = devData.assessments;
  const baseIdx = i.baseline ? all.findIndex(a => a.id === i.baseline.id) : -1;
  const later = all.slice(baseIdx + 1);
  document.getElementById("intvFollowup").innerHTML =
    `<option value="0">${esc(later.length ? t("— Not yet —", "— 暂无 —") : t("— No later assessment yet: record next semester's score first —", "— 暂无后续评估：请先录入下学期成绩 —"))}</option>` +
    later.map(a => `<option value="${a.id}">${esc(a.semester)} (${esc(a.created_at.slice(0, 10))})</option>`).join("");
  document.getElementById("intvFollowup").value = i.followup ? String(i.followup.id) : "0";
  document.getElementById("intvFollowupRow").style.display = "flex";
  document.getElementById("btnCancelIntv").style.display = "inline-block";
  document.getElementById("intvFormTitle").textContent = t(`✏️ Update Intervention: ${fieldLabel(i.dimension)}`, `✏️ 更新辅导记录：${fieldLabel(i.dimension)}`);
  document.getElementById("interventionForm").scrollIntoView({ behavior: "smooth", block: "center" });
}

document.getElementById("btnCancelIntv").addEventListener("click", resetInterventionForm);

document.getElementById("interventionForm").addEventListener("submit", async e => {
  e.preventDefault();
  const id = Number(document.getElementById("intvId").value);
  const body = {
    recommended_intervention: document.getElementById("intvText").value.trim(),
    responsible_user_id: Number(document.getElementById("intvResponsible").value),
    target_date: document.getElementById("intvTarget").value,
    status: document.getElementById("intvStatus").value,
    progress_note: document.getElementById("intvNote").value.trim(),
  };
  try {
    if (id) {
      await apiSend(`${API}/development.php`, "PUT", { id, ...body, followup_assessment_id: Number(document.getElementById("intvFollowup").value) });
    } else {
      await apiSend(`${API}/development.php`, "POST", { student_id: devStudentId, dimension: document.getElementById("intvDimension").value, ...body });
    }
    resetInterventionForm();
    await loadDevelopment(devStudentId);
  } catch (err) {
    alert(t("Save failed: ", "保存失败：") + err.message);
  }
});

window.addEventListener("dcs:langchange", () => {
  if (devStudentId && can("admin", "leader", "lecturer")) loadDevelopment(devStudentId);
});
