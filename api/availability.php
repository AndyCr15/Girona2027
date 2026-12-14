<?php
require_once __DIR__ . '/helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_response(['error' => 'Method not allowed'], 405);
}

$user = require_user();
$pdo = get_db();

$beds = $pdo->query('SELECT id, room_name, bed_label, bed_type, is_host_reserved FROM beds ORDER BY sort_order ASC')->fetchAll();
foreach ($beds as &$bed) {
    $bed['id'] = (int)$bed['id'];
    $bed['is_host_reserved'] = (bool)$bed['is_host_reserved'];
}

$sql = '
    SELECT b.*, u.name AS user_name, u.email AS user_email
    FROM bookings b
    JOIN users u ON u.id = b.user_id
    ORDER BY b.check_in_date ASC, b.bed_id ASC
';
$rows = $pdo->query($sql)->fetchAll();

$result = [];
foreach ($rows as $r) {
    $isMine = ((int)$r['user_id'] === $user['id']);
    if ($user['is_admin'] || $isMine) {
        $result[] = [
            'id'                => (int)$r['id'],
            'bed_id'            => (int)$r['bed_id'],
            'check_in_date'     => $r['check_in_date'],
            'check_out_date'    => $r['check_out_date'],
            'is_mine'           => $isMine,
            'status'            => $r['is_admin_hold'] ? 'reserved' : 'booked',
            'occupant_name'     => $r['occupant_name'],
            'is_guest'          => (bool)$r['is_guest'],
            'is_admin_hold'     => (bool)$r['is_admin_hold'],
            'user_name'         => $r['user_name'],
            'user_email'        => $user['is_admin'] ? $r['user_email'] : null,
            'arrival_flight'    => $r['arrival_flight'],
            'arrival_airport'   => $r['arrival_airport'],
            'arrival_time'      => $r['arrival_time'],
            'departure_flight'  => $r['departure_flight'],
            'departure_airport' => $r['departure_airport'],
            'departure_time'    => $r['departure_time'],
            'notes'             => $r['notes'],
        ];
    } else {
        // Strictly strip all personal/flight details for other users' bookings
        $result[] = [
            'id'             => null,
            'bed_id'         => (int)$r['bed_id'],
            'check_in_date'  => $r['check_in_date'],
            'check_out_date' => $r['check_out_date'],
            'is_mine'        => false,
            'status'         => 'taken',
        ];
    }
}

json_response([
    'beds'     => $beds,
    'bookings' => $result,
]);
