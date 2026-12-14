<?php
require_once __DIR__ . '/helpers.php';

$user = require_user();
$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'];

/**
 * POST /api/bookings.php
 * Create 1 booking (self) or 2 bookings (self + guest) atomically.
 * Body: {
 *   primary: { bed_id, occupant_name, check_in_date, check_out_date, arrival_flight, arrival_airport, arrival_time, departure_flight, departure_airport, departure_time, notes },
 *   guest?:  { bed_id, occupant_name, check_in_date, check_out_date, arrival_flight, arrival_airport, arrival_time, departure_flight, departure_airport, departure_time, notes }
 * }
 */
if ($method === 'POST') {
    $body = read_json_body();
    $items = [];
    if (!empty($body['primary'])) {
        $items[] = ['data' => $body['primary'], 'is_guest' => 0];
    }
    if (!empty($body['guests']) && is_array($body['guests'])) {
        foreach ($body['guests'] as $g) {
            $items[] = ['data' => $g, 'is_guest' => 1];
        }
    } elseif (!empty($body['guest'])) {
        $items[] = ['data' => $body['guest'], 'is_guest' => 1];
    }
    if (empty($items)) {
        json_response(['error' => 'Missing booking details'], 400);
    }

    // Validate each item before starting transaction
    foreach ($items as $idx => $item) {
        $d = $item['data'];
        $bedId = (int)($d['bed_id'] ?? 0);
        if ($bedId <= 0) {
            json_response(['error' => 'Invalid bed selection'], 400);
        }
        $bedStmt = $pdo->prepare('SELECT is_host_reserved FROM beds WHERE id = ?');
        $bedStmt->execute([$bedId]);
        $bed = $bedStmt->fetch();
        if (!$bed || (int)$bed['is_host_reserved'] === 1) {
            json_response(['error' => 'Selected bed cannot be booked'], 400);
        }
        validate_trip_dates((string)($d['check_in_date'] ?? ''), (string)($d['check_out_date'] ?? ''));
        if ($item['is_guest'] && empty(trim($d['occupant_name'] ?? ''))) {
            json_response(['error' => 'Please enter your guest\'s name'], 400);
        }
    }

    // Prevent any two items in the same request from booking the same bed on overlapping dates
    $itemCount = count($items);
    for ($i = 0; $i < $itemCount; $i++) {
        for ($j = $i + 1; $j < $itemCount; $j++) {
            $a = $items[$i]['data'];
            $b = $items[$j]['data'];
            if ((int)$a['bed_id'] === (int)$b['bed_id']
                && $a['check_in_date'] < $b['check_out_date']
                && $a['check_out_date'] > $b['check_in_date']) {
                json_response(['error' => 'Two guests in the same booking cannot use the same bed on overlapping dates'], 400);
            }
        }
    }

    $pdo->beginTransaction();
    try {
        $createdIds = [];
        $ins = $pdo->prepare('
            INSERT INTO bookings (
                user_id, bed_id, occupant_name, is_guest, is_admin_hold,
                check_in_date, check_out_date,
                arrival_flight, arrival_airport, arrival_time,
                departure_flight, departure_airport, departure_time, notes
            ) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');

        foreach ($items as $item) {
            $d = $item['data'];
            $bedId = (int)$d['bed_id'];
            if (has_bed_overlap($pdo, $bedId, $d['check_in_date'], $d['check_out_date'])) {
                $pdo->rollBack();
                json_response(['error' => 'One of the selected beds is already taken for those dates'], 409);
            }
            $occupantName = trim($d['occupant_name'] ?? '') ?: $user['name'];
            $ins->execute([
                $user['id'],
                $bedId,
                $occupantName,
                $item['is_guest'],
                $d['check_in_date'],
                $d['check_out_date'],
                trim($d['arrival_flight'] ?? '') ?: null,
                trim($d['arrival_airport'] ?? '') ?: null,
                trim($d['arrival_time'] ?? '') ?: null,
                trim($d['departure_flight'] ?? '') ?: null,
                trim($d['departure_airport'] ?? '') ?: null,
                trim($d['departure_time'] ?? '') ?: null,
                trim($d['notes'] ?? '') ?: null,
            ]);
            $createdIds[] = (int)$pdo->lastInsertId();
        }
        $pdo->commit();
        json_response(['ok' => true, 'ids' => $createdIds], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        json_response(['error' => 'Failed to save booking'], 500);
    }
}

/**
 * PUT /api/bookings.php?id=123
 * Update own booking (or any booking if admin).
 */
if ($method === 'PUT') {
    $id = (int)($_GET['id'] ?? 0);
    $body = read_json_body();
    if ($id <= 0) json_response(['error' => 'Missing booking id'], 400);

    $stmt = $pdo->prepare('SELECT * FROM bookings WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) json_response(['error' => 'Booking not found'], 404);

    if ((int)$existing['user_id'] !== $user['id'] && !$user['is_admin']) {
        json_response(['error' => 'You can only edit your own bookings'], 403);
    }

    $bedId = (int)($body['bed_id'] ?? $existing['bed_id']);
    $checkIn = (string)($body['check_in_date'] ?? $existing['check_in_date']);
    $checkOut = (string)($body['check_out_date'] ?? $existing['check_out_date']);
    validate_trip_dates($checkIn, $checkOut);

    $bedStmt = $pdo->prepare('SELECT is_host_reserved FROM beds WHERE id = ?');
    $bedStmt->execute([$bedId]);
    $bed = $bedStmt->fetch();
    if (!$bed || ((int)$bed['is_host_reserved'] === 1 && !$user['is_admin'])) {
        json_response(['error' => 'Selected bed cannot be booked'], 400);
    }

    $pdo->beginTransaction();
    try {
        if (has_bed_overlap($pdo, $bedId, $checkIn, $checkOut, $id)) {
            $pdo->rollBack();
            json_response(['error' => 'That bed is already taken for those dates'], 409);
        }

        $upd = $pdo->prepare('
            UPDATE bookings SET
                bed_id = ?, occupant_name = ?, check_in_date = ?, check_out_date = ?,
                arrival_flight = ?, arrival_airport = ?, arrival_time = ?,
                departure_flight = ?, departure_airport = ?, departure_time = ?, notes = ?
            WHERE id = ?
        ');
        $upd->execute([
            $bedId,
            trim($body['occupant_name'] ?? $existing['occupant_name']) ?: $existing['occupant_name'],
            $checkIn,
            $checkOut,
            trim($body['arrival_flight'] ?? '') ?: null,
            trim($body['arrival_airport'] ?? '') ?: null,
            trim($body['arrival_time'] ?? '') ?: null,
            trim($body['departure_flight'] ?? '') ?: null,
            trim($body['departure_airport'] ?? '') ?: null,
            trim($body['departure_time'] ?? '') ?: null,
            trim($body['notes'] ?? '') ?: null,
            $id,
        ]);
        $pdo->commit();
        json_response(['ok' => true]);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        json_response(['error' => 'Failed to update booking'], 500);
    }
}

/**
 * DELETE /api/bookings.php?id=123
 */
if ($method === 'DELETE') {
    $id = (int)($_GET['id'] ?? 0);
    if ($id <= 0) json_response(['error' => 'Missing booking id'], 400);

    $stmt = $pdo->prepare('SELECT user_id FROM bookings WHERE id = ?');
    $stmt->execute([$id]);
    $existing = $stmt->fetch();
    if (!$existing) json_response(['error' => 'Booking not found'], 404);

    if ((int)$existing['user_id'] !== $user['id'] && !$user['is_admin']) {
        json_response(['error' => 'You can only cancel your own bookings'], 403);
    }

    $pdo->prepare('DELETE FROM bookings WHERE id = ?')->execute([$id]);
    json_response(['ok' => true]);
}

json_response(['error' => 'Method not allowed'], 405);
