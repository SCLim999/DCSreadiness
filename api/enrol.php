<?php
require "config.php";

if ($_SERVER["REQUEST_METHOD"] !== "POST") jsonError(405, "Method not allowed");
requireRole("admin", "leader");

$data = jsonBody();
$applicantId = (int)($data["applicant_id"] ?? 0);
$studentCode = trim((string)($data["student_id"] ?? ""));

if ($applicantId <= 0 || $studentCode === "") jsonError(400, "applicant_id and student_id are required / 缺少申请人 ID 或学号");
if (!preg_match('/^[A-Za-z0-9-]{3,20}$/', $studentCode)) jsonError(400, "Student ID: 3–20 letters, digits or - / 学号格式不正确");

$stmt = $conn->prepare("SELECT * FROM applicants WHERE id = ?");
$stmt->bind_param("i", $applicantId);
$stmt->execute();
$app = $stmt->get_result()->fetch_assoc();
$stmt->close();
if (!$app) jsonError(404, "Applicant not found / 未找到申请人");

$conn->begin_transaction();
$ins = $conn->prepare("INSERT INTO students (student_id, name, intake) VALUES (?, ?, ?)");
$ins->bind_param("sss", $studentCode, $app["name"], $app["intended_intake"]);
if (!$ins->execute()) {
    [$errno, $error] = [$conn->errno, $conn->error]; // read before rollback clears them
    $conn->rollback();
    jsonError(400, $errno === 1062 ? "Student ID already exists / 学号已存在" : "Failed to enrol: " . $error);
}
$newStudentDbId = $ins->insert_id;
$ins->close();

// Baseline = the staff assessment that counts for this applicant (self-assessments are not a baseline)
$latest = effectiveSuitability($conn, $applicantId, true);
if ($latest) {
    $sem = "Admission Baseline";
    $insA = $conn->prepare("
        INSERT INTO assessments (student_id, semester, logical, comp_thinking, mathematics, interest, persistence, readiness, evidence, assessor_user_id)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ");
    $insA->bind_param(
        "isddddddsi",
        $newStudentDbId, $sem,
        $latest["logical"], $latest["comp_thinking"], $latest["mathematics"],
        $latest["interest"], $latest["persistence"], $latest["readiness"],
        $latest["evidence"], $latest["assessor_user_id"]
    );
    if (!$insA->execute()) {
        $conn->rollback();
        jsonError(400, "Failed to copy baseline: " . $conn->error);
    }
    $insA->close();
}
$conn->commit();

echo json_encode([
    "success" => true,
    "student_db_id" => $newStudentDbId,
    "student_id" => $studentCode,
    "baseline_copied" => (bool)$latest
]);
?>
