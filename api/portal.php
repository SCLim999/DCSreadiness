<?php
// Public endpoint for the applicant portal: no login, so it only ever returns the submitter's own result.
require "config.php";

// Answer key: question id => [dimension, score per option index]. Kept server-side so it is not visible in the page.
const QUIZ_KEY = [
    "p_log1"  => ["logical",       [0, 0, 8.5, 0]],
    "p_log2"  => ["logical",       [8.5, 0, 0]],
    "p_log3"  => ["logical",       [0, 0, 8]],
    "p_ct1"   => ["comp_thinking", [0, 6, 0, 0]],
    "p_ct2"   => ["comp_thinking", [6, 0, 0]],
    "p_math1" => ["mathematics",   [0, 7.5, 0, 0]],
    "p_math2" => ["mathematics",   [0, 7.5, 0]],
    "p_int1"  => ["interest",      [7.5, 7, 7.5, 7.5, 5]],
    "p_int2"  => ["interest",      [7.5, 5.5, 3.5]],
    "p_per1"  => ["persistence",   [1, 2.5, 7.5, 0.5]],
    "p_per2"  => ["persistence",   [7.5, 6, 1.5]],
    "p_rd1"   => ["readiness",     [5, 4, 2.5]],
    "p_rd2"   => ["readiness",     [5, 4, 2.5]],
];
const INTEREST_CHOICES = [
    "Developing a mobile application", "Designing a website", "Understanding how computer systems work",
    "Creating a computer game", "None of the above, but I want to explore computing",
];
const PRACTICAL_ORDER = ["input", "avg", "decide", "display"]; // 2 points per step in the right place
const PRACTICAL_POINTS_PER_STEP = 2;

function findApplicantByCode($conn, $code) {
    $stmt = $conn->prepare("SELECT * FROM applicants WHERE applicant_code = ?");
    $stmt->bind_param("s", $code);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function hasSelfAssessment($conn, $applicantId) {
    $stage = STAGE_SELF;
    $stmt = $conn->prepare("SELECT 1 FROM suitability_assessments WHERE applicant_id = ? AND stage = ? LIMIT 1");
    $stmt->bind_param("is", $applicantId, $stage);
    $stmt->execute();
    $found = (bool)$stmt->get_result()->fetch_row();
    $stmt->close();
    return $found;
}

$method = $_SERVER["REQUEST_METHOD"];

// Lookup by code: says only whether it exists (no personal details)
if ($method === "GET") {
    $code = trim($_GET["code"] ?? "");
    $a = $code !== "" ? findApplicantByCode($conn, $code) : null;
    echo json_encode([
        "found"             => (bool)$a,
        "applicant_code"    => $a ? $a["applicant_code"] : null,
        "intended_intake"   => $a ? $a["intended_intake"] : null,
        "already_submitted" => $a ? hasSelfAssessment($conn, (int)$a["id"]) : false,
    ]);
    exit;
}

if ($method !== "POST") jsonError(405, "Method not allowed");

$data = jsonBody();
$f = validateApplicantFields($data["applicant"] ?? []);

// Score the answers
$answers = is_array($data["answers"] ?? null) ? $data["answers"] : [];
$scores = array_fill_keys(array_keys($MAX_SCORES), 0.0);
$quizAnswers = [];
$interestChoice = "";
foreach (QUIZ_KEY as $qid => [$dim, $optionScores]) {
    $idx = filter_var($answers[$qid] ?? null, FILTER_VALIDATE_INT);
    if ($idx === false || !isset($optionScores[$idx])) jsonError(400, "Please answer every question ({$qid}) / 请完成所有题目");
    $scores[$dim] += $optionScores[$idx];
    $quizAnswers[$qid] = chr(65 + $idx);
    if ($qid === "p_int1") $interestChoice = INTEREST_CHOICES[$idx];
}

$sequence = is_array($data["sequence"] ?? null) ? array_values($data["sequence"]) : [];
if (count($sequence) !== count(PRACTICAL_ORDER)) jsonError(400, "Please complete the practical challenge / 请完成实操挑战");
$practicalPoints = 0;
foreach (PRACTICAL_ORDER as $i => $step) {
    if (($sequence[$i] ?? null) === $step) $practicalPoints += PRACTICAL_POINTS_PER_STEP;
}
$scores["comp_thinking"] = min($MAX_SCORES["comp_thinking"], $scores["comp_thinking"] + $practicalPoints);

$explanation = mb_substr(trim((string)($data["explanation"] ?? "")), 0, 2000);
$seqText = implode(" -> ", array_map(fn($s) => preg_replace('/[^a-z]/', '', (string)$s), $sequence));
$practicalNotes = "Sequence: [{$seqText}] | Tested in Simulator: " . (!empty($data["sim_tested"]) ? "Yes" : "No") . " | Explanation: " . ($explanation ?: "N/A");

// Evidence for each dimension: the rubric level the score falls in and the answers it came from
$evidence = [];
foreach ($MAX_SCORES as $k => $m) {
    $picked = [];
    foreach (QUIZ_KEY as $qid => [$dim]) if ($dim === $k) $picked[] = "{$qid}={$quizAnswers[$qid]}";
    $note = "Auto-scored from portal answers: " . implode(", ", $picked);
    if ($k === "comp_thinking") $note .= "; practical sequence {$practicalPoints}/" . (PRACTICAL_POINTS_PER_STEP * count(PRACTICAL_ORDER));
    $evidence[$k] = ["level" => rubricLevelFor($m, $scores[$k]), "note" => $note];
}

// Find or register the applicant
$conn->begin_transaction();
$existing = $f["code"] !== "" ? findApplicantByCode($conn, $f["code"]) : null;
if ($existing) {
    // Someone who knows only the code must not be able to submit as that applicant
    $matches = $existing["email"] !== ""
        ? strcasecmp($existing["email"], $f["email"]) === 0
        : strcasecmp(trim($existing["name"]), $f["name"]) === 0;
    if (!$matches) {
        $conn->rollback();
        jsonError(403, "Your details do not match this Applicant ID. Use the email (or name) your counsellor registered. / 资料与该申请编号不符，请使用登记时的邮箱或姓名。");
    }
    if (hasSelfAssessment($conn, (int)$existing["id"])) {
        $conn->rollback();
        jsonError(409, "A self-assessment has already been submitted for this Applicant ID. Please contact your counsellor. / 该申请编号已提交过自测，请联系招生辅导员。");
    }
    $applicantId = (int)$existing["id"];
    $applicant = $existing;
} else {
    $f["notes"] = "Submitted via Standalone Applicant Self-Assessment Portal.";
    [$applicantId, $code] = insertApplicant($conn, $f);
    $applicant = ["applicant_code" => $code, "name" => $f["name"], "intended_intake" => $f["intake"], "screening_status" => "Pending Screening"];
}

$stage = STAGE_SELF;
$task = "Simple Student Grade Calculator";
$assessor = "Applicant Self-Assessment";
$remarks = "Completed 90-min suitability & practical self-assessment portal.";
$quizJson = json_encode($quizAnswers);
$evidenceJson = json_encode($evidence, JSON_UNESCAPED_UNICODE);
$stmt = $conn->prepare("
    INSERT INTO suitability_assessments
        (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness,
         practical_task, practical_notes, interest_choice, quiz_answers, assessor_name, remarks, evidence)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
");
$stmt->bind_param(
    "isddddddsssssss",
    $applicantId, $stage,
    $scores["logical"], $scores["comp_thinking"], $scores["mathematics"],
    $scores["interest"], $scores["persistence"], $scores["readiness"],
    $task, $practicalNotes, $interestChoice, $quizJson, $assessor, $remarks, $evidenceJson
);
if (!$stmt->execute()) {
    $conn->rollback();
    jsonError(400, $conn->error);
}
if (STATUS_RANK["Self-Assessed"] > (STATUS_RANK[$applicant["screening_status"]] ?? 0)) {
    $status = "Self-Assessed";
    $upd = $conn->prepare("UPDATE applicants SET screening_status = ? WHERE id = ?");
    $upd->bind_param("si", $status, $applicantId);
    $upd->execute();
}
$conn->commit();

$score = computeIndex($scores, $MAX_SCORES, $WEIGHTS);
$remedial = remedialActions($scores, $MAX_SCORES);
echo json_encode([
    "applicant" => [
        "applicant_code"  => $applicant["applicant_code"],
        "name"            => $applicant["name"],
        "intended_intake" => $applicant["intended_intake"],
    ],
    "latest" => [
        "readiness_score" => $score,
        "category_bi"     => classifyBilingual($score),
        "percentages"     => dimensionPercentages($scores, $MAX_SCORES),
        "outcome"         => suitabilityOutcome($score, $remedial),
    ],
]);
?>
