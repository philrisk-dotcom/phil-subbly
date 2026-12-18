---
name: hubbox-checkout
description: HubBox DPD Pickup in the custom checkout. Use when building or changing the pickup point map, the pickup shipping method, the saved pickup address, the payment guard, or Apple Pay, Google Pay and other express payments alongside pickup; when a pickup point does not save or the S2S address line is wrong; when the user asks to restyle or fix pickup at checkout.
---

# HubBox pickup in the checkout

This needs a custom checkout: a checkout page in this project's own code. Subbly's hosted checkout and checkout widget cannot hold the map. If the project has no custom checkout, tell the user it is required and stop.

The customer picks a DPD Pickup shop in HubBox's own map, inside the checkout. The checkout saves that shop as the cart's shipping address, through the checkout's existing cart update method. Everything server-side with HubBox is the plugin's workflows' job, not the checkout's.

Keep the rest of the checkout working exactly as now: home delivery, coupons, referral code, subscription start date, add-ons, login and OTP, terms acceptance, analytics and conversion events.

## Steps

1. **Load the SDK in the browser, only where the map is used:** the checkout, and the customer portal page that changes a pickup shop if the project has one. Load HubBox's pinned CDN builds, never during server rendering: `https://cdn.hub-box.com/single-widget-manager/2.7.0/single-widget-manager.min.js` (exposes `window.SingleWidgetManager`) and `https://cdn.hub-box.com/web-components/3.25.4/index.js` (as `type="module"`). If the site has a Content Security Policy, allow the HubBox frame, API and CDN domains. Done when `window.SingleWidgetManager` exists on those pages and on no others.
2. **Gate the pickup method.** Keep one HubBox settings file in the project, next to its other config, that exports three constants: the environment (`sandbox` or `production`), the pickup shipping method ID, and pickup on or off. The first two are the same values as in the shop's private `hubbox_settings` metaobject entry, which the workflows read, so change both together. Never put the alert email, the client ID or the secret in this file: the browser can read it. Older versions of the plugin had these three values as variables ending in `__ENVIRONMENT`, `__SHIPPING_METHOD_ID` and `__ENABLED`, which no longer exist: move any code that still reads them to this file. Keep the pickup shipping method in the normal list, and compare IDs as strings. While pickup is off, hide the method so nobody can choose pickup without a point. Done when the method shows only while pickup is on and no code reads the old variables.
3. **Open the map and handle its events**, as [references/widget.md](references/widget.md) says. Done when choosing the method opens the map at the customer's postcode and a confirmed point reaches your save handler.
4. **Save the point to the cart** only when the customer confirms it, as Confirming a point in [references/cart-address.md](references/cart-address.md) says: verify, save, read back, then show success. Done when a clicked pin saves nothing, and a confirmed point leaves the cart, read back, holding the pickup address with the exact `S2S` line, all six `hubbox_` metafields, the pickup method at its original price, and the customer's own address as the billing address.
5. **Show the chosen point in a confirmation card, and only there.** Below the pickup method, show "Collect from:" with the shop's name, address, postcode and opening hours, a "Change pickup point" link, and: "DPD will email you when your order is ready to collect. Please collect it within 7 days." Use `<hubbox-pickup-confirmation-modern>` if it suits the design, otherwise build one that matches the checkout. Hours arrive as `openingHours`, so map them if the component expects `openingTimes`. Leave the address form as it is: it keeps showing the customer's home address, and the shop and its `S2S` line never appear in it. Name, email and phone stay editable. While pickup is selected, an edit to the address form updates the kept copy of the home address and the billing address that follows it, never the cart's shipping address. Done when the card shows after a confirmed save, a refresh, a back-button press and a login, and editing the address form with pickup selected leaves the cart's shop address unchanged.
6. **Guard payment.** Block payment while the pickup method is selected without a complete, saved point, in the browser **and** on the server just before payment, with the message "Please choose a pickup point to continue." In the same two places, block it while the cart's billing address is missing or its line 2 starts with `S2S`: write the home address to billing and read the cart back, or ask for a billing address if there is none. Disable payment while a save is in progress, and on a failed save show an error and do not show the point as confirmed. Apple Pay, Google Pay and other express payments follow [references/express-payments.md](references/express-payments.md), so a wallet never replaces the chosen shop. Done when payment is refused with the browser check bypassed, and when an express payment with pickup selected creates an order addressed to the shop.
7. **Match the design.** Use the checkout's fonts, colours, buttons and spacing. It works at 360px wide, by keyboard and with a screen reader. Focus moves into the modal when it opens and back when it closes, and Escape closes it. Done when each of these holds in the preview.

## Changing their mind

- **Another shipping method chosen:** restore the home address, remove only the `hubbox_` metadata, and hide the confirmation.
- **Modal closed with no point saved:** keep the pickup method selected, show "Choose a pickup point" and block payment.
- **Modal closed with a point saved:** keep that point.
- **Pickup already selected on load with no point saved:** show a "Choose a pickup point" button. Leave the modal closed until the customer presses it.

## When something does not match

If a field, an event or an API behaviour differs from these references, tell the user what you found. Do not invent a field. Acceptance checks for the finished work: [references/acceptance.md](references/acceptance.md).
