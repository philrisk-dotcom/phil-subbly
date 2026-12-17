// Decides whether this checkout goes to HubBox. It never throws, because the
// failure alert reads alertTo and primaryOrderId from its output.

export const run = async (results, ctx) => {
  const cart = results.trigger.data
  const methodId = String(ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__SHIPPING_METHOD_ID ?? '').trim()
  const env = ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__ENVIRONMENT === 'production' ? 'production' : 'sandbox'
  const alertTo = String(ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__ALERT_EMAIL ?? '').trim()

  const orderIds = [...(cart?.purchase?.orderIds ?? [])].map(Number).sort((a, b) => a - b)
  const primaryOrderId = orderIds[0] ?? 0
  const storeKey = `hubbox-order:v1:${env}:${primaryOrderId}`
  const base = { send: false, orderIds, primaryOrderId, storeKey, env, alertTo }

  if (!methodId) return { ...base, reason: 'The pickup shipping method ID setting is empty' }
  if (String(cart?.shippingMethodId ?? '') !== methodId) return { ...base, reason: `Shipping method ${cart?.shippingMethodId} is not pickup` }
  if (orderIds.length === 0) return { ...base, reason: 'The checkout created no order' }
  // The marker is cleared once Subbly holds the HubBox id, so one still here
  // means HubBox has the order but saving it failed. Carry on: create_order
  // reuses the stored id and never sends the order twice.
  if (await ctx.store.get(storeKey)) {
    console.log(`order ${primaryOrderId}: already in HubBox, saving its id to Subbly again`)
    return { ...base, send: true, resumed: true, reason: `Resuming the save: ${storeKey}` }
  }

  console.log(`cart ${cart.id}: pickup checkout, orders ${orderIds.join(',')}`)
  return { ...base, send: true, reason: 'Pickup checkout' }
}
