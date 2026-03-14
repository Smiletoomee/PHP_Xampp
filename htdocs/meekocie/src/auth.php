<?php



function env2($key, $default = null)
{
    static $cache = null;

    if ($cache === null) {
        $path = __DIR__ . '/../.env';
        $cache = [];

        if (file_exists($path)) {
            $lines = file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);

            foreach ($lines as $l) {
                $l = trim($l);
                if ($l === '' || str_starts_with($l, '#')) continue;
                if (!str_contains($l, '=')) continue;

                [$k, $v] = explode('=', $l, 2);
                $cache[trim($k)] = trim($v);
            }
        }
    }

    return $cache[$key] ?? $default;
}


function base64url_encode($data)
{
    return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
}

function base64url_decode($data)
{
    $pad = strlen($data) % 4;
    if ($pad > 0) $data .= str_repeat('=', 4 - $pad);
    return base64_decode(strtr($data, '-_', '+/'));
}


function create_jwt(array $payload)
{
    $header = ['alg' => 'HS256', 'typ' => 'JWT'];
    $key = env2('SECRET_KEY', 'secret_demo_key');

    $payload['iat'] = time();
    $payload['exp'] = time() + 60 * 60 * 24 * 7; // 7 dni

    $h = base64url_encode(json_encode($header));
    $p = base64url_encode(json_encode($payload));

    $signature = hash_hmac('sha256', "$h.$p", $key, true);
    $s = base64url_encode($signature);

    return "$h.$p.$s";
}

function verify_jwt($jwt)
{
    if (!$jwt || !is_string($jwt)) return false;

    $parts = explode('.', $jwt);
    if (count($parts) !== 3) return false;

    [$h, $p, $s] = $parts;

    $key = env2('SECRET_KEY', 'secret_demo_key');
    $signature = base64url_decode($s);

    $check = hash_hmac('sha256', "$h.$p", $key, true);

    if (!hash_equals($check, $signature)) return false;

    $payload = json_decode(base64url_decode($p));

    if (!$payload || !is_object($payload)) return false;

    if (isset($payload->exp) && time() > $payload->exp) {
        return false;
    }

    return $payload; 
}


function get_bearer_token()
{
    $header = null;

    if (isset($_SERVER['HTTP_AUTHORIZATION'])) {
        $header = trim($_SERVER['HTTP_AUTHORIZATION']);
    } elseif (function_exists('apache_request_headers')) {
        $h = apache_request_headers();
        if (isset($h['Authorization'])) {
            $header = trim($h['Authorization']);
        }
    }

    if (!$header) return null;

    if (stripos($header, 'Bearer ') === 0) {
        return trim(substr($header, 7));
    }

    return null;
}
