// Builds the HubBox Orders API body for one invoice, from a checkout or a
// renewal. It holds no secret.
//
// The pickup point is on the order when the checkout saved it there, and on
// the subscription for renewals. If neither holds it, the latest earlier order
// of the same subscription does. The order's address must be that point's
// shop: a missing point or a changed address fails here, so the failure alert
// goes out instead of a silent skip or a wrong HubBox order.
import { TerminalError } from '@subbly/workflows'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const S2S = /^S2S(\S+)$/i
const SKIP_ITEM_TYPES = new Set(['shipping', 'gift_card'])
const DEAD = new Set(['cancelled', 'payment_failed'])
// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')

const pounds = (minor) => Math.max(0, Math.round(Number(minor ?? 0)) / 100)
const text = (value, fallback) => {
  const s = String(value ?? '').trim()
  return s || fallback
}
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
// The collect point ID and the DPD shop ID always come from the same record,
// so they describe the same shop.
const pointOf = (source, metadata) => {
  const collectPointId = metaValue(metadata, 'hubbox_collect_point_id')
  return collectPointId ? { source, collectPointId, shop: metaValue(metadata, 'hubbox_dpd_shop_id') } : null
}

export const run = async (results) => {
  const { check } = results
  // HubBox requires a brand on each line item and Subbly products have none,
  // so it is the shop's name. Records made before 0.1.16 hold it in "brand".
  const fields = results.settings?.fields
  const brand = text(fields?.shop_name, text(fields?.brand, 'Unknown brand'))

  // results.orders holds the customer's recent orders. The ones on this
  // invoice go to HubBox together, as one HubBox order.
  const all = (results.orders ?? []).filter(Boolean)
  const orders = all.filter((o) => o.invoiceId === check.invoiceId).sort((a, b) => a.id - b.id)
  const primary = orders.find((o) => o.id === check.primaryOrderId)
  if (!primary) {
    throw new TerminalError(`Order ${check.primaryOrderId} was not among the orders of customer ${check.customerId}`)
  }
  const live = orders.filter((o) => !DEAD.has(o.status))
  if (live.length === 0 && !check.resumed) {
    return { send: false, reason: `Every order of invoice ${check.invoiceId} is cancelled or failed payment` }
  }
  // A resumed run carries on even when some orders already hold the id,
  // because the save may have stopped part way through them.
  const alreadySent = orders.map(sentId).find(Boolean)
  if (alreadySent && !check.resumed) {
    return { send: false, reason: `Invoice ${check.invoiceId} already has HubBox order ${alreadySent}` }
  }
  // HubBox already has a resumed order, so only its orders need saving.
  const sending = live.length > 0 ? live : orders

  const address = primary.shippingAddress ?? {}
  const line2 = String(address.addressTwo ?? '').trim()
  const addressShop = S2S.exec(line2)?.[1]?.toUpperCase() ?? null

  const subscriptionIds = new Set(orders.map((o) => o.subscriptionId).filter(Boolean))
  const firstId = orders[0].id
  const previous = all
    .filter((o) => o.id < firstId && subscriptionIds.has(o.subscriptionId) && metaValue(o.metadata, 'hubbox_collect_point_id'))
    .sort((a, b) => b.id - a.id)[0]
  const current = [
    ...orders.map((o) => pointOf(`order ${o.id}`, o.metadata)),
    ...orders.map((o) => pointOf(`subscription ${o.subscriptionId}`, o.subscription?.metadata)),
  ].filter(Boolean)
  // When the order and the subscription hold different points, the one whose
  // shop is in the address is right: that is where DPD delivers.
  const point = current.find((p) => addressShop && p.shop?.toUpperCase() === addressShop)
    ?? current[0]
    ?? (previous ? pointOf(`earlier order ${previous.id}`, previous.metadata) : null)

  if (!point) {
    throw new TerminalError(`Order ${primary.id} uses the pickup method, but hubbox_collect_point_id is missing from the order${subscriptionIds.size > 0 ? ', its subscription and its earlier orders' : ''}`)
  }
  if (!UUID.test(point.collectPointId)) {
    throw new TerminalError(`Order ${primary.id} uses the pickup method, but hubbox_collect_point_id on ${point.source} is not a UUID (${point.collectPointId})`)
  }
  // An express payment such as Apple Pay or Google Pay, or a later edit, can
  // replace the address. Such an order alerts instead of reaching HubBox with
  // a point it will not be sent to.
  if (!addressShop) {
    throw new TerminalError(`Order ${primary.id} uses the pickup method, but its address line 2 is "${line2}", not S2S and a DPD shop ID, so DPD would not deliver it to the shop. An express payment such as Apple Pay or Google Pay, or an address edit, may have replaced it. Correct the order and subscription address to the chosen shop before it ships, then re-run.`)
  }
  if (point.shop && point.shop.toUpperCase() !== addressShop) {
    throw new TerminalError(`Order ${primary.id} ships to DPD shop ${addressShop}, but the pickup point saved on ${point.source} is shop ${point.shop}. Correct the order and subscription address, or the saved point, so they match, then re-run.`)
  }
  const { collectPointId, source } = point
  const dpdShopId = point.shop ?? addressShop

  const postalCode = text(address.zip, null)
  if (!postalCode) throw new TerminalError(`Order ${primary.id} has no shipping postcode`)

  const lineItems = []
  for (const order of sending) {
    for (const item of order.items ?? []) {
      if (SKIP_ITEM_TYPES.has(item.type)) continue
      const quantity = Math.max(1, Math.round(Number(item.quantity ?? 1)))
      const discount = pounds(item.discountAmount)
      lineItems.push({
        title: text(item.product?.name ?? item.description, `Product ${item.productId ?? item.id}`),
        sku: text(item.product?.sku ?? item.productId, String(item.id)),
        brand,
        price: pounds(item.amount),
        quantity,
        discounts: discount > 0 ? [{ price: discount, description: text(item.description, 'Item discount') }] : [],
      })
    }
  }
  if (lineItems.length === 0) throw new TerminalError(`Order ${primary.id} has no product line items`)

  const discounts = []
  for (const order of sending) {
    for (const d of order.discounts ?? []) {
      const price = pounds(d.amount)
      if (price > 0) discounts.push({ price, description: text(d.description, d.type ?? 'Discount') })
    }
  }

  const shippingPrice = sending
    .flatMap((o) => o.items ?? [])
    .filter((i) => i.type === 'shipping')
    .reduce((sum, i) => sum + pounds(i.amount), 0)

  const body = {
    externalId: String(primary.id),
    customerId: String(primary.customerId),
    collectPointId,
    locale: 'en_GB',
    currency: text(primary.currencyCode, 'GBP'),
    placedAt: new Date(primary.createdAt ?? Date.now()).toISOString(),
    shippingAddress: {
      country: text(address.country, 'United Kingdom'),
      countryCode: text(address.countryCode, 'GB'),
      postalCode,
    },
    shippingDetails: {
      methodName: text(primary.shippingMethod?.method?.name, 'DPD Pickup'),
      price: Math.round(shippingPrice * 100) / 100,
    },
    lineItems,
    discounts,
  }

  console.log(`order ${primary.id}: ${lineItems.length} line items for collect point ${collectPointId} from ${source}`)
  return { send: true, body, orderIds: sending.map((o) => o.id), collectPointId, dpdShopId, source }
}
