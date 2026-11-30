import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Provider } from 'jotai'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { saveJournal } from '@/app/(journal)/write/actions'
import {
  blocksAtom,
  createJournalBlocksStore,
  errorMessageAtom,
  isDirtyAtom,
  journalIdAtom,
  lastSavedTitleAtom,
  pendingEditorOperationsAtom,
  savedBlocksAtom,
  sessionAssetIdsAtom,
  titleAtom,
} from '@/components/journal-editor/atoms'
import { runEditorOperation } from '@/components/journal-editor/operations'
import {
  JournalSaveProvider,
  useJournalSave,
} from '@/components/journal-editor/hooks/use-journal-save'

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }))
vi.mock('@/app/(journal)/write/actions', () => ({ saveJournal: vi.fn() }))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
const saveJournalMock = vi.mocked(saveJournal)

const deferred = <T,>() => {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}
const initialBlocks = [
  { id: 'text-1', type: 'text' as const, content: 'Before' },
]
const response = {
  journalId: 'journal-id',
  slug: 'summer trip',
  blocks: initialBlocks,
  places: [],
  thumbnailAssetId: null,
}

const setup = (isEditMode = true) => {
  const store = createJournalBlocksStore({
    initialBlocks,
    initialTitle: 'Before',
    isEditMode,
  })
  const queryClient = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <JournalSaveProvider>{children}</JournalSaveProvider>
      </Provider>
    </QueryClientProvider>
  )
  const hooks = renderHook(
    () => ({ first: useJournalSave(), second: useJournalSave() }),
    { wrapper }
  )
  return { store, ...hooks }
}

describe('journal saving', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shares pending state and rejects duplicate requests from other controls', async () => {
    const request = deferred<typeof response>()
    saveJournalMock.mockReturnValue(request.promise)
    const { result } = setup()
    act(() => {
      result.current.first.save()
      result.current.second.save()
    })
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledOnce())
    expect(result.current.first.isSaving).toBe(true)
    expect(result.current.second.isSaving).toBe(true)
    await act(async () => {
      request.resolve(response)
    })
    await waitFor(() => expect(result.current.second.isSaving).toBe(false))
  })

  it('preserves edits made during a save and updates only the submitted baseline', async () => {
    const request = deferred<typeof response>()
    saveJournalMock.mockReturnValue(request.promise)
    const { result, store } = setup(false)
    act(() => result.current.first.save())
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledOnce())
    const newerBlocks = [{ ...initialBlocks[0], content: 'After' }]
    act(() => {
      store.set(blocksAtom, newerBlocks)
      store.set(titleAtom, 'After')
    })
    await act(async () => {
      request.resolve(response)
    })
    await waitFor(() => expect(result.current.first.isSaving).toBe(false))
    expect(store.get(blocksAtom)).toEqual(newerBlocks)
    expect(store.get(savedBlocksAtom)).toEqual(initialBlocks)
    expect(store.get(lastSavedTitleAtom)).toBe('Before')
    expect(store.get(titleAtom)).toBe('After')
    expect(store.get(isDirtyAtom)).toBe(true)
    expect(store.get(journalIdAtom)).toBe('journal-id')
    expect(replace).not.toHaveBeenCalled()
    saveJournalMock.mockImplementation(async (snapshot) => ({
      ...response,
      blocks: snapshot.blocks,
    }))
    act(() => result.current.first.save())
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/entries/summer%20trip/edit')
    )
    expect(saveJournalMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        journalId: 'journal-id',
        title: 'After',
        blocks: newerBlocks,
      })
    )
  })

  it('keeps the draft and session assets on failure and permits a retry', async () => {
    saveJournalMock
      .mockRejectedValueOnce(new Error('Network failed'))
      .mockResolvedValueOnce(response)
    const { result, store } = setup()
    act(() => {
      store.set(titleAtom, 'Changed')
      store.set(sessionAssetIdsAtom, ['asset-1'])
      result.current.first.save()
    })
    await waitFor(() =>
      expect(store.get(errorMessageAtom)).toContain('Could not save')
    )
    await waitFor(() => expect(result.current.first.isSaving).toBe(false))
    expect(store.get(sessionAssetIdsAtom)).toEqual(['asset-1'])
    expect(store.get(titleAtom)).toBe('Changed')
    expect(store.get(lastSavedTitleAtom)).toBe('Before')
    act(() => result.current.first.save())
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(result.current.first.isSaving).toBe(false))
    expect(store.get(errorMessageAtom)).toBe('')
  })

  it('waits for an in-flight upload and includes its changes in the submitted snapshot', async () => {
    saveJournalMock.mockResolvedValue(response)
    const upload = deferred<void>()
    const { result, store } = setup()
    const uploadedBlocks = [{ ...initialBlocks[0], content: 'Uploaded' }]
    const operation = runEditorOperation(store, async () => {
      await upload.promise
      store.set(blocksAtom, uploadedBlocks)
      store.set(journalIdAtom, 'upload-created-id')
    })
    act(() => result.current.first.save())
    expect(saveJournalMock).not.toHaveBeenCalled()
    await act(async () => {
      upload.resolve()
      await operation
    })
    await waitFor(() =>
      expect(saveJournalMock).toHaveBeenCalledWith(
        expect.objectContaining({
          journalId: 'upload-created-id',
          blocks: uploadedBlocks,
        })
      )
    )
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(0))
  })

  it('queues uploads behind a save and retains their session tracking without navigating', async () => {
    const request = deferred<typeof response>()
    saveJournalMock.mockReturnValue(request.promise)
    const { result, store } = setup(false)
    act(() => {
      store.set(sessionAssetIdsAtom, ['old-asset'])
      result.current.first.save()
    })
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledOnce())
    const register = vi.fn(async () => {
      store.set(sessionAssetIdsAtom, (ids) => [...ids, 'new-asset'])
    })
    const upload = runEditorOperation(store, register)
    expect(register).not.toHaveBeenCalled()
    await act(async () => {
      request.resolve(response)
      await upload
    })
    expect(store.get(sessionAssetIdsAtom)).toEqual(['new-asset'])
    expect(replace).not.toHaveBeenCalled()
  })

  it('does not share saving status or operation queues across editor stores', async () => {
    const request = deferred<typeof response>()
    saveJournalMock
      .mockReturnValueOnce(request.promise)
      .mockResolvedValueOnce(response)
    const first = setup()
    const second = setup()
    act(() => first.result.current.first.save())
    await waitFor(() => expect(first.result.current.first.isSaving).toBe(true))
    expect(second.result.current.first.isSaving).toBe(false)
    act(() => second.result.current.first.save())
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledTimes(2))
    await waitFor(() =>
      expect(second.result.current.first.isSaving).toBe(false)
    )
    expect(first.result.current.first.isSaving).toBe(true)
    await act(async () => {
      request.resolve(response)
    })
  })

  it('does not redirect after the editor has unmounted', async () => {
    const request = deferred<typeof response>()
    saveJournalMock.mockReturnValue(request.promise)
    const { result, unmount } = setup(false)
    act(() => result.current.first.save())
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledOnce())
    unmount()
    await act(async () => {
      request.resolve(response)
    })
    expect(replace).not.toHaveBeenCalled()
  })

  it('keeps an empty draft clean when the server creates a different placeholder ID', async () => {
    const serverBlocks = [
      { id: 'server-empty', type: 'text' as const, content: '' },
    ]
    saveJournalMock.mockResolvedValue({ ...response, blocks: serverBlocks })
    const { result, store } = setup()
    const emptyDraft = [
      { id: 'editor-empty', type: 'text' as const, content: '' },
    ]
    act(() => {
      store.set(blocksAtom, emptyDraft)
      result.current.first.save()
    })
    await waitFor(() => expect(saveJournalMock).toHaveBeenCalledOnce())
    await waitFor(() => expect(result.current.first.isSaving).toBe(false))
    expect(store.get(blocksAtom)).toBe(emptyDraft)
    expect(store.get(savedBlocksAtom)).toEqual(emptyDraft)
    expect(store.get(isDirtyAtom)).toBe(false)
  })
})
