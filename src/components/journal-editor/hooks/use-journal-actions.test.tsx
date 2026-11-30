import { act, renderHook } from '@testing-library/react'
import { Provider, useAtomValue } from 'jotai'
import { describe, expect, it } from 'vitest'
import {
  activeThumbnailAssetIdAtom,
  blocksAtom,
  titleAtom,
  createJournalBlocksStore,
} from '@/components/journal-editor/atoms'
import useJournalActions from '@/components/journal-editor/hooks/use-journal-actions'
import { FocusRegistryProvider } from '@/components/journal-editor/hooks/use-focus-registry'
import type { JournalBlock } from '@/lib/journals'

const setup = (initialBlocks: JournalBlock[]) => {
  const store = createJournalBlocksStore({ initialBlocks })
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <Provider store={store}>
      <FocusRegistryProvider>{children}</FocusRegistryProvider>
    </Provider>
  )
  let renders = 0
  const hook = renderHook(
    () => {
      renders++
      return useJournalActions()
    },
    { wrapper }
  )
  return { store, ...hook, renders: () => renders }
}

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

describe('useJournalActions', () => {
  it('keeps command-only consumers unsubscribed and reads the latest block order', () => {
    const { store, result, renders } = setup([
      { id: 'first', type: 'text', content: 'First' },
      { id: 'second', type: 'text', content: 'Second' },
    ])
    const initialRenders = renders()
    const commands = result.current
    act(() => {
      store.set(titleAtom, 'A different title')
      commands.updateTextBlock('first', 'Updated')
      commands.moveBlock(0, 1)
    })
    expect(renders()).toBe(initialRenders)
    expect(result.current).toBe(commands)
    expect(commands.getPreviousBlock('first')).toMatchObject({ id: 'second' })
    expect(commands.getNextBlock('second')).toMatchObject({
      id: 'first',
      content: 'Updated',
    })
    expect(commands.getNextBlock('missing')).toBeNull()
  })

  it('splits and merges text while preserving the original block identity', () => {
    const { store, result } = setup([
      { id: 'text-1', type: 'text', content: 'Hello world' },
    ])
    act(() => result.current.splitTextBlock('text-1', 5, 6))
    expect(store.get(blocksAtom)).toEqual([
      { id: 'text-1', type: 'text', content: 'Hello' },
      { id: expect.any(String), type: 'text', content: 'world' },
    ])
    const nextId = store.get(blocksAtom)[1].id
    act(() => result.current.mergeTextBlock(nextId, 'previous'))
    expect(store.get(blocksAtom)).toEqual([
      { id: 'text-1', type: 'text', content: 'Helloworld' },
    ])
  })

  it('splits and merges list items and converts the final item to a text block', () => {
    const { store, result } = setup([
      { id: 'list-1', type: 'list', style: 'bullet', items: ['Hello world'] },
    ])
    act(() => result.current.splitListItem('list-1', 0, 5, 6))
    expect(store.get(blocksAtom)[0]).toMatchObject({
      items: ['Hello', 'world'],
    })
    act(() => result.current.mergeListItem('list-1', 1, 'previous'))
    expect(store.get(blocksAtom)[0]).toMatchObject({ items: ['Helloworld'] })
    act(() => result.current.convertListBlockToTextBlock('list-1', 0))
    expect(store.get(blocksAtom)).toEqual([
      { id: expect.any(String), type: 'text', content: 'Helloworld' },
    ])
  })

  it('replaces an empty placeholder on insertion and keeps a text block after deletion', () => {
    const { store, result } = setup([
      { id: 'empty', type: 'text', content: '' },
    ])
    act(() =>
      result.current.insertBlockBelow(store.get(blocksAtom)[0].id, 'list')
    )
    expect(store.get(blocksAtom)).toEqual([
      { id: expect.any(String), type: 'list', style: 'bullet', items: [''] },
    ])
    act(() => result.current.removeBlock(store.get(blocksAtom)[0].id))
    expect(store.get(blocksAtom)).toEqual([
      { id: expect.any(String), type: 'text', content: '' },
    ])
  })

  it('uses the first image as the default thumbnail and switches it when starred', () => {
    const store = createJournalBlocksStore({ initialBlocks })
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <Provider store={store}>
        <FocusRegistryProvider>{children}</FocusRegistryProvider>
      </Provider>
    )
    const { result } = renderHook(
      () => ({
        ...useJournalActions(),
        activeThumbnailAssetId: useAtomValue(activeThumbnailAssetIdAtom),
      }),
      { wrapper }
    )

    expect(result.current.activeThumbnailAssetId).toBe('asset-1')

    act(() => result.current.toggleImageStar('asset-2'))
    expect(result.current.activeThumbnailAssetId).toBe('asset-2')

    act(() => result.current.toggleImageStar('asset-2'))
    expect(result.current.activeThumbnailAssetId).toBe('asset-1')
  })
})
