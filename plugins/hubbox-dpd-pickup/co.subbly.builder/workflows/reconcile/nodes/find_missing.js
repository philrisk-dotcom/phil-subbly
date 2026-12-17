// Finds pickup orders, from checkouts and renewals, that never got a
// hubbox_order_id. HubBox Order Sync sends checkouts and HubBox Renewal Sync
// sends renewals, so every pickup order should have one.

// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const hasHubboxId = (order) => (order.metadata ?? []).some((m) => slugKey(m?.slug) === 'hubbox_order_id' && m.values?.[0]?.value)

export const run = async (results) => {
  const { methodId } = results.window
  const missing = (results.orders ?? []).filter(
    (o) => methodId && String(o.shippingMethodId ?? '') === methodId && !o.test && !hasHubboxId(o),
  )
  console.log(`checked ${(results.orders ?? []).length} orders, ${missing.length} pickup orders missing in HubBox`)

  const rows = missing
    .map((o) => `<tr><td style="padding:4px 12px 4px 0">${esc(o.id)}</td><td style="padding:4px 12px 4px 0">${esc(o.createdAt)}</td><td style="padding:4px 0">${esc(o.status)}</td></tr>`)
    .join('')
  const html = `<!doctype html><html><body style="font-family:Arial,sans-serif;font-size:14px;color:#222">
<h2 style="font-size:18px">${missing.length} pickup order${missing.length === 1 ? '' : 's'} not in HubBox</h2>
<p>These DPD Pickup orders from the last 8 days, checkouts and renewals, have no hubbox_order_id, so HubBox may not know about them. Check each one in HubBox Console by its Subbly order ID before you re-send anything. A failed run of HubBox Order Sync (checkouts) or HubBox Renewal Sync (renewals) holds the reason.</p>
<table style="border-collapse:collapse"><tr><th align="left">Order</th><th align="left">Created (UTC)</th><th align="left">Status</th></tr>${rows}</table>
</body></html>`

  return {
    count: missing.length,
    orderIds: missing.map((o) => o.id),
    subject: `HubBox: ${missing.length} pickup order${missing.length === 1 ? '' : 's'} missing`,
    html,
  }
}
