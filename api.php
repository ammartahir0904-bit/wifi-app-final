<?php
/**
 * api.php – Complete backend for Wi‑Fi Support (client accounts + admin)
 */
define('DB_HOST', 'localhost');
define('DB_USER', 'root');
define('DB_PASS', '');
define('DB_NAME', 'wifi_support');

header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST');
header('Access-Control-Allow-Headers: Content-Type');

ini_set('session.cookie_httponly', 1);
ini_set('session.cookie_secure', 0);
ini_set('session.use_only_cookies', 1);
session_start();

$mysqli = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);
if ($mysqli->connect_error) {
    http_response_code(500);
    echo json_encode(['success' => false, 'message' => 'Database connection failed']);
    exit;
}
$mysqli->set_charset('utf8mb4');

// Helper functions (same as before, plus client login logic)
function isLoggedIn() { return isset($_SESSION['user_id']); }
function isClientLoggedIn() { return isset($_SESSION['client_id']); }
function requireLogin() { if (!isLoggedIn()) { http_response_code(401); echo json_encode(['success' => false, 'message' => 'Authentication required']); exit; } }
function requireClientLogin() { if (!isClientLoggedIn()) { http_response_code(401); echo json_encode(['success' => false, 'message' => 'Client login required']); exit; } }
function getJsonInput() { return json_decode(file_get_contents('php://input'), true) ?: []; }
function generateCsrfToken() { if (empty($_SESSION['csrf_token'])) { $_SESSION['csrf_token'] = bin2hex(random_bytes(32)); } return $_SESSION['csrf_token']; }
function validateCsrfToken() { $input = getJsonInput(); $token = $input['csrf_token'] ?? ''; if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) { http_response_code(403); echo json_encode(['success' => false, 'message' => 'Invalid CSRF token']); exit; } }
function getClientIP() { if (!empty($_SERVER['HTTP_CLIENT_IP'])) return $_SERVER['HTTP_CLIENT_IP']; elseif (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) return explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0]; else return $_SERVER['REMOTE_ADDR']; }
function checkRateLimit($action) {
    global $mysqli;
    $ip = getClientIP();
    $window = 3600; $max = 5;
    $mysqli->query("DELETE FROM rate_limits WHERE request_time < DATE_SUB(NOW(), INTERVAL $window SECOND)");
    $stmt = $mysqli->prepare("SELECT COUNT(*) AS cnt FROM rate_limits WHERE ip_address = ? AND action = ? AND request_time > DATE_SUB(NOW(), INTERVAL $window SECOND)");
    $stmt->bind_param("ss", $ip, $action); $stmt->execute(); $result = $stmt->get_result(); $row = $result->fetch_assoc(); $stmt->close();
    if ($row['cnt'] >= $max) { http_response_code(429); echo json_encode(['success' => false, 'message' => 'Too many requests. Try later.']); exit; }
    $stmt = $mysqli->prepare("INSERT INTO rate_limits (ip_address, action) VALUES (?, ?)"); $stmt->bind_param("ss", $ip, $action); $stmt->execute(); $stmt->close();
}

$action = $_GET['action'] ?? '';
switch ($action) {
    // Admin
    case 'admin_login': handleAdminLogin(); break;
    case 'admin_logout': requireLogin(); session_destroy(); echo json_encode(['success' => true]); break;
    case 'check_admin_session': if (isLoggedIn()) { generateCsrfToken(); echo json_encode(['logged_in'=>true,'user'=>['id'=>$_SESSION['user_id'],'username'=>$_SESSION['username']],'csrf_token'=>$_SESSION['csrf_token']]); } else { echo json_encode(['logged_in'=>false]); } break;
    case 'toggle_availability': requireLogin(); validateCsrfToken(); handleToggleAvailability(); break;
    case 'get_requests': requireLogin(); handleGetRequests(); break;
    case 'update_request': requireLogin(); validateCsrfToken(); handleUpdateRequest(); break;
    case 'delete_request': requireLogin(); validateCsrfToken(); handleDeleteRequest(); break;

    // Client auth
    case 'client_register': handleClientRegister(); break;
    case 'client_login': handleClientLogin(); break;
    case 'client_logout': if (isClientLoggedIn()) { session_destroy(); echo json_encode(['success'=>true]); } else { echo json_encode(['success'=>false,'message'=>'Not logged in']); } break;
    case 'check_client_session': if (isClientLoggedIn()) echo json_encode(['logged_in'=>true,'client'=>['id'=>$_SESSION['client_id'],'full_name'=>$_SESSION['client_name'],'phone'=>$_SESSION['client_phone']??'','email'=>$_SESSION['client_email']??'']]); else echo json_encode(['logged_in'=>false]); break;

    // Client requests
    case 'create_request': handleCreateRequest(); break;
    case 'get_my_requests': requireClientLogin(); handleGetMyRequests(); break;
    case 'get_request_status': handleGetRequestStatus(); break; // public token lookup

    case 'get_availability': handleGetAvailability(); break;
    default: http_response_code(404); echo json_encode(['success'=>false,'message'=>'Action not found']);
}

// ----- ADMIN HANDLERS -----
function handleAdminLogin() {
    global $mysqli;
    $input = getJsonInput();
    $username = trim($input['username'] ?? ''); $password = $input['password'] ?? '';
    if (empty($username) || empty($password)) { echo json_encode(['success'=>false,'message'=>'Username and password required']); return; }
    $stmt = $mysqli->prepare("SELECT id, username, password_hash FROM users WHERE username = ?");
    $stmt->bind_param("s", $username); $stmt->execute(); $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) {
        if (password_verify($password, $row['password_hash'])) {
            $_SESSION['user_id'] = $row['id']; $_SESSION['username'] = $row['username'];
            generateCsrfToken();
            echo json_encode(['success'=>true,'user'=>['id'=>$row['id'],'username'=>$row['username']],'csrf_token'=>$_SESSION['csrf_token']]);
        } else echo json_encode(['success'=>false,'message'=>'Invalid credentials']);
    } else echo json_encode(['success'=>false,'message'=>'Invalid credentials']);
    $stmt->close();
}

function handleToggleAvailability() {
    global $mysqli;
    $res = $mysqli->query("SELECT setting_value FROM settings WHERE setting_key = 'owner_available'");
    $row = $res->fetch_assoc(); $current = $row ? intval($row['setting_value']) : 1;
    $new = $current ? 0 : 1;
    $newStr = strval($new);
    $stmt = $mysqli->prepare("UPDATE settings SET setting_value = ? WHERE setting_key = 'owner_available'");
    $stmt->bind_param("s", $newStr); $stmt->execute(); $stmt->close();
    echo json_encode(['success'=>true,'available'=>$new==1]);
}

function handleGetRequests() {
    global $mysqli;
    $result = $mysqli->query("SELECT * FROM requests ORDER BY created_at DESC");
    $requests = [];
    while ($row = $result->fetch_assoc()) $requests[] = $row;
    echo json_encode(['success'=>true,'requests'=>$requests]);
}

function handleUpdateRequest() {
    global $mysqli;
    $input = getJsonInput(); $id = intval($input['id']??0);
    if ($id<=0) { echo json_encode(['success'=>false,'message'=>'Invalid ID']); return; }
    $fields = []; $params = []; $types = '';
    if (isset($input['status']) && in_array($input['status'], ['pending','scheduled','resolved'])) { $fields[]="status=?"; $params[]=$input['status']; $types.='s'; }
    if (isset($input['google_meet_link'])) { $fields[]="google_meet_link=?"; $params[]=$input['google_meet_link']; $types.='s'; }
    if (isset($input['manual_schedule'])) { $fields[]="manual_schedule=?"; $params[]=$input['manual_schedule']; $types.='s'; }
    if (empty($fields)) { echo json_encode(['success'=>false,'message'=>'No fields']); return; }
    $params[]=$id; $types.='i';
    $sql = "UPDATE requests SET ".implode(', ',$fields)." WHERE id=?";
    $stmt = $mysqli->prepare($sql); $stmt->bind_param($types, ...$params);
    if ($stmt->execute()) {
        $logStmt = $mysqli->prepare("INSERT INTO admin_log (action, request_id, admin_id, details) VALUES ('update',?,?,?)");
        $details = json_encode($input); $aid = $_SESSION['user_id'];
        $logStmt->bind_param("iis", $id, $aid, $details); $logStmt->execute(); $logStmt->close();
        echo json_encode(['success'=>true]);
    } else { http_response_code(500); echo json_encode(['success'=>false,'message'=>'Update failed']); }
    $stmt->close();
}

function handleDeleteRequest() {
    global $mysqli;
    $input = getJsonInput(); $id = intval($input['id']??0);
    if ($id<=0) { echo json_encode(['success'=>false,'message'=>'Invalid ID']); return; }
    $stmt = $mysqli->prepare("DELETE FROM requests WHERE id=?");
    $stmt->bind_param("i", $id);
    if ($stmt->execute()) {
        $logStmt = $mysqli->prepare("INSERT INTO admin_log (action, request_id, admin_id, details) VALUES ('delete',?,?,?)");
        $details = "Deleted request #$id"; $aid = $_SESSION['user_id'];
        $logStmt->bind_param("iis", $id, $aid, $details); $logStmt->execute(); $logStmt->close();
        echo json_encode(['success'=>true]);
    } else echo json_encode(['success'=>false]);
    $stmt->close();
}

// ----- CLIENT AUTH HANDLERS -----
function handleClientRegister() {
    global $mysqli;
    $input = getJsonInput();
    $name = trim($input['full_name']??''); $email = trim($input['email']??''); $phone = trim($input['phone']??''); $password = $input['password']??'';
    if (empty($name)||empty($email)||empty($phone)||empty($password)) { echo json_encode(['success'=>false,'message'=>'All fields required']); return; }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { echo json_encode(['success'=>false,'message'=>'Invalid email']); return; }
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $mysqli->prepare("INSERT INTO clients (full_name, email, phone, password_hash) VALUES (?,?,?,?)");
    $stmt->bind_param("ssss", $name, $email, $phone, $hash);
    try { $stmt->execute(); echo json_encode(['success'=>true]); } catch (mysqli_sql_exception $e) { echo json_encode(['success'=>false,'message'=>'Email already registered']); }
    $stmt->close();
}

function handleClientLogin() {
    global $mysqli;
    $input = getJsonInput();
    $email = trim($input['email']??''); $password = $input['password']??'';
    if (empty($email)||empty($password)) { echo json_encode(['success'=>false,'message'=>'Email and password required']); return; }
    $stmt = $mysqli->prepare("SELECT id, full_name, phone, email, password_hash FROM clients WHERE email = ?");
    $stmt->bind_param("s", $email); $stmt->execute(); $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) {
        if (password_verify($password, $row['password_hash'])) {
            $_SESSION['client_id'] = $row['id']; $_SESSION['client_name'] = $row['full_name']; $_SESSION['client_phone'] = $row['phone']; $_SESSION['client_email'] = $row['email'];
            echo json_encode(['success'=>true,'client'=>['id'=>$row['id'],'full_name'=>$row['full_name'],'phone'=>$row['phone'],'email'=>$row['email']]]);
        } else echo json_encode(['success'=>false,'message'=>'Invalid credentials']);
    } else echo json_encode(['success'=>false,'message'=>'Invalid credentials']);
    $stmt->close();
}

// ----- REQUEST HANDLERS -----
function handleCreateRequest() {
    global $mysqli;
    checkRateLimit('create_request');
    $input = getJsonInput();
    $client_id = $_SESSION['client_id'] ?? null; // optional
    $name = trim($input['client_name']??'');
    $phone = trim($input['client_phone']??'');
    $email = trim($input['client_email']??'');
    $issue = trim($input['issue_description']??'');
    $pref = trim($input['preferred_time']??'');
    if (empty($name)||empty($phone)||empty($issue)) { echo json_encode(['success'=>false,'message'=>'Name, phone and issue required']); return; }
    $token = bin2hex(random_bytes(32));
    $stmt = $mysqli->prepare("INSERT INTO requests (client_id, client_name, client_phone, client_email, issue_description, preferred_time, lookup_token) VALUES (?,?,?,?,?,?,?)");
    $stmt->bind_param("issssss", $client_id, $name, $phone, $email, $issue, $pref, $token);
    if ($stmt->execute()) {
        echo json_encode(['success'=>true,'request_id'=>$stmt->insert_id,'lookup_token'=>$token]);
    } else {
        http_response_code(500);
        echo json_encode(['success'=>false,'message'=>'Failed to create request']);
    }
    $stmt->close();
}

function handleGetMyRequests() {
    global $mysqli;
    $client_id = $_SESSION['client_id'];
    $stmt = $mysqli->prepare("SELECT * FROM requests WHERE client_id = ? ORDER BY created_at DESC");
    $stmt->bind_param("i", $client_id); $stmt->execute(); $result = $stmt->get_result();
    $requests = [];
    while ($row = $result->fetch_assoc()) $requests[] = $row;
    echo json_encode(['success'=>true,'requests'=>$requests]);
}

function handleGetRequestStatus() {
    $token = $_GET['token']??'';
    if (empty($token)) { echo json_encode(['success'=>false,'message'=>'Token required']); return; }
    global $mysqli;
    $stmt = $mysqli->prepare("SELECT client_name, status, google_meet_link, manual_schedule, created_at, updated_at FROM requests WHERE lookup_token = ?");
    $stmt->bind_param("s", $token); $stmt->execute(); $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) { echo json_encode(['success'=>true,'request'=>$row]); }
    else { echo json_encode(['success'=>false,'message'=>'Invalid token']); }
    $stmt->close();
}

function handleGetAvailability() {
    global $mysqli;
    $res = $mysqli->query("SELECT setting_value FROM settings WHERE setting_key = 'owner_available'");
    $row = $res->fetch_assoc(); $available = $row ? intval($row['setting_value']) : 1;
    echo json_encode(['success'=>true,'available'=>$available==1]);
}