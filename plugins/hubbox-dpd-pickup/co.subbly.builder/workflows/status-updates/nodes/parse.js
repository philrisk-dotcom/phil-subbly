// Reads a parcel status webhook. HubBox Console has no webhook setting and
// no sender's field names are confirmed, so this is optional and accepts the
// common ones and skips, with the body's top-level keys in the
// reason, when it cannot find an order reference or a status. The order
// reference is the externalId the order sync sent: the Subbly order ID.

const pick = (obj, paths) => {
  for (const path of paths) {
    const value = path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj)
    if (value != null && String(value).trim() !== '') return String(value).trim()
  }
  return ''
}

export const run = async (results) => {
  const body = results.trigger.body ?? {}
  const keys = Object.keys(body).join(', ') || '(empty body)'

  const ref = pick(body, ['externalId', 'orderReference', 'reference', 'order.externalId', 'data.externalId', 'data.order.externalId'])
  const status = pick(body, ['status', 'event', 'type', 'eventType', 'data.status', 'order.status'])
  const orderId = Number(ref)

  if (!Number.isInteger(orderId) || orderId <= 0) return { tag: false, orderId: 0, status, reason: `No Subbly order reference. Body keys: ${keys}` }
  if (!status) return { tag: false, orderId, status: '', reason: `No status. Body keys: ${keys}` }

  const label = status.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 60)
  console.log(`order ${orderId}: HubBox status ${label}`)
  return { tag: true, orderId, status: label, reason: 'HubBox status event' }
}
