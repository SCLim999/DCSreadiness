<?php
require "config.php";

$me = requireRole("admin");
$method = $_SERVER["REQUEST_METHOD"];

if ($method === "GET") {
    $rows = $conn->query("SELECT id, username, full_name, role, active, created_at FROM users ORDER BY role, username")->fetch_all(MYSQLI_ASSOC);
    foreach ($rows as &$r) { $r["id"] = (int)$r["id"]; $r["active"] = (bool)$r["active"]; }
    echo json_encode($rows);
    exit;
}

if ($method === "POST") {
    $data = jsonBody();
    $username = trim((string)($data["username"] ?? ""));
    $fullName = trim((string)($data["full_name"] ?? ""));
    $role = (string)($data["role"] ?? "");
    $password = (string)($data["password"] ?? "");
    if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', $username)) jsonError(400, "Username: 3–50 letters, digits, . _ - / 用户名格式不正确");
    if ($fullName === "" || mb_strlen($fullName) > 100) jsonError(400, "Full name is required / 请填写姓名");
    if (!in_array($role, ROLES, true)) jsonError(400, "Invalid role / 无效的角色");
    if (strlen($password) < 8) jsonError(400, "Password must be at least 8 characters / 密码至少 8 位");

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $conn->prepare("INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)");
    $stmt->bind_param("ssss", $username, $hash, $fullName, $role);
    if (!$stmt->execute()) jsonError(400, $conn->errno === 1062 ? "Username already exists / 用户名已存在" : $conn->error);
    echo json_encode(["success" => true, "id" => $stmt->insert_id]);
    exit;
}

// Change role, activate/deactivate, or reset password
if ($method === "PUT") {
    $data = jsonBody();
    $id = (int)($data["id"] ?? 0);
    $stmt = $conn->prepare("SELECT * FROM users WHERE id = ?");
    $stmt->bind_param("i", $id);
    $stmt->execute();
    $user = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$user) jsonError(404, "User not found / 未找到用户");

    $role = array_key_exists("role", $data) ? (string)$data["role"] : $user["role"];
    $active = array_key_exists("active", $data) ? ($data["active"] ? 1 : 0) : (int)$user["active"];
    if (!in_array($role, ROLES, true)) jsonError(400, "Invalid role / 无效的角色");
    if ($id === (int)$me["id"] && ($role !== "admin" || !$active)) jsonError(400, "You cannot remove your own admin access / 不能取消自己的管理员权限");

    $hash = $user["password_hash"];
    if (!empty($data["password"])) {
        if (strlen($data["password"]) < 8) jsonError(400, "Password must be at least 8 characters / 密码至少 8 位");
        $hash = password_hash((string)$data["password"], PASSWORD_DEFAULT);
    }
    $stmt = $conn->prepare("UPDATE users SET role = ?, active = ?, password_hash = ? WHERE id = ?");
    $stmt->bind_param("sisi", $role, $active, $hash, $id);
    $stmt->execute();
    echo json_encode(["success" => true]);
    exit;
}

jsonError(405, "Method not allowed");
?>
