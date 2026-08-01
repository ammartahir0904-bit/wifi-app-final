<?php
declare(strict_types=1);

class Session
{
    public static function start(array $config): void
    {
        if (session_status() === PHP_SESSION_NONE) {
            ini_set('session.cookie_httponly', $config['cookie_httponly'] ? '1' : '0');
            ini_set('session.cookie_secure', $config['cookie_secure'] ? '1' : '0');
            ini_set('session.cookie_samesite', $config['cookie_samesite']);
            ini_set('session.use_only_cookies', '1');
            session_start();
        }
    }

    public static function regenerate(): void
    {
        session_regenerate_id(true);
    }

    public static function destroy(): void
    {
        $_SESSION = [];
        session_destroy();
    }
}