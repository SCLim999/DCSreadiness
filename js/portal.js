const API = "api";

const MAX_SCORES = {
  logical: 25, comp_thinking: 20, mathematics: 15,
  interest: 15, persistence: 15, readiness: 10,
};

const FIELD_LABELS_I18N = {
  logical: { en: "Logical & Analytical Thinking", zh: "逻辑与分析思维" },
  comp_thinking: { en: "Computational Thinking", zh: "计算思维" },
  mathematics: { en: "Mathematical Aptitude", zh: "数学能力" },
  interest: { en: "Interest in Computing", zh: "计算机兴趣" },
  persistence: { en: "Problem-solving Persistence", zh: "解题毅力" },
  readiness: { en: "Learning Readiness", zh: "学习准备度" },
};

function fieldLabel(k) {
  const item = FIELD_LABELS_I18N[k];
  return item ? t(item.en, item.zh) : k;
}

const PORTAL_QUESTIONS = [
  {
    id: "p_log1", dim: "logical", dimEn: "Logical Thinking (25%)", dimZh: "逻辑思维 (25%)",
    promptEn: "1. Find the next number in the sequence: 3, 6, 12, 24, ___",
    promptZh: "1. 找出数列中的下一个数字：3, 6, 12, 24, ___",
    options: [
      { labelEn: "A. 30", labelZh: "A. 30", score: 0 },
      { labelEn: "B. 36", labelZh: "B. 36", score: 0 },
      { labelEn: "C. 48", labelZh: "C. 48", score: 8.5 },
      { labelEn: "D. 60", labelZh: "D. 60", score: 0 }
    ]
  },
  {
    id: "p_log2", dim: "logical", dimEn: "Logical Thinking (25%)", dimZh: "逻辑思维 (25%)",
    promptEn: "2. All DCS students learn Python. Mei Ling is a DCS student. Which conclusion is valid?",
    promptZh: "2. 所有 DCS 学生都学 Python，Mei Ling 是 DCS 学生，以下哪项必然成立？",
    options: [
      { labelEn: "A. Mei Ling learns Python", labelZh: "A. Mei Ling 学习 Python", score: 8.5 },
      { labelEn: "B. Only DCS students learn Python", labelZh: "B. 只有 DCS 学生学 Python", score: 0 },
      { labelEn: "C. Mei Ling already knows Java", labelZh: "C. Mei Ling 已经会 Java", score: 0 }
    ]
  },
  {
    id: "p_log3", dim: "logical", dimEn: "Logical Thinking (25%)", dimZh: "逻辑思维 (25%)",
    promptEn: "3. In a queue, Ali is ahead of Bala, and Bala is ahead of Chong. Who is last?",
    promptZh: "3. 排队时 Ali 在 Bala 前面，Bala 在 Chong 前面，谁在最后？",
    options: [
      { labelEn: "A. Ali", labelZh: "A. Ali", score: 0 },
      { labelEn: "B. Bala", labelZh: "B. Bala", score: 0 },
      { labelEn: "C. Chong", labelZh: "C. Chong", score: 8 }
    ]
  },
  {
    id: "p_ct1", dim: "comp_thinking", dimEn: "Computational Thinking (20%)", dimZh: "计算思维 (20%)",
    promptEn: "4. To calculate the average of three examination marks, which order is correct?",
    promptZh: "4. 计算三科平均分的正确步骤顺序是？",
    options: [
      { labelEn: "A. Display result → Input marks → Calculate average", labelZh: "A. 显示结果 → 输入成绩 → 计算平均分", score: 0 },
      { labelEn: "B. Input marks → Calculate average → Display result", labelZh: "B. 输入成绩 → 计算平均分 → 显示结果", score: 6 },
      { labelEn: "C. Calculate average → Input marks → Display result", labelZh: "C. 计算平均分 → 输入成绩 → 显示结果", score: 0 },
      { labelEn: "D. Input marks → Display result → Calculate average", labelZh: "D. 输入成绩 → 显示结果 → 计算平均分", score: 0 }
    ]
  },
  {
    id: "p_ct2", dim: "comp_thinking", dimEn: "Computational Thinking (20%)", dimZh: "计算思维 (20%)",
    promptEn: "5. Breaking a big problem (e.g. an e-commerce app) into smaller parts (login, cart, payment) is called:",
    promptZh: "5. 将大问题（如电商应用）拆解成小模块（登录、购物车、支付）的做法称为：",
    options: [
      { labelEn: "A. Decomposition", labelZh: "A. 问题分解 (Decomposition)", score: 6 },
      { labelEn: "B. Guessing", labelZh: "B. 随机猜测", score: 0 },
      { labelEn: "C. Compilation", labelZh: "C. 编译", score: 0 }
    ]
  },
  {
    id: "p_math1", dim: "mathematics", dimEn: "Mathematical Aptitude (15%)", dimZh: "数学能力 (15%)",
    promptEn: "6. If 2x + 6 = 18, what is x?",
    promptZh: "6. 若 2x + 6 = 18，x 等于多少？",
    options: [
      { labelEn: "A. 4", labelZh: "A. 4", score: 0 },
      { labelEn: "B. 6", labelZh: "B. 6", score: 7.5 },
      { labelEn: "C. 9", labelZh: "C. 9", score: 0 },
      { labelEn: "D. 12", labelZh: "D. 12", score: 0 }
    ]
  },
  {
    id: "p_math2", dim: "mathematics", dimEn: "Mathematical Aptitude (15%)", dimZh: "数学能力 (15%)",
    promptEn: "7. A student scores 60, 70, and 80 in three tests. What is the average score?",
    promptZh: "7. 三次测验分别得 60、70、80 分，平均分是多少？",
    options: [
      { labelEn: "A. 65", labelZh: "A. 65", score: 0 },
      { labelEn: "B. 70", labelZh: "B. 70", score: 7.5 },
      { labelEn: "C. 75", labelZh: "C. 75", score: 0 }
    ]
  },
  {
    id: "p_int1", dim: "interest", dimEn: "Computing Interest (15%)", dimZh: "计算机兴趣 (15%)",
    isInterest: true,
    promptEn: "8. Which computing activity interests you most? (No single right answer)",
    promptZh: "8. 以下哪项计算机活动最吸引您？（无标准答案）",
    options: [
      { labelEn: "A. Developing a mobile application", labelZh: "A. 开发手机应用", score: 7.5, text: "Developing a mobile application" },
      { labelEn: "B. Designing a website", labelZh: "B. 设计网站", score: 7, text: "Designing a website" },
      { labelEn: "C. Understanding how computer systems work", labelZh: "C. 了解计算机系统原理", score: 7.5, text: "Understanding how computer systems work" },
      { labelEn: "D. Creating a computer game", labelZh: "D. 制作电脑游戏", score: 7.5, text: "Creating a computer game" },
      { labelEn: "E. None of the above, but I want to explore computing", labelZh: "E. 以上皆非，但我想探索计算机领域", score: 5, text: "None of the above, but I want to explore computing" }
    ]
  },
  {
    id: "p_int2", dim: "interest", dimEn: "Computing Interest (15%)", dimZh: "计算机兴趣 (15%)",
    promptEn: "9. Outside class, how often do you explore tech, apps, or how software works?",
    promptZh: "9. 课外您是否喜欢了解科技产品或软件原理？",
    options: [
      { labelEn: "A. Frequently — I enjoy trying new tech & tutorials", labelZh: "A. 经常关注并尝试新科技与教程", score: 7.5 },
      { labelEn: "B. Occasionally — when something catches my eye", labelZh: "B. 偶尔了解感兴趣的内容", score: 5.5 },
      { labelEn: "C. Rarely — I am just starting to explore", labelZh: "C. 较少，刚开始接触", score: 3.5 }
    ]
  },
  {
    id: "p_per1", dim: "persistence", dimEn: "Problem-solving Persistence (15%)", dimZh: "解题毅力 (15%)",
    promptEn: "10. You are writing a program, but it does not produce the expected output. What would you most likely do?",
    promptZh: "10. 编写程序未得到预期结果时，您最可能会怎么做？",
    options: [
      { labelEn: "A. Give up because programming is difficult", labelZh: "A. 放弃，因为编程太难了", score: 1 },
      { labelEn: "B. Ask someone to complete it", labelZh: "B. 请别人代写", score: 2.5 },
      { labelEn: "C. Check the code, identify the error and try again", labelZh: "C. 检查代码、定位错误并重试", score: 7.5 },
      { labelEn: "D. Ignore the problem", labelZh: "D. 忽略这个问题", score: 0.5 }
    ]
  },
  {
    id: "p_per2", dim: "persistence", dimEn: "Problem-solving Persistence (15%)", dimZh: "解题毅力 (15%)",
    promptEn: "11. When a math or logic puzzle takes more than 15 minutes to solve, you usually:",
    promptZh: "11. 遇到需要 15 分钟以上才能解出的难题时，您通常会：",
    options: [
      { labelEn: "A. Try a different approach or draw a diagram", labelZh: "A. 换个角度或画图分析", score: 7.5 },
      { labelEn: "B. Take a short break and ask for a hint", labelZh: "B. 休息后请教提示再继续", score: 6 },
      { labelEn: "C. Stop working on it", labelZh: "C. 直接放弃", score: 1.5 }
    ]
  },
  {
    id: "p_rd1", dim: "readiness", dimEn: "Learning Readiness (10%)", dimZh: "学习准备度 (10%)",
    promptEn: "12. Are you prepared to practise programming independently every week?",
    promptZh: "12. 您是否准备好每周自主练习编程？",
    options: [
      { labelEn: "A. Yes, I am ready to practise regularly", labelZh: "A. 是的，准备好定期自主练习", score: 5 },
      { labelEn: "B. Yes, with lecturer guidance and a study plan", labelZh: "B. 在讲师指导与学习计划下可以坚持", score: 4 },
      { labelEn: "C. Not sure yet", labelZh: "C. 还不确定", score: 2.5 }
    ]
  },
  {
    id: "p_rd2", dim: "readiness", dimEn: "Learning Readiness (10%)", dimZh: "学习准备度 (10%)",
    promptEn: "13. How comfortable are you learning new technical tools from guides or documentation?",
    promptZh: "13. 您对通过指南或文档学习新工具的接受度如何？",
    options: [
      { labelEn: "A. Comfortable — I like figuring things out", labelZh: "A. 很适应，喜欢自己摸索", score: 5 },
      { labelEn: "B. Somewhat comfortable with examples", labelZh: "B. 有示例时可以跟上", score: 4 },
      { labelEn: "C. Prefer step-by-step classroom instruction", labelZh: "C. 更需要手把手课堂教学", score: 2.5 }
    ]
  }
];

const PC_OPTIONS = [
  { value: "", labelEn: "-- Select Step --", labelZh: "-- 选择步骤 --" },
  { value: "input", labelEn: "Accept three examination marks (m1, m2, m3)", labelZh: "接收三科考试成绩 (m1, m2, m3)" },
  { value: "avg", labelEn: "Calculate average = (m1 + m2 + m3) / 3", labelZh: "计算平均分 = (m1 + m2 + m3) / 3" },
  { value: "decide", labelEn: "Check if average >= 50 (Pass or Fail)", labelZh: "判断平均分 >= 50（及格或不及格）" },
  { value: "display", labelEn: "Display the average and Pass/Fail result", labelZh: "显示平均分与及格/不及格结果" }
];

let currentApplicantId = null;
let lastReportData = null;
let timerSeconds = 90 * 60;
let timerInterval = null;
let simTested = false;

function esc(str) {
  return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function goToStep(stepNum) {
  document.querySelectorAll(".portal-step").forEach(s => s.classList.remove("active"));
  document.getElementById(`step${stepNum}`).classList.add("active");
  for (let i = 1; i <= 4; i++) {
    const pill = document.getElementById(`pill${i}`);
    pill.classList.remove("active", "done");
    if (i < stepNum) pill.classList.add("done");
    else if (i === stepNum) pill.classList.add("active");
  }
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function startTimer() {
  if (timerInterval) return;
  timerInterval = setInterval(() => {
    if (timerSeconds <= 0) {
      clearInterval(timerInterval);
      return;
    }
    timerSeconds--;
    const mins = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
    const secs = String(timerSeconds % 60).padStart(2, "0");
    document.getElementById("assessmentTimer").textContent = `${mins}:${secs}`;
  }, 1000);
}

function renderQuestions() {
  const prevSelections = {};
  PORTAL_QUESTIONS.forEach(q => {
    const sel = document.querySelector(`input[name="${q.id}"]:checked`);
    if (sel) prevSelections[q.id] = sel.value;
  });

  const wrap = document.getElementById("portalQuestions");
  wrap.innerHTML = PORTAL_QUESTIONS.map(q => `
    <div class="quiz-item">
      <span class="dim-tag">${esc(t(q.dimEn, q.dimZh))}</span>
      <p>${esc(t(q.promptEn, q.promptZh))}</p>
      ${q.options.map((opt, idx) => `
        <label>
          <input type="radio" name="${q.id}" value="${idx}" ${prevSelections[q.id] === String(idx) ? "checked" : ""}>
          ${esc(t(opt.labelEn, opt.labelZh))}
        </label>
      `).join("")}
    </div>
  `).join("");
}

function initPracticalSelects() {
  document.querySelectorAll(".pc-select").forEach(sel => {
    const prev = sel.value;
    sel.innerHTML = PC_OPTIONS.map(o => `<option value="${o.value}">${esc(t(o.labelEn, o.labelZh))}</option>`).join("");
    if (prev) sel.value = prev;
  });
}

async function lookupApplicant(code) {
  if (!code) return;
  try {
    const res = await fetch(`${API}/applicants.php?code=${encodeURIComponent(code)}`);
    const rows = await res.json();
    if (rows && rows.length > 0) {
      const a = rows[0];
      currentApplicantId = a.id;
      document.getElementById("pCode").value = a.applicant_code;
      document.getElementById("pName").value = a.name;
      document.getElementById("pIntake").value = a.intended_intake;
      document.getElementById("pEmail").value = a.email || "";
      document.getElementById("pPhone").value = a.phone || "";
      alert(t(`Profile loaded for ${a.name} (${a.applicant_code})`, `已加载申请人信息：${a.name} (${a.applicant_code})`));
    } else {
      alert(t("Applicant ID not found. You can register below.", "未找到该申请编号，请在下方填写信息。"));
    }
  } catch (e) { console.error(e); }
}

document.getElementById("btnLoadApplicant").addEventListener("click", () => {
  lookupApplicant(document.getElementById("pLookupCode").value.trim());
});

document.getElementById("portalBackgroundForm").addEventListener("submit", e => {
  e.preventDefault();
  startTimer();
  goToStep(2);
});

document.getElementById("btnToStep3").addEventListener("click", () => {
  const unanswered = PORTAL_QUESTIONS.filter(q => !document.querySelector(`input[name="${q.id}"]:checked`));
  if (unanswered.length > 0) {
    alert(t(
      `Please answer all questions (${unanswered.length} remaining).`,
      `请先完成所有题目（还剩 ${unanswered.length} 题）。`
    ));
    return;
  }
  goToStep(3);
});

document.getElementById("btnRunSim").addEventListener("click", () => {
  simTested = true;
  const seq = [
    document.getElementById("pcStep1").value,
    document.getElementById("pcStep2").value,
    document.getElementById("pcStep3").value,
    document.getElementById("pcStep4").value,
  ];
  const m1 = Number(document.getElementById("simM1").value);
  const m2 = Number(document.getElementById("simM2").value);
  const m3 = Number(document.getElementById("simM3").value);
  const out = document.getElementById("simOutput");

  if (seq.includes("")) {
    out.innerHTML = `<span style="color:#c0392b;">⚠️ ${t("Please select all 4 steps before running.", "请先选择全部 4 个步骤再运行。")}</span>`;
    return;
  }
  const isCorrect = seq[0] === "input" && seq[1] === "avg" && seq[2] === "decide" && seq[3] === "display";
  const avg = Math.round(((m1 + m2 + m3) / 3) * 100) / 100;
  const status = avg >= 50 ? t("PASS", "及格") : t("FAIL", "不及格");

  if (isCorrect) {
    out.innerHTML = `✅ <strong>${t("Sequence Valid!", "逻辑顺序正确！")}</strong><br>Input: [${m1}, ${m2}, ${m3}] → ${t("Average", "平均分")}: <strong>${avg}</strong> → ${t("Result", "结果")}: <strong>${status}</strong>`;
  } else {
    out.innerHTML = `⚠️ <strong>${t("Sequence Issue:", "步骤顺序有误：")}</strong> [${seq.join(" → ")}]. ${t("Check input, calculation, decision, and display order.", "请检查输入、计算、判断与显示的逻辑顺序。")}`;
  }
});

document.getElementById("btnSubmitPortal").addEventListener("click", async () => {
  const btn = document.getElementById("btnSubmitPortal");
  btn.disabled = true;
  btn.textContent = t("Submitting...", "提交中...");

  try {
    if (!currentApplicantId) {
      let code = document.getElementById("pCode").value.trim();
      if (!code) {
        code = "APP" + new Date().getFullYear() + String(Math.floor(100 + Math.random() * 900));
      }
      const appBody = {
        applicant_code: code,
        name: document.getElementById("pName").value.trim(),
        intended_intake: document.getElementById("pIntake").value.trim(),
        math_background: document.getElementById("pMath").value,
        prior_coding: document.getElementById("pCoding").value,
        email: document.getElementById("pEmail").value.trim(),
        phone: document.getElementById("pPhone").value.trim(),
        counsellor_notes: "Submitted via Standalone Applicant Self-Assessment Portal."
      };
      const resApp = await fetch(`${API}/applicants.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appBody)
      });
      const appData = await resApp.json();
      if (!resApp.ok) throw new Error(appData.error || "Failed to register applicant");
      currentApplicantId = appData.id;
    }

    const scores = { logical: 0, comp_thinking: 0, mathematics: 0, interest: 0, persistence: 0, readiness: 0 };
    const quizAnswers = {};
    let interestChoice = "";

    PORTAL_QUESTIONS.forEach(q => {
      const sel = document.querySelector(`input[name="${q.id}"]:checked`);
      if (sel) {
        const opt = q.options[Number(sel.value)];
        quizAnswers[q.id] = opt.labelEn;
        scores[q.dim] += opt.score;
        if (q.isInterest && opt.text) interestChoice = opt.text;
      }
    });

    const seq = [
      document.getElementById("pcStep1").value,
      document.getElementById("pcStep2").value,
      document.getElementById("pcStep3").value,
      document.getElementById("pcStep4").value,
    ];
    let practicalPoints = 0;
    if (seq[0] === "input") practicalPoints += 2;
    if (seq[1] === "avg") practicalPoints += 2;
    if (seq[2] === "decide") practicalPoints += 2;
    if (seq[3] === "display") practicalPoints += 2;
    scores.comp_thinking = Math.min(MAX_SCORES.comp_thinking, scores.comp_thinking + practicalPoints);

    const explanation = document.getElementById("pcExplanation").value.trim();
    const practicalNotes = `Sequence: [${seq.join(" -> ")}] | Tested in Simulator: ${simTested ? "Yes" : "No"} | Explanation: ${explanation || "N/A"}`;

    const submitBody = {
      applicant_id: currentApplicantId,
      stage: "Applicant Self-Assessment",
      ...scores,
      practical_task: "Simple Student Grade Calculator",
      practical_notes: practicalNotes,
      interest_choice: interestChoice,
      quiz_answers: quizAnswers,
      assessor_name: "Applicant Self-Assessment",
      remarks: "Completed 90-min suitability & practical self-assessment portal."
    };

    const resSub = await fetch(`${API}/suitability.php`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(submitBody)
    });
    const subData = await resSub.json();
    if (!resSub.ok) throw new Error(subData.error || "Failed to submit assessment");

    const reportRes = await fetch(`${API}/suitability.php?applicant_id=${encodeURIComponent(currentApplicantId)}`);
    const reportData = await reportRes.json();
    lastReportData = reportData;
    renderPortalSummary(reportData);
    if (timerInterval) clearInterval(timerInterval);
    goToStep(4);
  } catch (err) {
    alert(t("Submission failed: ", "提交失败：") + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = t("✅ Submit Assessment", "✅ 提交完整测评");
  }
});

function renderPortalSummary(data) {
  if (!data) return;
  const a = data.applicant;
  const latest = data.latest;
  const pctRows = Object.entries(latest.percentages || {}).map(([k, pct]) => `
    <div class="avg-bar">
      <div class="avg-label"><span>${esc(fieldLabel(k))}</span><span><strong>${pct}%</strong></span></div>
      <div class="avg-track"><div class="avg-fill" style="width:${pct}%">${pct}%</div></div>
    </div>
  `).join("");

  const cls = String(latest.category_bi || "").replace(/[^a-zA-Z0-9]/g, "");
  document.getElementById("portalResultCard").innerHTML = `
    <div class="report-top">
      <div>
        <h2>${t("ViTrox College · DCS Suitability Summary", "ViTrox College · DCS 入学适应性报告")}</h2>
        <p><strong>${t("Applicant", "申请人")}:</strong> ${esc(a.name)} (${esc(a.applicant_code)}) · <strong>${t("Intake", "入学季")}:</strong> ${esc(a.intended_intake)}</p>
        <p class="cn-muted">${t("Your responses have been saved for our Admission Counsellor & DCS Programme Leader.", "您的作答已保存，供招生辅导员与课程主任查看。")}</p>
      </div>
      <div class="score-hero">
        <div class="big-num">${latest.readiness_score}<span style="font-size:0.45em;color:#555;">/100</span></div>
        <div style="font-size:12px;margin-bottom:6px;">${t("Readiness Score", "综合适配分")}</div>
        <span class="badge ${cls}">${esc(splitBi(latest.category_bi))}</span>
      </div>
    </div>
    <h3>${t("📊 Your 6-Dimension Profile", "📊 六大维度表现")}</h3>
    ${pctRows}
    <div class="outcome-box">
      <strong>${t("💡 Guidance & Next Steps:", "💡 建议与后续安排：")}</strong><br>
      ${esc(splitBi(latest.outcome))}
    </div>
    <div class="disclaimer-note">
      <strong>${t("Note:", "说明：")}</strong>
      ${t(
        "This readiness profile guides early academic support and counselling; it does not replace official MQA/MBOT admission eligibility criteria.",
        "本评估结果仅用于提供早期学业支持与入学辅导，不替代官方 MQA/MBOT 录取资格标准。"
      )}
    </div>
  `;
}

applyI18n();
renderQuestions();
initPracticalSelects();

window.addEventListener("dcs:langchange", () => {
  renderQuestions();
  initPracticalSelects();
  if (lastReportData) renderPortalSummary(lastReportData);
});

const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get("code")) {
  document.getElementById("pLookupCode").value = urlParams.get("code");
  lookupApplicant(urlParams.get("code"));
}
