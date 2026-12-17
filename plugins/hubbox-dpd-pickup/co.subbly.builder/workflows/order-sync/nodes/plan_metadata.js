// Order metadata is replaced as a whole list on write, so this keeps every
// existing metafield and adds hubbox_order_id and hubbox_linked_order_ids.
import { TerminalError } from '@subbly/workflows'

const toWrite = (field) => ({
  id: field.id,
  values: (field.values ?? []).map((v) => (field.preset ? { id: v.valueId ?? v.id } : { value: v.value })),
})

export const run = async (results) => {
  const { check, create_order: created } = results
  const orders = (results.get_orders ?? []).filter(Boolean)
  const bySlug = Object.fromEntries((results.metafields?.data ?? []).map((m) => [m.slug, m.id]))
  const orderField = bySlug.hubbox_order_id
  const linkedField = bySlug.hubbox_linked_order_ids

  if (!created.hubboxOrderId) {
    throw new TerminalError(`order ${check.primaryOrderId}: HubBox returned no order id, so nothing can be saved in Subbly. Do not send the order again.`)
  }
  if (!orderField || !linkedField) {
    throw new TerminalError(`order ${check.primaryOrderId}: HubBox order ${created.hubboxOrderId} was created, but the hubbox_order_id or hubbox_linked_order_ids metafield is missing. Run the plugin setup to create them. Do not send the order again.`)
  }

  const ours = new Set([orderField, linkedField])
  const linked = check.orderIds.join(',')
  const updates = orders.map((order) => ({
    id: order.id,
    metadata: [
      ...(order.metadata ?? []).filter((m) => !ours.has(m.id) && (m.values ?? []).length > 0).map(toWrite),
      { id: orderField, values: [{ value: created.hubboxOrderId }] },
      { id: linkedField, values: [{ value: linked }] },
    ],
  }))
  return { updates }
}
