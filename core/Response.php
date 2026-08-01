<?php
declare(strict_types=1);

class Response
{
    public static function json(array $data, int $statusCode = 200): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function success(array $data = [], int $statusCode = 200): void
    {
        self::json(array_merge(['success' => true], $data), $statusCode);
    }

    public static function error(string $message, int $statusCode = 400, array $extra = []): void
    {
        self::json(array_merge(['success' => false, 'message' => $message], $extra), $statusCode);
    }

    public static function notFound(string $message = 'Resource not found'): void
    {
        self::error($message, 404);
    }

    public static function unauthorized(string $message = 'Authentication required'): void
    {
        self::error($message, 401);
    }

    public static function forbidden(string $message = 'Access denied'): void
    {
        self::error($message, 403);
    }

    public static function validationError(array $errors): void
    {
        self::json(['success' => false, 'message' => 'Validation failed', 'errors' => $errors], 422);
    }

    public static function serverError(string $message = 'Internal server error'): void
    {
        self::error($message, 500);
    }

    public static function tooManyRequests(): void
    {
        self::error('Too many requests. Try again later.', 429);
    }
}