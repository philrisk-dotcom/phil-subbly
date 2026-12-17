// Builds the HubBox Orders API body from the Subbly orders. It holds no secret.
// A pickup checkout without a valid HubBox collect point ID fails here, so the
// failure alert goes out instead of a silent skip.
import { TerminalError } from '@subbly/workflows'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SKIP_ITEM_TYPES = new Set(['shipping', 'gift_card'])

const pounds = (minor) => Math.max(0, Math.round(Number(minor ?? 0)) / 100)
const text = (value, fallback) => {
  const s = String(value ?? '').trim()
  return s || fallback
}
const metaValue = (metadata, slug) => {
  const field = (metadata ?? []).find((m) => m?.slug === slug)
  const value = field?.values?.[0]?.value
  return value == null ? null : String(value).trim()
}

export const run = async (results, ctx) => {
  const { check } = results
  const cart = results.trigger.data
  const orders = (results.get_orders ?? []).filter(Boolean)
  const brand = text(ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__BRAND, 'Unknown brand')

  if (orders.length !== check.orderIds.length) {
    throw new TerminalError(`Loaded ${orders.length} of ${check.orderIds.length} orders for checkout order ${check.primaryOrderId}`)
  }

  const alreadySent = orders.map((o) => metaValue(o.metadata, 'hubbox_order_id')).find(Boolean)
  if (alreadySent) {
    return { send: false, reason: `Order ${check.primaryOrderId} already has HubBox order ${alreadySent}` }
  }

  const collectPointId = metaValue(cart.metadata, 'hubbox_collect_point_id')
    ?? orders.map((o) => metaValue(o.metadata, 'hubbox_collect_point_id')).find(Boolean)
  if (!collectPointId || !UUID.test(collectPointId)) {
    throw new TerminalError(`Order ${check.primaryOrderId} uses the pickup method but hubbox_collect_point_id is ${collectPointId ? `not a UUID (${collectPointId})` : 'missing'}`)
  }

  const primary = orders.find((o) => o.id === check.primaryOrderId) ?? orders[0]
  const address = primary.shippingAddress ?? {}
  const postalCode = text(address.zip, null)
  if (!postalCode) throw new TerminalError(`Order ${primary.id} has no shipping postcode`)

  // Saved on the orders with the HubBox order ID, so renewals can find the
  // point even when the subscription does not hold it.
  const dpdShopId = metaValue(cart.metadata, 'hubbox_dpd_shop_id')
    ?? orders.map((o) => metaValue(o.metadata, 'hubbox_dpd_shop_id')).find(Boolean)
    ?? (/^S2S(\S+)$/i.exec(String(address.addressTwo ?? '').trim())?.[1] ?? null)

  const lineItems = []
  for (const order of orders) {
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
  for (const order of orders) {
    for (const d of order.discounts ?? []) {
      const price = pounds(d.amount)
      if (price > 0) discounts.push({ price, description: text(d.description ?? cart.couponCode, d.type ?? 'Discount') })
    }
  }

  const shippingPrice = orders
    .flatMap((o) => o.items ?? [])
    .filter((i) => i.type === 'shipping')
    .reduce((sum, i) => sum + pounds(i.amount), 0)

  const body = {
    externalId: String(primary.id),
    customerId: String(primary.customerId),
    collectPointId,
    locale: 'en_GB',
    currency: text(primary.currencyCode ?? cart.currencyCode, 'GBP'),
    placedAt: new Date(primary.createdAt ?? cart.completedAt ?? Date.now()).toISOString(),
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

  console.log(`order ${primary.id}: ${lineItems.length} line items for collect point ${collectPointId}`)
  return { send: true, body, collectPointId, dpdShopId }
}
