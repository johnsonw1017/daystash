'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from 'react'
import { useAtomValue, useStore } from 'jotai'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { saveJournal } from '@/app/(journal)/write/actions'
import type { SaveJournalInput } from '@/lib/journals'
import { journalQueryKeys } from '@/hooks/use-journals'
import {
  activeThumbnailAssetIdAtom,
  errorMessageAtom,
  isDirtyAtom,
  isJournalSavingAtom,
  journalDateAtom,
  journalEditorConfigAtom,
  journalIdAtom,
  lastSavedTitleAtom,
  normalizedBlocksAtom,
  pendingEditorOperationsAtom,
  placesAtom,
  savedBlocksAtom,
  savedJournalDateAtom,
  savedPlacesAtom,
  savedThumbnailAssetIdAtom,
  sessionAssetIdsAtom,
  thumbnailAssetIdAtom,
  titleAtom,
} from '@/components/journal-editor/atoms'
import { runEditorOperation } from '@/components/journal-editor/operations'
import { normalizeEditorBlocks } from '@/components/journal-editor/utils'

const SaveContext = createContext<(() => void) | null>(null)

export const JournalSaveProvider = ({ children }: { children: ReactNode }) => {
  const store = useStore()
  const queryClient = useQueryClient()
  const router = useRouter()
  const mounted = useRef(true)
  const { mutateAsync } = useMutation({
    mutationFn: (input: SaveJournalInput) => saveJournal(input),
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])

  const save = useCallback(() => {
    if (store.get(isJournalSavingAtom)) return
    store.set(isJournalSavingAtom, true)
    store.set(errorMessageAtom, '')

    void runEditorOperation(store, async () => {
      // Read after preceding uploads complete so their assets enter the save.
      const places = store.get(placesAtom)
      const requestedThumbnail = store.get(thumbnailAssetIdAtom)
      const sessionAssets = new Set(store.get(sessionAssetIdsAtom))
      const config = store.get(journalEditorConfigAtom)
      const snapshot = {
        journalId: store.get(journalIdAtom),
        title: store.get(titleAtom),
        date: store.get(journalDateAtom),
        blocks: store.get(normalizedBlocksAtom),
        places,
        thumbnailAssetId: store.get(activeThumbnailAssetIdAtom),
      }
      const response = await mutateAsync(snapshot)

      store.set(journalIdAtom, response.journalId)
      store.set(
        savedBlocksAtom,
        normalizeEditorBlocks(response.blocks, snapshot.blocks[0]?.id)
      )
      store.set(savedPlacesAtom, response.places)
      store.set(savedJournalDateAtom, snapshot.date)
      store.set(lastSavedTitleAtom, snapshot.title)
      store.set(savedThumbnailAssetIdAtom, response.thumbnailAssetId)
      // Keep live blocks (including empty insertion anchors and list rows).
      // The server's normalised document is only the saved baseline.
      if (store.get(placesAtom) === places)
        store.set(placesAtom, response.places)
      if (store.get(thumbnailAssetIdAtom) === requestedThumbnail) {
        store.set(thumbnailAssetIdAtom, response.thumbnailAssetId)
      }
      store.set(sessionAssetIdsAtom, (ids) =>
        ids.filter((id) => !sessionAssets.has(id))
      )

      void queryClient.invalidateQueries({ queryKey: journalQueryKeys.all })
      if (!mounted.current) return
      toast.success(config.successMessage)
      // Navigation remounts the editor: leave newer drafts and queued uploads here.
      if (
        !config.isEditMode &&
        !store.get(isDirtyAtom) &&
        store.get(pendingEditorOperationsAtom) === 1
      ) {
        router.replace(`/entries/${encodeURIComponent(response.slug)}/edit`)
      }
    })
      .catch(() => {
        store.set(errorMessageAtom, 'Could not save changes. Try again.')
        if (mounted.current) toast.error('Could not save journal')
      })
      .finally(() => {
        store.set(isJournalSavingAtom, false)
      })
  }, [store, mutateAsync, queryClient, router])

  return <SaveContext.Provider value={save}>{children}</SaveContext.Provider>
}

export const useJournalSave = () => {
  const save = useContext(SaveContext)
  const isSaving = useAtomValue(isJournalSavingAtom)
  const isDirty = useAtomValue(isDirtyAtom)
  if (!save)
    throw new Error('useJournalSave must be used within JournalSaveProvider')
  return { save, isSaving, isDirty }
}
