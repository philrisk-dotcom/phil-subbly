# Apple Pay, Google Pay and other express payments

A wallet such as Apple Pay or Google Pay, shown through Stripe's Express Checkout Element or Payment Request Button, can collect its own shipping address and shipping method and write them over the cart's. With pickup, that would replace the shop and its `S2S` line with the customer's home, and DPD would not deliver to the shop. The chosen shop must survive every express payment.

First find every place the checkout shows a wallet button: the payment step, the top of the checkout, the cart or a product page. Then find each handler that copies the wallet's shipping address or shipping method into the cart. Fix all of them, not only the one on the payment step.

## Rules

| State of the checkout | Wallet button |
|---|---|
| Pickup method selected, point confirmed and saved | Shown, with shipping collection turned off. The wallet collects only payment, billing address, name, email and phone |
| Pickup method selected, no saved point yet | Hidden or disabled, like the other payment methods |
| Any other shipping method | Unchanged, but the pickup method is never among the wallet's shipping options |

1. **Turn off shipping collection while pickup is active.** In the Express Checkout Element, its `click` handler calls `event.resolve()` with `shippingAddressRequired: false` and no `shippingRates`; it decides this from the shipping method selected at the moment of the click, never from a value cached earlier. In the Payment Request Button, create the payment request with `requestShipping: false` and no `shippingOptions`, and create it again whenever the shipping method changes. If the integration cannot turn shipping collection off, hide every wallet button while pickup is selected, and tell the user which wallets are hidden.
2. **Never offer pickup inside the wallet.** When the wallet collects shipping for home delivery, its list of shipping options leaves out the pickup method. A customer who wants pickup chooses it on the page, where the map can open.
3. **Ignore the wallet's shipping data while pickup is active.** In every wallet handler (`shippingaddresschange`, `shippingratechange` and `confirm` on the Express Checkout Element; `shippingaddresschange`, `shippingoptionchange` and `paymentmethod` on a Payment Request), never write a shipping address or shipping method to the cart while pickup is selected. If an event still carries one, drop it. The wallet's billing address goes to the billing address only, and never to the customer's address book as a shipping address. If the wallet sends none, billing is the home address, as Billing and saved addresses in [cart-address.md](cart-address.md) says.
4. **Keep the email valid.** DPD sends the collection pass to the order email. Take the wallet's email only if it is valid. Otherwise keep the one already on the cart.
5. **Check on the server before payment.** The wallet's confirm path goes through the same server check as the normal pay button, before the payment is confirmed. It reads the cart back and refuses payment unless all of these hold: the billing address is set and its line 2 does not start with `S2S`, the shipping method is the pickup method, address line 2 is exactly `S2S` and the saved `hubbox_dpd_shop_id`, and `hubbox_collect_point_id` is set. On a refusal, fail the wallet sheet (`event.paymentFailed()` on the Express Checkout Element, `event.complete('fail')` on a Payment Request), keep the saved point, and show "Please choose a pickup point to continue.", or "Please check your billing address." when billing is the cause.

HubBox Order Sync checks the same address after the order is placed, and alerts instead of sending HubBox an order whose address no longer has the saved shop. That check is a backstop, not the guard: by then the customer has paid.

## Done when

With pickup selected and a point saved, an Apple Pay and a Google Pay payment in Stripe test mode each create an order whose address is the shop, with the exact `S2S` line, and whose shipping method is pickup. No wallet sheet asks for a shipping address or offers the pickup method. Test on a device or browser that shows the wallet, such as Safari with Apple Pay or Chrome with Google Pay, and say plainly which wallets you could not test.
