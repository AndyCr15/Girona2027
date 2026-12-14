<?php
/**
 * Copy this file to config.php and fill in your cPanel / API credentials.
 * NEVER commit config.php to a public repository.
 */
return [
    // Trip window (inclusive check-in, inclusive check-out)
    'trip_start' => '2027-08-04',
    'trip_end'   => '2027-09-01',

    // MySQL / MariaDB (created in cPanel -> MySQL Databases)
    'db_host' => 'localhost',
    'db_name' => 'your_cpanel_db_name',
    'db_user' => 'your_cpanel_db_user',
    'db_pass' => 'your_cpanel_db_password',

    // Admin email: this account automatically gets is_admin = 1 on sign-in
    'admin_email' => 'you@example.com',

    // Optional shared invite code for first-time sign-ups (leave '' to disable)
    'invite_code' => 'GIRONA2027',

    // Google OAuth Client ID (from Google Cloud Console -> Credentials)
    'google_client_id' => 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com',

    // cPanel Email SMTP settings for OTP fallback login
    'smtp_host'     => 'mail.yourdomain.com',
    'smtp_port'     => 465, // 465 for SSL, 587 for STARTTLS
    'smtp_secure'   => 'ssl', // 'ssl', 'tls', or '' to use PHP mail()
    'smtp_user'     => 'girona@yourdomain.com',
    'smtp_pass'     => 'your_email_password',
    'smtp_from'     => 'girona@yourdomain.com',
    'smtp_from_name'=> 'Girona 2027 Villa',

    // Flight Lookup API (optional - manual entry always works as fallback)
    // Supported providers: 'aerodatabox' (RapidAPI) or 'flightaware' (AeroAPI) or ''
    'flight_provider' => 'aerodatabox',
    'flight_api_key'  => '',
];
