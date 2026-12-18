// Decides whether this cancelled order has a HubBox order to remove. It never
// throws, because the failure alert reads its output.

// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')
const metaValue = (metadata, slug) => {
  const value = (metadata ?? []).find((m) => slugKey(m?.slug) === slugKey(slug))?.values?.[0]?.value
  return value == null ? '' : String(value).trim()
}

export const run = async (results, ctx) => {
  const order = results.trigger.data
  // The shop's hubbox_settings record, which the setup chat writes.
  const settings = results.settings?.fields ?? {}
  const methodId = String(settings.shipping_method_id ?? '').trim()
  const env = settings.environment === 'production' ? 'production' : 'sandbox'
  const alertTo = String(settings.alert_email ?? '').trim()

  const orderId = Number(order.id)
  const hubboxOrderId = metaValue(order.metadata, 'hubbox_order_id')
  const linked = metaValue(order.metadata, 'hubbox_linked_order_ids')
    .split(',').map((s) => Number(s.trim())).filter((n) => Number.isInteger(n) && n > 0)
  const groupIds = [...new Set([orderId, ...linked])].sort((a, b) => a - b)
  const siblingIds = groupIds.filter((id) => id !== orderId)
  const storeKey = `hubbox-cancel:v1:${env}:${hubboxOrderId}`
  const base = { cancel: false, orderId, hubboxOrderId, groupIds, siblingIds, storeKey, env, alertTo }

  if (!methodId || String(order.shippingMethodId ?? '') !== methodId) return { ...base, reason: 'Not a pickup order' }
  if (!hubboxOrderId) return { ...base, reason: 'The order has no hubbox_order_id, so HubBox never received it' }
  if ((order.tags ?? []).includes('hubbox-cancelled')) return { ...base, reason: 'Already cancelled in HubBox' }
  if (await ctx.store.get(storeKey)) return { ...base, reason: `Already cancelled: ${storeKey}` }

  console.log(`order ${orderId}: HubBox order ${hubboxOrderId}, group ${groupIds.join(',')}`)
  return { ...base, cancel: true, reason: 'Pickup order with a HubBox order' }
}
