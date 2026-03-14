<?php
// src/migrate.php - create tables and seed admin using MySQLi
require_once __DIR__ . '/db.php';

$conn = get_db();

// Wczytanie pliku ze schematem SQL
$sql = file_get_contents(__DIR__ . '/../sql/schema.sql');
if ($sql) {
    // multi_query pozwala wykonać wiele zapytań naraz
    if (!$conn->multi_query($sql)) {
        echo "Error executing schema.sql: " . $conn->error . "\n";
        exit;
    }
    // Obsłuż wszystkie wyniki
    do {
        if ($res = $conn->store_result()) {
            $res->free();
        }
    } while ($conn->more_results() && $conn->next_result());
}

// Sprawdzenie czy istnieje admin
$email = 'admin@admin.com';
$result = $conn->query("SELECT id FROM users WHERE email = '{$email}' LIMIT 1");
if ($result && $result->num_rows === 0) {
    $login = 'admin';
    $password = password_hash('admin', PASSWORD_DEFAULT);
    $role = 'admin';

    $stmt = $conn->prepare("INSERT INTO users (login,email,pass,role) VALUES (?,?,?,?)");
    $stmt->bind_param("ssss", $login, $email, $password, $role);
    $stmt->execute();
    $stmt->close();

    echo "Admin user created: admin@admin.com / admin\n";
} else {
    echo "Admin already exists\n";
}

$conn->close();
