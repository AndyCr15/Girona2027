<?php
require_once __DIR__ . '/helpers.php';

$method = $_SERVER['REQUEST_METHOD'];
$action = $_GET['action'] ?? '';
$cfg = get_config();
$pdo = get_db();

if ($method === 'GET' && $action === 'me') {
    $user = current_user();
    json_response([
        'user' => $user,
        'google_client_id' => $cfg['google_client_id'] ?? '',
        'invite_required' => !empty($cfg['invite_code']),
        'trip_start' => $cfg['trip_start'],
        'trip_end' => $cfg['trip_end'],
    ]);
}

if ($method === 'POST' && $action === 'logout') {
    start_app_session();
    session_destroy();
    json_response(['ok' => true]);
}

if ($method === 'POST' && $action === 'google') {
    $body = read_json_body();
    $credential = trim($body['credential'] ?? '');
    $inviteCode = trim($body['invite_code'] ?? '');
    if (!$credential) {
        json_response(['error' => 'Missing Google credential'], 400);
    }

    // Verify Google ID token via Google's tokeninfo endpoint
    $url = 'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential);
    $ctx = stream_context_create(['http' => ['timeout' => 8]]);
    $raw = @file_get_contents($url, false, $ctx);
    if (!$raw) {
        json_response(['error' => 'Failed to verify Google token'], 401);
    }
    $info = json_decode($raw, true);
    if (
        empty($info['sub']) ||
        empty($info['email']) ||
        ($info['email_verified'] ?? '') !== 'true' ||
        ($info['aud'] ?? '') !== $cfg['google_client_id']
    ) {
        json_response(['error' => 'Invalid Google token'], 401);
    }

    $email = strtolower($info['email']);
    $name = trim($info['name'] ?? explode('@', $email)[0]);
    $sub = $info['sub'];

    $stmt = $pdo->prepare('SELECT id, name, email, is_admin FROM users WHERE google_sub = ? OR email = ?');
    $stmt->execute([$sub, $email]);
    $user = $stmt->fetch();

    if (!$user) {
        if (!empty($cfg['invite_code']) && strcasecmp($inviteCode, $cfg['invite_code']) !== 0) {
            json_response(['error' => 'Invalid or missing invite code', 'code' => 'INVITE_REQUIRED'], 403);
        }
        $isAdmin = strcasecmp($email, $cfg['admin_email']) === 0 ? 1 : 0;
        $ins = $pdo->prepare('INSERT INTO users (name, email, google_sub, is_admin) VALUES (?, ?, ?, ?)');
        $ins->execute([$name, $email, $sub, $isAdmin]);
        $userId = (int)$pdo->lastInsertId();
    } else {
        $userId = (int)$user['id'];
        // Link google_sub if user previously signed in via email OTP
        $pdo->prepare('UPDATE users SET google_sub = COALESCE(google_sub, ?) WHERE id = ?')->execute([$sub, $userId]);
    }

    start_app_session();
    $_SESSION['user_id'] = $userId;
    json_response(['user' => current_user()]);
}

if ($method === 'POST' && $action === 'request_otp') {
    $body = read_json_body();
    $email = strtolower(trim($body['email'] ?? ''));
    $inviteCode = trim($body['invite_code'] ?? '');
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        json_response(['error' => 'Please enter a valid email address'], 400);
    }

    $stmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $existing = $stmt->fetch();

    if (!$existing && !empty($cfg['invite_code']) && strcasecmp($inviteCode, $cfg['invite_code']) !== 0) {
        json_response(['error' => 'Invalid or missing invite code', 'code' => 'INVITE_REQUIRED'], 403);
    }

    $code = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
    $hash = password_hash($code, PASSWORD_DEFAULT);
    $expiresAt = (new DateTimeImmutable('+15 minutes'))->format('Y-m-d H:i:s');

    $pdo->prepare('INSERT INTO auth_codes (email, code_hash, expires_at) VALUES (?, ?, ?)')->execute([$email, $hash, $expiresAt]);

    if (!send_otp_email($email, $code)) {
        json_response(['error' => 'Failed to send login email. Check SMTP settings in config.php.'], 500);
    }
    json_response(['ok' => true, 'message' => 'A 6-digit code was sent to your email.']);
}

if ($method === 'POST' && $action === 'verify_otp') {
    $body = read_json_body();
    $email = strtolower(trim($body['email'] ?? ''));
    $code = trim($body['code'] ?? '');
    $name = trim($body['name'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || !preg_match('/^\d{6}$/', $code)) {
        json_response(['error' => 'Invalid email or 6-digit code'], 400);
    }

    $stmt = $pdo->prepare('SELECT id, code_hash, expires_at FROM auth_codes WHERE email = ? AND used = 0 ORDER BY id DESC LIMIT 1');
    $stmt->execute([$email]);
    $row = $stmt->fetch();

    if (!$row || $row['expires_at'] < date('Y-m-d H:i:s') || !password_verify($code, $row['code_hash'])) {
        json_response(['error' => 'Invalid or expired code'], 401);
    }

    $pdo->prepare('UPDATE auth_codes SET used = 1 WHERE id = ?')->execute([$row['id']]);

    $uStmt = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $uStmt->execute([$email]);
    $user = $uStmt->fetch();

    if (!$user) {
        $displayName = $name ?: explode('@', $email)[0];
        $isAdmin = strcasecmp($email, $cfg['admin_email']) === 0 ? 1 : 0;
        $pdo->prepare('INSERT INTO users (name, email, is_admin) VALUES (?, ?, ?)')->execute([$displayName, $email, $isAdmin]);
        $userId = (int)$pdo->lastInsertId();
    } else {
        $userId = (int)$user['id'];
        if ($name) {
            $pdo->prepare('UPDATE users SET name = ? WHERE id = ?')->execute([$name, $userId]);
        }
    }

    start_app_session();
    $_SESSION['user_id'] = $userId;
    json_response(['user' => current_user()]);
}

json_response(['error' => 'Unknown auth action'], 404);
