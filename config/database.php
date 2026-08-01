<?php
declare(strict_types=1);

require_once __DIR__ . '/app.php';

use mysqli;

class Database
{
    private static ?mysqli $instance = null;

    public static function getInstance(): mysqli
    {
        if (self::$instance === null) {
            $config = require __DIR__ . '/app.php';
            $db = $config['db'];

            $mysqli = new mysqli($db['host'], $db['user'], $db['pass'], $db['name'], $db['port']);

            if ($mysqli->connect_error) {
                error_log('Database connection failed: ' . $mysqli->connect_error);
                http_response_code(500);
                echo json_encode(['success' => false, 'message' => 'Database connection failed']);
                exit;
            }

            $mysqli->set_charset($db['charset']);
            $mysqli->query("SET time_zone = '{$db['timezone']}'");

            self::$instance = $mysqli;
        }

        return self::$instance;
    }

    public static function close(): void
    {
        if (self::$instance !== null) {
            self::$instance->close();
            self::$instance = null;
        }
    }
}