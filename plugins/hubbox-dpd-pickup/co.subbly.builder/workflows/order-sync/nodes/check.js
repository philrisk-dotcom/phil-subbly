// Decides whether this order goes to HubBox. It never throws, because the
// failure alert reads alertTo and primaryOrderId from its output.
// order.completed fires once for each invoice, at checkout and on each
// renewal, with the first order of that invoice. order.created would fire
// once for each shipment, so one checkout could reach HubBox several times.

// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')
const metaValue = (metadata, slug) => {
  const field = (metadata ?? []).find((m) => slugKey(m?.slug) === slugKey(slug))
  const value = field?.values?.[0]?.value
  return value == null || String(value).trim() === '' ? null : String(value).trim()
}
// The id counts only when hubbox_linked_order_ids names this order, so an id
// carried over from an earlier order never hides a renewal.
const sentId = (order) => {
  const id = metaValue(order.metadata, 'hubbox_order_id')
  const linked = metaValue(order.metadata, 'hubbox_linked_order_ids')
  return id && (!linked || linked.split(',').map((s) => s.trim()).includes(String(order.id))) ? id : null
}
// How far back build_payload can look for an earlier order that holds the
// pickup point. Over a year, so a yearly renewal still finds the last one.
const LOOKBACK_MS = 400 * 24 * 3600 * 1000

export const run = async (results, ctx) => {
  const order = results.trigger.data
  // The shop's hubbox_settings record, which the setup chat writes.
  const settings = results.settings?.fields ?? {}
  const methodId = String(settings.shipping_method_id ?? '').trim()
  const env = settings.environment === 'production' ? 'production' : 'sandbox'
  const alertTo = String(settings.alert_email ?? '').trim()

  const primaryOrderId = Number(order?.id) || 0
  const invoiceId = Number(order?.invoiceId) || 0
  const customerId = Number(order?.customerId) || 0
  const created = Date.parse(order?.createdAt ?? '') || Date.now()
  const since = new Date(created - LOOKBACK_MS).toISOString().slice(0, 19)
  const storeKey = `hubbox-order:v1:${env}:${primaryOrderId}`
  const base = { send: false, resumed: false, primaryOrderId, invoiceId, customerId, since, storeKey, env, alertTo }

  if (!methodId) return { ...base, reason: 'The pickup shipping method ID setting is empty' }
  if (String(order?.shippingMethodId ?? '') !== methodId) return { ...base, reason: `Shipping method ${order?.shippingMethodId} is not pickup` }
  if (!primaryOrderId || !invoiceId || !customerId) return { ...base, reason: 'The event holds no order with an invoice and a customer' }
  // The marker is cleared once Subbly holds the HubBox id, so one still here
  // means HubBox has the order but saving it failed. Carry on: create_order
  // reuses the stored id and never sends the order twice.
  if (await ctx.store.get(storeKey)) {
    console.log(`order ${primaryOrderId}: already in HubBox, saving its id to Subbly again`)
    return { ...base, send: true, resumed: true, reason: `Resuming the save: ${storeKey}` }
  }
  if (sentId(order)) return { ...base, reason: `Order ${primaryOrderId} already has a HubBox order` }

  console.log(`order ${primaryOrderId}: pickup order, invoice ${invoiceId}`)
  return { ...base, send: true, reason: 'Pickup order' }
}
