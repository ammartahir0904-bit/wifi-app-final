<?php
declare(strict_types=1);

class Validator
{
    private array $errors = [];
    private array $rules = [];
    private array $data;

    public function __construct(array $data, array $rules)
    {
        $this->data = $data;
        $this->rules = $rules;
    }

    public static function make(array $data, array $rules): self
    {
        return new self($data, $rules);
    }

    public function validate(): bool
    {
        foreach ($this->rules as $field => $ruleSet) {
            $rules = is_array($ruleSet) ? $ruleSet : explode('|', $ruleSet);
            $value = $this->data[$field] ?? null;

            foreach ($rules as $rule) {
                $this->applyRule($field, $value, $rule);
            }
        }

        return empty($this->errors);
    }

    private function applyRule(string $field, $value, string $rule): void
    {
        $params = [];
        if (str_contains($rule, ':')) {
            [$rule, $paramStr] = explode(':', $rule, 2);
            $params = explode(',', $paramStr);
        }

        match ($rule) {
            'required' => $this->required($field, $value),
            'email' => $this->email($field, $value),
            'min' => $this->min($field, $value, (int)$params[0]),
            'max' => $this->max($field, $value, (int)$params[0]),
            'in' => $this->in($field, $value, $params),
            'numeric' => $this->numeric($field, $value),
            'url' => $this->url($field, $value),
            'regex' => $this->regex($field, $value, $params[0] ?? ''),
            default => null,
        };
    }

    private function required(string $field, $value): void
    {
        if ($value === null || (is_string($value) && trim($value) === '')) {
            $this->errors[$field][] = ucfirst($field) . ' is required';
        }
    }

    private function email(string $field, $value): void
    {
        if ($value && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->errors[$field][] = ucfirst($field) . ' must be a valid email';
        }
    }

    private function min(string $field, $value, int $min): void
    {
        $len = is_string($value) ? strlen($value) : (is_numeric($value) ? (int)$value : 0);
        if ($len < $min) {
            $this->errors[$field][] = ucfirst($field) . " must be at least {$min} characters";
        }
    }

    private function max(string $field, $value, int $max): void
    {
        $len = is_string($value) ? strlen($value) : (is_numeric($value) ? (int)$value : 0);
        if ($len > $max) {
            $this->errors[$field][] = ucfirst($field) . " must not exceed {$max} characters";
        }
    }

    private function in(string $field, $value, array $allowed): void
    {
        if ($value !== null && !in_array($value, $allowed, true)) {
            $this->errors[$field][] = ucfirst($field) . ' has invalid value';
        }
    }

    private function numeric(string $field, $value): void
    {
        if ($value !== null && !is_numeric($value)) {
            $this->errors[$field][] = ucfirst($field) . ' must be numeric';
        }
    }

    private function url(string $field, $value): void
    {
        if ($value && !filter_var($value, FILTER_VALIDATE_URL)) {
            $this->errors[$field][] = ucfirst($field) . ' must be a valid URL';
        }
    }

    private function regex(string $field, $value, string $pattern): void
    {
        if ($value && !preg_match($pattern, $value)) {
            $this->errors[$field][] = ucfirst($field) . ' format is invalid';
        }
    }

    public function fails(): bool
    {
        return !empty($this->errors);
    }

    public function errors(): array
    {
        return $this->errors;
    }

    public function firstError(): string
    {
        foreach ($this->errors as $fieldErrors) {
            return $fieldErrors[0];
        }
        return '';
    }
}