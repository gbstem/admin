import { adminDb } from '#lib/server/firebase.js'

// Search reads the whole collection and substring-matches every field. Each
// semester's collections hold at most a few hundred documents, so this stays
// cheap without a search service. If a collection grows into the tens of
// thousands, consider a hosted index such as Algolia again.

const isTest =
  typeof process !== 'undefined' &&
  process.env &&
  process.env.NODE_ENV === 'test'

const isPlainObject = (obj: any): boolean => {
  if (obj === null || typeof obj !== 'object') return false
  const proto = Object.getPrototypeOf(obj)
  return proto === null || proto === Object.prototype
}

// Converts Firestore Timestamps into Dates, recursing into arrays and plain
// objects, so the matcher and callers see ordinary values.
const sanitize = (val: any): any => {
  if (val && typeof val === 'object') {
    if (typeof val.toDate === 'function') {
      return val.toDate()
    }
    if (Array.isArray(val)) {
      return val.map(sanitize)
    }
    if (!isPlainObject(val)) {
      return val
    }
    const res: any = {}
    for (const key of Object.keys(val)) {
      res[key] = sanitize(val[key])
    }
    return res
  }
  return val
}

// Caches each collection's documents briefly, so paging through results or
// refining a query doesn't re-read the whole collection every time.
const cache = new Map<string, { timestamp: number; data: any[] }>()
const CACHE_TTL_MS = 15000

export async function searchCollection<T>(
  collectionPath: string,
  query: string,
): Promise<Array<T & { objectID: string }>> {
  let allDocs: any[]

  // Keyed by the full collection path so each semester's subcollection gets
  // its own cache entry.
  const cached = isTest ? null : cache.get(collectionPath)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    allDocs = cached.data
  } else {
    const snapshot = await adminDb.collection(collectionPath).get()
    allDocs = snapshot.docs.map((doc) => ({
      objectID: doc.id,
      ...sanitize(doc.data()),
    }))
    if (!isTest) {
      cache.set(collectionPath, { timestamp: Date.now(), data: allDocs })
    }
  }

  const lowerQuery = query.toLowerCase()

  const matchesQuery = (val: any): boolean => {
    if (typeof val === 'string') {
      return val.toLowerCase().includes(lowerQuery)
    }
    if (typeof val === 'number' || typeof val === 'boolean') {
      return String(val).toLowerCase().includes(lowerQuery)
    }
    if (typeof val === 'object' && val !== null) {
      if (val instanceof Date) {
        return val.toISOString().toLowerCase().includes(lowerQuery)
      }
      if (!isPlainObject(val)) {
        return false
      }
      return Object.values(val).some(matchesQuery)
    }
    return false
  }

  return allDocs.filter((doc) => matchesQuery(doc)) as Array<
    T & { objectID: string }
  >
}
