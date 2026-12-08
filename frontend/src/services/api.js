import { supabase } from './supabase'

// In development this is proxied to FastAPI by vite.config.js.
// Optionally override with VITE_API_BASE_URL (no trailing slash needed).
const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(
  /\/+$/,
  ''
)

const MESSAGES = {
  unauthorized: 'Your session has expired. Please sign in again.',
  notFound: 'We couldn’t find that entry. It may have been deleted.',
  nothingToSave: 'There’s nothing to save yet. Change something first.',
  validation: 'Please check the highlighted fields.',
  unavailable: 'The server is having trouble right now. Please try again in a moment.',
  server: 'Something went wrong on our side. Please try again.',
  network: 'We couldn’t reach the server. Check your connection and try again.',
  unknown: 'Something went wrong. Please try again.',
}

/**
 * The one error type every API call throws.
 *  - message:     safe to show to the user
 *  - status:      HTTP status (0 when the request never got a response)
 *  - code:        'unauthorized' | 'not_found' | 'bad_request' | 'validation'
 *                 | 'unavailable' | 'server' | 'network' | 'unknown'
 *  - fieldErrors: { fieldName: 'message' } for 422 validation errors
 *  - detail:      the raw `detail` from the backend (for console debugging)
 */
export class ApiError extends Error {
  constructor(message, { status = 0, code = 'unknown', fieldErrors = {}, detail = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.detail = detail
  }
}

/* ---------- helpers ---------- */

// Always read a fresh token: Supabase refreshes it automatically, so a token
// saved earlier could be expired by now.
async function getAccessToken() {
  const { data, error } = await supabase.auth.getSession()
  const token = data?.session?.access_token

  if (error || !token) {
    throw new ApiError(MESSAGES.unauthorized, { status: 401, code: 'unauthorized' })
  }
  return token
}

function buildUrl(path, params) {
  const query = new URLSearchParams()

  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null) query.set(key, String(value))
  })

  const queryString = query.toString()
  return `${API_BASE_URL}${path}${queryString ? `?${queryString}` : ''}`
}

function friendlyValidationMessage(item) {
  switch (item?.type) {
    case 'string_too_short':
      return 'This can’t be empty.'
    case 'string_too_long':
      return item?.ctx?.max_length
        ? `Please keep this to ${item.ctx.max_length} characters or fewer.`
        : 'This is too long.'
    case 'missing':
      return 'This field is required.'
    case 'date_parsing':
    case 'date_from_datetime_parsing':
    case 'date_type':
      return 'Please enter a valid date.'
    default:
      return 'Please check this value.'
  }
}

// FastAPI sends 422 `detail` as an array of { loc, msg, type }.
// Turn it into { title: '...', entry_date: '...' } so forms can show it per field.
function parseValidationErrors(detail) {
  const fieldErrors = {}
  if (!Array.isArray(detail)) return fieldErrors

  detail.forEach((item) => {
    const loc = Array.isArray(item?.loc) ? item.loc : []
    const field = loc[loc.length - 1]
    if (typeof field === 'string' && !fieldErrors[field]) {
      fieldErrors[field] = friendlyValidationMessage(item)
    }
  })
  return fieldErrors
}

function buildError(status, payload) {
  const detail = payload?.detail ?? null

  if (status === 401) {
    return new ApiError(MESSAGES.unauthorized, { status, code: 'unauthorized', detail })
  }
  if (status === 404) {
    return new ApiError(MESSAGES.notFound, { status, code: 'not_found', detail })
  }
  if (status === 400) {
    return new ApiError(MESSAGES.nothingToSave, { status, code: 'bad_request', detail })
  }
  if (status === 422) {
    return new ApiError(MESSAGES.validation, {
      status,
      code: 'validation',
      fieldErrors: parseValidationErrors(detail),
      detail,
    })
  }
  // 503 = auth service unreachable; 502/504 = proxy could not reach FastAPI.
  if (status === 503 || status === 502 || status === 504) {
    return new ApiError(MESSAGES.unavailable, { status, code: 'unavailable', detail })
  }
  if (status >= 500) {
    return new ApiError(MESSAGES.server, { status, code: 'server', detail })
  }
  return new ApiError(MESSAGES.unknown, { status, code: 'unknown', detail })
}

/* ---------- main helper ---------- */

/**
 * apiRequest('/journal', { method: 'POST', body: { title: 'Hi' } })
 *
 * Returns the parsed JSON, or null for an empty response (204).
 * Throws ApiError for anything that goes wrong.
 */
export async function apiRequest(path, { method = 'GET', body, params } = {}) {
  const token = await getAccessToken()
  const hasBody = body !== undefined

  let response
  try {
    response = await fetch(buildUrl(path, params), {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      },
      body: hasBody ? JSON.stringify(body) : undefined,
    })
  } catch (err) {
    console.error('API request failed to send:', err)
    throw new ApiError(MESSAGES.network, { code: 'network' })
  }

  // Read the body as text first: 204 responses and proxy errors may be empty
  // or not JSON, and we don't want that to crash the page.
  const text = response.status === 204 ? '' : await response.text()
  let payload = null
  if (text) {
    try {
      payload = JSON.parse(text)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    throw buildError(response.status, payload)
  }
  return payload
}