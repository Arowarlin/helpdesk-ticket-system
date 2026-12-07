<?php

namespace Tests\Unit;

use App\Enums\TicketStatus;
use PHPUnit\Framework\TestCase;

class TicketStatusTest extends TestCase
{
    public function test_staff_transitions_follow_the_workflow_matrix(): void
    {
        $this->assertSame(
            [TicketStatus::InProgress, TicketStatus::Pending, TicketStatus::Resolved],
            TicketStatus::Open->staffTransitions(),
        );

        $this->assertSame(
            [TicketStatus::Closed, TicketStatus::Open],
            TicketStatus::Resolved->staffTransitions(),
        );
    }

    public function test_requesters_can_only_close_or_reopen(): void
    {
        $this->assertSame([], TicketStatus::Open->requesterTransitions());
        $this->assertSame([TicketStatus::Closed, TicketStatus::Open], TicketStatus::Resolved->requesterTransitions());
        $this->assertSame([TicketStatus::Open], TicketStatus::Closed->requesterTransitions());
    }

    public function test_transition_values_are_serialisable_for_the_api(): void
    {
        $this->assertSame(
            ['in_progress', 'pending', 'resolved'],
            TicketStatus::Open->allowedTransitionsFor(true),
        );
        $this->assertSame([], TicketStatus::Open->allowedTransitionsFor(false));
    }
}
