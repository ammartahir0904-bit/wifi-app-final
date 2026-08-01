<?php
declare(strict_types=1);
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/core/Response.php';
require_once __DIR__ . '/core/Validator.php';
require_once __DIR__ . '/core/Session.php';
require_once __DIR__ . '/core/Paginator.php';

use core\Response;
use core\Session;

$config = require __DIR__ . '/config/app.php';

// Security headers
header('Content-Type: application/json; charset=utf-8');

$cors = $config['cors'];
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if (!empty($cors['allowed_origins']) && in_array($origin, $cors['allowed_origins'], true)) {
    header("Access-Control-Allow-Origin: {$origin}");
    header('Access-Control-Allow-Credentials: true');
}
header('Access-Control-Allow-Methods: ' . implode(', ', $cors['allowed_methods']));
header('Access-Control-Allow-Headers: ' . implode(', ', $cors['allowed_headers']));
header('Access-Control-Max-Age: ' . $cors['max_age']);

$security = $config['security'];
if (!empty($security['content_security_policy'])) {
    header("Content-Security-Policy: {$security['content_security_policy']}");
}
header('X-Frame-Options: ' . $security['x_frame_options']);
header('X-Content-Type-Options: ' . $security['x_content_type_options']);
header('Referrer-Policy: ' . $security['referrer_policy']);

// Session hardening
Session::start($config['session']);

// Database connection (singleton)
$mysqli = \Database::getInstance();

// Helper functions (preserved, hardened)
function isLoggedIn(): bool { return isset($_SESSION['user_id']); }
function isClientLoggedIn(): bool { return isset($_SESSION['client_id']); }
function requireLogin(): void { if (!isLoggedIn()) { Response::unauthorized(); } }
function requireClientLogin(): void { if (!isClientLoggedIn()) { Response::unauthorized('Client login required'); } }
function getJsonInput(): array { return json_decode(file_get_contents('php://input'), true) ?: []; }
function generateCsrfToken(): string { if (empty($_SESSION['csrf_token'])) { $_SESSION['csrf_token'] = bin2hex(random_bytes(32)); } return $_SESSION['csrf_token']; }
function validateCsrfToken(): void {
    $input = getJsonInput();
    $token = $input['csrf_token'] ?? '';
    if (empty($_SESSION['csrf_token']) || !hash_equals($_SESSION['csrf_token'], $token)) {
        Response::forbidden('Invalid CSRF token');
    }
}
function getClientIP(): string {
    if (!empty($_SERVER['HTTP_CLIENT_IP'])) return $_SERVER['HTTP_CLIENT_IP'];
    if (!empty($_SERVER['HTTP_X_FORWARDED_FOR'])) return explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'])[0];
    return $_SERVER['REMOTE_ADDR'];
}
function checkRateLimit(string $action): void {
    global $mysqli;
    $ip = getClientIP();
    $configApp = require __DIR__ . '/config/app.php';
    $window = $configApp['rate_limits']['window'];
    $max = $configApp['rate_limits']['actions'][$action] ?? $configApp['rate_limits']['max_requests'];
    $stmt = $mysqli->prepare("DELETE FROM rate_limits WHERE request_time < DATE_SUB(NOW(), INTERVAL ? SECOND)");
    $stmt->bind_param("i", $window); $stmt->execute(); $stmt->close();
    $stmt = $mysqli->prepare("SELECT COUNT(*) AS cnt FROM rate_limits WHERE ip_address = ? AND action = ? AND request_time > DATE_SUB(NOW(), INTERVAL ? SECOND)");
    $stmt->bind_param("sss", $ip, $action, $window); $stmt->execute(); $result = $stmt->get_result(); $row = $result->fetch_assoc(); $stmt->close();
    if ($row['cnt'] >= $max) { Response::tooManyRequests(); }
    $stmt = $mysqli->prepare("INSERT INTO rate_limits (ip_address, action) VALUES (?, ?)");
    $stmt->bind_param("ss", $ip, $action); $stmt->execute(); $stmt->close();
}

// Check if IP is locked out due to failed login attempts
function checkLoginLockout($ip) {
    global $mysqli;
    $window = 900; $maxFailures = 5;
    $stmt = $mysqli->prepare("SELECT COUNT(*) AS cnt FROM login_attempts WHERE ip_address = ? AND success = 0 AND created_at > DATE_SUB(NOW(), INTERVAL $window SECOND)");
    $stmt->bind_param("s", $ip); $stmt->execute(); $result = $stmt->get_result(); $row = $result->fetch_assoc(); $stmt->close();
    if ($row['cnt'] >= $maxFailures) { http_response_code(429); echo json_encode(['success'=>false,'message'=>'Too many failed login attempts. Try again in 15 minutes.']); exit; }
}

// Log a failed login attempt
function logLoginAttempt($ip, $username, $success) {
    global $mysqli;
    $stmt = $mysqli->prepare("INSERT INTO login_attempts (ip_address, username, success) VALUES (?, ?, ?)");
    $stmt->bind_param("ssi", $ip, $username, $success); $stmt->execute(); $stmt->close();
}

// Comprehensive audit logging
function logAudit($action, $entityType, $entityId, $details) {
    global $mysqli;
    $ip = getClientIP();
    $userId = $_SESSION['user_id'] ?? null;
    $clientId = $_SESSION['client_id'] ?? null;
    $detailsJson = json_encode($details);
    $stmt = $mysqli->prepare("INSERT INTO audit_log (action, entity_type, entity_id, user_id, client_id, ip_address, details) VALUES (?, ?, ?, ?, ?, ?, ?)");
    $stmt->bind_param("siissss", $action, $entityType, $entityId, $userId, $clientId, $ip, $detailsJson);
    $stmt->execute(); $stmt->close();
}

$action = $_GET['action'] ?? '';
switch ($action) {
    // Admin
    case 'admin_login': handleAdminLogin(); break;
    case 'admin_logout': requireLogin(); $aSid = $_SESSION['admin_session_id'] ?? session_id(); Session::destroy(); $up = $mysqli->prepare("UPDATE admin_login_details SET logout_time=NOW() WHERE session_id=?"); $up->bind_param("s",$aSid); $up->execute(); $up->close(); Response::success(); break;
    case 'check_admin_session': if (isLoggedIn()) { generateCsrfToken(); Response::success(['logged_in'=>true,'user'=>['id'=>$_SESSION['user_id'],'username'=>$_SESSION['username']],'csrf_token'=>$_SESSION['csrf_token']]); } else { Response::success(['logged_in'=>false]); } break;
    case 'toggle_availability': requireLogin(); validateCsrfToken(); handleToggleAvailability(); break;
    case 'get_requests': requireLogin(); handleGetRequests(); break;
    case 'update_request': requireLogin(); validateCsrfToken(); handleUpdateRequest(); break;
    case 'delete_request': requireLogin(); validateCsrfToken(); handleDeleteRequest(); break;

    // Client auth
    case 'client_register': handleClientRegister(); break;
    case 'client_login': handleClientLogin(); break;
    case 'client_logout': if (isClientLoggedIn()) { $cSid = $_SESSION['client_session_id'] ?? session_id(); unset($_SESSION['client_id'], $_SESSION['client_name'], $_SESSION['client_phone'], $_SESSION['client_email'], $_SESSION['client_session_id']); $up = $mysqli->prepare("UPDATE client_login_details SET logout_time=NOW() WHERE session_id=?"); $up->bind_param("s",$cSid); $up->execute(); $up->close(); Response::success(); } else { Response::error('Not logged in', 400); } break;
    case 'check_client_session': if (isClientLoggedIn()) { generateCsrfToken(); Response::success(['logged_in'=>true,'client'=>['id'=>$_SESSION['client_id'],'full_name'=>$_SESSION['client_name'],'phone'=>$_SESSION['client_phone']??'','email'=>$_SESSION['client_email']??''],'csrf_token'=>$_SESSION['csrf_token']]); } else Response::success(['logged_in'=>false]); break;

    // Client requests
    case 'create_request': handleCreateRequest(); break;
    case 'get_my_requests': requireClientLogin(); handleGetMyRequests(); break;
    case 'get_request_status': handleGetRequestStatus(); break; // public token lookup

    case 'get_availability': handleGetAvailability(); break;
    default: Response::notFound('Action not found');
}

// ----- ADMIN HANDLERS -----
function handleAdminLogin() {
    global $mysqli;
    checkRateLimit('admin_login');
    $input = getJsonInput();
    $username = trim($input['username'] ?? ''); $password = $input['password'] ?? '';
    if (empty($username) || empty($password)) { echo json_encode(['success'=>false,'message'=>'Username and password required']); return; }
    $stmt = $mysqli->prepare("SELECT id, username, password_hash FROM users WHERE username = ?");
    $stmt->bind_param("s", $username); $stmt->execute(); $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) {
        if (password_verify($password, $row['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['user_id'] = $row['id']; $_SESSION['username'] = $row['username'];
            $sid = session_id(); $_SESSION['admin_session_id'] = $sid;
            generateCsrfToken();
            $ua = $_SERVER['HTTP_USER_AGENT'] ?? ''; $ip = getClientIP();
            $ins = $mysqli->prepare("INSERT INTO admin_login_details (admin_id, ip_address, session_id, user_agent) VALUES (?, ?, ?, ?)");
            $ins->bind_param("isss", $row['id'], $ip, $sid, $ua); $ins->execute(); $ins->close();
            logAudit('login', 'user', $row['id'], ['username'=>$username]);
            echo json_encode(['success'=>true,'user'=>['id'=>$row['id'],'username'=>$row['username']],'csrf_token'=>$_SESSION['csrf_token']]);
        } else { logAudit('login_failed', 'user', null, ['username'=>$username]); echo json_encode(['success'=>false,'message'=>'Invalid credentials']); }
    } else { logAudit('login_failed', 'user', null, ['username'=>$username]); echo json_encode(['success'=>false,'message'=>'Invalid credentials']); }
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
    $result = $mysqli->query("SELECT id, client_id, client_name, client_phone, client_email, issue_description, preferred_time, google_meet_link, manual_schedule, lookup_token, status, created_at, updated_at FROM requests ORDER BY created_at DESC");
    $requests = [];
    while ($row = $result->fetch_assoc()) $requests[] = $row;
    echo json_encode(['success'=>true,'requests'=>$requests]);
}

function handleUpdateRequest() {
    global $mysqli;
    $input = getJsonInput(); $id = intval($input['id']??0);
    if ($id<=0) { echo json_encode(['success'=>false,'message'=>'Invalid ID']); return; }
    $fields = []; $params = []; $types = '';
    $newStatus = null;
    if (isset($input['status']) && in_array($input['status'], ['pending','scheduled','resolved'])) {
        $newStatus = $input['status'];
        // Validate status transition
        $statusStmt = $mysqli->prepare("SELECT status FROM requests WHERE id = ?");
        $statusStmt->bind_param("i", $id); $statusStmt->execute(); $statusResult = $statusStmt->get_result();
        if ($statusResult->num_rows === 0) { echo json_encode(['success'=>false,'message'=>'Request not found']); $statusStmt->close(); return; }
        $currentRow = $statusResult->fetch_assoc(); $currentStatus = $currentRow['status']; $statusStmt->close();
        $validTransitions = ['pending' => ['scheduled'], 'scheduled' => ['resolved'], 'resolved' => []];
        if (!in_array($newStatus, $validTransitions[$currentStatus])) {
            echo json_encode(['success'=>false,'message'=>"Invalid status transition from '$currentStatus' to '$newStatus'"]); return;
        }
        $fields[]="status=?"; $params[]=$newStatus; $types.='s';
    }
    if (isset($input['google_meet_link'])) { $fields[]="google_meet_link=?"; $params[]=$input['google_meet_link']; $types.='s'; }
    if (isset($input['manual_schedule'])) { $fields[]="manual_schedule=?"; $params[]=$input['manual_schedule']; $types.='s'; }
    if (empty($fields)) { echo json_encode(['success'=>false,'message'=>'No fields']); return; }
    $params[]=$id; $types.='i';
    $sql = "UPDATE requests SET ".implode(', ',$fields)." WHERE id=?";
    $stmt = $mysqli->prepare($sql); $stmt->bind_param($types, ...$params);
    if ($stmt->execute()) {
        $aid = $_SESSION['user_id'];
        logAudit('update', 'request', $id, ['fields'=>$input]);
        // Log status transition
        if ($newStatus) {
            $histStmt = $mysqli->prepare("INSERT INTO request_status_history (request_id, from_status, to_status, changed_by) VALUES (?, ?, ?, ?)");
            $histStmt->bind_param("issi", $id, $currentStatus, $newStatus, $aid); $histStmt->execute(); $histStmt->close();
        }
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
    checkRateLimit('client_register');
    $input = getJsonInput();
    $name = trim($input['full_name']??''); $email = trim($input['email']??''); $phone = trim($input['phone']??''); $password = $input['password']??'';
    if (empty($name)||empty($email)||empty($phone)||empty($password)) { echo json_encode(['success'=>false,'message'=>'All fields required']); return; }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) { echo json_encode(['success'=>false,'message'=>'Invalid email']); return; }
    if (strlen($password) < 8) { echo json_encode(['success'=>false,'message'=>'Password must be at least 8 characters']); return; }
    $hash = password_hash($password, PASSWORD_BCRYPT);
    $stmt = $mysqli->prepare("INSERT INTO clients (full_name, email, phone, password_hash) VALUES (?,?,?,?)");
    $stmt->bind_param("ssss", $name, $email, $phone, $hash);
    try { $stmt->execute(); logAudit('register', 'client', $stmt->insert_id, ['email'=>$email]); echo json_encode(['success'=>true]); } catch (mysqli_sql_exception $e) { echo json_encode(['success'=>false,'message'=>'Email already registered']); }
    $stmt->close();
}

function handleClientLogin() {
    global $mysqli;
    checkRateLimit('client_login');
    $ip = getClientIP();
    checkLoginLockout($ip);
    $input = getJsonInput();
    $email = trim($input['email']??''); $password = $input['password']??'';
    if (empty($email)||empty($password)) { echo json_encode(['success'=>false,'message'=>'Email and password required']); return; }
    $stmt = $mysqli->prepare("SELECT id, full_name, phone, email, password_hash FROM clients WHERE email = ?");
    $stmt->bind_param("s", $email); $stmt->execute(); $result = $stmt->get_result();
    if ($row = $result->fetch_assoc()) {
        if (password_verify($password, $row['password_hash'])) {
            session_regenerate_id(true);
            $_SESSION['client_id'] = $row['id']; $_SESSION['client_name'] = $row['full_name']; $_SESSION['client_phone'] = $row['phone']; $_SESSION['client_email'] = $row['email'];
            $sid = session_id(); $_SESSION['client_session_id'] = $sid;
            logLoginAttempt($ip, $email, 1);
            $ua = $_SERVER['HTTP_USER_AGENT'] ?? '';
            $ins = $mysqli->prepare("INSERT INTO client_login_details (client_id, ip_address, session_id, user_agent) VALUES (?, ?, ?, ?)");
            $ins->bind_param("isss", $row['id'], $ip, $sid, $ua); $ins->execute(); $ins->close();
            logAudit('login', 'client', $row['id'], ['email'=>$email]);
            echo json_encode(['success'=>true,'client'=>['id'=>$row['id'],'full_name'=>$row['full_name'],'phone'=>$row['phone'],'email'=>$row['email']]]);
        } else { logLoginAttempt($ip, $email, 0); echo json_encode(['success'=>false,'message'=>'Invalid credentials']); }
    } else { logLoginAttempt($ip, $email, 0); echo json_encode(['success'=>false,'message'=>'Invalid credentials']); }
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
    if (!empty($email) && !filter_var($email, FILTER_VALIDATE_EMAIL)) { echo json_encode(['success'=>false,'message'=>'Invalid email format']); return; }
    if (strlen($issue) > 2000) { echo json_encode(['success'=>false,'message'=>'Issue description too long (max 2000 chars)']); return; }
    $token = bin2hex(random_bytes(32));
    $stmt = $mysqli->prepare("INSERT INTO requests (client_id, client_name, client_phone, client_email, issue_description, preferred_time, lookup_token) VALUES (?,?,?,?,?,?,?)");
    $stmt->bind_param("issssss", $client_id, $name, $phone, $email, $issue, $pref, $token);
    if ($stmt->execute()) {
        logAudit('create', 'request', $stmt->insert_id, ['client_name'=>$name]);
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