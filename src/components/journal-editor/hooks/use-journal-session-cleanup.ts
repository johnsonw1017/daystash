'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useStore } from 'jotai'
import {
  isDirtyAtom,
  isJournalSavingAtom,
  pendingEditorOperationsAtom,
  journalIdAtom,
  sessionAssetIdsAtom,
} from '@/components/journal-editor/atoms'

const useJournalSessionCleanup = () => {
  const store = useStore()
  const cleanupSentRef = useRef(false)
  const mountedRef = useRef(true)
  const stopWaitingRef = useRef<(() => void) | null>(null)

  const discardSessionChanges = useCallback(() => {
    if (
      cleanupSentRef.current ||
      store.get(isJournalSavingAtom) ||
      store.get(pendingEditorOperationsAtom) > 0
    )
      return

    const journalId = store.get(journalIdAtom)
    const sessionAssetIds = store.get(sessionAssetIdsAtom)
    const isDirty = store.get(isDirtyAtom)

    if (!journalId) return
    if (!isDirty && sessionAssetIds.length === 0) return

    cleanupSentRef.current = true

    const payload = JSON.stringify({
      journalId,
      sessionAssetIds,
    })

    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.sendBeacon === 'function'
    ) {
      navigator.sendBeacon(
        '/api/journals/discard-session',
        new Blob([payload], { type: 'application/json' })
      )
      return
    }

    void fetch('/api/journals/discard-session', {
      method: 'POST',
      body: payload,
      headers: {
        'Content-Type': 'application/json',
      },
      keepalive: true,
    })
  }, [store])

  useEffect(() => {
    const handlePageHide = () => {
      discardSessionChanges()
    }

    window.addEventListener('pagehide', handlePageHide)

    return () => {
      window.removeEventListener('pagehide', handlePageHide)
    }
  }, [discardSessionChanges])

  useEffect(() => {
    mountedRef.current = true
    stopWaitingRef.current?.()
    return () => {
      mountedRef.current = false
      // Skip React's development effect replay. On actual navigation, wait
      // for registrations/saves to settle before deciding what to discard.
      queueMicrotask(() => {
        if (mountedRef.current) return
        const finishCleanup = () => {
          if (
            store.get(isJournalSavingAtom) ||
            store.get(pendingEditorOperationsAtom) > 0
          )
            return
          stopWaitingRef.current?.()
          discardSessionChanges()
        }
        const stopOperations = store.sub(
          pendingEditorOperationsAtom,
          finishCleanup
        )
        const stopSaving = store.sub(isJournalSavingAtom, finishCleanup)
        stopWaitingRef.current = () => {
          stopOperations()
          stopSaving()
        }
        finishCleanup()
      })
    }
  }, [discardSessionChanges, store])
}

export default useJournalSessionCleanup
