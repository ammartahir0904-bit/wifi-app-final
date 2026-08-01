<?php
declare(strict_types=1);

return [
    'app' => [
        'name' => 'WiFi Support API',
        'version' => '2.0.0',
        'env' => getenv('APP_ENV') ?: 'production',
        'debug' => filter_var(getenv('APP_DEBUG') ?: '0', FILTER_VALIDATE_BOOLEAN),
    ],
    'db' => [
        'host' => getenv('DB_HOST') ?: 'localhost',
        'port' => (int)(getenv('DB_PORT') ?: '3306'),
        'name' => getenv('DB_NAME') ?: 'wifi_support',
        'user' => getenv('DB_USER') ?: 'root',
        'pass' => getenv('DB_PASS') ?: '',
        'charset' => 'utf8mb4',
        'timezone' => '+00:00',
    ],
    'session' => [
        'lifetime' => 7200,
        'cookie_httponly' => true,
        'cookie_secure' => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on',
        'cookie_samesite' => 'Strict',
    ],
    'rate_limits' => [
        'window' => 3600,
        'max_requests' => 5,
        'actions' => [
            'admin_login' => 3,
            'client_login' => 5,
            'client_register' => 3,
            'create_request' => 10,
        ],
    ],
    'auth' => [
        'lockout_window' => 900,
        'max_failures' => 5,
        'password_min_length' => 8,
        'bcrypt_cost' => PASSWORD_BCRYPT,
    ],
    'cors' => [
        'allowed_origins' => explode(',', getenv('CORS_ORIGINS') ?: ''),
        'allowed_methods' => ['GET', 'POST', 'OPTIONS'],
        'allowed_headers' => ['Content-Type', 'Authorization', 'X-CSRF-Token'],
        'max_age' => 86400,
    ],
    'pagination' => [
        'default_limit' => 20,
        'max_limit' => 100,
    ],
    'security' => [
        'content_security_policy' => "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; connect-src 'self'; font-src 'self'; frame-ancestors 'none';",
        'x_frame_options' => 'DENY',
        'x_content_type_options' => 'nosniff',
        'referrer_policy' => 'strict-origin-when-cross-origin',
    ],
];