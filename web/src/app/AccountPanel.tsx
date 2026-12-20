import { useEffect, useState } from 'preact/hooks'
import {
  accountMessage, accountsEnabled, addGuestProgress, discoverProviders, email,
  guestAvailable, providers, sendLink, signInWith, signOut, syncNow, syncState,
} from './account'
import { owner } from './store'
import { Icon } from './ui'

const status = {
  pending: 'Saved on this device. Waiting to sync.',
  offline: 'Offline. Your changes will sync when you reconnect.',
  syncing: 'Syncing progress…',
  synced: 'Progress synced',
  error: 'Your changes are saved here. Sync failed and will retry automatically.',
}

export function AccountPanel() {
  const [busy, setBusy] = useState(false)
  const [address, setAddress] = useState('')
  const uid = owner.value
  useEffect(() => { if (!uid) void discoverProviders() }, [uid])
  if (!accountsEnabled) return null
  async function run(action: () => Promise<void>) {
    setBusy(true)
    accountMessage.value = ''
    try { await action() }
    catch {
      accountMessage.value = navigator.onLine
        ? 'Could not complete that request. Please try again in a minute.'
        : 'Connect to the internet and try again.'
    }
    finally { setBusy(false) }
  }
  return (
    <section class="card stack account" aria-labelledby="account-heading">
      <h2 id="account-heading">{uid ? 'Your account' : 'Save your progress'}</h2>
      {uid ? (
        <>
          <p>{email.value}</p>
          <p class="secondary">{status[syncState.value]}</p>
          {guestAvailable.value && (
            <div class="stack guest-transfer">
              <p>There’s guest progress on this device. Add it to this account or leave it separate for the next guest.</p>
              <button class="btn primary" disabled={busy} onClick={() => void run(addGuestProgress)}>Add guest progress</button>
            </div>
          )}
          <div class="row">
            <button class="btn secondary" disabled={busy || syncState.value === 'syncing'} onClick={() => void run(syncNow)}>
              <Icon name="refresh" /> Sync now
            </button>
            <button class="btn ghost" disabled={busy} onClick={() => void run(signOut)}>Sign out</button>
          </div>
        </>
      ) : (
        <>
          <p class="secondary">Sign in to sync lessons, reviews and tracing across browsers. You can keep learning as a guest.</p>
          {(['google', 'apple'] as const).map((provider) => providers.value[provider] && (
            <button key={provider} class="btn secondary" disabled={busy} onClick={() => void run(() => signInWith(provider))}>
              Continue with {provider === 'apple' ? 'Apple' : 'Google'}
            </button>
          ))}
          <form class="stack" onSubmit={(event) => { event.preventDefault(); void run(() => sendLink(address)) }}>
            <label for="account-email">Email address</label>
            <input id="account-email" type="email" autocomplete="email" class="text" required value={address}
              onInput={(e) => setAddress(e.currentTarget.value)} />
            <button class="btn primary" disabled={busy}>{busy ? 'Please wait…' : 'Email me a sign-in link'}</button>
          </form>
          <a href={`${import.meta.env.BASE_URL}privacy/`}>How Fidel uses your data</a>
        </>
      )}
      {accountMessage.value && <p role="status">{accountMessage.value}</p>}
    </section>
  )
}
