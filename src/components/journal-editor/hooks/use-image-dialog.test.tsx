import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Provider } from 'jotai'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  blocksAtom,
  createJournalBlocksStore,
  imageDialogStateAtom,
  journalIdAtom,
  pendingEditorOperationsAtom,
  sessionAssetIdsAtom,
} from '@/components/journal-editor/atoms'
import { FocusRegistryProvider } from '@/components/journal-editor/hooks/use-focus-registry'
import {
  JournalSaveProvider,
  useJournalSave,
} from '@/components/journal-editor/hooks/use-journal-save'
import useImageDialog from '@/components/journal-editor/hooks/use-image-dialog'

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  upload: vi.fn(),
  register: vi.fn(),
  save: vi.fn(),
  replace: vi.fn(),
}))
vi.mock('@/lib/supabase/client', () => ({
  default: { auth: { getUser: mocks.getUser } },
}))
vi.mock('@/lib/image-upload', () => ({
  uploadImagesToCloudinary: mocks.upload,
}))
vi.mock('@/app/(journal)/write/actions', () => ({
  registerJournalAssets: mocks.register,
  saveJournal: mocks.save,
}))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}))
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const image = {
  assetId: 'asset-1',
  publicId: 'photo',
  width: 100,
  height: 100,
  altText: null,
}
const initialBlocks = [
  { id: 'text-1', type: 'text' as const, content: 'Saved' },
]
const saved = {
  journalId: 'journal-id',
  slug: 'saved',
  blocks: initialBlocks,
  places: [],
  thumbnailAssetId: null,
}
const deferred = <T,>() => {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((res) => {
    resolve = res
  })
  return { promise, resolve }
}
const setup = () => {
  const store = createJournalBlocksStore({ initialBlocks })
  store.set(imageDialogStateAtom, {
    isOpen: true,
    insertBelowBlockId: 'text-1',
    targetBlockId: null,
    mobileSession: null,
    mode: 'device',
    pendingFiles: [new File(['image'], 'photo.png', { type: 'image/png' })],
  })
  const client = new QueryClient()
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>
      <Provider store={store}>
        <JournalSaveProvider>
          <FocusRegistryProvider>{children}</FocusRegistryProvider>
        </JournalSaveProvider>
      </Provider>
    </QueryClientProvider>
  )
  return {
    store,
    ...renderHook(
      () => ({ images: useImageDialog(), saving: useJournalSave() }),
      { wrapper }
    ),
  }
}

describe('image uploads and journal saving', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getUser.mockResolvedValue({
      data: { user: { id: 'user-id' } },
      error: null,
    })
    mocks.upload.mockResolvedValue([image])
    mocks.register.mockResolvedValue({
      journalId: 'journal-id',
      assets: [image],
    })
    mocks.save.mockImplementation(async (snapshot) => ({
      ...saved,
      blocks: snapshot.blocks,
      thumbnailAssetId: snapshot.thumbnailAssetId,
    }))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('finishes a device upload before saving its assets and journal ID', async () => {
    const upload = deferred<(typeof image)[]>()
    mocks.upload.mockReturnValue(upload.promise)
    const { result, store } = setup()
    let uploading!: Promise<void>
    act(() => {
      uploading = result.current.images.uploadImages()
    })
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledOnce())
    act(() => result.current.saving.save())
    expect(mocks.save).not.toHaveBeenCalled()
    await act(async () => {
      upload.resolve([image])
      await uploading
    })
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce())
    expect(mocks.save.mock.calls[0][0]).toMatchObject({
      journalId: 'journal-id',
      blocks: [initialBlocks[0], { type: 'image', images: [image] }],
    })
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(0))
    expect(store.get(sessionAssetIdsAtom)).toEqual([])
  })

  it('registers a queued device upload after saving and preserves its unsaved assets', async () => {
    const saving = deferred<typeof saved>()
    mocks.save.mockReturnValue(saving.promise)
    const { result, store } = setup()
    act(() => result.current.saving.save())
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce())
    let uploading!: Promise<void>
    act(() => {
      uploading = result.current.images.uploadImages()
    })
    expect(mocks.register).not.toHaveBeenCalled()
    await act(async () => {
      saving.resolve(saved)
      await uploading
    })
    expect(mocks.register).toHaveBeenCalledWith(
      expect.objectContaining({ journalId: 'journal-id' })
    )
    expect(store.get(journalIdAtom)).toBe('journal-id')
    expect(store.get(sessionAssetIdsAtom)).toEqual(['asset-1'])
    expect(store.get(blocksAtom).at(-1)).toMatchObject({
      type: 'image',
      images: [image],
    })
    expect(mocks.replace).not.toHaveBeenCalled()
  })

  it('keeps an empty insertion anchor when a save finishes before a queued upload', async () => {
    const saving = deferred<typeof saved>()
    mocks.save.mockReturnValue(saving.promise)
    const { result, store } = setup()
    act(() => {
      store.set(blocksAtom, [
        initialBlocks[0],
        { id: 'empty-anchor', type: 'text', content: '' },
      ])
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        insertBelowBlockId: 'empty-anchor',
      }))
    })
    act(() => result.current.saving.save())
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce())
    let uploading!: Promise<void>
    act(() => {
      uploading = result.current.images.uploadImages()
    })
    await act(async () => {
      saving.resolve(saved)
      await uploading
    })
    expect(store.get(blocksAtom).at(-1)).toMatchObject({
      type: 'image',
      images: [image],
    })
    expect(
      store.get(blocksAtom).some((block) => block.id === 'empty-anchor')
    ).toBe(true)
  })

  it('cancels a queued upload if its dialog is replaced, even with the same target', async () => {
    const saving = deferred<typeof saved>()
    mocks.save.mockReturnValue(saving.promise)
    const { result, store } = setup()
    act(() => result.current.saving.save())
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce())
    let uploading!: Promise<void>
    act(() => {
      uploading = result.current.images.uploadImages()
    })
    act(() => {
      result.current.images.closeDialog()
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        isOpen: true,
        insertBelowBlockId: 'text-1',
        pendingFiles: [new File(['new'], 'new.png', { type: 'image/png' })],
      }))
    })
    const replacement = store.get(imageDialogStateAtom)
    await act(async () => {
      saving.resolve(saved)
      await uploading
    })
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(mocks.register).not.toHaveBeenCalled()
    expect(store.get(imageDialogStateAtom)).toBe(replacement)
    expect(store.get(imageDialogStateAtom).isOpen).toBe(true)
  })

  it('does not close a replacement dialog after an upload already in flight finishes', async () => {
    const upload = deferred<(typeof image)[]>()
    mocks.upload.mockReturnValue(upload.promise)
    const { result, store } = setup()
    let uploading!: Promise<void>
    act(() => {
      uploading = result.current.images.uploadImages()
    })
    await waitFor(() => expect(mocks.upload).toHaveBeenCalledOnce())
    act(() => {
      result.current.images.closeDialog()
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        isOpen: true,
        insertBelowBlockId: 'text-1',
      }))
    })
    const replacement = store.get(imageDialogStateAtom)
    await act(async () => {
      upload.resolve([image])
      await uploading
    })
    expect(store.get(imageDialogStateAtom)).toBe(replacement)
    expect(store.get(imageDialogStateAtom).isOpen).toBe(true)
  })

  it('queues phone consumption behind saving and does not restart polling when text changes', async () => {
    const saving = deferred<typeof saved>()
    const consuming = deferred<Response>()
    const fetchMock = vi.fn(() => consuming.promise)
    vi.stubGlobal('fetch', fetchMock)
    mocks.save.mockReturnValue(saving.promise)
    const { result, store } = setup()
    act(() => result.current.saving.save())
    await waitFor(() => expect(mocks.save).toHaveBeenCalledOnce())
    act(() =>
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        mode: 'phone',
        mobileSession: { token: 'phone-token', expiresAt: '2099-01-01' },
      }))
    )
    expect(fetchMock).not.toHaveBeenCalled()
    await act(async () => {
      saving.resolve(saved)
    })
    await waitFor(() => expect(fetchMock).toHaveBeenCalledOnce())
    act(() =>
      store.set(blocksAtom, [{ ...initialBlocks[0], content: 'New typing' }])
    )
    expect(fetchMock).toHaveBeenCalledOnce()
    await act(async () => {
      consuming.resolve(
        new Response(
          JSON.stringify({
            images: [
              { id: 'staged-1', publicId: 'photo', width: 100, height: 100 },
            ],
          }),
          { status: 200 }
        )
      )
    })
    await waitFor(() => expect(mocks.register).toHaveBeenCalledOnce())
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(0))
    expect(store.get(blocksAtom)[0]).toMatchObject({ content: 'New typing' })
    expect(store.get(sessionAssetIdsAtom)).toEqual(['asset-1'])
  })

  it('does not upload when authentication has expired and releases the queue', async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: new Error('Expired'),
    })
    const { result, store } = setup()
    await act(async () => {
      await result.current.images.uploadImages()
    })
    expect(mocks.upload).not.toHaveBeenCalled()
    expect(mocks.register).not.toHaveBeenCalled()
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(0))
    expect(result.current.images.isUploadingImages).toBe(false)
  })

  it('does not retarget a replacement dialog when an in-flight phone upload completes', async () => {
    const consuming = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => consuming.promise)
    )
    const { result, store } = setup()
    act(() =>
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        mode: 'phone',
        mobileSession: { token: 'old-phone-token', expiresAt: '2099-01-01' },
      }))
    )
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(1))
    // Let the old poll enter fetch before replacing its dialog.
    await act(async () => {})
    act(() => {
      result.current.images.closeDialog()
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        isOpen: true,
        insertBelowBlockId: 'text-1',
      }))
    })
    const replacement = store.get(imageDialogStateAtom)
    await act(async () => {
      consuming.resolve(
        new Response(
          JSON.stringify({
            images: [
              { id: 'staged-1', publicId: 'photo', width: 100, height: 100 },
            ],
          }),
          { status: 200 }
        )
      )
    })
    await waitFor(() => expect(store.get(pendingEditorOperationsAtom)).toBe(0))
    expect(store.get(imageDialogStateAtom)).toBe(replacement)
    expect(store.get(sessionAssetIdsAtom)).toEqual(['asset-1'])
  })

  it('does not attach an old QR session to a replacement dialog', async () => {
    const creating = deferred<Response>()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => creating.promise)
    )
    const { result, store } = setup()
    let starting!: Promise<void>
    act(() => {
      starting = result.current.images.setUploadMode('phone')
    })
    act(() => {
      result.current.images.closeDialog()
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        isOpen: true,
        insertBelowBlockId: 'text-1',
      }))
    })
    const replacement = store.get(imageDialogStateAtom)
    await act(async () => {
      creating.resolve(
        new Response(
          JSON.stringify({ token: 'old-token', expiresAt: '2099-01-01' }),
          { status: 200 }
        )
      )
      await starting
    })
    expect(store.get(imageDialogStateAtom)).toBe(replacement)
    expect(store.get(imageDialogStateAtom).mobileSession).toBeNull()
  })

  it('keeps a replacement phone session polling after the old request fails', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    const oldRequest = deferred<Response>()
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(oldRequest.promise)
      .mockResolvedValue(
        new Response(JSON.stringify({ images: [] }), { status: 200 })
      )
    vi.stubGlobal('fetch', fetchMock)
    const { store } = setup()
    await act(async () =>
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        mode: 'phone',
        mobileSession: { token: 'old-token', expiresAt: '2099-01-01' },
      }))
    )
    expect(fetchMock).toHaveBeenCalledOnce()
    await act(async () =>
      store.set(imageDialogStateAtom, (state) => ({
        ...state,
        mobileSession: { token: 'new-token', expiresAt: '2099-01-01' },
      }))
    )
    await act(async () => {
      oldRequest.resolve(new Response(null, { status: 401 }))
    })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/mobile-upload/consume',
      expect.objectContaining({ body: JSON.stringify({ token: 'new-token' }) })
    )
  })
})
