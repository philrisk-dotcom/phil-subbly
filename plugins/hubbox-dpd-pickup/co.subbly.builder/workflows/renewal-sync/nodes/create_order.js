// Gets a fresh HubBox token and creates the renewal order, in one node, so the token
// never reaches the run history. Creating the order is never retried: a
// request that times out after HubBox accepted it would make a duplicate.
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
      // HubBox's docs show grant_type in the URL, but the endpoint answers that
      // with 400 invalid_request: it must be a form body.
      res = await fetch(`${base}/oauth/token`, {
        method: 'POST',
        headers: {
          authorization: `Basic ${auth}`,
          accept: 'application/json',
          'content-type': 'application/x-www-form-urlencoded',
        },
        body: 'grant_type=client_credentials',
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
    // HubBox's error body holds only a code and a message, never the secret.
    const reason = await res.json().then((j) => [j?.error, j?.message].filter(Boolean).join(': '), () => '')
    last = `HTTP ${res.status}${reason ? `, ${reason}` : ''}`
    if (![408, 429].includes(res.status) && res.status < 500) {
      const hint = res.status === 401
        ? 'HubBox did not accept the client ID and secret. Check they are an API credential for the selected environment (sandbox or production).'
        : 'HubBox rejected the request itself, not the credentials.'
      throw new TerminalError(`HubBox refused the token request (${last}). ${hint}`)
    }
    await new Promise((r) => setTimeout(r, attempt * 1000))
  }
  throw new RetryableError(`HubBox token request failed after 4 attempts (${last})`)
}

export const run = async (results, ctx) => {
  const { check, build_payload: payload } = results
  if (await ctx.store.get(check.storeKey)) {
    console.log(`order ${check.primaryOrderId}: already sent, skipping`)
    const held = await ctx.store.get(check.storeKey)
    return { hubboxOrderId: String(held?.hubboxOrderId ?? ''), reused: true }
  }

  const base = BASES[check.env]
  const clientId = ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_ID
  const clientSecret = ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new TerminalError('The HubBox client ID or secret setting is empty')

  const token = await getToken(base, clientId, clientSecret)

  let res
  try {
    res = await fetch(`${base}/orders`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload.body),
    })
  } catch (err) {
    throw new TerminalError(`order ${check.primaryOrderId}: no response from HubBox (${err?.message ?? err}). HubBox may have created the order: check HubBox Console before re-running.`)
  }

  const raw = await res.text()
  if (res.status !== 201) {
    throw new TerminalError(`order ${check.primaryOrderId}: HubBox answered ${res.status}, expected 201. ${raw.slice(0, 500)}`)
  }

  let hubboxOrderId = ''
  try {
    hubboxOrderId = String(JSON.parse(raw)?.id ?? '')
  } catch {
    hubboxOrderId = ''
  }
  // The store write commits with this node, before any Subbly write, so a
  // later failure never sends the order twice.
  await ctx.store.put(check.storeKey, { hubboxOrderId, orderIds: payload.orderIds, at: new Date().toISOString() })
  console.log(`order ${check.primaryOrderId}: HubBox order ${hubboxOrderId || '(no id returned)'} created`)
  return { hubboxOrderId, reused: false }
}
