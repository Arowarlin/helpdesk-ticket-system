import { describe, expect, it } from 'vitest'

import type { Meta } from '@/api/types'
import { allowedTransitions, transitionLabel } from '@/lib/tickets'

const meta: Meta = {
  roles: [],
  priorities: [],
  sla_statuses: [],
  statuses: [
    {
      value: 'open',
      label: 'Open',
      staff_transitions: ['in_progress', 'pending', 'resolved'],
      requester_transitions: [],
    },
    {
      value: 'resolved',
      label: 'Resolved',
      staff_transitions: ['closed', 'open'],
      requester_transitions: ['closed', 'open'],
    },
  ],
}

describe('allowedTransitions', () => {
  it('returns staff transitions for agents', () => {
    expect(allowedTransitions('open', 'agent', meta)).toEqual(['in_progress', 'pending', 'resolved'])
  })

  it('returns requester transitions for requesters', () => {
    expect(allowedTransitions('resolved', 'requester', meta)).toEqual(['closed', 'open'])
  })

  it('returns nothing when metadata is missing', () => {
    expect(allowedTransitions('open', 'agent', undefined)).toEqual([])
  })
})

describe('transitionLabel', () => {
  it('uses action-oriented labels', () => {
    expect(transitionLabel('in_progress')).toBe('Start working')
    expect(transitionLabel('closed')).toBe('Close ticket')
  })
})
