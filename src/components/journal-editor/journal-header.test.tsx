import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import JournalHeader from '@/components/journal-editor/journal-header'
import { useJournalHeader } from '@/components/journal-editor/hooks/use-journal-state'

vi.mock('@/components/journal-editor/hooks/use-journal-state', () => ({
  useJournalHeader: vi.fn(),
}))

const mockedUseJournalHeader = vi.mocked(useJournalHeader)
const setJournalDate = vi.fn()

describe('JournalHeader', () => {
  beforeEach(() => {
    setJournalDate.mockReset()
    mockedUseJournalHeader.mockReturnValue({
      errorMessage: '',
      headerActions: null,
      isEditMode: true,
      isSaving: false,
      journalCreatedAt: '2026-08-17T10:00:00.000Z',
      journalDate: '2026-08-17',
      save: vi.fn(),
      setJournalDate,
      setTitle: vi.fn(),
      title: 'Kyoto',
      viewHref: '/entries/kyoto',
    } as unknown as ReturnType<typeof useJournalHeader>)
  })

  it('limits the journal date picker to the seven days before creation', async () => {
    render(<JournalHeader />)

    expect(
      screen.queryByText('Choose from 10 Aug to 17 Aug 2026.')
    ).not.toBeInTheDocument()

    const desktopDateTrigger = screen
      .getAllByRole('button', { name: /august 17th, 2026/i })
      .find((button) => button.dataset.slot === 'popover-trigger')

    expect(desktopDateTrigger).toBeDefined()
    await userEvent.click(desktopDateTrigger!)

    const popoverContent = screen.getByRole('dialog', {
      name: 'Select journal date',
    })
    const calendar = within(popoverContent)

    expect(
      calendar.getByRole('grid', { name: 'August 2026' })
    ).toBeInTheDocument()

    expect(
      calendar.getByRole('button', { name: /august 9th, 2026/i })
    ).toBeDisabled()
    expect(
      calendar.getByRole('button', { name: /august 18th, 2026/i })
    ).toBeDisabled()

    await userEvent.click(
      calendar.getByRole('button', { name: /august 10th, 2026/i })
    )

    expect(setJournalDate).toHaveBeenCalledWith('2026-08-10')
  })
})
