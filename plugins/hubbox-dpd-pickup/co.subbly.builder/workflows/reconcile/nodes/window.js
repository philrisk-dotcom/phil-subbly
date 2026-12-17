// A closed window: the last 8 days, ending 1 hour ago so the order sync has
// had time to run. A closed window keeps the pages stable on a re-run.
const fmt = (d) => d.toISOString().slice(0, 19)

export const run = async (results, ctx) => {
  const now = new Date(results.trigger.fired_at ?? Date.now())
  return {
    gte: fmt(new Date(now.getTime() - 8 * 24 * 3600 * 1000)),
    lte: fmt(new Date(now.getTime() - 3600 * 1000)),
    methodId: String(ctx.env.NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__SHIPPING_METHOD_ID ?? '').trim(),
    alertTo: String(ctx.env.PLUGIN_HUBBOX_DPD_PICKUP__ALERT_EMAIL ?? '').trim(),
  }
}
