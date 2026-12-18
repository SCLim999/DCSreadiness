<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];


if ($method === "GET") {
    requireRole("admin", "leader", "counsellor");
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
        $latest = effectiveSuitability($conn, (int)$a["id"]);
        $score = $latest ? computeIndex($latest, $MAX_SCORES, $WEIGHTS) : null;
        $staffAssessed = $latest && $latest["stage"] !== STAGE_SELF;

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
            "category"         => classify($score),
            "category_bi"      => classifyBilingual($score),
            // Same rule as the analytics support list: only staff-assessed applicants below the threshold
            "needs_support"    => $staffAssessed && $score < APPLICANT_SUPPORT_BELOW,
            "remedial"         => $latest ? remedialActions($latest, $MAX_SCORES) : [],
            "created_at"       => $a["created_at"],
        ];
    }
    echo json_encode($rows);
    exit;
}


if ($method === "POST") {
    requireRole("admin", "leader", "counsellor");
    $f = validateApplicantFields(jsonBody());
    if ($f["code"] === "") jsonError(400, "Applicant ID is required / 请填写申请编号");
    [$id, $code] = insertApplicant($conn, $f);
    echo json_encode(["success" => true, "id" => $id, "applicant_code" => $code]);
    exit;
}

if ($method === "PUT") {
    requireRole("admin", "leader", "counsellor");
    $data = jsonBody();
    $id = (int)($data["id"] ?? 0);
    if ($id <= 0) jsonError(400, "Invalid applicant ID / 无效的申请人 ID");
    $notes = trim((string)($data["counsellor_notes"] ?? ""));
    $status = trim((string)($data["screening_status"] ?? "Screened"));
    if (!isset(STATUS_RANK[$status])) jsonError(400, "Invalid screening status / 无效的状态");
    $stmt = $conn->prepare("UPDATE applicants SET counsellor_notes = ?, screening_status = ? WHERE id = ?");
    $stmt->bind_param("ssi", $notes, $status, $id);
    if (!$stmt->execute()) jsonError(400, $conn->error);
    echo json_encode(["success" => true]);
    exit;
}

if ($method === "DELETE") {
    requireRole("admin", "leader");
    $id = (int)($_GET["id"] ?? 0);
    if ($id <= 0) jsonError(400, "Invalid ID / 无效的 ID");
    $stmt = $conn->prepare("DELETE FROM applicants WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    echo json_encode(["success" => true]);
    exit;
}

jsonError(405, "Method not allowed");
?>
