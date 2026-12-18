---
name: hubbox-portal
description: HubBox DPD Pickup in the custom customer portal. Use when a subscriber needs to change their pickup shop or move between pickup and home delivery for renewals; when a custom customer portal is added to a project that already has HubBox pickup; when a pickup change in the account area does not save, or a renewal still goes to the old shop.
---

# HubBox pickup in the customer portal

A subscriber who chose DPD Pickup can, from their account, move a subscription's renewals to another pickup shop or to their home address. This is only for a custom portal: account pages built in this project that show the customer's subscriptions. If the project sends customers to Subbly's hosted portal instead, there is nothing to build: say so and stop.

It reuses the checkout's work, so the `hubbox-checkout` skill comes first: the same map component, the same point check, the same HubBox settings file.

Nothing goes to HubBox when the customer makes the change. The portal updates the Subbly subscription, and HubBox Order Sync sends the next renewal with the point saved there. Never call the HubBox Orders API from the portal.

## Steps

1. **Let customers save a new point.** Set the six storefront `hubbox_` metafields to editable (`editable: 1`): `hubbox_pickup`, `hubbox_collect_point_id`, `hubbox_dpd_shop_id`, `hubbox_point_name`, `hubbox_network`, `hubbox_home_address`. Subbly refuses the portal's save otherwise. Leave the two private ones alone. If the portal lists a subscription's editable fields for the customer to fill in, leave every `hubbox_` field out of that list. Done when all six read back as editable and none shows as a form field.
2. **Show the current delivery.** On each subscription that has used pickup, show "Collecting from:" with the shop's name and address, or the home address it now ships to. A subscription has used pickup when its shipping method is the pickup method, or when its metadata holds `hubbox_pickup` with any value. Subscriptions that never used pickup stay as they are. Done when both states show correctly after a refresh.
3. **Offer the change** only while `subscription.actions.updateAddress` is allowed: "Change pickup shop" and "Deliver to my home instead" on a pickup subscription, "Collect from a shop instead" on one that has switched to home. While pickup is off in the HubBox settings file, offer only the move to home. Done when a paused or cancelled subscription that Subbly will not change shows no buttons.
4. **Save the change**, as [references/saving-a-change.md](references/saving-a-change.md) says. Done when a test subscription read back from Subbly holds the new address, shipping method and metadata, and no other subscription changed.
5. **Say what happens next, before the customer confirms and after it saves:** the change applies from the next renewal, with its date, the new delivery price if it differs, and that orders already placed still go to the old address. Done when all three show in both directions.
6. **Match the portal's design.** It works at 360px wide, by keyboard and with a screen reader, and the map modal follows the same focus and Escape rules as at checkout.

## Checks

Report pass or fail for each, with a test subscription and no real charge:

1. Another shop: the subscription holds the new shop's `S2S` line, collect point ID and shop ID, and the pickup method.
2. Home: the subscription holds the home address, with no `S2S` line, and a home delivery method. Its next renewal skips HubBox, because the shipping method is no longer pickup.
3. Back to pickup after a move to home works.
4. Closing the map, or clicking a pin without confirming it, changes nothing.
5. A refused or failed save leaves the old address, method and point in place, and the customer sees an error.
6. With two subscriptions at the same shop, changing one leaves the other alone.
7. A signed-out visitor, or another customer, cannot change the subscription.
8. No pickup shop is offered as a home address, and the billing address does not change. If the subscription's billing address has a line 2 starting with `S2S`, it came from a checkout that did not write billing: tell the user, because the shop must correct it in the Subbly dashboard.

If the user approves a real sandbox renewal, which charges the test payment method, confirm it reaches HubBox with the **new** collect point.
