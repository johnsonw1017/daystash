import { act, renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Provider } from 'jotai'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { saveJournal } from '@/app/(journal)/write/actions'
import {
  createJournalBlocksStore,
  isRedirectingToEditAtom,
} from '@/components/journal-editor/atoms'
import useJournalEditor from '@/components/journal-editor/hooks/use-journal-editor'
import { FocusRegistryProvider } from '@/components/journal-editor/hooks/use-focus-registry'
import type { JournalBlock } from '@/lib/journals'

const replace = vi.fn()

vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace }),
}))

vi.mock('@/app/(journal)/write/actions', () => ({
  saveJournal: vi.fn(),
}))

const mockedSaveJournal = vi.mocked(saveJournal)

const initialBlocks: JournalBlock[] = [
  {
    id: 'image-1',
    type: 'image',
    caption: null,
    images: [
      {
        assetId: 'asset-1',
        publicId: 'journal/first',
        width: 1200,
        height: 900,
        altText: null,
      },
    ],
  },
  {
    id: 'image-2',
    type: 'image',
    caption: null,
    images: [
      {
        assetId: 'asset-2',
        publicId: 'journal/second',
        width: 1200,
        height: 900,
        altText: null,
      },
    ],
  },
]

describe('useJournalEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('uses the first image as the default thumbnail and switches it when starred', () => {
    const store = createJournalBlocksStore({ initialBlocks })
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <FocusRegistryProvider>{children}</FocusRegistryProvider>
        </Provider>
      </QueryClientProvider>
    )
    const { result } = renderHook(() => useJournalEditor(), { wrapper })

    expect(result.current.activeThumbnailAssetId).toBe('asset-1')

    act(() => result.current.toggleImageStar('asset-2'))
    expect(result.current.activeThumbnailAssetId).toBe('asset-2')

    act(() => result.current.toggleImageStar('asset-2'))
    expect(result.current.activeThumbnailAssetId).toBe('asset-1')
  })

  it('redirects a newly saved journal from write mode to its edit page', async () => {
    mockedSaveJournal.mockResolvedValue({
      journalId: 'journal-id',
      slug: 'summer trip',
      blocks: initialBlocks,
      places: [],
      thumbnailAssetId: 'asset-1',
    })
    const store = createJournalBlocksStore({
      initialBlocks,
      initialTitle: 'Summer trip',
    })
    const queryClient = new QueryClient()
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>
        <Provider store={store}>
          <FocusRegistryProvider>{children}</FocusRegistryProvider>
        </Provider>
      </QueryClientProvider>
    )
    const { result } = renderHook(() => useJournalEditor(), { wrapper })

    expect(store.get(isRedirectingToEditAtom)).toBe(false)
    replace.mockImplementationOnce(() => store.get(isRedirectingToEditAtom))
    act(() => result.current.save())

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/entries/summer%20trip/edit')
    )
    expect(replace).toHaveReturnedWith(true)
  })
})
