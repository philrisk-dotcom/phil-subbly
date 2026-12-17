// Builds the HubBox Orders API body for a renewal. It holds no secret.
//
// Checkout or renewal: the checkout invoice is the subscription's first
// invoice, created with the subscription. HubBox Order Sync sends those, so
// they are skipped here. Any later invoice is a renewal, and so is a first
// invoice created long after the subscription, such as at the end of a trial
// whose checkout created no order.
//
// The pickup point comes from the subscription's metadata, where the checkout
// saves it, else from the latest earlier order of the subscription that
// holds it. The renewal order's address must still be that point's shop:
// a renewal that fails this check sends the alert instead of a wrong order.
import { TerminalError } from '@subbly/workflows'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const S2S = /^S2S(\S+)$/i
const CHECKOUT_GAP_MS = 2 * 3600 * 1000
const SKIP_ITEM_TYPES = new Set(['shipping', 'gift_card'])
// Subbly makes a metafield's slug from its name, so a field may be
// hubbox-order-id or hubbox_order_id. Slugs are compared in one form.
const slugKey = (s) => String(s ?? '').trim().toLowerCase().replace(/-/g, '_')
const DEAD = new Set(['cancelled', 'payment_failed'])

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

export const run = async (results, ctx) => {
  const { check, subscription } = results
  const brand = text(ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__BRAND, 'Unknown brand')

  const first = results.first_invoice?.data?.[0]
  if (first && first.id === check.invoiceId) {
    const gap = Math.abs(new Date(first.createdAt) - new Date(subscription.createdAt))
    if (gap <= CHECKOUT_GAP_MS) {
      return { send: false, reason: `Invoice ${check.invoiceId} is the checkout of subscription ${subscription.id}: HubBox Order Sync sends it` }
    }
  }

  const all = (results.orders ?? []).filter(Boolean)
  const orders = all.filter((o) => o.invoiceId === check.invoiceId).sort((a, b) => a.id - b.id)
  if (!orders.some((o) => o.id === check.primaryOrderId)) {
    throw new TerminalError(`Order ${check.primaryOrderId} was not among the orders of subscription ${subscription.id}`)
  }
  if (orders.every((o) => DEAD.has(o.status))) {
    return { send: false, reason: `Every order of invoice ${check.invoiceId} is cancelled or failed payment` }
  }
  const alreadySent = orders.map((o) => metaValue(o.metadata, 'hubbox_order_id')).find(Boolean)
  if (alreadySent) {
    return { send: false, reason: `Invoice ${check.invoiceId} already has HubBox order ${alreadySent}` }
  }

  // The collect point ID and the DPD shop ID always come from the same
  // record, so they describe the same shop.
  const firstId = orders[0].id
  const previous = all
    .filter((o) => o.id < firstId && metaValue(o.metadata, 'hubbox_collect_point_id'))
    .sort((a, b) => b.id - a.id)[0]
  const sources = [
    ['the subscription', subscription.metadata],
    ...orders.map((o) => [`order ${o.id}`, o.metadata]),
    ...(previous ? [[`earlier order ${previous.id}`, previous.metadata]] : []),
  ]
  const [source, metadata] = sources.find(([, m]) => metaValue(m, 'hubbox_collect_point_id')) ?? ['nowhere', null]
  const collectPointId = metaValue(metadata, 'hubbox_collect_point_id')
  if (!collectPointId || !UUID.test(collectPointId)) {
    throw new TerminalError(`Renewal order ${check.primaryOrderId} uses the pickup method, but hubbox_collect_point_id is ${collectPointId ? `not a UUID (${collectPointId}) on ${source}` : 'on neither the subscription nor an earlier order'}`)
  }

  const primary = orders.find((o) => o.id === check.primaryOrderId) ?? orders[0]
  const address = primary.shippingAddress ?? {}
  const line2 = String(address.addressTwo ?? '').trim()
  const addressShop = S2S.exec(line2)?.[1] ?? null
  if (!addressShop) {
    throw new TerminalError(`Renewal order ${primary.id} uses the pickup method, but its address line 2 is "${line2}", not S2S and a DPD shop ID, so DPD would not deliver it to the shop. Fix the subscription address, then re-run.`)
  }
  const savedShop = metaValue(metadata, 'hubbox_dpd_shop_id')
  if (savedShop && savedShop.toUpperCase() !== addressShop.toUpperCase()) {
    throw new TerminalError(`Renewal order ${primary.id} ships to DPD shop ${addressShop}, but the pickup point saved on ${source} is shop ${savedShop}. The address or the saved point changed. Make them match, then re-run.`)
  }
  const dpdShopId = savedShop ?? addressShop

  const postalCode = text(address.zip, null)
  if (!postalCode) throw new TerminalError(`Order ${primary.id} has no shipping postcode`)

  const live = orders.filter((o) => !DEAD.has(o.status))
  const lineItems = []
  for (const order of live) {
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
  for (const order of live) {
    for (const d of order.discounts ?? []) {
      const price = pounds(d.amount)
      if (price > 0) discounts.push({ price, description: text(d.description, d.type ?? 'Discount') })
    }
  }

  const shippingPrice = live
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

  console.log(`renewal order ${primary.id}: ${lineItems.length} line items for collect point ${collectPointId} from ${source}`)
  return { send: true, body, orderIds: live.map((o) => o.id), collectPointId, dpdShopId, source }
}
