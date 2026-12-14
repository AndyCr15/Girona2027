<?php
require_once __DIR__ . '/helpers.php';

$admin = require_admin();
$pdo = get_db();
$method = $_SERVER['REQUEST_METHOD'];

/**
 * POST /api/admin.php
 * Admin reserves one or more beds (e.g. holding a bed or booking on someone's behalf).
 * Body: {
 *   bed_ids: [2, 3],
 *   occupant_name: "Reserved for Alex",
 *   check_in_date: "2027-08-04",
 *   check_out_date: "2027-08-18",
 *   is_admin_hold: true,
 *   arrival_flight?: "", arrival_airport?: "", arrival_time?: "",
 *   departure_flight?: "", departure_airport?: "", departure_time?: "",
 *   notes?: ""
 * }
 */
if ($method === 'POST') {
    $body = read_json_body();
    $bedIds = $body['bed_ids'] ?? [];
    if (!is_array($bedIds) || empty($bedIds)) {
        json_response(['error' => 'Select at least one bed to reserve'], 400);
    }

    $checkIn = (string)($body['check_in_date'] ?? '');
    $checkOut = (string)($body['check_out_date'] ?? '');
    validate_trip_dates($checkIn, $checkOut);

    $occupantName = trim($body['occupant_name'] ?? 'Admin Hold');
    $isHold = !empty($body['is_admin_hold']) ? 1 : 0;

    $pdo->beginTransaction();
    try {
        $created = [];
        $ins = $pdo->prepare('
            INSERT INTO bookings (
                user_id, bed_id, occupant_name, is_guest, is_admin_hold,
                check_in_date, check_out_date,
                arrival_flight, arrival_airport, arrival_time,
                departure_flight, departure_airport, departure_time, notes
            ) VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ');

        foreach ($bedIds as $rawId) {
            $bedId = (int)$rawId;
            if (has_bed_overlap($pdo, $bedId, $checkIn, $checkOut)) {
                $pdo->rollBack();
                json_response(['error' => "Bed #{$bedId} is already taken for those dates"], 409);
            }
            $ins->execute([
                $admin['id'],
                $bedId,
                $occupantName,
                $isHold,
                $checkIn,
                $checkOut,
                trim($body['arrival_flight'] ?? '') ?: null,
                trim($body['arrival_airport'] ?? '') ?: null,
                trim($body['arrival_time'] ?? '') ?: null,
                trim($body['departure_flight'] ?? '') ?: null,
                trim($body['departure_airport'] ?? '') ?: null,
                trim($body['departure_time'] ?? '') ?: null,
                trim($body['notes'] ?? '') ?: null,
            ]);
            $created[] = (int)$pdo->lastInsertId();
        }
        $pdo->commit();
        json_response(['ok' => true, 'ids' => $created], 201);
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) $pdo->rollBack();
        json_response(['error' => 'Failed to create admin reservation'], 500);
    }
}

json_response(['error' => 'Method not allowed'], 405);
