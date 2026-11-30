'use client'

import { useAtom, useAtomValue } from 'jotai'
import {
  errorMessageAtom,
  journalDateAtom,
  journalEditorConfigAtom,
  placesAtom,
  titleAtom,
} from '@/components/journal-editor/atoms'
import { useJournalSave } from '@/components/journal-editor/hooks/use-journal-save'

export const useJournalSaveControls = () => {
  const config = useAtomValue(journalEditorConfigAtom)
  return {
    ...useJournalSave(),
    isEditMode: config.isEditMode ?? false,
    viewHref: config.viewHref,
  }
}

export const useJournalHeader = () => {
  const [title, setTitle] = useAtom(titleAtom)
  const [journalDate, setJournalDate] = useAtom(journalDateAtom)
  const config = useAtomValue(journalEditorConfigAtom)
  const errorMessage = useAtomValue(errorMessageAtom)
  return {
    ...useJournalSaveControls(),
    title,
    setTitle,
    journalDate,
    setJournalDate,
    errorMessage,
    headerActions: config.headerActions,
    journalCreatedAt: config.initialCreatedAt,
  }
}

export const useJournalPlaces = () => {
  const [places, setPlaces] = useAtom(placesAtom)
  return { places, setPlaces }
}

export const useJournalSlug = () => {
  const title = useAtomValue(titleAtom)
  return { ...useJournalSaveControls(), title }
}
