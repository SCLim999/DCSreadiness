<?php
require "config.php";

requireRole("admin", "leader", "lecturer");

// Cohort figures use each student's latest assessment, the same record the student list and risk flag use
$latestRows = [];
$risk = [];
$res = $conn->query("SELECT * FROM students ORDER BY student_id");
while ($stu = $res->fetch_assoc()) {
    $latest = latestAssessment($conn, (int)$stu["id"]);
    if (!$latest) continue;
    $latestRows[] = $latest;
    $index = computeIndex($latest, $MAX_SCORES, $WEIGHTS);
    if ($index < STUDENT_AT_RISK_BELOW) {
        $risk[] = [
            "student_id" => $stu["student_id"],
            "name"       => $stu["name"],
            "index"      => $index,
            "remedial"   => remedialActions($latest, $MAX_SCORES),
        ];
    }
}

$total = (int)$conn->query("SELECT COUNT(*) AS c FROM students")->fetch_assoc()["c"];
$assessCount = (int)$conn->query("SELECT COUNT(*) AS c FROM assessments")->fetch_assoc()["c"];

echo json_encode([
    "avg"                => averagePercentages($latestRows, $MAX_SCORES),
    "assessed_students"  => count($latestRows),
    "risk_students"      => $risk,
    "total_students"     => $total,
    "total_assessments"  => $assessCount,
]);
?>
