<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "POST") {
    $data = json_decode(file_get_contents("php://input"), true);
    if (!$data || empty($data["applicant_id"]) || empty($data["stage"])) {
        http_response_code(400);
        echo json_encode(["error" => "applicant_id and stage are required / 缺少 applicant_id 或 stage"]);
        exit;
    }

    $applicantId = (int)$data["applicant_id"];
    $stage = trim($data["stage"]);
    if (!in_array($stage, ["Applicant Self-Assessment", "Counsellor Screening", "DCS Leader Evaluation"], true)) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid stage / 无效的评估阶段"]);
        exit;
    }

    $values = [];
    foreach ($MAX_SCORES as $k => $m) {
        $v = floatval($data[$k] ?? 0);
        if ($v < 0 || $v > $m) {
            http_response_code(400);
            echo json_encode(["error" => "{$k} must be between 0 and {$m} / {$k} 分数必须在 0-{$m} 之间"]);
            exit;
        }
        $values[$k] = $v;
    }

    $practicalTask = trim($data["practical_task"] ?? "Simple Student Grade Calculator");
    $practicalNotes = trim($data["practical_notes"] ?? "");
    $interestChoice = trim($data["interest_choice"] ?? "");
    $quizAnswers = isset($data["quiz_answers"]) ? json_encode($data["quiz_answers"], JSON_UNESCAPED_UNICODE) : null;
    $assessorName = trim($data["assessor_name"] ?? ($stage === "Counsellor Screening" ? "Admission Counsellor" : "DCS Programme Leader"));
    $remarks = trim($data["remarks"] ?? "");

    $stmt = $conn->prepare("
        INSERT INTO suitability_assessments
            (applicant_id, stage, logical, comp_thinking, mathematics, interest, persistence, readiness,
             practical_task, practical_notes, interest_choice, quiz_answers, assessor_name, remarks)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param(
        "isddddddssssss",
        $applicantId, $stage,
        $values["logical"], $values["comp_thinking"], $values["mathematics"],
        $values["interest"], $values["persistence"], $values["readiness"],
        $practicalTask, $practicalNotes, $interestChoice, $quizAnswers, $assessorName, $remarks
    );

    if ($stmt->execute()) {
        if ($stage === "DCS Leader Evaluation") {
            $newStatus = "Leader Evaluated";
        } elseif ($stage === "Counsellor Screening") {
            $newStatus = "Screened";
        } else {
            $newStatus = "Self-Assessed";
        }
        $upd = $conn->prepare("UPDATE applicants SET screening_status = ? WHERE id = ?");
        $upd->bind_param("si", $newStatus, $applicantId);
        $upd->execute();
        $upd->close();

        $score = computeIndex($values, $MAX_SCORES, $WEIGHTS);
        echo json_encode([
            "success" => true,
            "id" => $stmt->insert_id,
            "readiness_score" => $score,
            "category" => classify($score),
            "category_bi" => classifyBilingual($score)
        ]);
    } else {
        http_response_code(400);
        echo json_encode(["error" => $conn->error]);
    }
    exit;
}

if ($method === "GET" && isset($_GET["applicant_id"])) {
    $aid = (int)$_GET["applicant_id"];
    $stmtA = $conn->prepare("SELECT * FROM applicants WHERE id = ?");
    $stmtA->bind_param("i", $aid);
    $stmtA->execute();
    $applicant = $stmtA->get_result()->fetch_assoc();
    $stmtA->close();

    if (!$applicant) {
        http_response_code(404);
        echo json_encode(["error" => "Applicant not found / 未找到申请人"]);
        exit;
    }

    $stmt = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? ORDER BY created_at ASC, id ASC");
    $stmt->bind_param("i", $aid);
    $stmt->execute();
    $res = $stmt->get_result();

    $history = [];
    while ($r = $res->fetch_assoc()) {
        $score = computeIndex($r, $MAX_SCORES, $WEIGHTS);
        $remedial = remedialActions($r, $MAX_SCORES);
        $history[] = [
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
            "practical_task"  => $r["practical_task"],
            "practical_notes" => $r["practical_notes"],
            "interest_choice" => $r["interest_choice"],
            "assessor_name"   => $r["assessor_name"],
            "remarks"         => $r["remarks"],
            "created_at"      => $r["created_at"],
        ];
    }

    echo json_encode([
        "applicant" => $applicant,
        "history"   => $history,
        "latest"    => !empty($history) ? $history[count($history) - 1] : null
    ]);
    exit;
}

if ($method === "GET") {
    // Intake-wide suitability analytics (supports optional ?intake= filter)
    $intakeFilter = trim($_GET["intake"] ?? "");
    $intakes = [];
    $intakeRes = $conn->query("SELECT DISTINCT intended_intake FROM applicants ORDER BY intended_intake DESC");
    while ($ir = $intakeRes->fetch_assoc()) {
        if ($ir["intended_intake"] !== "") $intakes[] = $ir["intended_intake"];
    }

    $avg = [];
    foreach ($MAX_SCORES as $k => $m) {
        if ($intakeFilter !== "") {
            $stmtAvg = $conn->prepare("SELECT AVG(sa.$k) AS v FROM suitability_assessments sa JOIN applicants a ON sa.applicant_id = a.id WHERE a.intended_intake = ?");
            $stmtAvg->bind_param("s", $intakeFilter);
            $stmtAvg->execute();
            $row = $stmtAvg->get_result()->fetch_assoc();
            $stmtAvg->close();
        } else {
            $res = $conn->query("SELECT AVG($k) AS v FROM suitability_assessments");
            $row = $res->fetch_assoc();
        }
        $avg[$k] = ($row["v"] !== null) ? round($row["v"] / $m * 100, 1) : 0;
    }

    $categories = ["A" => 0, "B" => 0, "C" => 0, "D" => 0];
    $supportList = [];
    if ($intakeFilter !== "") {
        $stmtList = $conn->prepare("SELECT * FROM applicants WHERE intended_intake = ? ORDER BY id DESC");
        $stmtList->bind_param("s", $intakeFilter);
        $stmtList->execute();
        $res = $stmtList->get_result();
    } else {
        $res = $conn->query("SELECT * FROM applicants ORDER BY id DESC");
    }
    $totalApplicants = 0;
    $evaluatedCount = 0;

    while ($a = $res->fetch_assoc()) {
        $totalApplicants++;
        $stmt = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? ORDER BY CASE WHEN stage = 'DCS Leader Evaluation' THEN 1 ELSE 2 END, created_at DESC LIMIT 1");
        $stmt->bind_param("i", $a["id"]);
        $stmt->execute();
        $latest = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if (!$latest) continue;
        $evaluatedCount++;
        $score = computeIndex($latest, $MAX_SCORES, $WEIGHTS);
        if ($score >= 80) $categories["A"]++;
        elseif ($score >= 65) $categories["B"]++;
        elseif ($score >= 50) $categories["C"]++;
        else $categories["D"]++;

        if ($score < 65) {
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
        "intakes"          => $intakes,
        "intake_filter"    => $intakeFilter,
        "total_applicants" => $totalApplicants,
        "evaluated_count"  => $evaluatedCount,
        "avg_dimensions"   => $avg,
        "categories"       => $categories,
        "support_list"     => $supportList,
    ]);
    exit;
}
?>
