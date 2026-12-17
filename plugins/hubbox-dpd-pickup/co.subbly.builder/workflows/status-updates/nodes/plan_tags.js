// Keeps one HubBox status tag on the order: removes the previous one and adds
// the new one. Writes nothing when the order already shows this status, so a
// resent event changes nothing.
const PREFIX = 'hubbox: '

export const run = async (results, ctx) => {
  const order = results.get_order
  const methodId = String(ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__SHIPPING_METHOD_ID ?? '').trim()
  if (methodId && String(order.shippingMethodId ?? '') !== methodId) {
    console.log(`order ${order.id}: not a pickup order, ignoring`)
    return { write: false, reason: 'Not a pickup order' }
  }

  const value = `${PREFIX}${results.parse.status}`
  const current = (order.tagsMeta ?? []).filter((t) => t.value.startsWith(PREFIX))
  if (current.length === 1 && current[0].value === value) return { write: false, reason: `Already tagged ${value}` }

  return {
    write: true,
    tags: {
      create: [{ value }],
      delete: current.filter((t) => t.value !== value).map((t) => ({ id: t.id })),
    },
  }
}
