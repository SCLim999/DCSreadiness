<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "POST") {
    $data = json_decode(file_get_contents("php://input"), true);
    if (!$data || !isset($data["student_id"], $data["semester"])) {
        http_response_code(400);
        echo json_encode(["error" => "缺少 student_id 或 semester"]);
        exit;
    }

    $values = [];
    foreach ($MAX_SCORES as $k => $m) {
        $v = floatval($data[$k] ?? 0);
        if ($v < 0 || $v > $m) {
            http_response_code(400);
            echo json_encode(["error" => "{$k} 分数必须在 0-{$m} 之间"]);
            exit;
        }
        $values[$k] = $v;
    }

    $stmt = $conn->prepare("
        INSERT INTO assessments (student_id, semester, logical, comp_thinking, mathematics, interest, persistence, readiness)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $stmt->bind_param(
        "isdddddd",
        $data["student_id"], $data["semester"],
        $values["logical"], $values["comp_thinking"], $values["mathematics"],
        $values["interest"], $values["persistence"], $values["readiness"]
    );

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    } else {
        http_response_code(400);
        echo json_encode(["error" => $conn->error]);
    }
    exit;
}

if ($method === "GET" && isset($_GET["student_id"])) {
    $sid = (int)$_GET["student_id"];
    $stmt = $conn->prepare("SELECT * FROM assessments WHERE student_id = ? ORDER BY created_at");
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
        ];
    }
    echo json_encode($rows);
    exit;
}
?>