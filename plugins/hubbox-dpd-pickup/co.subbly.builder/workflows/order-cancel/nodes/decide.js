// One HubBox order can cover several Subbly orders from one checkout. It is
// removed only once every one of them is cancelled.
export const run = async (results) => {
  const open = (results.siblings ?? []).filter((o) => o && o.status !== 'cancelled').map((o) => o.id)
  if (open.length > 0) {
    console.log(`order ${results.check.orderId}: waiting, linked orders still open: ${open.join(',')}`)
    return { delete: false, reason: `Linked orders still open: ${open.join(',')}` }
  }
  return { delete: true, reason: 'Every linked order is cancelled' }
}
