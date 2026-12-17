---
name: hubbox-sync
description: The HubBox DPD Pickup workflows. Use when a pickup order is missing in HubBox or has no hubbox_order_id; when a HubBox failure alert or missing-order digest arrives; when the user asks to re-send or cancel a pickup order in HubBox, connect HubBox status updates, switch HubBox to production, or switch pickup off.
---

# HubBox DPD Pickup workflows

The plugin ships four workflows. The agent can read and run them, but not edit them.

| Workflow | Starts on | Does |
|---|---|---|
| HubBox Order Sync | `subbly.purchase.completed` (never renewals) | Sends one HubBox order per pickup checkout, then saves `hubbox_order_id` and `hubbox_linked_order_ids` on each Subbly order |
| HubBox Order Cancel | `subbly.order.cancelled` | Deletes the HubBox order once every linked Subbly order is cancelled, then tags them `hubbox-cancelled` |
| HubBox Missing Order Check | Daily at 08:00, shop time | Emails the alert address a list of pickup checkout orders from the last 8 days with no `hubbox_order_id` |
| HubBox Status Updates | A webhook from HubBox | Tags the Subbly order with the HubBox parcel status, such as `hubbox: collected` |

A pickup order is one whose `shippingMethodId` equals the pickup shipping method ID setting.

## A pickup order is missing in HubBox

1. **Find the run.** Open HubBox Order Sync's runs for the order's checkout and read where it stopped. Done when you know the failed node, or that no run started.
2. **Check HubBox first.** Ask the user to look in HubBox Console for an order whose external ID is the Subbly order ID (the lowest one when a checkout made several). Done when the user has said whether HubBox holds it.
3. **Fix by case.**
   - HubBox holds it and the Subbly order lacks `hubbox_order_id`: write `hubbox_order_id` and `hubbox_linked_order_ids` on each Subbly order, merging with its existing metadata. Never send the order again.
   - HubBox does not hold it and the run failed at `build_payload`: fix the cause (usually a missing or non-UUID `hubbox_collect_point_id` on the cart), then re-run the failed run.
   - HubBox does not hold it and no run started: check the workflow is enabled and the order's shipping method matches the setting.

   Done when the order holds `hubbox_order_id` and HubBox holds exactly one order for it.

`create_order` never retries on its own. A request that timed out may still have reached HubBox, and a blind re-run would make a duplicate.

## Connect HubBox status updates

HubBox Status Updates listens on its own webhook address, shown on its workflow page. Ask the user to add that address as a webhook in HubBox Console and enable the workflow. Then send one sandbox test event, read the run, and confirm the order got its status tag. If the run skipped with "no order reference" or "no status", show the user the received body: the workflow reads `externalId` (or `orderReference`, `reference`, `order.externalId`) and `status` (or `event`, `type`, `eventType`), and HubBox may name them differently. Done when one real event tagged one order.

## Switch environments or switch off

- **Sandbox to production:** change the environment, widget config ID, client ID and secret in the plugin settings together. Tokens do not work across environments.
- **Switch pickup off:** set pickup to `false` in the plugin settings. The checkout hides the pickup method. The workflows can stay on, so orders already placed still cancel in HubBox.

## Alerts

Failure alerts and the daily digest go to the alert email setting. A failure alert says whether HubBox already holds the order. The failed run on the Workflows page holds the step and the error message.
