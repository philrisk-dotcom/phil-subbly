// The order metadata now holds hubbox_order_id, the lasting record, so the
// short-lived store marker goes. This keeps the store small however many
// orders the shop takes.
export const run = async (results, ctx) => {
  await ctx.store.delete(results.check.storeKey)
  return { done: true, hubboxOrderId: results.create_order.hubboxOrderId }
}
