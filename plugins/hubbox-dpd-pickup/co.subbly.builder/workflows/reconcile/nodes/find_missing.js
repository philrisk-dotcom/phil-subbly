// Finds pickup orders from a checkout that never got a hubbox_order_id.
// Renewal orders are left out: HubBox only receives checkout orders. An
// order counts as a checkout order when it has no subscription, or when it
// was created within 2 hours of its subscription.
const CHECKOUT_GAP_MS = 2 * 3600 * 1000

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const hasHubboxId = (order) => (order.metadata ?? []).some((m) => m?.slug === 'hubbox_order_id' && m.values?.[0]?.value)

const isCheckoutOrder = (order) => {
  if (!order.subscription?.createdAt) return true
  const gap = Math.abs(new Date(order.createdAt) - new Date(order.subscription.createdAt))
  return gap <= CHECKOUT_GAP_MS
}

export const run = async (results) => {
  const { methodId } = results.window
  const missing = (results.orders ?? []).filter(
    (o) => methodId && String(o.shippingMethodId ?? '') === methodId && !o.test && isCheckoutOrder(o) && !hasHubboxId(o),
  )
  console.log(`checked ${(results.orders ?? []).length} orders, ${missing.length} pickup orders missing in HubBox`)

  const rows = missing
    .map((o) => `<tr><td style="padding:4px 12px 4px 0">${esc(o.id)}</td><td style="padding:4px 12px 4px 0">${esc(o.createdAt)}</td><td style="padding:4px 0">${esc(o.status)}</td></tr>`)
    .join('')
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;font-size:14px;color:#222">
<h2 style="font-size:18px">${missing.length} pickup order${missing.length === 1 ? '' : 's'} not in HubBox</h2>
<p>These DPD Pickup orders from the last 8 days have no hubbox_order_id, so HubBox may not know about them. Check each one in HubBox Console by its Subbly order ID before you re-send anything.</p>
<table style="border-collapse:collapse"><tr><th align="left">Order</th><th align="left">Created (UTC)</th><th align="left">Status</th></tr>${rows}</table>
</body></html>`

  return {
    count: missing.length,
    orderIds: missing.map((o) => o.id),
    subject: `HubBox: ${missing.length} pickup order${missing.length === 1 ? '' : 's'} missing`,
    html,
  }
}
