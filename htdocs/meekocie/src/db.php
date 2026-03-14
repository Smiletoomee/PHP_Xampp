<?php

function env($key, $default = null)
{
    $value = getenv($key);
    if ($value !== false) return $value;

    $path = __DIR__ . '/../.env';
    if (file_exists($path)) {
        foreach (file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            if (strpos($line, '=') !== false) {
                [$k, $v] = explode('=', $line, 2);
                if (trim($k) === $key) return trim($v);
            }
        }
    }

    return $default;
}

function get_db()
{
    static $conn = null;
    if ($conn) return $conn;

    $host = env('DB_HOST', '127.0.0.1');
    $port = env('DB_PORT', '3306');
    $user = env('DB_USER', 'root');
    $pass = env('DB_PASS', '');
    $name = env('DB_NAME', 'meekociedata');

    $ssl_ca   = env('DB_SSL_CA');
    $ssl_cert = env('DB_SSL_CERT');
    $ssl_key  = env('DB_SSL_KEY');

    $conn = mysqli_init();

    if ($ssl_ca || $ssl_cert || $ssl_key) {
        $conn->ssl_set($ssl_key, $ssl_cert, $ssl_ca, null, null);
        $flags = MYSQLI_CLIENT_SSL | MYSQLI_CLIENT_SSL_VERIFY_SERVER_CERT;
    } else {
        $flags = 0;
    }

    $cert_file = 'C:/xampp/mysql/certs/client-cert.pem';
if (!file_exists($cert_file)) {
    die("BŁĄD: PHP nie widzi pliku certyfikatu w: " . $cert_file);
}
if (!is_readable($cert_file)) {
    die("BŁĄD: Brak uprawnień do odczytu pliku: " . $cert_file);
}

    $conn->options(MYSQLI_OPT_SSL_VERIFY_SERVER_CERT, false);

    $success = $conn->real_connect($host, $user, $pass, $name, $port, null, $flags);

    if (!$success) {
    json(['error' => 'Connect Error (' . mysqli_connect_errno() . ') ' . mysqli_connect_error()], 500);
}

    if ($conn->connect_error) {
        http_response_code(500);
        echo json_encode(['error' => 'DB connection failed: ' . $conn->connect_error]);
        exit;
    }


    // Sprawdzenie SSL i wersji TLS
    $result = $conn->query("SHOW STATUS LIKE 'Ssl_cipher'");
    $cipher = $result->fetch_assoc();
    error_log("SSL cipher in use: " . $cipher['Value']); // np. TLS_AES_256_GCM_SHA384

    $result = $conn->query("SHOW STATUS LIKE 'Ssl_version'");
    $version = $result->fetch_assoc();
    error_log("SSL/TLS version: " . $version['Value']);

    ///

    $conn->query("SET SESSION sql_mode='STRICT_ALL_TABLES'");
    $conn->set_charset('utf8mb4');

    return $conn;
}
