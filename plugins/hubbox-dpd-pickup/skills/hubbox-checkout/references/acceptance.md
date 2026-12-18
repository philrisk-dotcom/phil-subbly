# Acceptance checks

Report pass or fail for each check, with how you tested it.

1. Home delivery works exactly as before and sends nothing to HubBox.
2. Choosing the pickup method opens the map at the customer's postcode. Clicking a pin saves nothing; only confirming does.
3. Confirming a point saves the right address, with the exact `S2S` line, and all six `hubbox_` metafields, and the confirmation card shows only after the cart is read back. The shop appears only in the card: the address form keeps the home address, and editing it with pickup selected leaves the cart's shop address unchanged. A point that is not DPD in the UK, or lacks either ID, is refused and nothing is saved. A failed save shows the error and keeps payment blocked. After the test checkout, the subscription holds `hubbox_collect_point_id` and `hubbox_dpd_shop_id`.
4. The pickup method is still selected, at the same price, after the address changes.
5. Payment is blocked without a point, including when the browser check is bypassed.
6. With pickup selected and a point saved, Apple Pay and Google Pay in Stripe test mode each create an order addressed to the shop, with the exact `S2S` line and the pickup method. No wallet sheet asks for a shipping address or offers the pickup method, and a wallet payment with no saved point is refused. Name any wallet you could not test.
7. Reopening the map, moving it and closing it keeps the saved point.
8. Switching to home delivery restores the customer's address and clears only the `hubbox_` metadata.
9. Refresh and the back button keep the selection.
10. Guests, logged-in customers and customers with a saved address can all complete checkout.
11. The billing address is the customer's own, never the shop. Check it on the placed order, on its invoice and on its subscription in Subbly, not only on the cart, for a guest, a signed-in customer and a customer who changed shop before paying. No shop is offered as a saved address or becomes the default one.
12. If HubBox fails to load, the customer can still check out with home delivery.
13. Referral code, start date, coupon and add-ons still reach the order alongside pickup.
14. One pickup purchase creates exactly one HubBox order with correct values in the order's currency. A second run of the same trigger skips it.
15. A pickup renewal creates exactly one HubBox order for the same collect point, through HubBox Order Sync, and the checkout order is not sent a second time. Run its fixtures, or a real sandbox renewal if the user approved one.
16. Cancelling a pickup order removes it from HubBox once.
17. A forced failure sends the alert to the alert email in the shop's `hubbox_settings` record.
18. No secret appears in the browser bundle, the repository or the logs. Search the built client bundle for the client ID and secret values.
19. The flow works on Chrome, Safari, Firefox and Edge, and at iPhone and Android sizes.
20. Set pickup to off in the project's HubBox settings file: the pickup method disappears from the checkout.
