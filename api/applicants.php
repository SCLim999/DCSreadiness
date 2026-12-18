<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    $rows = [];
    $codeFilter = trim($_GET["code"] ?? "");
    $intakeFilter = trim($_GET["intake"] ?? "");
    if ($codeFilter !== "") {
        $stmt = $conn->prepare("SELECT * FROM applicants WHERE applicant_code = ? LIMIT 1");
        $stmt->bind_param("s", $codeFilter);
        $stmt->execute();
        $res = $stmt->get_result();
    } elseif ($intakeFilter !== "") {
        $stmt = $conn->prepare("SELECT * FROM applicants WHERE intended_intake = ? ORDER BY created_at DESC, id DESC");
        $stmt->bind_param("s", $intakeFilter);
        $stmt->execute();
        $res = $stmt->get_result();
    } else {
        $res = $conn->query("SELECT * FROM applicants ORDER BY created_at DESC, id DESC");
    }

    while ($a = $res->fetch_assoc()) {
        $stmt2 = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? ORDER BY CASE WHEN stage = 'DCS Leader Evaluation' THEN 1 ELSE 2 END, created_at DESC LIMIT 1");
        $stmt2->bind_param("i", $a["id"]);
        $stmt2->execute();
        $latest = $stmt2->get_result()->fetch_assoc();
        $stmt2->close();

        $score = $latest ? computeIndex($latest, $MAX_SCORES, $WEIGHTS) : null;
        $remedial = $latest ? remedialActions($latest, $MAX_SCORES) : [];

        $rows[] = [
            "id"               => (int)$a["id"],
            "applicant_code"   => $a["applicant_code"],
            "name"             => $a["name"],
            "email"            => $a["email"],
            "phone"            => $a["phone"],
            "intended_intake"  => $a["intended_intake"],
            "math_background"  => $a["math_background"],
            "prior_coding"     => $a["prior_coding"],
            "counsellor_notes" => $a["counsellor_notes"],
            "screening_status" => $a["screening_status"],
            "latest_stage"     => $latest ? $latest["stage"] : null,
            "readiness_score"  => $score,
            "category"         => $score !== null ? classify($score) : null,
            "category_bi"      => $score !== null ? classifyBilingual($score) : null,
            "remedial"         => $remedial,
            "created_at"       => $a["created_at"],
        ];
    }
    echo json_encode($rows);
    exit;
}

if ($method === "POST") {
    $data = json_decode(file_get_contents("php://input"), true);
    if (!$data || empty($data["applicant_code"]) || empty($data["name"]) || empty($data["intended_intake"])) {
        http_response_code(400);
        echo json_encode(["error" => "Applicant ID, Name, and Intended Intake are required / 申请编号、姓名和入学季为必填项"]);
        exit;
    }

    $code = trim($data["applicant_code"]);
    $name = trim($data["name"]);
    $email = trim($data["email"] ?? "");
    $phone = trim($data["phone"] ?? "");
    $intake = trim($data["intended_intake"]);
    $mathBg = trim($data["math_background"] ?? "SPM Mathematics");
    $coding = trim($data["prior_coding"] ?? "None");
    $notes = trim($data["counsellor_notes"] ?? "");
    $status = "Pending Screening";

    $stmt = $conn->prepare("INSERT INTO applicants (applicant_code, name, email, phone, intended_intake, math_background, prior_coding, counsellor_notes, screening_status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("sssssssss", $code, $name, $email, $phone, $intake, $mathBg, $coding, $notes, $status);

    if ($stmt->execute()) {
        echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    } else {
        http_response_code(400);
        echo json_encode(["error" => $conn->error]);
    }
    exit;
}

if ($method === "PUT") {
    $data = json_decode(file_get_contents("php://input"), true);
    $id = (int)($data["id"] ?? 0);
    if ($id <= 0) {
        http_response_code(400);
        echo json_encode(["error" => "Invalid applicant ID / 无效的申请人 ID"]);
        exit;
    }
    $notes = trim($data["counsellor_notes"] ?? "");
    $status = trim($data["screening_status"] ?? "Screened");
    $stmt = $conn->prepare("UPDATE applicants SET counsellor_notes = ?, screening_status = ? WHERE id = ?");
    $stmt->bind_param("ssi", $notes, $status, $id);
    if ($stmt->execute()) {
        echo json_encode(["success" => true]);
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
        echo json_encode(["error" => "Invalid ID / 无效的 ID"]);
        exit;
    }
    $stmt = $conn->prepare("DELETE FROM applicants WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(["success" => true]);
    exit;
}
?>
