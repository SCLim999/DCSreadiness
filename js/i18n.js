(function () {
  const STORAGE_KEY = "dcs_lang";

  window.getLang = function () {
    return localStorage.getItem(STORAGE_KEY) === "zh" ? "zh" : "en";
  };

  window.t = function (en, zh) {
    return window.getLang() === "zh" ? zh : en;
  };

  window.splitBi = function (str) {
    if (!str) return "";
    const s = String(str);
    if (!s.includes(" / ")) return s;
    const parts = s.split(" / ");
    return window.getLang() === "zh" ? (parts[1] || parts[0]) : parts[0];
  };

  window.I18N = {
    // Header & Nav
    sysTitle: { en: "🎓 ViTrox College · DCS Assessment System", zh: "🎓 ViTrox College · DCS 评估系统" },
    sysSubtitle: { en: "Diploma in Computer Science — Suitability & Competency Platform", zh: "计算机科学文凭 — 入学适应性与能力评估平台" },
    tabSuitability: { en: "🧭 Option 3: Admission Suitability", zh: "🧭 综合评估：招生适应性系统" },
    tabCompetency: { en: "📊 Enrolled Competency", zh: "📊 在校生能力看板" },
    navPortal: { en: "🚀 Applicant Portal", zh: "🚀 申请人自测端" },
    statApplicants: { en: "Applicants", zh: "申请人数" },
    statEvaluated: { en: "Evaluated", zh: "已评估" },
    statSupport: { en: "Need Support", zh: "需辅导" },
    statStudents: { en: "Students", zh: "学生总数" },
    statRecords: { en: "Records", zh: "评估记录" },
    statRisk: { en: "At Risk", zh: "风险学生" },

    // MQA Banner
    mqaTitle: { en: "ℹ️ MQA & MBOT Guidance (Option 3 – Combined System):", zh: "ℹ️ MQA 与 MBOT 指引（方案三：综合评估系统）：" },
    mqaBody: {
      en: "This assessment evaluates programme suitability & readiness for student guidance and early academic support — it is NOT an automatic rejection barrier and remains distinct from official MQA/MBOT academic entry eligibility.",
      zh: "本评估用于了解学生的课程适配度与入学准备度，以提供学业指导和早期支持——它不是自动拒绝录取的门槛，并与官方 MQA/MBOT 入学资格要求分开。"
    },

    // Stage 1 Form
    stage1Title: { en: "📝 Stage 1: Applicant Registration", zh: "📝 第一阶段：申请人背景登记" },
    roleCounsellor: { en: "Counsellor", zh: "招生辅导员" },
    btnSaveApplicant: { en: "Save Applicant", zh: "保存申请人" },

    // Overview
    overviewTitle: { en: "📊 Intake Suitability Overview (6 Dimensions)", zh: "📊 生源适应性概览（六大维度）" },

    // Pipeline
    pipelineTitle: { en: "👥 Applicants Pipeline", zh: "👥 申请人评估列表" },
    pipelineHint: { en: "(Click a row to screen, evaluate, or view report)", zh: "（点击行进行初筛、评估或查看报告）" },
    btnExportCsv: { en: "📥 Export CSV", zh: "📥 导出 CSV" },
    thId: { en: "ID", zh: "编号" },
    thName: { en: "Name", zh: "姓名" },
    thIntake: { en: "Intake", zh: "入学季" },
    thBg: { en: "Background", zh: "数学与编程背景" },
    thStatus: { en: "Status", zh: "阶段状态" },
    thScore: { en: "Score", zh: "得分" },
    thCategory: { en: "Category", zh: "适配等级" },
    thAction: { en: "Action", zh: "操作" },

    // Workspace
    wsTitle: { en: "🎯 Applicant Workspace:", zh: "🎯 申请人综合评估工作台：" },
    subCounsellor: { en: "1. Counsellor Screening & Quiz", zh: "1. 辅导员初筛与小测" },
    subLeader: { en: "2. Practical Challenge & DCS Leader", zh: "2. 实操挑战与主任评估" },
    subReport: { en: "3. Suitability Report", zh: "3. 适应性报告" },
    btnEnrol: { en: "🎓 Enrol as DCS Student", zh: "🎓 录取转入在校生" },
    quizTitle: { en: "🧩 Interactive Suitability Mini-Assessment", zh: "🧩 交互式适应性小测" },
    quizHint: {
      en: "Includes Logical, Computational, Maths, Interest, Persistence & Readiness items. Click Auto-Score to populate dimension scores.",
      zh: "包含逻辑、计算思维、数学、兴趣、毅力与学习准备度题目。点击自动评分即可填充各维度得分。"
    },
    btnAutoScore: { en: "⚡ Auto-Calculate Dimension Scores", zh: "⚡ 自动计算维度得分" },
    csFormTitle: { en: "📋 Stage 1–2: Counsellor Screening Scores", zh: "📋 阶段 1–2：辅导员初筛评分" },
    lblAssessor: { en: "Assessor Name:", zh: "评估人：" },
    lblInterestChoice: { en: "Computing Interest Choice:", zh: "计算机兴趣方向：" },
    lblRemarks: { en: "Counsellor Remarks:", zh: "辅导员评语：" },
    btnSaveCs: { en: "Save Counsellor Screening", zh: "保存初筛结果" },

    // Leader
    practicalTitle: { en: "💻 Stage 3: 20-Minute Practical Challenge", zh: "💻 第三阶段：20 分钟实操挑战" },
    challengeName: { en: "Challenge: Design a Simple Student Grade Calculator", zh: "挑战任务：设计简易学生成绩计算器" },
    chStep1: { en: "1. Accept three examination marks", zh: "1. 接收三科考试成绩" },
    chStep2: { en: "2. Calculate the average", zh: "2. 计算平均分" },
    chStep3: { en: "3. Determine whether the student passes or fails", zh: "3. 判断学生是否及格" },
    chStep4: { en: "4. Display the result", zh: "4. 显示最终结果" },
    chHint: { en: "Applicants may use flowcharts, pseudocode, or beginner-friendly block logic.", zh: "申请人可使用流程图、伪代码或积木逻辑作答。" },
    lblPracticalNotes: { en: "Applicant's Pseudocode / Flowchart Notes:", zh: "申请人作答或流程图记录：" },
    rubricTitle: { en: "Practical Observation Checklist:", zh: "实操观察指标：" },
    rub1: { en: "Understanding of problem", zh: "理解问题" },
    rub2: { en: "Logical sequence", zh: "逻辑顺序清晰" },
    rub3: { en: "Ability to break down tasks", zh: "任务拆解能力" },
    rub4: { en: "Willingness to experiment", zh: "愿意尝试与调试" },
    rub5: { en: "Ability to explain solution", zh: "能解释自己的方案" },
    ldFormTitle: { en: "🎓 Stage 4–5: DCS Programme Leader Evaluation", zh: "🎓 阶段 4–5：课程主任深度评估" },
    lblEvalBy: { en: "Evaluated By:", zh: "评估人：" },
    lblTaskTitle: { en: "Practical Task Title:", zh: "实操题目：" },
    lblLdRemarks: { en: "Programme Leader Recommendation:", zh: "课程主任建议：" },
    btnSaveLd: { en: "Finalize DCS Leader Evaluation", zh: "提交主任评估" },
    btnPrint: { en: "🖨️ Print / Save PDF Report", zh: "🖨️ 打印 / 导出 PDF 报告" },

    // Auth, staff accounts & rubric evidence
    tabUsers: { en: "👤 Staff Accounts", zh: "👤 员工账号" },
    btnLogout: { en: "Log out", zh: "退出登录" },
    loginTitle: { en: "🔐 Staff Login", zh: "🔐 员工登录" },
    setupHint: { en: "No staff accounts yet. Create the first administrator account.", zh: "尚无员工账号，请先创建管理员账号。" },
    lblFullName: { en: "Full name", zh: "姓名" },
    lblUsername: { en: "Username", zh: "用户名" },
    lblPassword: { en: "Password", zh: "密码" },
    btnLogin: { en: "Log in", zh: "登录" },
    loginApplicantHint: { en: "Applicants: use the Applicant Portal, no login needed.", zh: "申请人请使用申请人自测端，无需登录。" },
    usersTitle: { en: "👤 Staff Accounts", zh: "👤 员工账号" },
    addUserTitle: { en: "➕ Add Staff Account", zh: "➕ 新增员工账号" },
    btnAddUser: { en: "Create Account", zh: "创建账号" },
    rolesTitle: { en: "ℹ️ What each role can do", zh: "ℹ️ 各角色权限" },
    thUsername: { en: "Username", zh: "用户名" },
    thRole: { en: "Role", zh: "角色" },
    thActive: { en: "Active", zh: "启用" },
    thEvidence: { en: "Rubric Evidence", zh: "评分依据" },

    // Development profile & interventions
    devTitle: { en: "🧭 Individual Student Development Profile:", zh: "🧭 学生个人发展档案：" },
    intvTitle: { en: "🛠️ Development Interventions", zh: "🛠️ 发展辅导措施" },
    intvFormNew: { en: "➕ Plan an Intervention", zh: "➕ 制定辅导计划" },
    thDimension: { en: "Dimension", zh: "维度" },
    thIntervention: { en: "Recommended Intervention", zh: "建议辅导措施" },
    thResponsible: { en: "Responsible", zh: "负责讲师" },
    thTarget: { en: "Target Date", zh: "目标完成日期" },
    thProgress: { en: "Student Progress", zh: "学生进度" },
    thImprovement: { en: "Follow-up & Improvement", zh: "跟进评估与提升" },
    lblProgressNote: { en: "Progress update (added to the log with your name and date)", zh: "进度更新（将连同您的姓名与日期记入日志）" },
    lblFollowup: { en: "Follow-up assessment (improvement is measured against the baseline)", zh: "跟进评估（与基线对比计算提升）" },
    btnSaveIntv: { en: "Save Intervention", zh: "保存辅导记录" },
    btnCancelEdit: { en: "Cancel edit", zh: "取消编辑" },

    // Support Table
    supportTitle: { en: "⚠️ Applicants Needing Academic Support or Further Counselling (Score < 65)", zh: "⚠️ 需学业支持或进一步辅导名单（得分 < 65）" },
    thSupport: { en: "Recommended Early Support", zh: "建议早期支持措施" },

    // Competency Tab
    addStudentTitle: { en: "➕ Add Enrolled Student", zh: "➕ 新增在校生" },
    btnSave: { en: "Save", zh: "保存" },
    cohortAvgTitle: { en: "📊 Cohort Average by Dimension (%)", zh: "📊 班级各维度平均分 (%)" },
    enrolledTitle: { en: "👥 Enrolled Students", zh: "👥 在校生列表" },
    enrolledHint: { en: "(Click row for details)", zh: "（点击行查看详情）" },
    thSid: { en: "Student ID", zh: "学号" },
    thIndex: { en: "Readiness Index", zh: "综合指数" },
    detailTitle: { en: "📈 Student Detail:", zh: "📈 学生详情：" },
    recordScoreTitle: { en: "📝 Record New Semester Score", zh: "📝 录入新学期评估成绩" },
    btnSubmitScore: { en: "Submit Scores", zh: "提交成绩" },
    radarTitle: { en: "📊 Competency Radar", zh: "📊 能力雷达图" },
    progTitle: { en: "📈 Semester Progression", zh: "📈 学期能力趋势" },
    historyTitle: { en: "📋 Assessment History", zh: "📋 评估历史" },
    thSem: { en: "Semester", zh: "学期" },
    riskFilter: { en: "At Risk Only (Index < 50)", zh: "仅看风险学生（指数 < 50）" },
    riskTitle: { en: "⚠️ At-Risk Students (Index < 50)", zh: "⚠️ 风险学生名单（指数 < 50）" },

    // Portal
    portalTitle: { en: "🧭 ViTrox College · DCS Suitability & Readiness Portal", zh: "🧭 ViTrox College · DCS 入学适应性自测端" },
    portalSub: { en: "Diploma in Computer Science — Applicant Self-Assessment", zh: "计算机科学文凭 — 申请人自我评估" },
    portalBack: { en: "← Back to Staff Dashboard", zh: "← 返回教职员管理看板" },
    timerLabel: { en: "Time Remaining", zh: "剩余时间" },
    portalWelcomeTitle: { en: "ℹ️ Welcome Applicant:", zh: "ℹ️ 欢迎申请者：" },
    portalWelcomeBody: {
      en: "This assessment helps ViTrox College understand your logical thinking, problem-solving style, and computing interests so we can provide the right academic guidance and early support. It is NOT an automatic rejection test.",
      zh: "本测评旨在了解您的逻辑思维、解题方式与计算机兴趣，以便为您匹配合适的学业指导与早期支持，并非淘汰测试。"
    },
    pill1: { en: "1. Background", zh: "1. 背景信息" },
    pill2: { en: "2. Aptitude & Mindset", zh: "2. 能力与倾向测评" },
    pill3: { en: "3. Practical Challenge", zh: "3. 实操挑战" },
    pill4: { en: "4. Your Profile", zh: "4. 适应性结果" },
    pStep1Title: { en: "📝 Step 1: Applicant Background", zh: "📝 第一步：个人背景信息" },
    pStep1Hint: {
      en: "If a counsellor already registered you, enter your Applicant ID and click Load. Otherwise fill in your details to begin.",
      zh: "如招生辅导员已为您登记，请输入申请编号并点击加载；否则请直接填写以下信息。"
    },
    btnLoadApp: { en: "Load My Profile", zh: "加载我的信息" },
    btnStartAssess: { en: "Start Assessment (90 min) →", zh: "开始测评（90 分钟）→" },
    pStep2Title: { en: "🧩 Step 2: Suitability & Readiness Questions", zh: "🧩 第二步：六大维度适应性测评" },
    pStep2Hint: {
      en: "Answer all questions honestly. There is no penalty for having no prior programming experience.",
      zh: "请如实作答，没有编程经验不会影响您的公平评估。"
    },
    btnBack: { en: "← Back", zh: "← 上一步" },
    btnToStep3: { en: "Next: Practical Challenge →", zh: "下一步：实操挑战 →" },
    pStep3Title: { en: "💻 Step 3: Practical Challenge (20 min) — Simple Student Grade Calculator", zh: "💻 第三步：实操挑战（20 分钟）— 设计简易学生成绩计算器" },
    pcSeqTitle: { en: "1. Arrange the Logical Sequence", zh: "1. 排列程序执行步骤" },
    pcExpTitle: { en: "2. Explain Your Solution", zh: "2. 简述您的解题思路或伪代码" },
    simTitle: { en: "▶ Interactive Logic Tester", zh: "▶ 在线逻辑试运行" },
    simHint: { en: "Test your Grade Calculator logic with 3 sample marks:", zh: "使用 3 个示例分数测试您的成绩计算器逻辑：" },
    btnRunSim: { en: "Run Test", zh: "运行测试" },
    btnSubmitPortal: { en: "✅ Submit Assessment", zh: "✅ 提交完整测评" },
    btnPrintPortal: { en: "🖨️ Print My Summary", zh: "🖨️ 打印我的报告" },
    btnReturnDash: { en: "Return to Dashboard", zh: "返回教职员看板" }
  };

  window.applyI18n = function () {
    const lang = window.getLang();
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const key = el.dataset.i18n;
      if (window.I18N[key]) el.textContent = window.I18N[key][lang];
    });
    document.querySelectorAll("[data-i18n-ph]").forEach(el => {
      const key = el.dataset.i18nPh;
      if (window.I18N[key]) el.placeholder = window.I18N[key][lang];
    });
    const btnEn = document.getElementById("langBtnEn");
    const btnZh = document.getElementById("langBtnZh");
    if (btnEn && btnZh) {
      btnEn.classList.toggle("active", lang === "en");
      btnZh.classList.toggle("active", lang === "zh");
    }
  };

  window.setLang = function (lang) {
    localStorage.setItem(STORAGE_KEY, lang === "zh" ? "zh" : "en");
    window.applyI18n();
    window.dispatchEvent(new CustomEvent("dcs:langchange", { detail: { lang } }));
  };
})();
