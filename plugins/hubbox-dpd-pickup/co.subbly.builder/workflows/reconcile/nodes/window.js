// A closed window: the last 8 days, ending 1 hour ago so the order sync has
// had time to run. A closed window keeps the pages stable on a re-run.
const fmt = (d) => d.toISOString().slice(0, 19)

export const run = async (results) => {
  // The shop's hubbox_settings record, which the setup chat writes.
  const settings = results.settings?.fields ?? {}
  const now = new Date(results.trigger.fired_at ?? Date.now())
  return {
    gte: fmt(new Date(now.getTime() - 8 * 24 * 3600 * 1000)),
    lte: fmt(new Date(now.getTime() - 3600 * 1000)),
    methodId: String(settings.shipping_method_id ?? '').trim(),
    alertTo: String(settings.alert_email ?? '').trim(),
  }
}
