<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    $rows = [];
    $res = $conn->query("SELECT * FROM students ORDER BY student_id");
    while ($s = $res->fetch_assoc()) {
        $stmt = $conn->prepare("SELECT * FROM assessments WHERE student_id = ? ORDER BY created_at DESC LIMIT 1");
        $stmt->bind_param("i", $s["id"]);
        $stmt->execute();
        $latest = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        $index = $latest ? computeIndex($latest, $MAX_SCORES, $WEIGHTS) : null;

        $rows[] = [
            "id"         => (int)$s["id"],
            "student_id" => $s["student_id"],
            "name"       => $s["name"],
            "intake"     => $s["intake"],
            "index_score"=> $index,
            "grade"      => $index !== null ? classify($index) : null,
        ];
    }
    echo json_encode($rows);
    exit;
}

if ($method === "POST") {
    $data = json_decode(file_get_contents("php://input"), true);
    if (!$data || empty($data["student_id"]) || empty($data["name"]) || empty($data["intake"])) {
        http_response_code(400);
        echo json_encode(["error" => "缺少必填字段"]);
        exit;
    }
    $stmt = $conn->prepare("INSERT INTO students (student_id, name, intake) VALUES (?, ?, ?)");
    $stmt->bind_param("sss", $data["student_id"], $data["name"], $data["intake"]);
    if ($stmt->execute()) {
        echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    } else {
        http_response_code(400);
        echo json_encode(["error" => $conn->error]);
    }
    exit;
}

if ($method === "DELETE") {
    $id = (int)($_GET["id"] ?? 0);
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(["error" => "无效的 id"]);
        exit;
    }
    $stmt = $conn->prepare("DELETE FROM students WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(["success" => true]);
    exit;
}
?>