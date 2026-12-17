# Saving the pickup point to the cart

Save through the checkout's existing cart update method. Before changing anything, keep a copy of the customer's own address.

## The shipping address

| Field | Value |
|---|---|
| Recipient name, email, phone | The customer's own. A valid email is required, because DPD sends the collection pass there |
| Company | The pickup point name, if Subbly has a company field. If not, put the name at the start of address line 1 |
| Address line 1 | The pickup point street |
| Address line 2 | `S2S` and the DPD shop ID with no space, such as `S2SGB24944`, and nothing else |
| City, postcode, country | From the pickup point |

The `S2S` line is what makes DPD deliver to the shop. Address lookup, validation, formatting and truncation leave it exactly as written. If it will not fit or will not save exactly, stop and tell the user.

After the update, read the cart back. The shipping method must still be the pickup method at the same price.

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

The order sync workflow reads `hubbox_collect_point_id` from the completed cart. A pickup order without a valid one fails the sync and sends the alert.

The checkout saves these metafields on the subscription, because each is created to save on the subscription. Renewals reuse that saved point: the renewal sync sends each renewal to HubBox with the subscription's `hubbox_collect_point_id`, and checks that the order still ships to `hubbox_dpd_shop_id`.

## Billing and saved addresses

The billing address stays the customer's own. If "billing same as shipping" is ticked, use the home address, not the shop. The shop never goes into the customer's address book and never becomes their default address.
