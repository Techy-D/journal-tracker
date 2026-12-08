import { apiRequest } from './api'

// Backend: /api/v1/journal  (the /api/v1 part is added by api.js)
const BASE = '/journal'

// Keep only fields that have a real value. The backend treats null as
// "not provided" on update, so we never send undefined or null.
function withoutEmpty(fields) {
  return Object.fromEntries(
    Object.entries(fields ?? {}).filter(
      ([, value]) => value !== undefined && value !== null
    )
  )
}

function entryPath(id) {
  return `${BASE}/${encodeURIComponent(id)}`
}

/** GET /journal?limit&offset  ->  array of entries, newest first. */
export function listEntries({ limit = 50, offset = 0 } = {}) {
  return apiRequest(BASE, { params: { limit, offset } })
}

/**
 * POST /journal  ->  the created entry.
 * title is required (1-200 chars). content and entry_date ('YYYY-MM-DD')
 * are optional; the backend defaults them to '' and today.
 */
export function createEntry({ title, content, entry_date } = {}) {
  return apiRequest(BASE, {
    method: 'POST',
    body: withoutEmpty({
      title: typeof title === 'string' ? title.trim() : title,
      content,
      entry_date,
    }),
  })
}

/** GET /journal/{id}  ->  one entry. */
export function getEntry(id) {
  return apiRequest(entryPath(id))
}

/**
 * PATCH /journal/{id}  ->  the updated entry.
 * Pass only the fields that changed: { title, content, entry_date }.
 */
export function updateEntry(id, { title, content, entry_date } = {}) {
  return apiRequest(entryPath(id), {
    method: 'PATCH',
    body: withoutEmpty({
      title: typeof title === 'string' ? title.trim() : title,
      content,
      entry_date,
    }),
  })
}

/** DELETE /journal/{id}  ->  null (the backend returns 204, no body). */
export function deleteEntry(id) {
  return apiRequest(entryPath(id), { method: 'DELETE' })
}