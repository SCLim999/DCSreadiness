<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "POST") {
    $data = jsonBody();
    $applicantId = (int)($data["applicant_id"] ?? 0);
    $stage = trim((string)($data["stage"] ?? ""));
    if ($applicantId <= 0 || $stage === "") jsonError(400, "applicant_id and stage are required / 缺少 applicant_id 或 stage");

    // Self-assessments come only from the public portal (portal.php), which scores the answers itself
    $stageRoles = [
        STAGE_COUNSELLOR => ["admin", "leader", "counsellor"],
        STAGE_LEADER     => ["admin", "leader"],
    ];
    if (!isset($stageRoles[$stage])) jsonError(400, "Invalid stage / 无效的评估阶段");
    $user = requireRole(...$stageRoles[$stage]);

    $stmt = $conn->prepare("SELECT id, screening_status FROM applicants WHERE id = ?");
    $stmt->bind_param("i", $applicantId);
    $stmt->execute();
    $applicant = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$applicant) jsonError(404, "Applicant not found / 未找到申请人");

    [$values, $evidence] = validateScores($data, $MAX_SCORES, true);

    $practicalTask = trim((string)($data["practical_task"] ?? "Simple Student Grade Calculator"));
    $practicalNotes = trim((string)($data["practical_notes"] ?? ""));
    $interestChoice = trim((string)($data["interest_choice"] ?? ""));
    $remarks = trim((string)($data["remarks"] ?? ""));
    if ($practicalTask === "" || mb_strlen($practicalTask) > 120) jsonError(400, "Practical task is required (max 120) / 请填写实操任务");
    if (mb_strlen($interestChoice) > 150) jsonError(400, "Interest choice is too long (max 150) / 兴趣方向过长");
    if (mb_strlen($practicalNotes) > 5000 || mb_strlen($remarks) > 5000) jsonError(400, "Notes are too long (max 5000) / 备注过长");
    $assessorName = $user["full_name"]; // recorded from the login, not typed in
    $assessorId = (int)$user["id"];
    $evidenceJson = json_encode($evidence, JSON_UNESCAPED_UNICODE);

    $stmt = $conn->prepare("
        INSERT INTO suitability_assessments
            (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness,
             practical_task, practical_notes, interest_choice, assessor_name, remarks, evidence, assessor_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param(
        "isddddddssssssi",
        $applicantId, $stage,
        $values["logical"], $values["comp_thinking"], $values["mathematics"],
        $values["interest"], $values["persistence"], $values["readiness"],
        $practicalTask, $practicalNotes, $interestChoice, $assessorName, $remarks, $evidenceJson, $assessorId
    );
    if (!$stmt->execute()) jsonError(400, $conn->error);
    $newId = $stmt->insert_id;

    // Status only moves forward: a later screening never undoes a leader evaluation
    $newStatus = $stage === STAGE_LEADER ? "Leader Evaluated" : "Screened";
    if (STATUS_RANK[$newStatus] > (STATUS_RANK[$applicant["screening_status"]] ?? 0)) {
        $upd = $conn->prepare("UPDATE applicants SET screening_status = ? WHERE id = ?");
        $upd->bind_param("si", $newStatus, $applicantId);
        $upd->execute();
        $upd->close();
    }

    $score = computeIndex($values, $MAX_SCORES, $WEIGHTS);
    echo json_encode([
        "success" => true,
        "id" => $newId,
        "readiness_score" => $score,
        "category" => classify($score),
        "category_bi" => classifyBilingual($score)
    ]);
    exit;
}

if ($method === "GET" && isset($_GET["applicant_id"])) {
    requireRole("admin", "leader", "counsellor");
    $aid = (int)$_GET["applicant_id"];
    $stmtA = $conn->prepare("SELECT * FROM applicants WHERE id = ?");
    $stmtA->bind_param("i", $aid);
    $stmtA->execute();
    $applicant = $stmtA->get_result()->fetch_assoc();
    $stmtA->close();
    if (!$applicant) jsonError(404, "Applicant not found / 未找到申请人");

    $stmt = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? ORDER BY created_at ASC, id ASC");
    $stmt->bind_param("i", $aid);
    $stmt->execute();
    $res = $stmt->get_result();

    $effective = effectiveSuitability($conn, $aid);
    $history = [];
    $latest = null;
    while ($r = $res->fetch_assoc()) {
        $score = computeIndex($r, $MAX_SCORES, $WEIGHTS);
        $remedial = remedialActions($r, $MAX_SCORES);
        $entry = [
            "id"              => (int)$r["id"],
            "stage"           => $r["stage"],
            "raw_scores"      => array_combine(
                array_keys($MAX_SCORES),
                array_map(fn($k) => (float)$r[$k], array_keys($MAX_SCORES))
            ),
            "percentages"     => dimensionPercentages($r, $MAX_SCORES),
            "readiness_score" => $score,
            "category"        => classify($score),
            "category_bi"     => classifyBilingual($score),
            "remedial"        => $remedial,
            "outcome"         => suitabilityOutcome($score, $remedial),
            "evidence"        => decodeEvidence($r["evidence"]),
            "practical_task"  => $r["practical_task"],
            "practical_notes" => $r["practical_notes"],
            "interest_choice" => $r["interest_choice"],
            "assessor_name"   => $r["assessor_name"],
            "remarks"         => $r["remarks"],
            "created_at"      => $r["created_at"],
        ];
        $history[] = $entry;
        if ($effective && (int)$r["id"] === (int)$effective["id"]) $latest = $entry;
    }

    // "latest" is the record that counts (same rule as the applicant list and analytics)
    echo json_encode(["applicant" => $applicant, "history" => $history, "latest" => $latest]);
    exit;
}

if ($method === "GET") {
    requireRole("admin", "leader", "counsellor");
    // Intake-wide suitability analytics (supports optional ?intake= filter)
    $intakeFilter = trim($_GET["intake"] ?? "");
    $intakes = [];
    $intakeRes = $conn->query("SELECT DISTINCT intended_intake FROM applicants ORDER BY intended_intake DESC");
    while ($ir = $intakeRes->fetch_assoc()) {
        if ($ir["intended_intake"] !== "") $intakes[] = $ir["intended_intake"];
    }

    if ($intakeFilter !== "") {
        $stmtList = $conn->prepare("SELECT * FROM applicants WHERE intended_intake = ? ORDER BY id DESC");
        $stmtList->bind_param("s", $intakeFilter);
        $stmtList->execute();
        $res = $stmtList->get_result();
    } else {
        $res = $conn->query("SELECT * FROM applicants ORDER BY id DESC");
    }

    // Every figure below uses the same set: each applicant's counting staff assessment (self-assessments excluded)
    $categories = ["A" => 0, "B" => 0, "C" => 0, "D" => 0];
    $supportList = [];
    $evaluatedRows = [];
    $totalApplicants = 0;
    $selfAssessedOnly = 0;

    while ($a = $res->fetch_assoc()) {
        $totalApplicants++;
        $latest = effectiveSuitability($conn, (int)$a["id"], true);
        if (!$latest) {
            if (effectiveSuitability($conn, (int)$a["id"])) $selfAssessedOnly++;
            continue;
        }
        $evaluatedRows[] = $latest;
        $score = computeIndex($latest, $MAX_SCORES, $WEIGHTS);
        $categories[classifyLetter($score)]++;

        if ($score < APPLICANT_SUPPORT_BELOW) {
            $supportList[] = [
                "id"               => (int)$a["id"],
                "applicant_code"   => $a["applicant_code"],
                "name"             => $a["name"],
                "intended_intake"  => $a["intended_intake"],
                "screening_status" => $a["screening_status"],
                "score"            => $score,
                "category_bi"      => classifyBilingual($score),
                "remedial"         => remedialActions($latest, $MAX_SCORES),
            ];
        }
    }

    echo json_encode([
        "intakes"            => $intakes,
        "intake_filter"      => $intakeFilter,
        "total_applicants"   => $totalApplicants,
        "evaluated_count"    => count($evaluatedRows),
        "self_assessed_only" => $selfAssessedOnly,
        "avg_dimensions"     => averagePercentages($evaluatedRows, $MAX_SCORES),
        "categories"         => $categories,
        "support_list"       => $supportList,
    ]);
    exit;
}

jsonError(405, "Method not allowed");
?>
