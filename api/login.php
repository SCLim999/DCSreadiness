<?php
require "config.php";

$method = $_SERVER["REQUEST_METHOD"];
$userCount = (int)$conn->query("SELECT COUNT(*) AS c FROM users")->fetch_assoc()["c"];

if ($method === "GET") {
    $u = currentUser();
    if (!$u) {
        http_response_code(401);
        echo json_encode(["error" => "Not logged in / 未登录", "needs_setup" => $userCount === 0]);
        exit;
    }
    echo json_encode(["user" => $u]);
    exit;
}

if ($method === "POST") {
    $data = jsonBody();
    $username = trim((string)($data["username"] ?? ""));
    $password = (string)($data["password"] ?? "");

    // First run only: create the initial admin account
    if (!empty($data["setup"])) {
        if ($userCount > 0) jsonError(403, "Setup already done / 已完成初始设置");
        $fullName = trim((string)($data["full_name"] ?? ""));
        if (!preg_match('/^[A-Za-z0-9._-]{3,50}$/', $username)) jsonError(400, "Username: 3–50 letters, digits, . _ - / 用户名格式不正确");
        if (strlen($password) < 8) jsonError(400, "Password must be at least 8 characters / 密码至少 8 位");
        if ($fullName === "") jsonError(400, "Full name is required / 请填写姓名");
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $role = "admin";
        $stmt = $conn->prepare("INSERT INTO users (username, password_hash, full_name, role) VALUES (?, ?, ?, ?)");
        $stmt->bind_param("ssss", $username, $hash, $fullName, $role);
        if (!$stmt->execute()) jsonError(400, $conn->error);
        session_regenerate_id(true);
        $_SESSION["uid"] = $stmt->insert_id;
        echo json_encode(["user" => currentUser()]);
        exit;
    }

    $stmt = $conn->prepare("SELECT id, password_hash FROM users WHERE username = ? AND active = 1");
    $stmt->bind_param("s", $username);
    $stmt->execute();
    $row = $stmt->get_result()->fetch_assoc();
    $stmt->close();
    if (!$row || !password_verify($password, $row["password_hash"])) {
        usleep(300000); // slow down password guessing a little
        jsonError(401, "Wrong username or password / 用户名或密码错误");
    }
    session_regenerate_id(true);
    $_SESSION["uid"] = (int)$row["id"];
    echo json_encode(["user" => currentUser()]);
    exit;
}

if ($method === "DELETE") {
    $_SESSION = [];
    session_destroy();
    echo json_encode(["success" => true]);
    exit;
}

jsonError(405, "Method not allowed");
?>
