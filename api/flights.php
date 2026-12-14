<?php
require_once __DIR__ . '/helpers.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    json_response(['error' => 'Method not allowed'], 405);
}

require_user();
$cfg = get_config();

$flight = strtoupper(preg_replace('/\s+/', '', trim($_GET['flight'] ?? '')));
$date = trim($_GET['date'] ?? '');

if (!$flight || !$date || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $date)) {
    json_response(['error' => 'Provide flight number (e.g. FR1234) and date (YYYY-MM-DD)'], 400);
}

$provider = $cfg['flight_provider'] ?? '';
$apiKey = $cfg['flight_api_key'] ?? '';

if (!$apiKey || !$provider) {
    json_response([
        'found'   => false,
        'message' => 'Flight API key is not configured yet—please enter your flight times manually.',
    ]);
}

if ($provider === 'aerodatabox') {
    $url = sprintf(
        'https://aerodatabox.p.rapidapi.com/flights/number/%s/%s',
        urlencode($flight),
        urlencode($date)
    );
    $ctx = stream_context_create([
        'http' => [
            'method'  => 'GET',
            'timeout' => 8,
            'header'  => "X-RapidAPI-Key: {$apiKey}\r\nX-RapidAPI-Host: aerodatabox.p.rapidapi.com\r\n",
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if (!$raw) {
        json_response(['found' => false, 'message' => 'Flight schedule not found yet—please enter times manually.']);
    }
    $data = json_decode($raw, true);
    $first = is_array($data) && isset($data[0]) ? $data[0] : null;
    if (!$first) {
        json_response(['found' => false, 'message' => 'No matching flight found for that date—please enter times manually.']);
    }
    $depTime = $first['departure']['scheduledTime']['local'] ?? '';
    $arrTime = $first['arrival']['scheduledTime']['local'] ?? '';
    $depAirport = $first['departure']['airport']['iata'] ?? '';
    $arrAirport = $first['arrival']['airport']['iata'] ?? '';

    json_response([
        'found'             => true,
        'flight'            => $flight,
        'departure_airport' => $depAirport,
        'departure_time'    => $depTime ? substr($depTime, 11, 5) : '',
        'arrival_airport'   => $arrAirport,
        'arrival_time'      => $arrTime ? substr($arrTime, 11, 5) : '',
    ]);
}

if ($provider === 'flightaware') {
    $url = sprintf(
        'https://aeroapi.flightaware.com/aeroapi/flights/%s?start=%sT00:00:00Z&end=%sT23:59:59Z',
        urlencode($flight),
        urlencode($date),
        urlencode($date)
    );
    $ctx = stream_context_create([
        'http' => [
            'method'  => 'GET',
            'timeout' => 8,
            'header'  => "x-apikey: {$apiKey}\r\n",
        ],
    ]);
    $raw = @file_get_contents($url, false, $ctx);
    if (!$raw) {
        json_response(['found' => false, 'message' => 'Flight schedule not found yet—please enter times manually.']);
    }
    $data = json_decode($raw, true);
    $first = $data['flights'][0] ?? null;
    if (!$first) {
        json_response(['found' => false, 'message' => 'No matching flight found for that date—please enter times manually.']);
    }
    json_response([
        'found'             => true,
        'flight'            => $flight,
        'departure_airport' => $first['origin']['code_iata'] ?? '',
        'departure_time'    => !empty($first['scheduled_out']) ? substr($first['scheduled_out'], 11, 5) . ' UTC' : '',
        'arrival_airport'   => $first['destination']['code_iata'] ?? '',
        'arrival_time'      => !empty($first['scheduled_in']) ? substr($first['scheduled_in'], 11, 5) . ' UTC' : '',
    ]);
}

json_response(['found' => false, 'message' => 'Unsupported flight provider—please enter times manually.']);
