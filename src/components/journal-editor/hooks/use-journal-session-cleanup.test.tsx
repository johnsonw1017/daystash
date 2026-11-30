import { act, renderHook, waitFor } from '@testing-library/react'
import { Provider } from 'jotai'
import { StrictMode, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  createJournalBlocksStore,
  isJournalSavingAtom,
  sessionAssetIdsAtom,
  titleAtom,
} from '@/components/journal-editor/atoms'
import { runEditorOperation } from '@/components/journal-editor/operations'
import useJournalSessionCleanup from '@/components/journal-editor/hooks/use-journal-session-cleanup'

const setup = () => {
  const store = createJournalBlocksStore({
    initialJournalId: 'journal-id',
    initialTitle: 'Saved',
    initialBlocks: [{ id: 'text-1', type: 'text', content: 'Saved' }],
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <StrictMode>
      <Provider store={store}>{children}</Provider>
    </StrictMode>
  )
  return { store, ...renderHook(useJournalSessionCleanup, { wrapper }) }
}

describe('journal session cleanup', () => {
  const sendBeacon = vi.fn(() => true)
  beforeEach(() => {
    sendBeacon.mockClear()
    Object.defineProperty(navigator, 'sendBeacon', {
      configurable: true,
      value: sendBeacon,
    })
  })
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'sendBeacon')
  })

  it('does not discard on development effect replay or a clean unmount', async () => {
    const { unmount } = setup()
    unmount()
    await act(async () => {})
    expect(sendBeacon).not.toHaveBeenCalled()
  })

  it('sends one discard request for dirty state on page hide and unmount', async () => {
    const { store, unmount } = setup()
    act(() => {
      store.set(titleAtom, 'Changed')
      window.dispatchEvent(new Event('pagehide'))
    })
    unmount()
    await act(async () => {})
    expect(sendBeacon).toHaveBeenCalledOnce()
    expect(sendBeacon).toHaveBeenCalledWith(
      '/api/journals/discard-session',
      expect.any(Blob)
    )
  })

  it('waits for in-flight uploads before cleaning up their session assets', async () => {
    const { store, unmount } = setup()
    let finishUpload!: () => void
    const upload = runEditorOperation(store, async () => {
      await new Promise<void>((resolve) => {
        finishUpload = resolve
      })
      store.set(sessionAssetIdsAtom, ['new-asset'])
    })
    await act(async () => {})
    unmount()
    await act(async () => {})
    expect(sendBeacon).not.toHaveBeenCalled()
    await act(async () => {
      finishUpload()
      await upload
    })
    await waitFor(() => expect(sendBeacon).toHaveBeenCalledOnce())
  })

  it('does not discard while saving, and rechecks the draft after saving settles', async () => {
    const { store, unmount } = setup()
    act(() => {
      store.set(isJournalSavingAtom, true)
      store.set(titleAtom, 'Changed')
    })
    unmount()
    await act(async () => {})
    expect(sendBeacon).not.toHaveBeenCalled()
    act(() => {
      store.set(titleAtom, 'Saved')
      store.set(isJournalSavingAtom, false)
    })
    expect(sendBeacon).not.toHaveBeenCalled()
  })
})
