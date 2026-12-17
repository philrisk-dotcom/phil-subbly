// Decides whether this completed order could be a pickup renewal. It never
// throws, because the failure alert reads alertTo and primaryOrderId from it.
// order.completed fires once per invoice, at checkout and on each renewal,
// with the first order of the invoice. build_payload tells the two apart.

// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')

export const run = async (results, ctx) => {
  const order = results.trigger.data
  const methodId = String(ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__SHIPPING_METHOD_ID ?? '').trim()
  const env = ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__ENVIRONMENT === 'production' ? 'production' : 'sandbox'
  const alertTo = String(ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__ALERT_EMAIL ?? '').trim()

  const primaryOrderId = Number(order?.id ?? 0)
  const subscriptionId = Number(order?.subscriptionId ?? 0)
  const invoiceId = Number(order?.invoiceId ?? 0)
  const storeKey = `hubbox-renewal:v1:${env}:${primaryOrderId}`
  const base = { send: false, primaryOrderId, subscriptionId, invoiceId, storeKey, env, alertTo }

  if (!methodId) return { ...base, reason: 'The pickup shipping method ID setting is empty' }
  if (String(order?.shippingMethodId ?? '') !== methodId) return { ...base, reason: `Shipping method ${order?.shippingMethodId} is not pickup` }
  if (!subscriptionId) return { ...base, reason: 'A one-time order: HubBox Order Sync sends it at checkout' }
  if (!invoiceId) return { ...base, reason: `Order ${primaryOrderId} has no invoice` }
  const hasHubboxId = (order.metadata ?? []).some((m) => slugKey(m?.slug) === 'hubbox_order_id' && m.values?.[0]?.value)
  if (hasHubboxId) return { ...base, reason: `Order ${primaryOrderId} already has a HubBox order` }
  // The marker is cleared once Subbly holds the HubBox id, so one still here
  // means HubBox has the order but saving it failed. Carry on: create_order
  // reuses the stored id and never sends the order twice.
  if (await ctx.store.get(storeKey)) {
    console.log(`order ${primaryOrderId}: already in HubBox, saving its id to Subbly again`)
    return { ...base, send: true, resumed: true, reason: `Resuming the save: ${storeKey}` }
  }

  console.log(`order ${primaryOrderId}: pickup order on subscription ${subscriptionId}, invoice ${invoiceId}`)
  return { ...base, send: true, reason: 'Pickup order on a subscription' }
}
