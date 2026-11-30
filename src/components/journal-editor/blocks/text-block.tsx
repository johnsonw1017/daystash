'use client'

import { useAtomValue } from 'jotai'
import { blockCountAtom } from '@/components/journal-editor/atoms'

import { useCallback } from 'react'
import type { KeyboardEvent } from 'react'
import useJournalActions from '@/components/journal-editor/hooks/use-journal-actions'
import useFocusRegistry from '@/components/journal-editor/hooks/use-focus-registry'
import type { TextJournalBlock } from '@/components/journal-editor/types'
import { Textarea } from '@/components/ui/textarea'

type TextBlockProps = {
  block: TextJournalBlock
  blockId: string
}

const TextBlock = ({ block, blockId }: TextBlockProps) => {
  const {
    focusListItem,
    focusTextBlock,
    getNextBlock,
    getPreviousBlock,
    mergeTextBlock,
    removeBlock,
    splitTextBlock,
    updateTextBlock,
  } = useJournalActions()
  const blockCount = useAtomValue(blockCountAtom)
  const { registerFocusTarget } = useFocusRegistry()

  const setTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      registerFocusTarget(
        blockId,
        node
          ? {
              element: node,
              kind: 'textarea',
            }
          : null
      )
    },
    [blockId, registerFocusTarget]
  )

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd, value } = event.currentTarget
    const previousBlock = getPreviousBlock(blockId) ?? undefined
    const nextBlock = getNextBlock(blockId) ?? undefined
    const previousTextBlock =
      previousBlock?.type === 'text' ? previousBlock : null
    const previousListBlock =
      previousBlock?.type === 'list' ? previousBlock : null
    const nextTextBlock = nextBlock?.type === 'text' ? nextBlock : null
    const hasCollapsedSelection = selectionStart === selectionEnd
    const isAtStart = selectionStart === 0
    const isAtEnd = selectionStart === value.length
    const isEmptyBlock = block.content.trim().length === 0

    if (
      event.key === 'Backspace' &&
      hasCollapsedSelection &&
      isAtStart &&
      previousTextBlock
    ) {
      event.preventDefault()
      focusTextBlock(previousTextBlock.id, previousTextBlock.content.length)
      mergeTextBlock(blockId, 'previous')
      return
    }

    if (
      event.key === 'Backspace' &&
      hasCollapsedSelection &&
      isAtStart &&
      previousListBlock &&
      previousListBlock.items.length > 0
    ) {
      event.preventDefault()
      const lastItemIndex = previousListBlock.items.length - 1
      const lastItem = previousListBlock.items[lastItemIndex] ?? ''

      focusListItem(previousListBlock.id, lastItemIndex, lastItem.length)

      if (isEmptyBlock && blockCount > 1) {
        removeBlock(blockId)
      }

      return
    }

    if (event.key === 'Backspace' && isEmptyBlock && blockCount > 1) {
      event.preventDefault()
      removeBlock(blockId)
      return
    }

    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      splitTextBlock(blockId, selectionStart, selectionEnd)
      return
    }

    if (event.key === 'Delete') {
      if (!hasCollapsedSelection || !isAtEnd || !nextTextBlock) {
        return
      }

      event.preventDefault()
      focusTextBlock(blockId, selectionStart)
      mergeTextBlock(blockId, 'next')
    }
  }

  return (
    <Textarea
      ref={setTextareaRef}
      value={block.content}
      onChange={(event) => updateTextBlock(blockId, event.target.value)}
      onKeyDown={handleKeyDown}
      data-block-id={blockId}
      data-block-kind="text"
      placeholder={
        blockCount === 1 && block.content.trim().length === 0
          ? 'Start writing...'
          : undefined
      }
      className="placeholder:text-muted-foreground min-h-0 resize-none border-0 bg-transparent px-0 py-0 font-serif text-xl! leading-relaxed shadow-none focus-visible:ring-0 dark:bg-transparent"
    />
  )
}

export default TextBlock
