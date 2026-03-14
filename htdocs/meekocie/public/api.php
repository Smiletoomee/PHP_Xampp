<?php
header("Access-Control-Allow-Credentials: true");
header("Access-Control-Allow-Origin: https://localhost:444");
header("Access-Control-Allow-Headers: Authorization, Content-Type");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");

// Sprawdzenie czy klient to mobile
$isMobile = isset($_SERVER['HTTP_X_CLIENT_TYPE']) && $_SERVER['HTTP_X_CLIENT_TYPE'] === 'mobile';


if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit();
}

error_reporting(E_ALL);
ini_set('display_errors', 1);

require_once __DIR__ . '/../src/db.php';
require_once __DIR__ . '/../src/auth.php';

header('Content-Type: application/json; charset=utf-8');

$method = $_SERVER['REQUEST_METHOD'];

$script = $_SERVER['SCRIPT_NAME'] ?? '/api.php';
$base = dirname($script);
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$path = preg_replace('#^' . preg_quote($base) . '#', '', $uri);
$path = trim($path, '/');
$parts = $path === '' ? [] : explode('/', $path);

$endpoint = $_GET['action'] ?? '';
$sub = $_GET['sub'] ?? '';
$idPart = isset($_GET['id']) ? intval($_GET['id']) : null;



//////////////////HELPER//////////////////
////////////////////////////////////

function json($data, $code = 200)
{
    http_response_code($code);
    echo json_encode($data);
    exit;
}

$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput, true);
if (!is_array($input)) $input = [];

$db = get_db();

///////////////////AUTH///////////////
/////////////////////////////////////

$me = null;



//koniec debug

// Pobierz nagłówek Authorization w różnych wariantach
$authHeader = null;
if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
    $authHeader = $_SERVER['HTTP_AUTHORIZATION'];
} elseif (isset($_SERVER['REDIRECT_HTTP_AUTHORIZATION'])) {
    $authHeader = $_SERVER['REDIRECT_HTTP_AUTHORIZATION'];
} elseif (function_exists('apache_request_headers')) {
    $headers = apache_request_headers();
    if (isset($headers['Authorization'])) $authHeader = $headers['Authorization'];
}

// Sprawdzenie tokena
if ($authHeader && preg_match('/Bearer\s(\S+)/', $authHeader, $matches)) {
    $token = $matches[1];
    $payload = verify_jwt($token);
    if ($payload) {
        if (is_array($payload)) $payload = (object)$payload;
        $me = $payload;
    }
}

// Jeśli jeszcze nie mamy $me, sprawdzamy cookie (dla web)
if (!$me && isset($_COOKIE['session'])) {
    $payload = verify_jwt($_COOKIE['session']);
    if ($payload) {
        if (is_array($payload)) $payload = (object)$payload;
        $me = $payload;
    }
}


//////////////// LOGIN/////////////////
//////////////////////////////////////

if (($endpoint === 'login') && $method === 'POST') {
    $identifier = trim($input['login'] ?? $input['email'] ?? '');
    $password = $input['password'] ?? '';
    if (!$identifier || !$password) json(['error' => 'Missing credentials'], 400);

    $stmt = $db->prepare("SELECT * FROM users WHERE email=? OR login=? LIMIT 1");
    $stmt->bind_param("ss", $identifier, $identifier);
    $stmt->execute();
    $res = $stmt->get_result();
    $u = $res->fetch_assoc();


    if (!$u || !password_verify($password, $u['pass'])) {
        json(['error' => 'Invalid credentials'], 401);
    }

    $token = create_jwt([
        'id' => $u['id'],
        'email' => $u['email'],
        'role' => $u['role'],
        'login' => $u['login']
    ]);

    if (!$isMobile){
    setcookie("session", $token, [
        "expires" => time() + 3600,
        "path" => "/",  // ścieżka do frontendu     // jawnie localhost
        "samesite" => "None",
        "secure" => true,
        "httponly" => true
    ]);
    }

    json(['success' => true, 'token' => $token, 'user' => ['id' => $u['id'], 'email' => $u['email'], 'login' => $u['login'], 'role' => $u['role']]]);
}

///////////////////REGISTER///////////////
/////////////////////////////////////////

if ($endpoint === 'register' && $method === 'POST') {
    $login = trim($input['login'] ?? '');
    $email = trim(strtolower($input['email'] ?? ''));
    $password = $input['password'] ?? '';
    if (!$login || !$email || !$password) json(['error' => 'Missing fields'], 400);

    $role = $input['role'] ?? 'client';
    $role = in_array($role, ['client', 'workshop', 'admin']) ? $role : 'client';

    $stmt = $db->prepare("SELECT id FROM users WHERE email=? LIMIT 1");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    if ($stmt->get_result()->fetch_assoc()) json(['error' => 'Email already'], 409);

    $hash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $db->prepare("INSERT INTO users (login,email,pass,role) VALUES (?,?,?,?)");
    $stmt->bind_param("ssss", $login, $email, $hash, $role);
    $stmt->execute();

    $id = $db->insert_id;
    $token = create_jwt(['id' => $id, 'email' => $email, 'role' => $role]);
    json(['success' => true, 'token' => $token]);
}

//////////////////ME///////////////////
//////////////////////////////////////

if ($endpoint === 'me' && $method === 'GET') {
    if (!$me) json(['error' => 'Unauthenticated'], 401);
    json(['user' => ['id' => $me->id, 'email' => $me->email, 'role' => $me->role]]);
}

////////////////// VEHICLES///////////////
/////////////////////////////////////////////

if ($endpoint === 'vehicles') {
    if (!$me) json(['error' => 'Unauthorized'], 401);

    // GET collection
    if ($method === 'GET' && $idPart === null) {
        if ($me->role === 'admin') {
            $sql = "SELECT v.*,u.email AS owner_email FROM vehicles v LEFT JOIN users u ON u.id=v.user_id ORDER BY v.id DESC";
            $res = $db->query($sql);
            $rows = $res->fetch_all(MYSQLI_ASSOC);
        } else {
            $stmt = $db->prepare("SELECT * FROM vehicles WHERE user_id=? ORDER BY id DESC");
            $stmt->bind_param("i", $me->id);
            $stmt->execute();
            $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
        }
        json(['vehicles' => $rows]);
    }

    // POST new vehicle
    if ($method === 'POST') {
        $user_id = ($me->role === 'admin' && !empty($input['user_id']))
            ? intval($input['user_id'])
            : intval($me->id);

        $registration = trim($input['registration'] ?? '');
        $model = trim($input['model'] ?? '');

        if (!$registration || !$model) json(['error' => 'Missing fields'], 400);

        // Wszystkie pola
        $fields = [
            'rok'         => '',
            'vin'         => '',
            'engineCap'   => '',
            'historia'    => '',
            'naprawa'     => '',
            'koszt'       => '',
            'uwagi'       => '',
            'opony'       => '',
            'silnik'      => '',
            'przebieg'    => '',
            'oilKm'       => '',
            'filterAir'   => '',
            'filterCabin' => '',
            'filterFuel'  => ''
        ];

        // Podstaw wartości z inputu
        foreach ($fields as $key => $default) {
            $fields[$key] = trim($input[$key] ?? '');
        }

        // Przygotowanie SQL
        $sql = "
        INSERT INTO vehicles 
        (user_id, registration, model, " . implode(",", array_keys($fields)) . ", created_at)
        VALUES (" . rtrim(str_repeat("?,", count($fields) + 3), ",") . ", NOW())
    ";

        $stmt = $db->prepare($sql);

        // Typy parametrów: i dla user_id, reszta stringi
        $types = "i" . str_repeat("s", 2 + count($fields));

        // Parametry: user_id, registration, model, reszta pól
        $params = array_merge(
            [$user_id, $registration, $model],
            array_values($fields)
        );

        // BIND_PARAM potrzebuje referencji
        $refs = [];
        foreach ($params as $key => &$value) {
            $refs[$key] = &$value;
        }

        array_unshift($refs, $types);

        call_user_func_array([$stmt, 'bind_param'], $refs);

        if ($stmt->execute()) {
            json(['success' => true]);
        } else {
            json(['error' => 'DB insert failed', 'details' => $stmt->error], 500);
        }
    }



    // GET single / PUT / DELETE
    if ($idPart !== null) {
        $id = intval($idPart);
        if ($id <= 0) json(['error' => 'Invalid id'], 400);

        $stmt = $db->prepare("SELECT * FROM vehicles WHERE id=? LIMIT 1");
        $stmt->bind_param("i", $id);
        $stmt->execute();
        $vehicle = $stmt->get_result()->fetch_assoc();
        if (!$vehicle) json(['error' => 'Vehicle not found'], 404);

        // permissions
        if ($me->role !== 'admin' && intval($vehicle['user_id']) !== intval($me->id)) json(['error' => 'Forbidden'], 403);

        // GET single
        if ($method === 'GET') json(['vehicle' => $vehicle]);

        // PUT update
        if ($method === 'PUT') {
            $allowed = ['registration', 'model', 'rok', 'vin', 'engineCap', 'historia', 'naprawa', 'koszt', 'uwagi', 'opony', 'silnik', 'przebieg', 'oilKm', 'filterAir', 'filterCabin', 'filterFuel'];
            $set = [];
            $types = '';
            $values = [];
            foreach ($allowed as $f) {
                if (array_key_exists($f, $input)) {
                    $set[] = "$f=?";
                    $types .= 's';
                    $values[] = $input[$f];
                }
            }
            if (count($set) === 0) json(['error' => 'No fields to update'], 400);
            $sql = "UPDATE vehicles SET " . implode(',', $set) . " WHERE id=?";
            $types .= 'i';
            $values[] = $id;
            $stmt = $db->prepare($sql);
            $stmt->bind_param($types, ...$values);
            if ($stmt->execute()) json(['success' => true]);
            else json(['error' => 'DB update failed', 'details' => $stmt->error], 500);
        }

        // DELETE
        if ($method === 'DELETE') {
            $stmt = $db->prepare("DELETE FROM vehicles WHERE id=?");
            $stmt->bind_param("i", $id);
            if ($stmt->execute()) json(['success' => true]);
            else json(['error' => 'DB delete failed', 'details' => $stmt->error], 500);
        }
    }

    json(['error' => 'Method not allowed'], 405);
}

///////////////ADMIN USERS/////////////
/////////////////////////////////////


if ($endpoint === 'admin' && $sub === 'users') {
    if (!$me || $me->role !== 'admin') json(['error' => 'Forbidden'], 403);

    // POST create new user
    if ($method === 'POST') {
        $login = trim($input['login'] ?? '');
        $email = trim(strtolower($input['email'] ?? ''));
        $password = $input['password'] ?? '';
        $role = !empty($input['admin']) ? 'admin' : 'client';
        if (!$login || !$email || !$password) json(['error' => 'Missing fields'], 400);

        $stmt = $db->prepare("SELECT id FROM users WHERE email=? LIMIT 1");
        $stmt->bind_param("s", $email);
        $stmt->execute();
        if ($stmt->get_result()->fetch_assoc()) json(['error' => 'Email exists'], 409);

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $stmt = $db->prepare("INSERT INTO users (login,email,pass,role) VALUES (?,?,?,?)");
        $stmt->bind_param("ssss", $login, $email, $hash, $role);
        if ($stmt->execute()) json(['success' => true]);
        else json(['error' => 'DB insert failed', 'details' => $stmt->error], 500);
    }

    // GET all users
    if ($method === 'GET') {
        $res = $db->query("SELECT u.id,u.login,u.email,u.role,(SELECT COUNT(*) FROM vehicles v WHERE v.user_id=u.id) as cnt FROM users u ORDER BY u.id DESC");
        $rows = $res->fetch_all(MYSQLI_ASSOC);
        json(['users' => $rows]);
    }

    // DELETE user by id (obsługa GET param)
    if ($endpoint === 'admin' && $sub === 'users' && $method === 'DELETE' && isset($_GET['id'])) {
        $id = intval($_GET['id']);
        if ($id <= 0) json(['error' => 'Invalid id'], 400);

        try {
            // delete user's vehicles first
            $stmt = $db->prepare("DELETE FROM vehicles WHERE user_id=?");
            $stmt->bind_param("i", $id);
            $stmt->execute();

            // prevent deleting system admin
            $stmt = $db->prepare("DELETE FROM users WHERE id=? AND email<>?");
            $adminEmail = 'admin@admin.com';
            $stmt->bind_param("is", $id, $adminEmail);
            $stmt->execute();

            json(['success' => true]);
        } catch (Exception $e) {
            json(['error' => 'DB delete failed', 'details' => $e->getMessage()], 500);
        }
    }


    json(['error' => 'Method not allowed'], 405);
}

json(['error' => 'Not found'], 404);
