---
name: install
description: Set up HubBox DPD Pickup right after the user installs it. Use only in the setup chat of this plugin.
---

# Set up HubBox DPD Pickup

Lead the user through these steps in order, one at a time. Each step ending in **Stop** waits for the user's reply before the next one. Build and test against HubBox sandbox. Publish the site, enable a workflow or switch to production only when step 7 says so and the user has approved it.

The plugin's settings reach the project as these variables. Read them, and never print the two secret values:

| Setting | Variable |
|---|---|
| Environment (`sandbox` or `production`) | `NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__ENVIRONMENT` |
| Pickup on or off (`true` or `false`) | `NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__ENABLED` |
| Pickup shipping method ID | `NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__SHIPPING_METHOD_ID` |
| HubBox widget config ID | `NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__CONFIG_ID` |
| Brand, alert email | `PLUGIN_HUBBOX_DPD_PICKUP__BRAND`, `PLUGIN_HUBBOX_DPD_PICKUP__ALERT_EMAIL` |
| HubBox client ID and secret (secret) | `PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_ID`, `PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_SECRET` |

When a setting is empty or wrong, tell the user to change it in the plugin's settings. Never ask for a secret in chat.

HubBox keeps sandbox and production apart, each with its own API Client v2 credentials under Setup, Credentials Management: sandbox at `https://sandbox.console.hub-box.com`, production at `https://console.hub-box.com`. A 401 `unauthorized_client` from a workflow usually means the client ID and secret belong to the other one. NPM credentials are not used here.

## Steps

1. **Check the project.** Change nothing yet. Answer each point from the code and the Subbly API, and say plainly where you cannot:
   - Does this project host the checkout page itself, or redirect to a checkout on another domain? If it redirects, stop here: pickup belongs only in the project that hosts the checkout.
   - Look up the pickup shipping method ID in Subbly: its name, price, countries and whether it is live. Confirm it is the `shippingMethodId` the cart uses, not a shipping option ID. If it is an option ID, give the matching `shippingMethodId`.
   - The exact shipping address fields Subbly accepts, including whether there is a company field, and any length limits.
   - Whether cart metadata reaches the order, the subscription or both, and whether the metafields must exist first.
   - Whether changing the cart's shipping address resets the shipping method, recalculates the price or overwrites the customer's saved address.
   - Whether the subscription keeps the first order's shipping address and method for renewals, and whether checkout saves the cart's metadata on the subscription. Renewals reach HubBox only through the point saved there or on an earlier order, so say plainly if either is not the case.
   - Which express payments are on (Apple Pay, Google Pay, PayPal), where their buttons show, and which handlers copy the wallet's shipping address or method into the cart. Each one must follow the `hubbox-checkout` skill's `references/express-payments.md`, so a wallet never replaces the chosen shop.

   Done when every point has an answer or a stated gap. **Stop**: give the findings and anything that changes the plan.

2. **Create the metafields.** Read the shop's metafields first and create only the missing ones. Each is a single-line string unless noted:
   - Written by the checkout, storefront access, saved to the subscription, not editable by customers (`editable: 0`, so a customer cannot change the point their renewals go to from their account): `hubbox_pickup` (boolean), `hubbox_collect_point_id`, `hubbox_dpd_shop_id`, `hubbox_point_name`, `hubbox_network`, `hubbox_home_address` (json). If any already exists as editable, change it to not editable.
   - Written by the workflows, private access: `hubbox_order_id`, `hubbox_linked_order_ids`.

   Subbly makes each slug from the name you give, and usually writes it with dashes, so `hubbox_order_id` becomes `hubbox-order-id`. That is expected: the checkout and every workflow treat a dash and an underscore as the same. Never create a second field to get the other spelling, and never stop setup over it. If a shop has both spellings of one field, stop and ask the user which one to keep, because the workflows would read only one of them.

   Done when each of the eight exists once, in either spelling. The order and renewal syncs fail with an alert if either workflow metafield is missing.

3. **Build the checkout.** Load the `hubbox-checkout` skill and follow it. Done when its done criteria hold in the preview. **Stop**: show the preview on desktop and at 360px wide, the structure of one confirmed widget payload, and the cart address and metadata saved by a test selection.

4. **Check the workflows.** The plugin ships five workflows, all switched off. Say what each does, in one line each:
   - **HubBox Order Sync** sends each completed pickup checkout to HubBox once and saves the HubBox order ID and the pickup point on the Subbly orders.
   - **HubBox Renewal Sync** sends each pickup renewal to HubBox once, to the point saved on the subscription or an earlier order, and alerts instead when that point is missing or no longer matches the order address.
   - **HubBox Order Cancel** removes the HubBox order when its Subbly orders are all cancelled.
   - **HubBox Missing Order Check** emails a daily digest of pickup orders, checkouts and renewals, from the last 8 days that have no HubBox order ID.
   - **HubBox Status Updates** is optional and stays off. It tags the Subbly order with a parcel status, such as `hubbox: collected`, from events posted to its own webhook address. HubBox Console has no webhook setting, so never send the user looking for one. Parcel events come from the carrier or a tracking platform, or from HubBox only if its support team can send them.

   Run each with its fixtures, which pin every HubBox call, Subbly write and email. Done when each fixture run succeeds, the home-delivery fixture skips at the first switch, and Renewal Sync's checkout-order fixture skips at `ready`.

5. **Send one real sandbox order.** Ask the user's approval first. Then enable HubBox Order Sync and HubBox Renewal Sync in sandbox only, place one pickup test order in the preview, and confirm that HubBox answered 201, that the order now holds `hubbox_order_id`, `hubbox_collect_point_id` and `hubbox_dpd_shop_id`, that the subscription holds `hubbox_collect_point_id`, and that Renewal Sync skipped the checkout order. If the user approves a test renewal, which charges the test payment method, bring the subscription's next payment date forward and confirm the renewal order reaches HubBox with the same collect point. Cancel that order and confirm HubBox Order Cancel removed it once. Leave HubBox Status Updates off. Done when each is confirmed or the failure is reported with its run.

6. **Acceptance checks.** Load the `hubbox-checkout` skill's `references/acceptance.md` and report pass or fail for each check. **Stop**: send the results and wait for the user's approval to go live.

7. **Go live, only after the user approves.**
   1. Ask the user to change the plugin settings to the production config ID, and to a client ID and secret created in the production console, and to set the environment to `production`.
   2. Enable the workflows **before** publishing the checkout, so the first pickup order is not missed. If HubBox Status Updates is connected, ask whoever sends its events, HubBox or a tracking service, to send production events to it.
   3. Ask the user to set pickup to `true`, then publish.
   4. Read the workflows back and confirm each one in use is enabled and on the current version.
   5. Tell the user the quick switch-off: set pickup to `false` in the plugin settings, which hides the pickup method at checkout. The workflows can stay on.

   Done when the user has the switch-off instructions.

Finish with a short plain-English summary: what changed, which files were added, the alert address in the settings, and anything still open.
