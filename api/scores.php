<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "POST") {
    $user = requireRole("admin", "leader", "lecturer");
    $data = jsonBody();
    $studentId = (int)($data["student_id"] ?? 0);
    $semester = trim((string)($data["semester"] ?? ""));
    if ($studentId <= 0 || $semester === "") jsonError(400, "student_id and semester are required / 缺少 student_id 或 semester");
    if (mb_strlen($semester) > 50) jsonError(400, "Semester is too long (max 50) / 学期名称过长");

    $stmt = $conn->prepare("SELECT id FROM students WHERE id = ?");
    $stmt->bind_param("i", $studentId);
    $stmt->execute();
    $exists = (bool)$stmt->get_result()->fetch_row();
    $stmt->close();
    if (!$exists) jsonError(404, "Student not found / 未找到学生");

    // One record per semester, so the latest-record rule is unambiguous
    $stmt = $conn->prepare("SELECT 1 FROM assessments WHERE student_id = ? AND semester = ?");
    $stmt->bind_param("is", $studentId, $semester);
    $stmt->execute();
    $dup = (bool)$stmt->get_result()->fetch_row();
    $stmt->close();
    if ($dup) jsonError(409, "This student already has a record for {$semester} / 该学生已有 {$semester} 的记录");

    [$values, $evidence] = validateScores($data, $MAX_SCORES, true);
    $evidenceJson = json_encode($evidence, JSON_UNESCAPED_UNICODE);
    $assessorId = (int)$user["id"];

    $stmt = $conn->prepare("
        INSERT INTO assessments (student_id, semester, logical, comp_thinking, mathematics, interest, persistence, readiness, evidence, assessor_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param(
        "isddddddsi",
        $studentId, $semester,
        $values["logical"], $values["comp_thinking"], $values["mathematics"],
        $values["interest"], $values["persistence"], $values["readiness"],
        $evidenceJson, $assessorId
    );
    if (!$stmt->execute()) jsonError(400, $conn->error);
    echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    exit;
}

if ($method === "GET" && isset($_GET["student_id"])) {
    requireRole("admin", "leader", "lecturer");
    $sid = (int)$_GET["student_id"];
    $stmt = $conn->prepare("
        SELECT a.*, u.full_name AS assessor_name
        FROM assessments a LEFT JOIN users u ON u.id = a.assessor_user_id
        WHERE a.student_id = ? ORDER BY a.created_at, a.id
    ");
    $stmt->bind_param("i", $sid);
    $stmt->execute();
    $res = $stmt->get_result();

    $rows = [];
    while ($r = $res->fetch_assoc()) {
        $index = computeIndex($r, $MAX_SCORES, $WEIGHTS);
        $rows[] = [
            "semester" => $r["semester"],
            "scores"   => array_map(fn($k) => (float)$r[$k], array_keys($MAX_SCORES)),
            "index"    => $index,
            "grade"    => classify($index),
            "remedial" => remedialActions($r, $MAX_SCORES),
            "evidence" => decodeEvidence($r["evidence"]),
            "assessor_name" => $r["assessor_name"],
        ];
    }
    echo json_encode($rows);
    exit;
}

jsonError(405, "Method not allowed");
?>
