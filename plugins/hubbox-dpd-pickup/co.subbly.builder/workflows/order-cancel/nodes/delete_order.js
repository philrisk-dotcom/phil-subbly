// Gets a fresh HubBox token and deletes the order, in one node, so the token
// never reaches the run history.
import { Buffer } from 'node:buffer'
import { TerminalError, RetryableError } from '@subbly/workflows'

const BASES = {
  sandbox: 'https://v2.sandbox.api.hub-box.com',
  production: 'https://v2.api.hub-box.com',
}

const getToken = async (base, clientId, clientSecret) => {
  const auth = Buffer.from(`${clientId}:${clientSecret}`).toString('base64')
  let last = ''
  for (let attempt = 1; attempt <= 4; attempt++) {
    let res
    try {
      res = await fetch(`${base}/oauth/token?grant_type=client_credentials`, {
        method: 'POST',
        headers: { authorization: `Basic ${auth}`, accept: 'application/json' },
      })
    } catch (err) {
      last = `network error: ${err?.message ?? err}`
      continue
    }
    if (res.ok) {
      const json = await res.json().catch(() => null)
      if (json?.access_token) return json.access_token
      throw new TerminalError('HubBox token response had no access_token')
    }
    last = `HTTP ${res.status}`
    if (![408, 429].includes(res.status) && res.status < 500) {
      throw new TerminalError(`HubBox refused the token request (${last}). Check the client ID and secret match the selected environment.`)
    }
    await new Promise((r) => setTimeout(r, attempt * 1000))
  }
  throw new RetryableError(`HubBox token request failed after 4 attempts (${last})`)
}

export const run = async (results, ctx) => {
  const { check } = results
  if (await ctx.store.get(check.storeKey)) return { status: 'already-cancelled' }

  const clientId = ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_ID
  const clientSecret = ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new TerminalError('The HubBox client ID or secret setting is empty')

  const base = BASES[check.env]
  const token = await getToken(base, clientId, clientSecret)

  let res
  try {
    res = await fetch(`${base}/orders/${encodeURIComponent(check.hubboxOrderId)}`, {
      method: 'DELETE',
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
    })
  } catch (err) {
    throw new RetryableError(`HubBox order ${check.hubboxOrderId}: no response to the delete (${err?.message ?? err})`)
  }

  let status
  if (res.status === 200) status = 'deleted'
  else if (res.status === 404) status = 'not-found'
  else if ([408, 429].includes(res.status) || res.status >= 500) {
    throw new RetryableError(`HubBox order ${check.hubboxOrderId}: delete answered ${res.status}`)
  } else {
    const raw = await res.text()
    throw new TerminalError(`HubBox order ${check.hubboxOrderId}: delete answered ${res.status}, expected 200. ${raw.slice(0, 500)}`)
  }

  await ctx.store.put(check.storeKey, { at: new Date().toISOString(), status })
  console.log(`HubBox order ${check.hubboxOrderId}: ${status}`)
  return { status }
}
