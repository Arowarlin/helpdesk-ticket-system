<?php

namespace App\Enums;

enum TicketStatus: string
{
    case Open = 'open';
    case InProgress = 'in_progress';
    case Pending = 'pending';
    case Resolved = 'resolved';
    case Closed = 'closed';

    public function label(): string
    {
        return match ($this) {
            self::Open => 'Open',
            self::InProgress => 'In progress',
            self::Pending => 'Pending',
            self::Resolved => 'Resolved',
            self::Closed => 'Closed',
        };
    }

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_column(self::cases(), 'value');
    }

    /**
     * Statuses a support agent or administrator may move a ticket to.
     *
     * @return array<int, self>
     */
    public function staffTransitions(): array
    {
        return match ($this) {
            self::Open => [self::InProgress, self::Pending, self::Resolved],
            self::InProgress => [self::Pending, self::Resolved, self::Open],
            self::Pending => [self::InProgress, self::Resolved, self::Open],
            self::Resolved => [self::Closed, self::Open],
            self::Closed => [self::Open],
        };
    }

    /**
     * Statuses the requester who owns the ticket may move it to.
     *
     * @return array<int, self>
     */
    public function requesterTransitions(): array
    {
        return match ($this) {
            self::Resolved => [self::Closed, self::Open],
            self::Closed => [self::Open],
            default => [],
        };
    }

    public function isClosed(): bool
    {
        return in_array($this, [self::Resolved, self::Closed], true);
    }

    /**
     * @return array<int, string>
     */
    public function allowedTransitionsFor(bool $isStaff): array
    {
        $transitions = $isStaff ? $this->staffTransitions() : $this->requesterTransitions();

        return array_map(fn (self $status) => $status->value, $transitions);
    }
}
