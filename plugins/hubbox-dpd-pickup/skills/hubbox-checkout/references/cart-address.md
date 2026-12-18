# Saving the pickup point to the cart

Save through the checkout's existing cart update method. Before changing anything, keep a copy of the customer's own address.

## Confirming a point

Clicking a pin only previews the shop. Nothing is saved until the customer presses the map's confirm button, which fires `COLLECT_POINT_CONFIRMED`. That handler does these steps in order, and shows the point as chosen only when all of them pass:

1. **Verify the point.** It is a DPD point (`network` is `dpd`) in the UK (country code `GB`), and both IDs resolve as [widget.md](widget.md) says: the DPD shop ID and the HubBox collect point ID. If any check fails, save nothing, keep the modal open, and ask the customer to choose another point.
2. **Lock payment.** Disable payment until this save finishes. If the customer confirms another point meanwhile, save that one once the first finishes, so the last confirmed point wins.
3. **Save it to the cart** with the address and metadata below, in one cart update where the checkout allows it. Note the pickup rate's price before the save, such as £0.00.
4. **Read the cart back.** Compare it with what you sent: the address fields, address line 2 exactly as sent, the six `hubbox_` metafields, the pickup method still selected, and the same price as noted in step 3.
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

When the customer picks another shipping method, put back the home address you kept, remove only the six `hubbox_` metafields and keep every other one, then read the cart back to check the home address is there and no `hubbox_` metadata is left.

## Billing and saved addresses

The billing address stays the customer's own. If "billing same as shipping" is ticked, use the home address, not the shop. At checkout, the shop never goes into the customer's address book and never becomes their default address. A pickup change in a custom customer portal does save the shop as an address, so wherever the checkout lists or prefills saved addresses, leave out every one whose line 2 starts with `S2S`.
