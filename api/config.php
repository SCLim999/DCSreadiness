<?php
header("Content-Type: application/json; charset=utf-8");

define("DB_HOST", "localhost");
define("DB_USER", "root");
define("DB_PASS", "");
define("DB_NAME", "dcs_assessment");
define("DB_PORT", 3307); // Ensure this matches your XAMPP MySQL port

$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME, DB_PORT);
if ($conn->connect_error) {
    http_response_code(500);
    echo json_encode(["error" => "数据库连接失败: " . $conn->connect_error]);
    exit;
}
$conn->set_charset("utf8mb4");

// 6 Dimensions (Max Scores = Weights out of 100)
$MAX_SCORES = [
    "logical"       => 25,
    "comp_thinking" => 20,
    "mathematics"   => 15,
    "interest"      => 15,
    "persistence"   => 15,
    "readiness"     => 10
];

// Weights are identical to max scores in this framework
$WEIGHTS = $MAX_SCORES;

function classify($pct) {
    if ($pct === null) return null;
    if ($pct >= 80) return "A - Strong Readiness";
    if ($pct >= 65) return "B - Good Potential";
    if ($pct >= 50) return "C - Potential with Support";
    return "D - Further Counselling";
}

function computeIndex($row, $max, $weights) {
    $total = 0;
    foreach ($max as $k => $m) {
        $total += ($row[$k] / $m) * $weights[$k];
    }
    return round($total, 1);
}

function remedialActions($row, $max) {
    $actions = [];
    $cutoffs = [
        "logical"       => 60,
        "comp_thinking" => 60,
        "mathematics"   => 60,
        "interest"      => 50,
        "persistence"   => 50,
        "readiness"     => 50
    ];
    $names = [
        "logical"       => "Logic Workshop",
        "comp_thinking" => "Programming Bridge Course",
        "mathematics"   => "Maths Support Module",
        "interest"      => "Introductory Computing Activity",
        "persistence"   => "Problem-Solving Coaching",
        "readiness"     => "Study Skills Workshop"
    ];
    foreach ($cutoffs as $k => $cut) {
        if (($row[$k] / $max[$k]) * 100 < $cut) {
            $actions[] = $names[$k];
        }
    }
    return $actions;
}

function classifyBilingual($pct) {
    if ($pct === null) return null;
    if ($pct >= 80) return "A - Strong Readiness / 高度适配";
    if ($pct >= 65) return "B - Good Potential / 良好潜力";
    if ($pct >= 50) return "C - Potential with Support / 需辅导支持";
    return "D - Further Counselling / 建议进一步辅导";
}

function suitabilityOutcome($pct, $remedial) {
    if ($pct === null) {
        return "Pending assessment / 待评估";
    }
    if ($pct >= 80) {
        $base = "Strong foundational aptitude and interest for Diploma in Computer Science. / 具备扎实的计算机科学基础能力与浓厚兴趣。";
    } elseif ($pct >= 65) {
        $base = "Good potential for Diploma in Computer Science. Can progress with normal academic support. / 具备良好潜力，在常规学业支持下可顺利学习。";
    } elseif ($pct >= 50) {
        $base = "Potential with support. Early mathematics, logical thinking, and programming preparation are recommended. / 具一定潜力，建议提前加强数学、逻辑思维及编程基础。";
    } else {
        $base = "Further admission counselling and an introductory computing activity are recommended before making an informed programme choice. / 建议安排进一步入学辅导及入门级计算机体验活动，以协助学生做出合适选择。";
    }
    if (!empty($remedial)) {
        $base .= " Focus areas / 重点支持: " . implode(", ", $remedial) . ".";
    }
    return $base;
}

function dimensionPercentages($row, $max) {
    $pcts = [];
    foreach ($max as $k => $m) {
        $pcts[$k] = $m > 0 ? round(($row[$k] / $m) * 100, 1) : 0;
    }
    return $pcts;
}
?>