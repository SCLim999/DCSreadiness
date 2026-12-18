<?php
header("Content-Type: application/json; charset=utf-8");
date_default_timezone_set("Asia/Kuala_Lumpur"); // progress-log times and "overdue" follow the college's local day

define("DB_HOST", "localhost");
define("DB_USER", "root");
define("DB_PASS", "");
define("DB_NAME", getenv("DCS_DB_NAME") ?: "dcs_assessment"); // env override is only used for testing against a copy
define("DB_PORT", 3307); // Ensure this matches your XAMPP MySQL port

mysqli_report(MYSQLI_REPORT_OFF);
$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME, DB_PORT);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "数据库连接失败: " . $conn->connect_error]);
    exit;
}
$conn->set_charset("utf8mb4");

session_set_cookie_params(["httponly" => true, "samesite" => "Lax"]);
session_start();

// 6 Dimensions (Max Scores = Weights out of 100)
$MAX_SCORES = [
    "logical"       => 25,
    "comp_thinking" => 20,
    "mathematics"   => 15,
    "interest"      => 15,
    "persistence"   => 15,
    "readiness"     => 10
];

// Weights are identical to max scores in this framework
$WEIGHTS = $MAX_SCORES;

// Single source of truth for bands: [min index, letter, English, 中文]
const BANDS = [
    [80, "A", "A - Strong Readiness",        "高度适配"],
    [65, "B", "B - Good Potential",          "良好潜力"],
    [50, "C", "C - Potential with Support",  "需辅导支持"],
    [0,  "D", "D - Further Counselling",     "建议进一步辅导"],
];
const STUDENT_AT_RISK_BELOW     = 50; // enrolled student: band D
const APPLICANT_SUPPORT_BELOW   = 65; // applicant: bands C and D

const STAGE_SELF      = "Applicant Self-Assessment";
const STAGE_COUNSELLOR = "Counsellor Screening";
const STAGE_LEADER    = "DCS Leader Evaluation";
// Which assessment counts for an applicant: leader evaluation, then counsellor screening, then self-assessment
const STAGE_PRIORITY_SQL = "CASE stage WHEN 'DCS Leader Evaluation' THEN 1 WHEN 'Counsellor Screening' THEN 2 ELSE 3 END";
const STATUS_RANK = ["Pending Screening" => 0, "Self-Assessed" => 1, "Screened" => 2, "Leader Evaluated" => 3];

const ROLES = ["admin", "leader", "counsellor", "lecturer"];

// Evidence-based rubric. Levels share the band cut-offs (% of the dimension's max score).
const RUBRIC_LEVELS = [
    1 => ["min_pct" => 0,  "en" => "Beginning",  "zh" => "初始"],
    2 => ["min_pct" => 50, "en" => "Developing", "zh" => "发展中"],
    3 => ["min_pct" => 65, "en" => "Proficient", "zh" => "熟练"],
    4 => ["min_pct" => 80, "en" => "Exemplary",  "zh" => "卓越"],
];
const RUBRIC_DESCRIPTORS = [
    "logical" => [
        1 => ["Cannot yet follow simple patterns or if-then reasoning without step-by-step help.", "尚无法在没有逐步指导的情况下理解简单规律或“如果-那么”推理。"],
        2 => ["Solves familiar pattern and sequence problems; makes errors when there are several conditions.", "能解决熟悉的规律与数列题；条件较多时容易出错。"],
        3 => ["Reasons correctly through multi-step problems and can explain each step.", "能正确完成多步骤推理，并解释每一步。"],
        4 => ["Spots patterns quickly, tests conclusions and handles unfamiliar problems independently.", "能迅速发现规律、验证结论，并独立处理陌生问题。"],
    ],
    "comp_thinking" => [
        1 => ["Cannot yet break a task into ordered steps (input, process, output).", "尚无法把任务拆分为有序步骤（输入、处理、输出）。"],
        2 => ["Orders steps for a simple task with prompts; decisions or loops need support.", "在提示下能排列简单任务的步骤；判断或循环需要帮助。"],
        3 => ["Writes a correct algorithm or pseudocode with a decision, e.g. the grade calculator.", "能写出含判断的正确算法或伪代码，例如成绩计算器。"],
        4 => ["Decomposes new problems, generalises the solution and checks edge cases unprompted.", "能分解新问题、概括解法，并主动检查边界情况。"],
    ],
    "mathematics" => [
        1 => ["Basic arithmetic, percentages or simple algebra are not yet reliable.", "基本运算、百分比或简单代数尚不稳定。"],
        2 => ["Handles arithmetic and averages; algebra and word problems need support.", "能处理运算与平均数；代数和应用题需要帮助。"],
        3 => ["Applies algebra, percentages and formulae accurately in context.", "能在情境中准确运用代数、百分比和公式。"],
        4 => ["Confident with abstract reasoning and multi-step quantitative problems.", "能自如处理抽象推理与多步骤数量问题。"],
    ],
    "interest" => [
        1 => ["Shows little curiosity about computing; the programme choice seems externally driven.", "对计算机领域兴趣不明显；选读意愿较多来自外部因素。"],
        2 => ["General interest in technology but no specific goal or self-started activity.", "对科技有一般兴趣，但没有具体目标或自发活动。"],
        3 => ["Names concrete areas of interest and describes related activities or projects.", "能说出具体兴趣方向，并描述相关活动或作品。"],
        4 => ["Self-directed learner with own projects, tutorials or competitions in computing.", "主动学习，有自己的计算机作品、自学经历或比赛经验。"],
    ],
    "persistence" => [
        1 => ["Gives up or waits for help as soon as an error or difficulty appears.", "一遇到错误或困难就放弃或等待别人帮忙。"],
        2 => ["Retries when encouraged; needs prompting to try another approach.", "在鼓励下会重试；需要提示才会换方法。"],
        3 => ["Debugs systematically and tries alternatives before asking for a hint.", "能有条理地排错，并在求助前尝试其他方法。"],
        4 => ["Treats errors as information, stays with hard problems and reflects on the fix.", "把错误当作线索，坚持攻克难题，并反思解决过程。"],
    ],
    "readiness" => [
        1 => ["No clear study routine; unsure about the workload of a diploma.", "没有明确的学习习惯；不了解文凭课程的学习量。"],
        2 => ["Willing to study with close guidance and a set plan.", "愿意在密切指导和既定计划下学习。"],
        3 => ["Plans study time, practises regularly and asks for help appropriately.", "能规划学习时间、定期练习，并适时求助。"],
        4 => ["Independent, organised learner who sets goals and tracks own progress.", "独立、有条理，会设定目标并跟踪自己的进度。"],
    ],
];

function jsonError($code, $msg) {
    http_response_code($code);
    echo json_encode(["error" => $msg]);
    exit;
}

function jsonBody() {
    $data = json_decode(file_get_contents("php://input"), true);
    return is_array($data) ? $data : [];
}

// ---------- Auth ----------
function currentUser() {
    global $conn;
    static $user = false;
    if ($user !== false) return $user;
    $user = null;
    if (!empty($_SESSION["uid"])) {
        // Re-read every request so a deactivated or re-roled user takes effect immediately
        $stmt = $conn->prepare("SELECT id, username, full_name, role FROM users WHERE id = ? AND active = 1");
        $stmt->bind_param("i", $_SESSION["uid"]);
        $stmt->execute();
        $user = $stmt->get_result()->fetch_assoc() ?: null;
        $stmt->close();
    }
    return $user;
}

function requireRole(...$roles) {
    $u = currentUser();
    if (!$u) jsonError(401, "Please log in / 请先登录");
    if (!in_array($u["role"], $roles, true)) jsonError(403, "Your role cannot do this / 您的角色无此权限");
    return $u;
}

// ---------- Scoring ----------
function bandFor($pct) {
    foreach (BANDS as $b) if ($pct >= $b[0]) return $b;
    return BANDS[count(BANDS) - 1];
}

function classify($pct) {
    return $pct === null ? null : bandFor($pct)[2];
}

function classifyBilingual($pct) {
    if ($pct === null) return null;
    $b = bandFor($pct);
    return "{$b[2]} / {$b[3]}";
}

function classifyLetter($pct) {
    return $pct === null ? null : bandFor($pct)[1];
}

function computeIndex($row, $max, $weights) {
    $total = 0;
    foreach ($max as $k => $m) {
        $total += ($row[$k] / $m) * $weights[$k];
    }
    return round($total, 1);
}

function dimensionPercentages($row, $max) {
    $pcts = [];
    foreach ($max as $k => $m) {
        $pcts[$k] = $m > 0 ? round(($row[$k] / $m) * 100, 1) : 0;
    }
    return $pcts;
}

// Average % per dimension over a set of score rows (the same rows the band counts use)
function averagePercentages($rows, $max) {
    $avg = [];
    foreach ($max as $k => $m) {
        $avg[$k] = $rows ? round(array_sum(array_map(fn($r) => $r[$k] / $m * 100, $rows)) / count($rows), 1) : 0;
    }
    return $avg;
}

function remedialActions($row, $max) {
    $actions = [];
    $cutoffs = [
        "logical"       => 60,
        "comp_thinking" => 60,
        "mathematics"   => 60,
        "interest"      => 50,
        "persistence"   => 50,
        "readiness"     => 50
    ];
    $names = [
        "logical"       => "Logic Workshop",
        "comp_thinking" => "Programming Bridge Course",
        "mathematics"   => "Maths Support Module",
        "interest"      => "Introductory Computing Activity",
        "persistence"   => "Problem-Solving Coaching",
        "readiness"     => "Study Skills Workshop"
    ];
    foreach ($cutoffs as $k => $cut) {
        if (($row[$k] / $max[$k]) * 100 < $cut) {
            $actions[] = $names[$k];
        }
    }
    return $actions;
}

function suitabilityOutcome($pct, $remedial) {
    if ($pct === null) {
        return "Pending assessment / 待评估";
    }
    if ($pct >= 80) {
        $base = "Strong foundational aptitude and interest for Diploma in Computer Science. / 具备扎实的计算机科学基础能力与浓厚兴趣。";
    } elseif ($pct >= 65) {
        $base = "Good potential for Diploma in Computer Science. Can progress with normal academic support. / 具备良好潜力，在常规学业支持下可顺利学习。";
    } elseif ($pct >= 50) {
        $base = "Potential with support. Early mathematics, logical thinking, and programming preparation are recommended. / 具一定潜力，建议提前加强数学、逻辑思维及编程基础。";
    } else {
        $base = "Further admission counselling and an introductory computing activity are recommended before making an informed programme choice. / 建议安排进一步入学辅导及入门级计算机体验活动，以协助学生做出合适选择。";
    }
    if (!empty($remedial)) {
        $base .= " Focus areas / 重点支持: " . implode(", ", $remedial) . ".";
    }
    return $base;
}

// ---------- Development profile ----------
// What each rubric level means for a student's development, and the suggested activity per dimension and level
const DEVELOPMENT_STATUS = [
    1 => ["Priority support", "重点辅导"],
    2 => ["Needs improvement", "需加强"],
    3 => ["On track", "达标"],
    4 => ["Strength", "优势"],
];
const DEVELOPMENT_ACTIVITIES = [
    "logical" => [
        1 => ["Weekly guided logic puzzles and pattern worksheets with lecturer walkthroughs; join the Logic Workshop.", "每周在讲师讲解下完成逻辑谜题与规律练习；参加逻辑工作坊。"],
        2 => ["Multi-condition reasoning exercises (truth tables, if-then chains) with peer review.", "多条件推理练习（真值表、条件链），并进行同伴互评。"],
        3 => ["Timed reasoning challenges; explain solutions aloud to consolidate.", "限时推理挑战；口头讲解解题思路以巩固。"],
        4 => ["Maintain: lead peer study sessions or attempt competition-level puzzles.", "保持：带领同伴学习小组，或挑战竞赛级题目。"],
    ],
    "comp_thinking" => [
        1 => ["Programming Bridge Course: weekly algorithm and flowchart activities on simple input-process-output tasks.", "编程衔接课程：每周完成输入-处理-输出类算法与流程图练习。"],
        2 => ["Weekly coding exercises that add decisions and loops; trace tables before coding.", "每周编程练习，加入判断与循环；编码前先做追踪表。"],
        3 => ["Small programming projects that require decomposing a problem into functions.", "完成需要拆分为多个函数的小型编程项目。"],
        4 => ["Maintain: extension projects, code reviews for peers, or coding competitions.", "保持：拓展项目、为同伴做代码评审或参加编程比赛。"],
    ],
    "mathematics" => [
        1 => ["Maths Support Module: arithmetic, percentages and basic algebra drills with tutor checks.", "数学辅导模块：运算、百分比与基础代数练习，并由导师检查。"],
        2 => ["Additional problem-solving exercises on algebra and word problems each week.", "每周额外完成代数与应用题解题练习。"],
        3 => ["Apply maths in programming tasks (formulas, averages, conversions).", "在编程任务中应用数学（公式、平均数、单位换算）。"],
        4 => ["Maintain: discrete maths or logic extension material.", "保持：学习离散数学或逻辑拓展内容。"],
    ],
    "interest" => [
        1 => ["Introductory computing activity and a one-to-one advising talk about goals in computing.", "参加入门计算机体验活动，并进行一对一的学习目标辅导。"],
        2 => ["Join a club, hackathon or industry talk; set one small personal project.", "参加社团、黑客松或行业讲座；设定一个小型个人项目。"],
        3 => ["Encourage a portfolio project in the student's area of interest.", "鼓励在兴趣方向完成作品集项目。"],
        4 => ["Maintain: mentor juniors, showcase projects, or enter competitions.", "保持：辅导学弟学妹、展示作品或参加比赛。"],
    ],
    "persistence" => [
        1 => ["Problem-Solving Coaching: short debugging tasks with a step-by-step error checklist.", "解题辅导：用逐步排错清单完成简短的调试任务。"],
        2 => ["Weekly debugging challenges; require two attempts before asking for a hint.", "每周调试挑战；求助前至少自行尝试两次。"],
        3 => ["Harder open-ended problems with a short reflection on what worked.", "更难的开放式问题，并简短反思有效方法。"],
        4 => ["Maintain: stretch problems and peer support roles.", "保持：挑战性题目，并担任同伴辅导角色。"],
    ],
    "readiness" => [
        1 => ["Study Skills Workshop and a weekly study plan agreed with the lecturer, checked fortnightly.", "参加学习技巧工作坊，与讲师制定每周学习计划并每两周检查。"],
        2 => ["Fortnightly check-ins on the study plan and submission deadlines.", "每两周检查学习计划与作业提交情况。"],
        3 => ["Encourage independent goal setting and self-tracking of progress.", "鼓励自主设定目标并跟踪进度。"],
        4 => ["Maintain current habits; encourage group presentations and leading study groups.", "保持现有习惯；鼓励小组展示并带领学习小组。"],
    ],
];
const INTERVENTION_STATUSES = ["Planned", "In Progress", "Completed", "Cancelled"];

// ---------- Rubric ----------
// Score range [min, max] (0.25 steps) that a rubric level covers for one dimension
function rubricLevelRange($maxScore, $level) {
    $quarterSteps = fn($pct) => intdiv($pct * $maxScore * 4 + 99, 100); // ceil(pct% of max) in quarter points, integer maths
    $min = $quarterSteps(RUBRIC_LEVELS[$level]["min_pct"]) / 4;
    $max = isset(RUBRIC_LEVELS[$level + 1]) ? ($quarterSteps(RUBRIC_LEVELS[$level + 1]["min_pct"]) - 1) / 4 : $maxScore;
    return [$min, $max];
}

function rubricLevelFor($maxScore, $score) {
    for ($l = count(RUBRIC_LEVELS); $l > 1; $l--) {
        if ($score >= rubricLevelRange($maxScore, $l)[0]) return $l;
    }
    return 1;
}

function rubricForClient($max) {
    $dims = [];
    foreach ($max as $k => $m) {
        $levels = [];
        foreach (RUBRIC_LEVELS as $l => $info) {
            [$lo, $hi] = rubricLevelRange($m, $l);
            $levels[] = [
                "level" => $l, "en" => $info["en"], "zh" => $info["zh"], "min" => $lo, "max" => $hi,
                "descriptor_en" => RUBRIC_DESCRIPTORS[$k][$l][0], "descriptor_zh" => RUBRIC_DESCRIPTORS[$k][$l][1],
            ];
        }
        $dims[$k] = ["max" => $m, "levels" => $levels];
    }
    return $dims;
}

/**
 * Validates the six dimension scores and, for staff assessments, the rubric level + evidence note of each.
 * Expects $data[dim] = number and $data["evidence"][dim] = {level: 1-4, note: "..."}.
 * Returns [$values, $evidence]; exits with 400 on the first problem.
 */
function validateScores($data, $max, $requireEvidence = true) {
    $values = [];
    $evidence = [];
    foreach ($max as $k => $m) {
        $raw = $data[$k] ?? null;
        if (!is_int($raw) && !is_float($raw) && !(is_string($raw) && is_numeric($raw))) {
            jsonError(400, "{$k}: a score is required / {$k} 必须填写分数");
        }
        $v = (float)$raw;
        if (!is_finite($v) || $v < 0 || $v > $m) jsonError(400, "{$k} must be between 0 and {$m} / {$k} 分数必须在 0-{$m} 之间");
        if (abs($v * 4 - round($v * 4)) > 1e-9) jsonError(400, "{$k} must be in steps of 0.25 / {$k} 分数须以 0.25 为单位");
        $values[$k] = $v;

        if (!$requireEvidence) continue;
        $ev = $data["evidence"][$k] ?? null;
        $level = is_array($ev) ? filter_var($ev["level"] ?? null, FILTER_VALIDATE_INT) : false;
        if ($level === false || !isset(RUBRIC_LEVELS[$level])) jsonError(400, "{$k}: choose a rubric level / {$k} 请选择评分等级");
        [$lo, $hi] = rubricLevelRange($m, $level);
        if ($v < $lo || $v > $hi) {
            jsonError(400, "{$k}: score {$v} does not match level " . RUBRIC_LEVELS[$level]["en"] . " ({$lo}–{$hi}) / {$k} 分数与所选等级不符");
        }
        $note = trim((string)($ev["note"] ?? ""));
        if (mb_strlen($note) < 10) jsonError(400, "{$k}: evidence note of at least 10 characters is required / {$k} 需填写至少 10 字的评分依据");
        if (mb_strlen($note) > 1000) jsonError(400, "{$k}: evidence note is too long (max 1000) / {$k} 评分依据过长");
        $evidence[$k] = ["level" => $level, "note" => $note];
    }
    return [$values, $evidence];
}

// ---------- Which record counts ----------
// The assessment that represents an applicant: highest stage first, then newest. $staffOnly skips self-assessments.
function effectiveSuitability($conn, $applicantId, $staffOnly = false) {
    $where = $staffOnly ? "AND stage <> '" . STAGE_SELF . "'" : "";
    $stmt = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? $where ORDER BY " . STAGE_PRIORITY_SQL . ", created_at DESC, id DESC LIMIT 1");
    $stmt->bind_param("i", $applicantId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function latestAssessment($conn, $studentId) {
    $stmt = $conn->prepare("SELECT * FROM assessments WHERE student_id = ? ORDER BY created_at DESC, id DESC LIMIT 1");
    $stmt->bind_param("i", $studentId);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function decodeEvidence($json) {
    $ev = $json ? json_decode($json, true) : null;
    return is_array($ev) ? $ev : null;
}
// ---------- Applicants ----------
const PRIOR_CODING = ["None", "Basic", "Intermediate"];

// Shared by staff registration here and by the public portal
function validateApplicantFields($data) {
    $f = [
        "code"   => trim((string)($data["applicant_code"] ?? "")),
        "name"   => trim((string)($data["name"] ?? "")),
        "email"  => trim((string)($data["email"] ?? "")),
        "phone"  => trim((string)($data["phone"] ?? "")),
        "intake" => trim((string)($data["intended_intake"] ?? "")),
        "math"   => trim((string)($data["math_background"] ?? "SPM Mathematics")),
        "coding" => trim((string)($data["prior_coding"] ?? "None")),
        "notes"  => trim((string)($data["counsellor_notes"] ?? "")),
    ];
    if ($f["code"] !== "" && !preg_match('/^[A-Za-z0-9-]{3,25}$/', $f["code"])) jsonError(400, "Applicant ID: 3–25 letters, digits or - / 申请编号格式不正确");
    if ($f["name"] === "" || mb_strlen($f["name"]) > 100) jsonError(400, "Name is required (max 100) / 请填写姓名");
    if ($f["intake"] === "" || mb_strlen($f["intake"]) > 30) jsonError(400, "Intended intake is required / 请填写入学季");
    if ($f["email"] !== "" && (!filter_var($f["email"], FILTER_VALIDATE_EMAIL) || strlen($f["email"]) > 120)) jsonError(400, "Invalid email / 邮箱格式不正确");
    if ($f["phone"] !== "" && !preg_match('/^[0-9+\-\s()]{6,30}$/', $f["phone"])) jsonError(400, "Invalid phone number / 电话号码格式不正确");
    if (mb_strlen($f["math"]) > 80) jsonError(400, "Math background is too long / 数学背景过长");
    if (!in_array($f["coding"], PRIOR_CODING, true)) jsonError(400, "Prior coding must be None, Basic or Intermediate / 编程经验选项无效");
    return $f;
}

function insertApplicant($conn, $f) {
    if ($f["code"] === "") {
        // Next free APP<year><nnn> code
        $prefix = "APP" . date("Y");
        $like = $prefix . "%";
        $stmt = $conn->prepare("SELECT MAX(CAST(SUBSTRING(applicant_code, 8) AS UNSIGNED)) AS n FROM applicants WHERE applicant_code LIKE ?");
        $stmt->bind_param("s", $like);
        $stmt->execute();
        $n = (int)$stmt->get_result()->fetch_assoc()["n"];
        $f["code"] = $prefix . str_pad($n + 1, 3, "0", STR_PAD_LEFT);
    }
    $status = "Pending Screening";
    $stmt = $conn->prepare("INSERT INTO applicants (applicant_code, name, email, phone, intended_intake, math_background, prior_coding, counsellor_notes, screening_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("sssssssss", $f["code"], $f["name"], $f["email"], $f["phone"], $f["intake"], $f["math"], $f["coding"], $f["notes"], $status);
    if (!$stmt->execute()) jsonError(400, $conn->errno === 1062 ? "Applicant ID already exists / 申请编号已存在" : $conn->error);
    return [$stmt->insert_id, $f["code"]];
}
?>
