# Saving a pickup change to a subscription

Use the portal's own Subbly client, signed in as the customer: `addresses.store`, `addresses.list`, `subscriptions.update`, `subscriptions.updateAddress` and `subscriptions.load`, or the portal's hooks around them. Subbly allows one change at a time per subscription, so send each call after the last one answers, and disable the buttons until the whole change finishes.

Before the first write, keep the subscription's current `shippingAddressId`, `shippingMethodId` and metadata, so a failed change can be put back.

## To a pickup shop

The customer confirms a shop in the map, exactly as at checkout: nothing is saved on a pin click, and the point passes the same check for a DPD point in the UK with both IDs.

1. **Create the shop's address** with `addresses.store`, with the same fields as the checkout: the customer's own name and phone, the shop's name, street, city and postcode, and address line 2 exactly `S2S` and the DPD shop ID. Always create a new address. Editing a saved one changes every subscription that ships to it.
2. **Check the pickup method is offered** for that address in the subscription's shipping methods, and note its price. If it is not offered, save nothing and say pickup is not available for this subscription.
3. **Save the metadata** with `subscriptions.update`: the six `hubbox_` metafields for the new point, with `hubbox_pickup` true. This goes before the address, so a refusal here leaves the subscription untouched.
4. **Move the subscription** with `subscriptions.updateAddress`, sending the new address ID and the pickup shipping method ID together.
5. **Read the subscription back** with its shipping address, and compare the address line 2, the method, and the collect point and shop IDs. Show success only when they all match.

## To home

1. **Let the customer choose the address:** their saved addresses, with the one in `hubbox_home_address` first, or a new one. An address whose line 2 starts with `S2S` is a pickup shop, including one found in `hubbox_home_address`: never offer it.
2. **Let the customer choose a home delivery method** from the subscription's shipping methods for that address, with prices. Leave the pickup method out. Choose for them only when there is one.
3. **Move the subscription** with `subscriptions.updateAddress`, sending the address and that method together.
4. **Save the metadata:** set `hubbox_pickup` to false and `hubbox_home_address` to the chosen address, and leave the other `hubbox_` values as they are. They are ignored while the method is not pickup, and `hubbox_pickup` is how the portal knows to offer pickup again.
5. **Read it back** as above. If only the metadata failed, the move itself is safe: retry it once, then show success.

## Writing the metadata

- Send the subscription's whole metadata list with your changes merged in, because the write can replace the list. Look each `hubbox_` field up by slug, treating a dash and an underscore as the same.
- A value read back is not always in the form Subbly accepts. Send a json value as a JSON string, a preset value as the ID of its option, a date as `YYYY-MM-DD`, and a date and time in UTC as `YYYY-MM-DD HH:MM:SS`, with a space instead of `T` and no fractions of a second, `Z` or offset.
- `subscriptions.update` also requires `quantity`: send the subscription's current one, never a guess. It is null on a subscription with several plans. If Subbly refuses the write there, offer that subscription only the move to home, and tell the user about the limit.

## When a step fails

Put back whatever was already written, the metadata and then the address with its method, and read the subscription back. Then show "We couldn't change your delivery. Nothing has changed. Please try again." If it cannot be put back, say instead that the customer should contact the shop before the next renewal, and log the subscription ID without any address. As a backstop, HubBox Order Sync alerts the shop instead of sending a renewal whose address and saved shop do not match.

## Orders already placed

Leave `updateOrdersAddress` out, so the change applies to future renewals only. HubBox already holds the existing orders with their old shop, and one may already be on its way there.

Shop addresses created here appear in the customer's saved addresses. Leave every address whose line 2 starts with `S2S` out of the portal's address book and out of every home address choice.
