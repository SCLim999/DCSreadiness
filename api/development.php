<?php
// Individual student development profile + intervention tracking
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];
$user = $method === "DELETE" ? requireRole("admin", "leader") : requireRole("admin", "leader", "lecturer");

function findStudent($conn, $id) {
    $stmt = $conn->prepare("SELECT * FROM students WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function findAssessment($conn, $id) {
    if (!$id) return null;
    $stmt = $conn->prepare("SELECT * FROM assessments WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    return $row ?: null;
}

function dimPct($row, $dim, $max) {
    return round($row[$dim] / $max[$dim] * 100, 1);
}

function validDate($s) {
    $d = DateTime::createFromFormat("Y-m-d", (string)$s);
    return $d && $d->format("Y-m-d") === $s;
}

// Responsible person: an active lecturer or programme leader
function validResponsible($conn, $id) {
    $stmt = $conn->prepare("SELECT id FROM users WHERE id = ? AND active = 1 AND role IN ('lecturer', 'leader')");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $ok = (bool)$stmt->get_result()->fetch_row();
    $stmt->close();
    return $ok;
}

// A follow-up must be a later assessment of the same student than the baseline
function validFollowup($conn, $followup, $studentId, $baseline) {
    if (!$followup || (int)$followup["student_id"] !== $studentId) return false;
    if (!$baseline) return true;
    return [$followup["created_at"], (int)$followup["id"]] > [$baseline["created_at"], (int)$baseline["id"]];
}

function logEntry($user, $note) {
    return "[" . date("Y-m-d H:i") . " · {$user["full_name"]}] {$note}";
}

if ($method === "GET") {
    $studentId = (int)($_GET["student_id"] ?? 0);
    $student = findStudent($conn, $studentId);
    if (!$student) jsonError(404, "Student not found / 未找到学生");

    // Profile from the latest assessment (the same record the student list and analytics use)
    $latest = latestAssessment($conn, $studentId);
    $profile = null;
    if ($latest) {
        $index = computeIndex($latest, $MAX_SCORES, $WEIGHTS);
        $dims = [];
        foreach ($MAX_SCORES as $k => $m) {
            $level = rubricLevelFor($m, (float)$latest[$k]);
            $dims[] = [
                "key"         => $k,
                "pct"         => dimPct($latest, $k, $MAX_SCORES),
                "level"       => $level,
                "status_en"   => DEVELOPMENT_STATUS[$level][0],
                "status_zh"   => DEVELOPMENT_STATUS[$level][1],
                "activity_en" => DEVELOPMENT_ACTIVITIES[$k][$level][0],
                "activity_zh" => DEVELOPMENT_ACTIVITIES[$k][$level][1],
            ];
        }
        $profile = [
            "assessment_id"       => (int)$latest["id"],
            "semester"            => $latest["semester"],
            "index"               => $index,
            "category_bi"         => classifyBilingual($index),
            "dimensions"          => $dims,
            "areas_to_strengthen" => count(array_filter($dims, fn($d) => $d["level"] <= 2)),
        ];
    }

    $stmt = $conn->prepare("
        SELECT i.*, ru.full_name AS responsible_name, cu.full_name AS created_by_name,
               b.semester AS b_sem, f.semester AS f_sem
        FROM interventions i
        LEFT JOIN users ru ON ru.id = i.responsible_user_id
        LEFT JOIN users cu ON cu.id = i.created_by
        LEFT JOIN assessments b ON b.id = i.baseline_assessment_id
        LEFT JOIN assessments f ON f.id = i.followup_assessment_id
        WHERE i.student_id = ?
        ORDER BY FIELD(i.status, 'In Progress', 'Planned', 'Completed', 'Cancelled'), i.target_date, i.id
    ");
    $stmt->bind_param("i", $studentId);
    $stmt->execute();
    $res = $stmt->get_result();
    $today = date("Y-m-d");
    $interventions = [];
    while ($r = $res->fetch_assoc()) {
        $dim = $r["dimension"];
        $baseline = findAssessment($conn, (int)$r["baseline_assessment_id"]);
        $followup = findAssessment($conn, (int)$r["followup_assessment_id"]);
        $bPct = $baseline ? dimPct($baseline, $dim, $MAX_SCORES) : null;
        $fPct = $followup ? dimPct($followup, $dim, $MAX_SCORES) : null;
        $interventions[] = [
            "id"                       => (int)$r["id"],
            "dimension"                => $dim,
            "recommended_intervention" => $r["recommended_intervention"],
            "responsible_user_id"      => $r["responsible_user_id"] !== null ? (int)$r["responsible_user_id"] : null,
            "responsible_name"         => $r["responsible_name"],
            "target_date"              => $r["target_date"],
            "status"                   => $r["status"],
            "overdue"                  => $r["target_date"] < $today && in_array($r["status"], ["Planned", "In Progress"], true),
            "progress_notes"           => $r["progress_notes"],
            "baseline"                 => $baseline ? ["id" => (int)$baseline["id"], "semester" => $r["b_sem"], "pct" => $bPct] : null,
            "followup"                 => $followup ? ["id" => (int)$followup["id"], "semester" => $r["f_sem"], "pct" => $fPct] : null,
            "improvement"              => ($bPct !== null && $fPct !== null) ? round($fPct - $bPct, 1) : null,
            "created_by_name"          => $r["created_by_name"],
            "created_at"               => $r["created_at"],
        ];
    }

    $assessments = [];
    $stmt = $conn->prepare("SELECT id, semester, created_at FROM assessments WHERE student_id = ? ORDER BY created_at, id");
    $stmt->bind_param("i", $studentId);
    $stmt->execute();
    foreach ($stmt->get_result()->fetch_all(MYSQLI_ASSOC) as $a) {
        $assessments[] = ["id" => (int)$a["id"], "semester" => $a["semester"], "created_at" => $a["created_at"]];
    }

    $staff = $conn->query("SELECT id, full_name, role FROM users WHERE active = 1 AND role IN ('lecturer', 'leader') ORDER BY full_name")->fetch_all(MYSQLI_ASSOC);
    foreach ($staff as &$s) $s["id"] = (int)$s["id"];

    echo json_encode([
        "student"       => ["id" => (int)$student["id"], "student_id" => $student["student_id"], "name" => $student["name"]],
        "profile"       => $profile,
        "interventions" => $interventions,
        "assessments"   => $assessments,
        "staff"         => $staff,
    ]);
    exit;
}

if ($method === "POST") {
    $data = jsonBody();
    $studentId = (int)($data["student_id"] ?? 0);
    if (!findStudent($conn, $studentId)) jsonError(404, "Student not found / 未找到学生");

    $dim = (string)($data["dimension"] ?? "");
    if (!isset($MAX_SCORES[$dim])) jsonError(400, "Choose a dimension / 请选择维度");
    $text = trim((string)($data["recommended_intervention"] ?? ""));
    if (mb_strlen($text) < 5 || mb_strlen($text) > 2000) jsonError(400, "Recommended intervention: 5–2000 characters / 请填写建议措施（5–2000 字）");
    $responsible = (int)($data["responsible_user_id"] ?? 0);
    if (!validResponsible($conn, $responsible)) jsonError(400, "Choose an active lecturer or programme leader as responsible / 请选择负责讲师");
    $target = (string)($data["target_date"] ?? "");
    if (!validDate($target)) jsonError(400, "Target date must be a valid date (YYYY-MM-DD) / 目标日期无效");
    $status = (string)($data["status"] ?? "Planned");
    if (!in_array($status, INTERVENTION_STATUSES, true)) jsonError(400, "Invalid status / 无效的状态");
    $note = trim((string)($data["progress_note"] ?? ""));
    if (mb_strlen($note) > 2000) jsonError(400, "Progress note is too long (max 2000) / 进度记录过长");
    $log = $note !== "" ? logEntry($user, $note) : null;

    // Baseline = the latest assessment now, so later improvement is measured against it
    $latest = latestAssessment($conn, $studentId);
    $baselineId = $latest ? (int)$latest["id"] : null;
    $createdBy = (int)$user["id"];

    $stmt = $conn->prepare("
        INSERT INTO interventions (student_id, dimension, recommended_intervention, responsible_user_id, target_date, status, progress_notes, baseline_assessment_id, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param("ississsii", $studentId, $dim, $text, $responsible, $target, $status, $log, $baselineId, $createdBy);
    if (!$stmt->execute()) jsonError(400, $conn->error);
    echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    exit;
}

if ($method === "PUT") {
    $data = jsonBody();
    $id = (int)($data["id"] ?? 0);
    $stmt = $conn->prepare("SELECT * FROM interventions WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $cur = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$cur) jsonError(404, "Intervention not found / 未找到辅导记录");

    $text = array_key_exists("recommended_intervention", $data) ? trim((string)$data["recommended_intervention"]) : $cur["recommended_intervention"];
    if (mb_strlen($text) < 5 || mb_strlen($text) > 2000) jsonError(400, "Recommended intervention: 5–2000 characters / 请填写建议措施（5–2000 字）");

    $responsible = array_key_exists("responsible_user_id", $data) ? (int)$data["responsible_user_id"] : (int)$cur["responsible_user_id"];
    if ($responsible !== (int)$cur["responsible_user_id"] && !validResponsible($conn, $responsible)) {
        jsonError(400, "Choose an active lecturer or programme leader as responsible / 请选择负责讲师");
    }

    $target = array_key_exists("target_date", $data) ? (string)$data["target_date"] : $cur["target_date"];
    if (!validDate($target)) jsonError(400, "Target date must be a valid date (YYYY-MM-DD) / 目标日期无效");

    $status = array_key_exists("status", $data) ? (string)$data["status"] : $cur["status"];
    if (!in_array($status, INTERVENTION_STATUSES, true)) jsonError(400, "Invalid status / 无效的状态");

    $followupId = array_key_exists("followup_assessment_id", $data) ? (int)$data["followup_assessment_id"] : (int)$cur["followup_assessment_id"];
    if ($followupId) {
        $followup = findAssessment($conn, $followupId);
        $baseline = findAssessment($conn, (int)$cur["baseline_assessment_id"]);
        if (!validFollowup($conn, $followup, (int)$cur["student_id"], $baseline)) {
            jsonError(400, "Follow-up must be a later assessment of this student than the baseline / 跟进评估须为该学生在基线之后的评估");
        }
    }
    $followupId = $followupId ?: null;

    $note = trim((string)($data["progress_note"] ?? ""));
    if (mb_strlen($note) > 2000) jsonError(400, "Progress note is too long (max 2000) / 进度记录过长");
    $log = $cur["progress_notes"];
    if ($note !== "") $log = logEntry($user, $note) . ($log ? "\n" . $log : "");

    $stmt = $conn->prepare("UPDATE interventions SET recommended_intervention = ?, responsible_user_id = ?, target_date = ?, status = ?, followup_assessment_id = ?, progress_notes = ? WHERE id = ?");
    $stmt->bind_param("sissisi", $text, $responsible, $target, $status, $followupId, $log, $id);
    if (!$stmt->execute()) jsonError(400, $conn->error);
    echo json_encode(["success" => true]);
    exit;
}

if ($method === "DELETE") {
    $id = (int)($_GET["id"] ?? 0);
    $stmt = $conn->prepare("DELETE FROM interventions WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(["success" => true, "deleted" => $stmt->affected_rows]);
    exit;
}

jsonError(405, "Method not allowed");
?>
