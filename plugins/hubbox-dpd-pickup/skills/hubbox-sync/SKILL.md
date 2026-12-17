---
name: hubbox-sync
description: The HubBox DPD Pickup workflows. Use when a pickup order or renewal is missing in HubBox or has no hubbox_order_id; when a HubBox failure alert or missing-order digest arrives; when a customer's renewals should go to a different pickup point; when the user asks to re-send or cancel a pickup order in HubBox, set up optional parcel status updates (HubBox Console has no webhook setting), switch HubBox to production, or switch pickup off.
---

# HubBox DPD Pickup workflows

The plugin ships five workflows. The agent can read and run them, but not edit them.

| Workflow | Starts on | Does |
|---|---|---|
| HubBox Order Sync | `subbly.purchase.completed` (checkouts only) | Sends one HubBox order per pickup checkout, then saves `hubbox_order_id`, `hubbox_linked_order_ids`, `hubbox_collect_point_id` and `hubbox_dpd_shop_id` on each Subbly order |
| HubBox Renewal Sync | `subbly.order.completed` (renewals only) | Sends one HubBox order per pickup renewal invoice to the saved pickup point, then saves the same four metafields on each renewal order |
| HubBox Order Cancel | `subbly.order.cancelled` | Deletes the HubBox order once every linked Subbly order is cancelled, then tags them `hubbox-cancelled` |
| HubBox Missing Order Check | Daily at 08:00, shop time | Emails the alert address a list of pickup orders, checkouts and renewals, from the last 8 days with no `hubbox_order_id` |
| HubBox Status Updates (optional, off by default) | A webhook, from whichever service sends parcel events | Tags the Subbly order with the parcel status, such as `hubbox: collected` |

A pickup order is one whose `shippingMethodId` equals the pickup shipping method ID setting.

Metafield slugs here use underscores. Subbly often saves them with dashes, such as `hubbox-order-id`; the workflows read either. When you write one by hand, look it up by either spelling.

## How renewals find the pickup point

A renewal order copies the subscription's shipping address, so it already ships to the shop with the `S2S` line. HubBox also needs the collect point ID, which the address does not hold. HubBox Renewal Sync reads it, with `hubbox_dpd_shop_id`, from the first of these that has it:

1. The subscription's metadata. The checkout saves the six `hubbox_` metafields there, because they are created to save on the subscription.
2. The renewal order's own metadata.
3. The latest earlier order of the subscription. HubBox Order Sync and HubBox Renewal Sync save the point on every order they send.

Order completed also fires at checkout. Renewal Sync skips an order when its invoice is the subscription's first invoice and was created within 2 hours of the subscription, because HubBox Order Sync sends that one. A first invoice created later, such as at the end of a trial, counts as a renewal.

Renewal Sync fails with the alert, and sends nothing, when no saved point is found, when the order's address line 2 is not `S2S` and a shop ID, or when that shop ID differs from the saved `hubbox_dpd_shop_id`. It sends a renewal order whether or not its invoice is paid yet, as HubBox Order Sync does at checkout: if the shop creates the order, it goes to HubBox.

To move a customer's renewals to another pickup point, change the subscription's shipping address and its `hubbox_collect_point_id`, `hubbox_dpd_shop_id` and `hubbox_point_name` together, merging with its other metadata, because subscription metadata is replaced as a whole list on write.

## A pickup order is missing in HubBox

1. **Find the run.** Open HubBox Order Sync's runs for a checkout order, or HubBox Renewal Sync's runs for a renewal, and read where it stopped. Done when you know the failed node, or that no run started.
2. **Check HubBox first.** Ask the user to look in HubBox Console for an order whose external ID is the Subbly order ID (the lowest one when a checkout or renewal made several). Done when the user has said whether HubBox holds it.
3. **Fix by case.**
   - HubBox holds it and the Subbly order lacks `hubbox_order_id`: write `hubbox_order_id` and `hubbox_linked_order_ids` on each Subbly order, merging with its existing metadata. Never send the order again.
   - HubBox does not hold it and the run failed at `build_payload`: fix the cause, then re-run the failed run. At checkout it is usually a missing or non-UUID `hubbox_collect_point_id` on the cart, or an address whose line 2 no longer has the chosen shop's `S2S` line, often because Apple Pay or Google Pay replaced it. For the address case, correct the order's and the subscription's shipping address to the shop before the order ships, tell the user the checkout's express payments need fixing as the `hubbox-checkout` skill says, then re-run. On a renewal it is a missing saved point, or an address that no longer matches it: ask the user which shop the customer wants, then fix the subscription as in How renewals find the pickup point. A customer who moved to home delivery needs the home delivery method on the subscription, not a fix to the point.
   - HubBox does not hold it and no run started, or the renewal run skipped as a checkout: check the workflow is enabled and the order's shipping method matches the setting. A renewal skipped as a checkout by mistake can be sent by re-running HubBox Order Sync only if it has a run for that order; otherwise report it to the user.

   Done when the order holds `hubbox_order_id` and HubBox holds exactly one order for it.

`create_order` never retries on its own. A request that timed out may still have reached HubBox, and a blind re-run would make a duplicate.

## Status updates (optional)

HubBox Status Updates is not needed for pickup to work. DPD emails the customer their collection pass, and every other workflow runs without it. It only adds a parcel status tag, such as `hubbox: collected`, to the Subbly order.

HubBox Console has no webhook setting, and HubBox's docs say parcel tracking events come from the carrier, not from HubBox. So, only if the user wants status tags:

1. **Ask HubBox first.** The user asks HubBox support whether they can send order status webhooks for their account. If they can, give them the webhook address shown on the workflow's page.
2. **Otherwise the events come from DPD or a tracking platform** such as AfterShip or ShipStation, through that service's webhook settings. Its body will not use HubBox's field names and may identify the parcel by a tracking number instead of the Subbly order ID, so the workflow needs changing in a plugin release before it can read it. Tell the user that, rather than connecting it as it is.
3. **Test once.** Enable the workflow, send one sandbox event, read the run, and confirm the order got its status tag. The workflow reads the Subbly order ID from `externalId` (or `orderReference`, `reference`, `order.externalId`) and the status from `status` (or `event`, `type`, `eventType`). If the run skipped with "no Subbly order reference" or "no status", show the user the body keys in its reason.

Done when one real event tagged one order, or the user has decided to leave status updates off.

## Switch environments or switch off

- **Sandbox to production:** change the environment, widget config ID, client ID and secret in the plugin settings together. Tokens do not work across environments.
- **Switch pickup off:** set pickup to `false` in the plugin settings. The checkout hides the pickup method. Existing pickup subscriptions keep renewing to their shop, and HubBox Renewal Sync keeps sending them, until each subscription moves to home delivery. The workflows can stay on, so orders already placed still cancel in HubBox.

## Alerts

Failure alerts and the daily digest go to the alert email setting. A failure alert says whether HubBox already holds the order. The failed run on the Workflows page holds the step and the error message.
