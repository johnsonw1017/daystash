'use client'

import { useMemo } from 'react'
import { useStore, type WritableAtom, type ExtractAtomArgs } from 'jotai'
import * as actions from '@/components/journal-editor/actions'
import { blocksAtom } from '@/components/journal-editor/atoms'
import useFocusRegistry from '@/components/journal-editor/hooks/use-focus-registry'

const useJournalActions = () => {
  const store = useStore()
  const { focusBlock, focusTextBlock } = useFocusRegistry()

  return useMemo(() => {
    const bind =
      <Args extends unknown[], Result>(
        action: WritableAtom<null, Args, Result>
      ) =>
      (...args: Args) =>
        store.set(action, ...args)
    const adjacentBlock = (blockId: string, offset: number) => {
      const blocks = store.get(blocksAtom)
      const index = blocks.findIndex((block) => block.id === blockId)
      return index < 0 ? null : (blocks[index + offset] ?? null)
    }

    return {
      appendImagesToBlock: bind(actions.appendImagesToBlockAtom),
      convertListBlockToTextBlock: bind(
        actions.convertListBlockToTextBlockAtom
      ),
      focusBlock,
      focusTextBlock,
      focusListItem: (
        blockId: string,
        itemIndex: number,
        start: number,
        end = start
      ) => focusTextBlock(`${blockId}:${itemIndex}`, start, end),
      getNextBlock: (blockId: string) => adjacentBlock(blockId, 1),
      getPreviousBlock: (blockId: string) => adjacentBlock(blockId, -1),
      insertBlockBelow: (
        ...args: ExtractAtomArgs<typeof actions.insertBlockBelowAtom>
      ) => {
        const block = store.set(actions.insertBlockBelowAtom, ...args)
        if (block.type === 'text') focusTextBlock(block.id, 0)
        else if (block.type === 'list') focusBlock(block.id, 'start')
      },
      insertImagesBelow: bind(actions.insertImagesBelowAtom),
      mergeListItem: bind(actions.mergeListItemAtom),
      mergeTextBlock: bind(actions.mergeTextBlockAtom),
      moveBlock: bind(actions.moveBlockAtom),
      moveImage: bind(actions.moveImageAtom),
      removeBlock: bind(actions.removeBlockAtom),
      removeImage: bind(actions.removeImageAtom),
      splitListItem: (
        ...args: ExtractAtomArgs<typeof actions.splitListItemAtom>
      ) => {
        const index = store.set(actions.splitListItemAtom, ...args)
        focusTextBlock(`${args[0]}:${index}`, 0)
        return index
      },
      splitTextBlock: (blockId: string, start: number, end: number) => {
        const id = store.set(actions.splitTextBlockAtom, blockId, start, end)
        focusTextBlock(id, 0)
      },
      toggleImageStar: bind(actions.toggleImageStarAtom),
      updateImageCaption: bind(actions.updateImageCaptionAtom),
      updateListItem: bind(actions.updateListItemAtom),
      updateListStyle: bind(actions.updateListStyleAtom),
      updateTextBlock: bind(actions.updateTextBlockAtom),
    }
  }, [store, focusBlock, focusTextBlock])
}

export default useJournalActions
