'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useAtom, useAtomValue, useSetAtom, useStore } from 'jotai'
import { toast } from 'sonner'
import { registerJournalAssets } from '@/app/(journal)/write/actions'
import {
  blocksAtom,
  editorSessionIdAtom,
  imageDialogStateAtom,
  journalIdAtom,
  sessionAssetIdsAtom,
  titleAtom,
} from '@/components/journal-editor/atoms'
import useJournalActions from '@/components/journal-editor/hooks/use-journal-actions'
import { runEditorOperation } from '@/components/journal-editor/operations'
import type { ImageDialogState } from '@/components/journal-editor/types'
import { uploadImagesToCloudinary } from '@/lib/image-upload'
import { MAX_IMAGE_BLOCK_IMAGES } from '@/lib/journal-image-block'
import type { StagedMobileUploadImage } from '@/lib/mobile-upload'
import supabase from '@/lib/supabase/client'

const uploadInputId = 'journal-image-upload'

const closedImageDialogState: ImageDialogState = {
  isOpen: false,
  insertBelowBlockId: '',
  targetBlockId: null,
  mobileSession: null,
  mode: 'device',
  pendingFiles: [],
}

const useImageDialog = () => {
  const store = useStore()
  const blocks = useAtomValue(blocksAtom)
  const [dialogState, setDialogState] = useAtom(imageDialogStateAtom)
  const editorSessionId = useAtomValue(editorSessionIdAtom)
  const setJournalId = useSetAtom(journalIdAtom)
  const setSessionAssetIds = useSetAtom(sessionAssetIdsAtom)
  const { appendImagesToBlock, insertImagesBelow } = useJournalActions()
  const [isCreatingMobileSession, setIsCreatingMobileSession] = useState(false)
  const [isUploadingImages, setIsUploadingImages] = useState(false)
  const consumeInFlightRef = useRef(false)
  const pollingStoppedRef = useRef(false)
  const uploadInFlightRef = useRef(false)
  const mountedRef = useRef(true)

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const releaseStagedImages = useCallback(
    async (imageIds: string[], token: string) => {
      if (!imageIds.length) return

      const response = await fetch('/api/mobile-upload/release', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          token,
          imageIds,
        }),
      })

      if (!response.ok) {
        throw new Error('Could not release staged images')
      }
    },
    []
  )

  const updateImageUploadContext = useCallback(
    (updater: (context: ImageDialogState) => ImageDialogState) => {
      setDialogState((currentState) => {
        if (!currentState.isOpen) {
          return currentState
        }

        return updater(currentState)
      })
    },
    [setDialogState]
  )

  const closeDialog = () => {
    setDialogState(closedImageDialogState)
  }

  const getTargetImageBlock = useCallback(
    (context: ImageDialogState) => {
      if (!context.targetBlockId) {
        return null
      }

      const targetBlock = store
        .get(blocksAtom)
        .find((block) => block.id === context.targetBlockId)

      return targetBlock?.type === 'image' ? targetBlock : null
    },
    [store]
  )

  const getRemainingImageSlots = useCallback(
    (context: ImageDialogState) => {
      if (!context.targetBlockId) {
        return MAX_IMAGE_BLOCK_IMAGES
      }

      const targetBlock = getTargetImageBlock(context)

      if (!targetBlock) {
        return 0
      }

      return Math.max(0, MAX_IMAGE_BLOCK_IMAGES - targetBlock.images.length)
    },
    [getTargetImageBlock]
  )

  const setPendingFiles = (files: File[]) => {
    const imageFiles = files.filter((file) => file.type.startsWith('image/'))

    updateImageUploadContext((context) => ({
      ...context,
      pendingFiles: imageFiles.slice(0, getRemainingImageSlots(context)),
    }))

    const remainingSlots = getRemainingImageSlots(dialogState)

    if (remainingSlots === 0) {
      toast.error(
        `You can only keep ${MAX_IMAGE_BLOCK_IMAGES} images in one carousel`
      )
      return
    }

    if (imageFiles.length > remainingSlots) {
      toast.error(
        `Only ${remainingSlots} more image${remainingSlots === 1 ? '' : 's'} can be added`
      )
    }
  }

  const setUploadMode = async (mode: ImageDialogState['mode']) => {
    if (!dialogState.isOpen) return

    updateImageUploadContext((context) => ({
      ...context,
      mode,
    }))

    if (
      mode !== 'phone' ||
      dialogState.mobileSession ||
      isCreatingMobileSession
    ) {
      return
    }

    setIsCreatingMobileSession(true)
    const uploadContext = store.get(imageDialogStateAtom)

    try {
      pollingStoppedRef.current = false

      const response = await fetch('/api/mobile-upload/session', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          editorSessionId,
          insertAfterBlockClientId: dialogState.insertBelowBlockId,
        }),
      })

      if (!response.ok) {
        throw new Error('Could not create mobile upload session')
      }

      const payload = (await response.json()) as {
        expiresAt: string
        token: string
      }

      updateImageUploadContext((context) =>
        context === uploadContext
          ? { ...context, mobileSession: payload }
          : context
      )
    } catch {
      toast.error('Could not start phone upload')
    } finally {
      setIsCreatingMobileSession(false)
    }
  }

  const uploadImages = async () => {
    if (!dialogState.isOpen || uploadInFlightRef.current) return
    const { insertBelowBlockId, pendingFiles } = dialogState
    if (pendingFiles.length === 0) return

    uploadInFlightRef.current = true
    setIsUploadingImages(true)
    try {
      const uploaded = await runEditorOperation(store, async () => {
        if (
          !mountedRef.current ||
          store.get(imageDialogStateAtom) !== dialogState
        )
          return false
        const remainingSlots = getRemainingImageSlots(dialogState)
        if (remainingSlots === 0) {
          toast.error(
            'This carousel has no available image slots. Please reopen it and try again.'
          )
          return false
        }
        const {
          data: { user },
          error,
        } = await supabase.auth.getUser()
        if (error || !user) {
          toast.error('Please log in again to upload images')
          return false
        }
        const uploadedImages = await uploadImagesToCloudinary(
          pendingFiles.slice(0, remainingSlots),
          user.id
        )
        const registeredAssets = await registerJournalAssets({
          journalId: store.get(journalIdAtom),
          title: store.get(titleAtom),
          assets: uploadedImages.map((image) => ({
            publicId: image.publicId,
            width: image.width,
            height: image.height,
          })),
        })
        setJournalId(registeredAssets.journalId)
        setSessionAssetIds((ids) => [
          ...ids,
          ...registeredAssets.assets.map((asset) => asset.assetId),
        ])
        if (dialogState.targetBlockId) {
          appendImagesToBlock(
            dialogState.targetBlockId,
            registeredAssets.assets
          )
        } else {
          insertImagesBelow(insertBelowBlockId, registeredAssets.assets)
        }
        return true
      })
      if (
        uploaded &&
        mountedRef.current &&
        store.get(imageDialogStateAtom) === dialogState
      ) {
        closeDialog()
        toast.success(
          dialogState.targetBlockId ? 'Images added' : 'Image block added'
        )
      }
    } catch {
      if (mountedRef.current) toast.error('Image upload failed')
    } finally {
      uploadInFlightRef.current = false
      if (mountedRef.current) setIsUploadingImages(false)
    }
  }

  useEffect(() => {
    if (!dialogState.isOpen) return
    if (dialogState.mode !== 'phone') return

    const token = dialogState.mobileSession?.token
    if (!token) return

    pollingStoppedRef.current = false
    const stopPolling = (message: string) => {
      const current = store.get(imageDialogStateAtom)
      if (
        !mountedRef.current ||
        !current.isOpen ||
        current.mode !== 'phone' ||
        current.mobileSession?.token !== token
      )
        return
      pollingStoppedRef.current = true
      toast.error(message)
    }

    const consumeStagedImages = async () => {
      if (consumeInFlightRef.current || pollingStoppedRef.current) return

      consumeInFlightRef.current = true

      try {
        await runEditorOperation(store, async () => {
          const currentDialog = store.get(imageDialogStateAtom)
          if (
            !mountedRef.current ||
            !currentDialog.isOpen ||
            currentDialog.mode !== 'phone' ||
            currentDialog.mobileSession?.token !== token
          )
            return
          const response = await fetch('/api/mobile-upload/consume', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ token }),
          })

          if (!response.ok) {
            if (response.status === 401) {
              stopPolling('Phone upload ended. Please log in again.')
              return
            }

            if (response.status === 404) {
              stopPolling(
                'Phone upload session expired. Start a new QR session.'
              )
              return
            }

            throw new Error('Could not consume staged images')
          }

          const payload = (await response.json()) as {
            images: StagedMobileUploadImage[]
          }

          if (!payload.images.length) return

          const remainingSlots = getRemainingImageSlots(dialogState)
          const targetBlock = dialogState.targetBlockId
            ? getTargetImageBlock(dialogState)
            : null

          if (dialogState.targetBlockId && !targetBlock) {
            await releaseStagedImages(
              payload.images.map((image) => image.id),
              token
            )
            stopPolling(
              'This image carousel is no longer available. Please reopen it and try again.'
            )
            return
          }

          if (remainingSlots === 0) {
            await releaseStagedImages(
              payload.images.map((image) => image.id),
              token
            )
            stopPolling(
              `You can only keep ${MAX_IMAGE_BLOCK_IMAGES} images in one carousel`
            )
            return
          }

          const imagesToRegister = payload.images.slice(0, remainingSlots)
          const imagesToRelease = payload.images.slice(remainingSlots)

          let registeredAssets: Awaited<
            ReturnType<typeof registerJournalAssets>
          >

          try {
            registeredAssets = await registerJournalAssets({
              journalId: store.get(journalIdAtom),
              title: store.get(titleAtom),
              assets: imagesToRegister.map((image) => ({
                publicId: image.publicId,
                width: image.width,
                height: image.height,
              })),
            })
          } catch {
            await releaseStagedImages(
              imagesToRegister.map((image) => image.id),
              token
            )
            throw new Error('Could not register staged images')
          }

          if (imagesToRelease.length > 0) {
            await releaseStagedImages(
              imagesToRelease.map((image) => image.id),
              token
            )
            stopPolling(
              `Only ${remainingSlots} more image${remainingSlots === 1 ? '' : 's'} could be added`
            )
          }

          setJournalId(registeredAssets.journalId)
          setSessionAssetIds((currentAssetIds) => [
            ...currentAssetIds,
            ...registeredAssets.assets.map((asset) => asset.assetId),
          ])

          const nextImages = registeredAssets.assets

          const targetBlockId = dialogState.targetBlockId

          if (targetBlockId) {
            appendImagesToBlock(targetBlockId, nextImages)
            return
          }

          const insertedBlockId = insertImagesBelow(
            dialogState.insertBelowBlockId,
            nextImages
          )

          if (!insertedBlockId) return

          updateImageUploadContext((context) =>
            context.mode === 'phone' && context.mobileSession?.token === token
              ? { ...context, targetBlockId: insertedBlockId }
              : context
          )
        })
      } catch {
        stopPolling('Phone upload sync stopped')
      } finally {
        consumeInFlightRef.current = false
      }
    }

    void consumeStagedImages()

    const intervalId = window.setInterval(() => {
      void consumeStagedImages()
    }, 2000)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [
    appendImagesToBlock,
    dialogState,
    getTargetImageBlock,
    insertImagesBelow,
    getRemainingImageSlots,
    setJournalId,
    setSessionAssetIds,
    updateImageUploadContext,
    releaseStagedImages,
    store,
  ])

  const renderedTarget = blocks.find(
    (block) => block.id === dialogState.targetBlockId
  )

  return {
    closeDialog,
    dialogState,
    isCreatingMobileSession,
    isUploadingImages,
    remainingImageSlots: dialogState.targetBlockId
      ? renderedTarget?.type === 'image'
        ? Math.max(0, MAX_IMAGE_BLOCK_IMAGES - renderedTarget.images.length)
        : 0
      : MAX_IMAGE_BLOCK_IMAGES,
    setPendingFiles,
    setUploadMode,
    uploadImages,
    uploadInputId,
  }
}

export default useImageDialog
