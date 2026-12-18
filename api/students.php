<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    requireRole("admin", "leader", "lecturer");
    $rows = [];
    $res = $conn->query("SELECT * FROM students ORDER BY student_id");
    while ($s = $res->fetch_assoc()) {
        $latest = latestAssessment($conn, (int)$s["id"]);
        $index = $latest ? computeIndex($latest, $MAX_SCORES, $WEIGHTS) : null;

        $rows[] = [
            "id"          => (int)$s["id"],
            "student_id"  => $s["student_id"],
            "name"        => $s["name"],
            "intake"      => $s["intake"],
            "index_score" => $index,
            "grade"       => classify($index),
            "at_risk"     => $index !== null && $index < STUDENT_AT_RISK_BELOW,
        ];
    }
    echo json_encode($rows);
    exit;
}

if ($method === "POST") {
    requireRole("admin", "leader", "lecturer");
    $data = jsonBody();
    $sid = trim((string)($data["student_id"] ?? ""));
    $name = trim((string)($data["name"] ?? ""));
    $intake = trim((string)($data["intake"] ?? ""));
    if (!preg_match('/^[A-Za-z0-9-]{3,20}$/', $sid)) jsonError(400, "Student ID: 3–20 letters, digits or - / 学号格式不正确");
    if ($name === "" || mb_strlen($name) > 100) jsonError(400, "Name is required (max 100) / 请填写姓名");
    if ($intake === "" || mb_strlen($intake) > 20) jsonError(400, "Intake is required (max 20) / 请填写入学季");
    $stmt = $conn->prepare("INSERT INTO students (student_id, name, intake) VALUES (?, ?, ?)");
    $stmt->bind_param("sss", $sid, $name, $intake);
    if (!$stmt->execute()) jsonError(400, $conn->errno === 1062 ? "Student ID already exists / 学号已存在" : $conn->error);
    echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    exit;
}

if ($method === "DELETE") {
    requireRole("admin", "leader");
    $id = (int)($_GET["id"] ?? 0);
    if ($id <= 0) jsonError(400, "Invalid ID / 无效的 id");
    $stmt = $conn->prepare("DELETE FROM students WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(["success" => true]);
    exit;
}

jsonError(405, "Method not allowed");
?>
