-- Girona 2027 AirBnB Booking App Schema (MySQL / MariaDB)
-- Import this into your cPanel MySQL database via phpMyAdmin.

CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(255) NOT NULL UNIQUE,
    google_sub VARCHAR(255) NULL UNIQUE,
    is_admin TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_codes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    code_hash VARCHAR(255) NOT NULL,
    expires_at DATETIME NOT NULL,
    used TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_auth_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS beds (
    id INT AUTO_INCREMENT PRIMARY KEY,
    room_name VARCHAR(80) NOT NULL,
    bed_label VARCHAR(80) NOT NULL,
    bed_type ENUM('master', 'twin') NOT NULL DEFAULT 'twin',
    is_host_reserved TINYINT(1) NOT NULL DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    bed_id INT NOT NULL,
    occupant_name VARCHAR(120) NOT NULL,
    is_guest TINYINT(1) NOT NULL DEFAULT 0,
    is_admin_hold TINYINT(1) NOT NULL DEFAULT 0,
    check_in_date DATE NOT NULL,
    check_out_date DATE NOT NULL,
    arrival_flight VARCHAR(30) NULL,
    arrival_airport VARCHAR(10) NULL,
    arrival_time VARCHAR(40) NULL,
    departure_flight VARCHAR(30) NULL,
    departure_airport VARCHAR(10) NULL,
    departure_time VARCHAR(40) NULL,
    notes TEXT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_bookings_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_bookings_bed FOREIGN KEY (bed_id) REFERENCES beds(id) ON DELETE CASCADE,
    INDEX idx_bed_dates (bed_id, check_in_date, check_out_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed the 5 beds (Master + 2 Twin rooms)
INSERT INTO beds (id, room_name, bed_label, bed_type, is_host_reserved, sort_order) VALUES
(1, 'Master Bedroom', 'Master Bed (Host)', 'master', 1, 1),
(2, 'Room 2 (Twin)', 'Bed 2A', 'twin', 0, 2),
(3, 'Room 2 (Twin)', 'Bed 2B', 'twin', 0, 3),
(4, 'Room 3 (Twin)', 'Bed 3A', 'twin', 0, 4),
(5, 'Room 3 (Twin)', 'Bed 3B', 'twin', 0, 5)
ON DUPLICATE KEY UPDATE room_name = VALUES(room_name), bed_label = VALUES(bed_label);
