// Order metadata is replaced as a whole list on write, so this keeps every
// existing metafield and adds hubbox_order_id and hubbox_linked_order_ids.
// It also saves the pickup point (hubbox_collect_point_id, hubbox_dpd_shop_id)
// on each order, so the next renewal can find it there when the subscription
// does not hold it. A missing point metafield is skipped, never
// a failure: HubBox already holds the order at this step.
import { TerminalError } from '@subbly/workflows'

// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')
// Subbly reads a json metafield back as an object but only accepts it as a
// JSON string, so those values are written back stringified.
const writeValue = (field, value) =>
  field.dataType === 'json' || (value !== null && typeof value === 'object') ? (typeof value === 'string' ? value : JSON.stringify(value)) : value
const toWrite = (field) => ({
  id: field.id,
  values: (field.values ?? []).map((v) => (field.preset ? { id: v.valueId ?? v.id } : { value: writeValue(field, v.value) })),
})

export const run = async (results) => {
  const { check, create_order: created, build_payload: payload } = results
  const ids = new Set(payload.orderIds)
  const orders = (results.orders ?? []).filter((o) => o && ids.has(o.id))
  const bySlug = Object.fromEntries((results.metafields?.data ?? []).map((m) => [slugKey(m.slug), m.id]))
  const orderField = bySlug.hubbox_order_id
  const linkedField = bySlug.hubbox_linked_order_ids
  const pointFields = [
    [bySlug.hubbox_collect_point_id, payload?.collectPointId],
    [bySlug.hubbox_dpd_shop_id, payload?.dpdShopId],
  ].filter(([id, value]) => id && value)

  if (!created.hubboxOrderId) {
    throw new TerminalError(`order ${check.primaryOrderId}: HubBox returned no order id, so nothing can be saved in Subbly. Do not send the order again.`)
  }
  if (!orderField || !linkedField) {
    throw new TerminalError(`order ${check.primaryOrderId}: HubBox order ${created.hubboxOrderId} was created, but the hubbox_order_id or hubbox_linked_order_ids metafield (with dashes or underscores) is missing. Run the plugin setup to create them. Do not send the order again.`)
  }

  const ours = new Set([orderField, linkedField, ...pointFields.map(([id]) => id)])
  const linked = payload.orderIds.join(',')
  const updates = orders.map((order) => ({
    id: order.id,
    metadata: [
      ...(order.metadata ?? []).filter((m) => !ours.has(m.id) && (m.values ?? []).length > 0).map(toWrite),
      { id: orderField, values: [{ value: created.hubboxOrderId }] },
      { id: linkedField, values: [{ value: linked }] },
      ...pointFields.map(([id, value]) => ({ id, values: [{ value: String(value) }] })),
    ],
  }))
  return { updates }
}
