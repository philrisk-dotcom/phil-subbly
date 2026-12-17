// The hubbox-cancelled tag on each order is now the lasting record, so the
// short-lived store marker goes and the store stays small.
export const run = async (results, ctx) => {
  await ctx.store.delete(results.check.storeKey)
  return { done: true, status: results.delete_order.status }
}
