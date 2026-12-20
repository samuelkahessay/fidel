import { signal } from '@preact/signals'
import { createClient, type Session } from '@supabase/supabase-js'
import type { Database } from './db'
import { loadProfile, onQueued, owner } from './store'
import { remoteHistory, syncHistory } from './sync'
import { route } from './router'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
// Pages and unconfigured local builds remain fully functional for guests.
export const accountsEnabled = Boolean(url && key)
const storageKey = 'fidel-auth'
const client = accountsEnabled ? createClient(url, key, {
  auth: { flowType: 'pkce', detectSessionInUrl: false, storageKey },
}) : null

export const email = signal('')
export const guestAvailable = signal(false)
export const accountMessage = signal('')
export const syncState = signal<'pending' | 'syncing' | 'synced' | 'offline' | 'error'>('pending')
export const changingProfile = signal(false)
export const providers = signal({ google: false, apple: false })

let database: Database
let generation = 0
let timer: number | undefined
let syncing = false
let queued = false

function schedule() {
  syncState.value = navigator.onLine ? 'pending' : 'offline'
  window.clearTimeout(timer)
  timer = window.setTimeout(() => void syncNow(), 800)
}

export async function syncNow() {
  const uid = owner.value
  if (!uid || !client) return
  if (!navigator.onLine) { syncState.value = 'offline'; return }
  if (syncing) { queued = true; return }
  syncing = true
  const current = () => uid === owner.value && !changingProfile.value
  syncState.value = 'syncing'
  try {
    await syncHistory(database, uid, remoteHistory(client))
    if (current()) await loadProfile(uid, current)
    if (current()) syncState.value = 'synced'
  } catch {
    if (current()) syncState.value = navigator.onLine ? 'error' : 'offline'
  } finally {
    syncing = false
    if (queued) { queued = false; schedule() }
  }
}

async function switchProfile(session: Session | null) {
  const uid = session?.user.id ?? null
  const token = ++generation
  const current = () => generation === token
  changingProfile.value = true
  try {
    const guest = await database.load()
    if (!current()) return
    await loadProfile(uid, current)
    if (!current()) return
    email.value = session?.user.email ?? ''
    guestAvailable.value = !!uid && Boolean(guest.progress || guest.settings || guest.cards.length || guest.trace.length)
    accountMessage.value = ''
  } catch {
    if (current()) {
      // Never display another profile if the requested history can't be loaded.
      await loadProfile(null, current)
      accountMessage.value = 'Could not open this profile. Reload to try again.'
    }
  } finally {
    if (current()) {
      changingProfile.value = false
      if (owner.value) void syncNow()
    }
  }
}

export async function addGuestProgress() {
  const uid = owner.value
  if (!uid) return
  await database.claimGuest(uid)
  if (uid !== owner.value) return
  guestAvailable.value = false
  await loadProfile(uid, () => uid === owner.value)
  schedule()
}

export async function signOut() {
  if (!client) return
  // Keep unsent work in this account's outbox for the next sign-in.
  const { error } = await client.auth.signOut({ scope: 'local' })
  if (error) throw error
}

const redirectTo = () => new URL(import.meta.env.BASE_URL, location.origin).href

export async function sendLink(address: string) {
  if (!client) return
  const { error } = await client.auth.signInWithOtp({
    email: address.trim(), options: { emailRedirectTo: redirectTo() },
  })
  if (error) throw error
  accountMessage.value = 'Check your email. Open the sign-in link in this browser to continue.'
}

export async function signInWith(provider: 'google' | 'apple') {
  if (!client) return
  const { error } = await client.auth.signInWithOAuth({ provider, options: { redirectTo: redirectTo() } })
  if (error) throw error
}

// Only offer social providers enabled for this Supabase project.
export async function discoverProviders() {
  if (!client || !navigator.onLine) return
  try {
    const response = await fetch(url + '/auth/v1/settings', { headers: { apikey: key } })
    if (response.ok) {
      const { external } = await response.json()
      providers.value = { google: !!external?.google, apple: !!external?.apple }
    }
  } catch { /* Offline learners can still use the app. */ }
}

export async function startAccounts(db: Database) {
  if (!client) return
  database = db
  onQueued(schedule)
  const query = new URLSearchParams(location.search)
  const code = query.get('code')
  const failed = query.has('error') || location.hash.startsWith('#error=')
  if (code || failed) history.replaceState(null, '', redirectTo() + '#/you')
  // Restore cached state without waiting for a network token refresh. It is
  // never the authority for remote access; Supabase checks the JWT and RLS.
  try {
    const cached = JSON.parse(localStorage.getItem(storageKey) ?? 'null') as Session | null
    if (cached?.user?.id) await switchProfile(cached)
  } catch { /* No readable session. Start in guest mode. */ }
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'INITIAL_SESSION' && !session && !navigator.onLine) return
    if ((session?.user.id ?? null) !== owner.value || changingProfile.value) {
      void switchProfile(session)
    }
  })
  if (code || failed) {
    route.value = ['you']
    // The auth service can be slow or unreachable. Never hold up app startup.
    if (code && !failed) {
      void client.auth.exchangeCodeForSession(code, { flowId: query.get('sb_flow_id') ?? undefined }).then(({ error }) => {
        if (error) accountMessage.value = 'This link expired or was opened in another browser. Request a fresh link here.'
      }).catch(() => { accountMessage.value = 'Sign-in failed. Please try again.' })
    } else {
      accountMessage.value = 'This sign-in link could not be used. Request a fresh link in this browser.'
    }
  }
  window.addEventListener('online', () => void syncNow())
  window.addEventListener('offline', () => { syncState.value = 'offline' })
  window.addEventListener('focus', () => void syncNow())
  window.setInterval(() => { if (!document.hidden) void syncNow() }, 60_000)
}
