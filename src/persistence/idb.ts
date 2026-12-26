import { storedRevision, type StoredRevision } from './records'

export const DATABASE_NAME = 'sudoku-learning-game'
export const DATABASE_VERSION = 1
export const STORE_NAME = 'device-state'
export const GAME_KEY = 'active-game'
export const SETTINGS_KEY = 'settings'

/** Raw device records; callers validate them before use. */
export interface StoredRecords {
  readonly game: unknown
  readonly settings: unknown
}

export interface DeviceStorage {
  load(): Promise<StoredRecords>
  /**
   * Write only if the stored game revision still equals `expected` (checked in
   * the same transaction), so a stale tab cannot overwrite newer progress.
   */
  writeGame(
    record: object,
    expected: StoredRevision,
  ): Promise<'saved' | 'conflict'>
  writeSettings(record: object): Promise<void>
}

function request<T>(operation: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    operation.onsuccess = () => resolve(operation.result)
    operation.onerror = () => reject(operation.error)
  })
}

function completion(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error)
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('Transaction aborted'))
  })
}

/** IndexedDB-backed device storage. Resolves writes only after commit. */
export function openDeviceStorage(
  factory: IDBFactory | undefined = globalThis.indexedDB,
): DeviceStorage {
  let database: Promise<IDBDatabase> | undefined

  function open(): Promise<IDBDatabase> {
    if (!factory) return Promise.reject(new Error('IndexedDB unavailable'))
    database ??= new Promise<IDBDatabase>((resolve, reject) => {
      const opening = factory.open(DATABASE_NAME, DATABASE_VERSION)
      opening.onupgradeneeded = () => {
        if (!opening.result.objectStoreNames.contains(STORE_NAME))
          opening.result.createObjectStore(STORE_NAME)
      }
      opening.onsuccess = () => {
        const db = opening.result
        // Let a future version upgrade; reopen lazily on the next access.
        db.onversionchange = () => {
          db.close()
          database = undefined
        }
        resolve(db)
      }
      opening.onerror = () => reject(opening.error)
      opening.onblocked = () => reject(new Error('IndexedDB open blocked'))
    }).catch((error: unknown) => {
      database = undefined
      throw error
    })
    return database
  }

  return {
    async load() {
      const transaction = (await open()).transaction(STORE_NAME, 'readonly')
      const done = completion(transaction)
      const store = transaction.objectStore(STORE_NAME)
      const [game, settings] = await Promise.all([
        request(store.get(GAME_KEY)),
        request(store.get(SETTINGS_KEY)),
        done,
      ])
      return { game, settings }
    },

    async writeGame(record, expected) {
      const transaction = (await open()).transaction(STORE_NAME, 'readwrite')
      const done = completion(transaction)
      const store = transaction.objectStore(STORE_NAME)
      let result: 'saved' | 'conflict' = 'conflict'
      const current = store.get(GAME_KEY)
      current.onsuccess = () => {
        if (!Object.is(storedRevision(current.result), expected)) return
        store.put(record, GAME_KEY)
        result = 'saved'
      }
      await done
      return result
    },

    async writeSettings(record) {
      const transaction = (await open()).transaction(STORE_NAME, 'readwrite')
      const done = completion(transaction)
      transaction.objectStore(STORE_NAME).put(record, SETTINGS_KEY)
      await done
    },
  }
}
