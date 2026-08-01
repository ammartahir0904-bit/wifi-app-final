<?php
declare(strict_types=1);

class Paginator
{
    private int $page;
    private int $limit;
    private int $total;
    private int $totalPages;
    private array $items;

    public function __construct(array $items, int $total, int $page, int $limit)
    {
        $this->items = $items;
        $this->total = $total;
        $this->page = max(1, $page);
        $this->limit = max(1, min($limit, 100));
        $this->totalPages = (int)ceil($total / $this->limit);
    }

    public static function fromRequest(array $items, int $total, array $queryParams, int $defaultLimit = 20): self
    {
        $page = max(1, (int)($queryParams['page'] ?? 1));
        $limit = min((int)($queryParams['limit'] ?? $defaultLimit), 100);

        return new self($items, $total, $page, $limit);
    }

    public function toArray(): array
    {
        return [
            'items' => $this->items,
            'pagination' => [
                'current_page' => $this->page,
                'per_page' => $this->limit,
                'total' => $this->total,
                'total_pages' => $this->this->totalPages,
                'has_next' => $this->page < $this->totalPages,
                'has_prev' => $this->page > 1,
            ],
        ];
    }
}