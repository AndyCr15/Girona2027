<?php
require_once __DIR__ . '/db.php';

function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}

function read_json_body(): array {
    $raw = file_get_contents('php://input');
    if (!$raw) return [];
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function start_app_session(): void {
    if (session_status() === PHP_SESSION_NONE) {
        $isHttps = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['SERVER_PORT'] ?? 80) == 443);
        session_set_cookie_params([
            'lifetime' => 60 * 60 * 24 * 30, // 30 days
            'path'     => '/',
            'secure'   => $isHttps,
            'httponly' => true,
            'samesite' => 'Lax',
        ]);
        session_start();
    }
}

function current_user(): ?array {
    start_app_session();
    if (empty($_SESSION['user_id'])) {
        return null;
    }
    $pdo = get_db();
    $stmt = $pdo->prepare('SELECT id, name, email, is_admin FROM users WHERE id = ?');
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();
    if (!$user) {
        unset($_SESSION['user_id']);
        return null;
    }
    $user['id'] = (int)$user['id'];
    $user['is_admin'] = (bool)$user['is_admin'];
    return $user;
}

function require_user(): array {
    $user = current_user();
    if (!$user) {
        json_response(['error' => 'Authentication required'], 401);
    }
    return $user;
}

function require_admin(): array {
    $user = require_user();
    if (!$user['is_admin']) {
        json_response(['error' => 'Admin access required'], 403);
    }
    return $user;
}

function validate_trip_dates(string $checkIn, string $checkOut): array {
    $cfg = get_config();
    $dIn = DateTimeImmutable::createFromFormat('Y-m-d', $checkIn);
    $dOut = DateTimeImmutable::createFromFormat('Y-m-d', $checkOut);
    if (!$dIn || $dIn->format('Y-m-d') !== $checkIn || !$dOut || $dOut->format('Y-m-d') !== $checkOut) {
        json_response(['error' => 'Invalid date format (expected YYYY-MM-DD)'], 400);
    }
    if ($checkIn >= $checkOut) {
        json_response(['error' => 'Check-out date must be after check-in date'], 400);
    }
    if ($checkIn < $cfg['trip_start'] || $checkOut > $cfg['trip_end']) {
        json_response(['error' => "Dates must be within {$cfg['trip_start']} and {$cfg['trip_end']}"], 400);
    }
    return [$checkIn, $checkOut];
}

function has_bed_overlap(PDO $pdo, int $bedId, string $checkIn, string $checkOut, ?int $excludeBookingId = null): bool {
    $sql = 'SELECT COUNT(*) FROM bookings WHERE bed_id = ? AND check_in_date < ? AND check_out_date > ?';
    $params = [$bedId, $checkOut, $checkIn];
    if ($excludeBookingId !== null) {
        $sql .= ' AND id != ?';
        $params[] = $excludeBookingId;
    }
    $stmt = $pdo->prepare($sql);
    $stmt->execute($params);
    return (int)$stmt->fetchColumn() > 0;
}

/**
 * Lightweight SMTP mailer with SSL/STARTTLS support (no Composer required on cPanel).
 */
function send_otp_email(string $toEmail, string $code): bool {
    $cfg = get_config();
    $subject = 'Your Girona 2027 Login Code: ' . $code;
    $body = "Hi!\r\n\r\nYour one-time login code for the Girona 2027 AirBnB booking site is:\r\n\r\n    {$code}\r\n\r\nThis code expires in 15 minutes.\r\n";

    if (empty($cfg['smtp_secure']) || empty($cfg['smtp_host'])) {
        $headers = "From: {$cfg['smtp_from_name']} <{$cfg['smtp_from']}>\r\nContent-Type: text/plain; charset=UTF-8\r\n";
        return @mail($toEmail, $subject, $body, $headers);
    }

    $host = ($cfg['smtp_secure'] === 'ssl' ? 'ssl://' : '') . $cfg['smtp_host'];
    $port = (int)($cfg['smtp_port'] ?? 465);
    $fp = @fsockopen($host, $port, $errno, $errstr, 10);
    if (!$fp) return false;

    $read = function() use ($fp) {
        $res = '';
        while ($line = fgets($fp, 515)) {
            $res .= $line;
            if (substr($line, 3, 1) === ' ') break;
        }
        return $res;
    };
    $cmd = function(string $c) use ($fp, $read) {
        fwrite($fp, $c . "\r\n");
        return $read();
    };

    $read();
    $cmd('EHLO ' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
    if ($cfg['smtp_secure'] === 'tls') {
        $cmd('STARTTLS');
        stream_socket_enable_crypto($fp, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
        $cmd('EHLO ' . ($_SERVER['HTTP_HOST'] ?? 'localhost'));
    }
    $cmd('AUTH LOGIN');
    $cmd(base64_encode($cfg['smtp_user']));
    $authResp = $cmd(base64_encode($cfg['smtp_pass']));
    if (substr($authResp, 0, 3) !== '235') {
        fclose($fp);
        return false;
    }

    $cmd("MAIL FROM:<{$cfg['smtp_from']}>");
    $cmd("RCPT TO:<{$toEmail}>");
    $cmd('DATA');
    $msg = "From: {$cfg['smtp_from_name']} <{$cfg['smtp_from']}>\r\n"
         . "To: <{$toEmail}>\r\n"
         . "Subject: {$subject}\r\n"
         . "Content-Type: text/plain; charset=UTF-8\r\n\r\n"
         . $body . "\r\n.";
    $dataResp = $cmd($msg);
    $cmd('QUIT');
    fclose($fp);

    return substr($dataResp, 0, 3) === '250';
}
