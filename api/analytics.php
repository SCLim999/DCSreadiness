<?php
require "config.php";

$avg = [];
foreach ($MAX_SCORES as $k => $m) {
    $res = $conn->query("SELECT AVG($k) AS v FROM assessments");
    $row = $res->fetch_assoc();
    $avg[$k] = ($row["v"] !== null) ? round($row["v"] / $m * 100, 1) : 0;
}

$risk = [];
$res = $conn->query("SELECT DISTINCT student_id FROM assessments");
while ($r = $res->fetch_assoc()) {
    $stmt = $conn->prepare("SELECT * FROM assessments WHERE student_id = ? ORDER BY created_at DESC LIMIT 1");
    $stmt->bind_param("i", $r["student_id"]);
    $stmt->execute();
    $latest = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    if (!$latest) continue;
    $index = computeIndex($latest, $MAX_SCORES, $WEIGHTS);
    if ($index < 50) { // D - Further Counselling
        $stmt = $conn->prepare("SELECT * FROM students WHERE id = ?");
        $stmt->bind_param("i", $r["student_id"]);
        $stmt->execute();
        $stu = $stmt->get_result()->fetch_assoc();
        $stmt->close();

        if ($stu) {
            $risk[] = [
                "student_id" => $stu["student_id"],
                "name"       => $stu["name"],
                "index"      => $index,
                "remedial"   => remedialActions($latest, $MAX_SCORES),
            ];
        }
    }
}

$total = (int)$conn->query("SELECT COUNT(*) AS c FROM students")->fetch_assoc()["c"];
$assessCount = (int)$conn->query("SELECT COUNT(*) AS c FROM assessments")->fetch_assoc()["c"];

echo json_encode([
    "avg"                => $avg,
    "risk_students"      => $risk,
    "total_students"     => $total,
    "total_assessments"  => $assessCount,
]);
?>