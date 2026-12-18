# Saving the pickup point to the cart

Save through the checkout's existing cart update method. Before changing anything, keep a copy of the customer's own address.

## Confirming a point

Clicking a pin only previews the shop. Nothing is saved until the customer presses the map's confirm button, which fires `COLLECT_POINT_CONFIRMED`. That handler does these steps in order, and shows the point as chosen only when all of them pass:

1. **Verify the point.** It is a DPD point (`network` is `dpd`) in the UK (country code `GB`), and both IDs resolve as [widget.md](widget.md) says: the DPD shop ID and the HubBox collect point ID. If any check fails, save nothing, keep the modal open, and ask the customer to choose another point.
2. **Lock payment.** Disable payment until this save finishes. If the customer confirms another point meanwhile, save that one once the first finishes, so the last confirmed point wins.
3. **Save it to the cart** with the shipping address, the billing address and the metadata below, in one cart update where the checkout allows it. Note the pickup rate's price before the save, such as £0.00.
4. **Read the cart back.** Compare it with what you sent: the shipping address fields, address line 2 exactly as sent, the billing address, which is the customer's own and not the shop, the six `hubbox_` metafields, the pickup method still selected, and the same price as noted in step 3.
5. **Then show success.** Show the confirmation, close the modal, and allow payment. If the read-back differs or the save failed, show "We couldn't save that pickup point. Please try again.", keep payment blocked, and do not show the point as chosen.

## The shipping address

| Field | Value |
|---|---|
| Recipient name, email, phone | The customer's own. A valid email is required, because DPD sends the collection pass there |
| Company | The pickup point name, if Subbly has a company field. If not, put the name at the start of address line 1 |
| Address line 1 | The pickup point street |
| Address line 2 | The DPD routing code: `S2S` and the DPD shop ID with no space, such as `S2SGB38998`, and nothing else. If HubBox supplies the full routing code already starting with `S2S`, use it exactly as supplied instead of building it |
| City, postcode, country | From the pickup point |

The `S2S` line is what makes DPD deliver to the shop. Address lookup, validation, formatting and truncation leave it exactly as written. If it will not fit or will not save exactly, stop and tell the user.

After the update, read the cart back as step 4 of Confirming a point says.

## The metadata

Cart, order and subscription metadata can be replaced as a whole list on write. Read the existing metadata first, merge, and keep every key you did not create. Write these by metafield ID, looking each one up by slug. Subbly may have saved a slug with dashes (`hubbox-collect-point-id`) instead of underscores, so treat a dash and an underscore as the same when you look one up:

| Metafield | Value |
|---|---|
| `hubbox_pickup` | `true` |
| `hubbox_collect_point_id` | The HubBox collect point ID (UUID) |
| `hubbox_dpd_shop_id` | The DPD shop ID |
| `hubbox_point_name` | The pickup point name |
| `hubbox_network` | `dpd` |
| `hubbox_home_address` | The customer's own address, as JSON |

HubBox Order Sync reads `hubbox_collect_point_id` from the order, where Subbly copies it from the completed cart. A pickup order without a valid one fails the sync and sends the alert.

The checkout saves these metafields on the subscription, because each is created to save on the subscription. Renewals reuse that saved point: HubBox Order Sync sends each renewal with the subscription's `hubbox_collect_point_id`, and checks that the order still ships to `hubbox_dpd_shop_id`. A subscriber changes that point in a custom customer portal, as the `hubbox-portal` skill says.

## Switching back to home delivery

When the customer picks another shipping method, put back the home address you kept, and if billing is the same as shipping, set the billing address to it too. Remove only the six `hubbox_` metafields and keep every other one, then read the cart back to check the home address is there and no `hubbox_` metadata is left.

## Billing and saved addresses

**Always write the billing address to the cart while pickup is selected.** When a cart has no billing address, Subbly uses the shipping address, which here is the shop, and the order, its invoice and every renewal then carry the shop as the billing address. This happens even when the shop's settings do not collect a billing address and the checkout shows no billing form. Nothing fails, so only a read-back shows it.

- **What to write:** the billing address the customer entered, if they entered a different one. Otherwise the home address in the checkout's shipping address form, which keeps showing it while pickup is selected, and which is also kept in `hubbox_home_address`. Take it from the form or that kept copy, never from the cart's shipping address, which is now the shop.
- **How:** send `billingAddress` with the full address fields in the same cart update as the shop's shipping address. For a signed-in customer billing to a saved address, send `billingAddressId` instead. Send one or the other, never both.
- **Keep it in step:** while pickup is selected, an edit to the home address updates the billing address too, unless the customer entered a different one. Changing the pickup shop leaves billing as it is.
- **If there is no home address yet:** ask for a billing address before payment. Never fall back to the shop.
- **"Billing same as shipping" means the home address** while pickup is selected, not the shop. The billing details sent to the payment provider use the same address.

Subbly saves the shop in the customer's address book when the order is placed, and so does a pickup change in a custom customer portal. The shop must never become their default address, so wherever the checkout lists or prefills saved addresses, leave out every one whose line 2 starts with `S2S`.
