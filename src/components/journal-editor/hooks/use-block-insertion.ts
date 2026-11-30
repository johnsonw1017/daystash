'use client'

import { useSetAtom } from 'jotai'
import { imageDialogStateAtom } from '@/components/journal-editor/atoms'
import useJournalActions from '@/components/journal-editor/hooks/use-journal-actions'

const useBlockInsertion = (blockId: string) => {
  const setImageDialogState = useSetAtom(imageDialogStateAtom)
  const { insertBlockBelow } = useJournalActions()

  return {
    insertImage: () =>
      setImageDialogState({
        isOpen: true,
        insertBelowBlockId: blockId,
        targetBlockId: null,
        mobileSession: null,
        mode: 'device',
        pendingFiles: [],
      }),
    insertList: () => insertBlockBelow(blockId, 'list'),
    insertText: () => insertBlockBelow(blockId, 'text'),
  }
}

export default useBlockInsertion
