import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabasePublishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

const missing = []

if (!supabaseUrl) missing.push('VITE_SUPABASE_URL')
if (!supabasePublishableKey) missing.push('VITE_SUPABASE_PUBLISHABLE_KEY')

if (missing.length > 0) {
  throw new Error(
    `Missing Supabase environment variable(s): ${missing.join(', ')}. ` +
      'Add them to frontend/.env.local and restart the Vite dev server.'
  )
}

export const supabase = createClient(
  supabaseUrl,
  supabasePublishableKey
)