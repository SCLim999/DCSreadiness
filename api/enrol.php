<?php
require "config.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    http_response_code(405);
    echo json_encode(["error" => "Method not allowed"]);
    exit;
}

$data = json_decode(file_get_contents("php://input"), true);
$applicantId = (int)($data["applicant_id"] ?? 0);
$studentCode = trim($data["student_id"] ?? "");

if ($applicantId <= 0 || $studentCode === "") {
    http_response_code(400);
    echo json_encode(["error" => "applicant_id and student_id are required / 缺少申请人 ID 或学号"]);
    exit;
}

$stmt = $conn->prepare("SELECT * FROM applicants WHERE id = ?");
$stmt->bind_param("i", $applicantId);
$stmt->execute();
$app = $stmt->get_result()->fetch_assoc();
$stmt->close();

if (!$app) {
    http_response_code(404);
    echo json_encode(["error" => "Applicant not found / 未找到申请人"]);
    exit;
}

// Insert into enrolled students table
$ins = $conn->prepare("INSERT INTO students (student_id, name, intake) VALUES (?, ?, ?)");
$ins->bind_param("sss", $studentCode, $app["name"], $app["intended_intake"]);
if (!$ins->execute()) {
    http_response_code(400);
    echo json_encode(["error" => "Failed to enrol (Student ID may already exist): " . $conn->error]);
    exit;
}
$newStudentDbId = $ins->insert_id;
$ins->close();

// Copy latest suitability assessment as Baseline / Admission record in assessments
$stmtL = $conn->prepare("SELECT * FROM suitability_assessments WHERE applicant_id = ? ORDER BY CASE WHEN stage = 'DCS Leader Evaluation' THEN 1 ELSE 2 END, created_at DESC LIMIT 1");
$stmtL->bind_param("i", $applicantId);
$stmtL->execute();
$latest = $stmtL->get_result()->fetch_assoc();
$stmtL->close();

if ($latest) {
    $sem = "Admission Baseline";
    $insA = $conn->prepare("
        INSERT INTO assessments (student_id, semester, logical, comp_thinking, mathematics, interest, persistence, readiness)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $insA->bind_param(
        "isdddddd",
        $newStudentDbId, $sem,
        $latest["logical"], $latest["comp_thinking"], $latest["mathematics"],
        $latest["interest"], $latest["persistence"], $latest["readiness"]
    );
    $insA->execute();
    $insA->close();
}

echo json_encode([
    "success" => true,
    "student_db_id" => $newStudentDbId,
    "student_id" => $studentCode,
    "baseline_copied" => (bool)$latest
]);
?>
