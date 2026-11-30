'use client'

import { atom } from 'jotai'
import {
  blocksAtom,
  thumbnailAssetIdAtom,
  activeThumbnailAssetIdAtom,
} from '@/components/journal-editor/atoms'
import {
  makeImageBlock,
  makeListBlock,
  makeTextBlock,
} from '@/components/journal-editor/utils'
import type { JournalBlock, ListStyle } from '@/lib/journals'

const ensureEditorHasBlock = (blocks: JournalBlock[]) =>
  blocks.length ? blocks : [makeTextBlock()]

type InsertBlockType = JournalBlock['type']
type InsertBlockOptions = {
  images?: Parameters<typeof makeImageBlock>[0]
  listStyle?: ListStyle
}
type MergeTextBlockDirection = 'previous' | 'next'

export const insertBlockBelowAtom = atom(
  null,
  (
    _get,
    set,
    blockId: string,
    blockType: InsertBlockType,
    options?: InsertBlockOptions
  ) => {
    const nextBlock =
      blockType === 'image'
        ? makeImageBlock(options?.images ?? [])
        : blockType === 'list'
          ? makeListBlock(options?.listStyle ?? 'bullet')
          : makeTextBlock()

    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      if (blockIndex === -1) return currentBlocks

      const nextBlocks =
        blockType !== 'text' &&
        currentBlocks.length === 1 &&
        currentBlocks[0]?.type === 'text' &&
        currentBlocks[0].content.trim().length === 0
          ? []
          : [...currentBlocks]

      nextBlocks.splice(blockIndex + 1, 0, nextBlock)
      return nextBlocks
    })

    return nextBlock
  }
)

export const insertImagesBelowAtom = atom(
  null,
  (
    get,
    set,
    blockId: string,
    images: NonNullable<InsertBlockOptions['images']>
  ) => {
    const blockExists = get(blocksAtom).some((block) => block.id === blockId)
    if (!blockExists) return null

    const nextBlock = makeImageBlock(images)

    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      if (blockIndex === -1) return currentBlocks

      const nextBlocks =
        currentBlocks.length === 1 &&
        currentBlocks[0]?.type === 'text' &&
        currentBlocks[0].content.trim().length === 0
          ? []
          : [...currentBlocks]

      nextBlocks.splice(blockIndex + 1, 0, nextBlock)
      return nextBlocks
    })

    return nextBlock.id
  }
)

export const appendImagesToBlockAtom = atom(
  null,
  (
    _get,
    set,
    blockId: string,
    images: NonNullable<InsertBlockOptions['images']>
  ) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'image') return currentBlocks

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = {
        ...block,
        images: [
          ...block.images,
          ...images.map((image) => ({
            ...image,
            altText: image.altText ?? null,
          })),
        ],
      }
      return nextBlocks
    })
  }
)

export const splitTextBlockAtom = atom(
  null,
  (_get, set, blockId: string, start: number, end: number) => {
    const nextBlock = makeTextBlock()

    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (block?.type !== 'text') return currentBlocks

      const before = block.content.slice(0, start)
      const after = block.content.slice(end)

      return [
        ...currentBlocks.slice(0, blockIndex),
        { ...block, content: before },
        { ...nextBlock, content: after },
        ...currentBlocks.slice(blockIndex + 1),
      ]
    })

    return nextBlock.id
  }
)

export const updateTextBlockAtom = atom(
  null,
  (_get, set, blockId: string, value: string) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'text') return currentBlocks

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = { ...block, content: value }
      return nextBlocks
    })
  }
)

export const updateImageCaptionAtom = atom(
  null,
  (_get, set, blockId: string, value: string) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'image') return currentBlocks

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = { ...block, caption: value }
      return nextBlocks
    })
  }
)

export const updateListItemAtom = atom(
  null,
  (_get, set, blockId: string, itemIndex: number, value: string) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'list') return currentBlocks

      if (itemIndex < 0 || itemIndex >= block.items.length) return currentBlocks

      const nextItems = [...block.items]
      nextItems[itemIndex] = value

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = { ...block, items: nextItems }
      return nextBlocks
    })
  }
)

export const updateListStyleAtom = atom(
  null,
  (_get, set, blockId: string, style: ListStyle) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'list' || block.style === style) {
        return currentBlocks
      }

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = { ...block, style }
      return nextBlocks
    })
  }
)

export const splitListItemAtom = atom(
  null,
  (
    _get,
    set,
    blockId: string,
    itemIndex: number,
    start: number,
    end: number
  ) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'list') return currentBlocks

      const item = block.items[itemIndex]

      if (typeof item !== 'string') return currentBlocks

      const before = item.slice(0, start)
      const after = item.slice(end)

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = {
        ...block,
        items: [
          ...block.items.slice(0, itemIndex),
          before,
          after,
          ...block.items.slice(itemIndex + 1),
        ],
      }
      return nextBlocks
    })

    return itemIndex + 1
  }
)

export const mergeListItemAtom = atom(
  null,
  (
    _get,
    set,
    blockId: string,
    itemIndex: number,
    direction: MergeTextBlockDirection
  ) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'list') return currentBlocks

      const sourceIndex = direction === 'previous' ? itemIndex - 1 : itemIndex
      const targetIndex = direction === 'previous' ? itemIndex : itemIndex + 1
      const sourceItem = block.items[sourceIndex]
      const targetItem = block.items[targetIndex]

      if (typeof sourceItem !== 'string' || typeof targetItem !== 'string') {
        return currentBlocks
      }

      const nextItems = [
        ...block.items.slice(0, sourceIndex),
        sourceItem + targetItem,
        ...block.items.slice(targetIndex + 1),
      ]

      const nextBlocks = [...currentBlocks]
      nextBlocks[blockIndex] = { ...block, items: nextItems }
      return nextBlocks
    })
  }
)

export const convertListBlockToTextBlockAtom = atom(
  null,
  (_get, set, blockId: string, itemIndex: number) => {
    const nextTextBlock = makeTextBlock()

    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const block = currentBlocks[blockIndex]

      if (!block || block.type !== 'list') return currentBlocks

      const item = block.items[itemIndex]

      if (typeof item !== 'string') return currentBlocks

      const nextItems = block.items.filter((_, index) => index !== itemIndex)
      const nextText = { ...nextTextBlock, content: item }

      if (!nextItems.length) {
        return [
          ...currentBlocks.slice(0, blockIndex),
          nextText,
          ...currentBlocks.slice(blockIndex + 1),
        ]
      }

      return [
        ...currentBlocks.slice(0, blockIndex),
        { ...block, items: nextItems },
        nextText,
        ...currentBlocks.slice(blockIndex + 1),
      ]
    })

    return nextTextBlock.id
  }
)

export const removeBlockAtom = atom(null, (_get, set, blockId: string) => {
  set(blocksAtom, (currentBlocks) =>
    ensureEditorHasBlock(currentBlocks.filter((block) => block.id !== blockId))
  )
})

export const mergeTextBlockAtom = atom(
  null,
  (_get, set, blockId: string, direction: MergeTextBlockDirection) => {
    set(blocksAtom, (currentBlocks) => {
      const blockIndex = currentBlocks.findIndex(
        (block) => block.id === blockId
      )
      const sourceIndex = direction === 'previous' ? blockIndex - 1 : blockIndex
      const targetIndex = direction === 'previous' ? blockIndex : blockIndex + 1
      const sourceBlock = currentBlocks[sourceIndex]
      const targetBlock = currentBlocks[targetIndex]

      if (sourceBlock?.type !== 'text' || targetBlock?.type !== 'text') {
        return currentBlocks
      }

      return [
        ...currentBlocks.slice(0, sourceIndex),
        {
          ...sourceBlock,
          content: sourceBlock.content + targetBlock.content,
        },
        ...currentBlocks.slice(targetIndex + 1),
      ]
    })
  }
)

export const removeImageAtom = atom(
  null,
  (_get, set, blockId: string, imageIndex: number) => {
    set(blocksAtom, (currentBlocks) => {
      const currentBlockIndex = currentBlocks.findIndex(
        (candidate) => candidate.id === blockId
      )
      const currentBlock = currentBlocks[currentBlockIndex]

      if (!currentBlock || currentBlock.type !== 'image') return currentBlocks

      const nextImages = currentBlock.images.filter(
        (_, currentImageIndex) => currentImageIndex !== imageIndex
      )

      if (!nextImages.length) {
        return ensureEditorHasBlock(
          currentBlocks.filter((candidate) => candidate.id !== blockId)
        )
      }

      const nextBlocks = [...currentBlocks]
      nextBlocks[currentBlockIndex] = {
        ...currentBlock,
        images: nextImages,
      }
      return nextBlocks
    })
  }
)

export const moveImageAtom = atom(
  null,
  (_get, set, blockId: string, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return

    set(blocksAtom, (currentBlocks) => {
      const currentBlockIndex = currentBlocks.findIndex(
        (candidate) => candidate.id === blockId
      )
      const currentBlock = currentBlocks[currentBlockIndex]

      if (!currentBlock || currentBlock.type !== 'image') return currentBlocks
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= currentBlock.images.length ||
        toIndex >= currentBlock.images.length
      ) {
        return currentBlocks
      }

      const nextImages = [...currentBlock.images]
      const [movedImage] = nextImages.splice(fromIndex, 1)

      if (!movedImage) return currentBlocks

      nextImages.splice(toIndex, 0, movedImage)

      const nextBlocks = [...currentBlocks]
      nextBlocks[currentBlockIndex] = {
        ...currentBlock,
        images: nextImages,
      }
      return nextBlocks
    })
  }
)

export const toggleImageStarAtom = atom(null, (get, set, assetId: string) => {
  set(
    thumbnailAssetIdAtom,
    get(activeThumbnailAssetIdAtom) === assetId ? null : assetId
  )
})

export const moveBlockAtom = atom(
  null,
  (_get, set, fromIndex: number, toIndex: number) => {
    if (fromIndex === toIndex) return

    set(blocksAtom, (currentBlocks) => {
      if (
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= currentBlocks.length ||
        toIndex >= currentBlocks.length
      ) {
        return currentBlocks
      }

      const nextBlocks = [...currentBlocks]
      const [movedBlock] = nextBlocks.splice(fromIndex, 1)

      if (!movedBlock) return currentBlocks

      nextBlocks.splice(toIndex, 0, movedBlock)
      return nextBlocks
    })
  }
)
