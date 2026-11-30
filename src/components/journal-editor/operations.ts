import type { Store } from 'jotai/vanilla/store'
import { pendingEditorOperationsAtom } from '@/components/journal-editor/atoms'

// Saving removes unreferenced assets. Keep registration and saving in order
// for each editor, including operations already in flight or queued.
const queues = new WeakMap<Store, Promise<void>>()

export const runEditorOperation = <T>(
  store: Store,
  operation: () => Promise<T>
): Promise<T> => {
  store.set(pendingEditorOperationsAtom, (count) => count + 1)
  const previous = queues.get(store) ?? Promise.resolve()
  const result = previous.then(operation)
  const settled = result
    .then(
      () => {},
      () => {}
    )
    .finally(() => {
      store.set(pendingEditorOperationsAtom, (count) => count - 1)
      if (queues.get(store) === settled) queues.delete(store)
    })
  queues.set(store, settled)
  return result
}
