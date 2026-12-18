---
name: install
description: Set up HubBox DPD Pickup right after the user installs it. Use only in the setup chat of this plugin.
---

# Set up HubBox DPD Pickup

Lead the user through these steps in order, one at a time. Each step ending in **Stop** waits for the user's reply before the next one. Build and test against HubBox sandbox. Publish the site, enable a workflow or switch to production only when step 8 says so and the user has approved it.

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

1. **Settle the remaining settings.** First check that this project hosts the checkout page itself. If it redirects to a checkout on another domain, stop here: pickup belongs only in the project that hosts the checkout.

   The install form requires only the widget config ID, client ID and client secret. Read the other five variables and deal only with the empty ones. Look each answer up first, then ask one question at a time, offering what you found for the user to confirm or correct:
   - **Environment:** ask which HubBox console the client ID and secret were created in. Setup tests in sandbox, so the value is `sandbox`. If they came from the production console, ask the user to create a sandbox credential and put it in the plugin's settings before you go on.
   - **Pickup shipping method ID:** ask whether the shop already has a shipping method for DPD Pickup. If yes, list its shipping methods by name and price, let the user pick, and look the ID up yourself: never ask the user to find one. If no, create it as [Creating the shipping method](#creating-the-shipping-method) says. Either way, save the `shippingMethodId` the cart uses, not the shipping option ID.
   - **Brand name:** suggest the shop's name.
   - **Failure alert email:** suggest the shop's contact email.
   - **Pickup at checkout:** do not ask. The value is `true`, because the preview shows pickup only then, and say that customers see nothing until the site is published in step 8.

   Then save them. If you have a tool that saves plugin settings, use it once the user confirms the list. Otherwise give the user one list of setting names and values to enter in the plugin's settings, because a project cannot change these variables itself. Never put a value in the code or an env file instead. Done when you have read all eight variables back and none is empty, without printing the two secret values; a saved change can take until the next sync to show. **Stop**: wait until the user says the settings are saved.

2. **Check the project.** Change nothing yet. Answer each point from the code and the Subbly API, and say plainly where you cannot:
   - The pickup shipping method: its name, price, countries and whether it is live, and that the saved ID is the `shippingMethodId` the cart uses, not a shipping option ID.
   - The exact shipping address fields Subbly accepts, including whether there is a company field, and any length limits.
   - Whether cart metadata reaches the order, the subscription or both, and whether the metafields must exist first.
   - Whether changing the cart's shipping address resets the shipping method, recalculates the price or overwrites the customer's saved address.
   - Whether the subscription keeps the first order's shipping address and method for renewals, and whether checkout saves the cart's metadata on the subscription. Renewals reach HubBox only through the point saved there or on an earlier order, so say plainly if either is not the case.
   - Which express payments are on (Apple Pay, Google Pay, PayPal), where their buttons show, and which handlers copy the wallet's shipping address or method into the cart. Each one must follow the `hubbox-checkout` skill's `references/express-payments.md`, so a wallet never replaces the chosen shop.

   Done when every point has an answer or a stated gap. **Stop**: give the findings and anything that changes the plan.

3. **Create the metafields.** Read the shop's metafields first and create only the missing ones. Each is a single-line string unless noted:
   - Written by the checkout, storefront access, saved to the subscription, not editable by customers (`editable: 0`, so a customer cannot change the point their renewals go to from their account): `hubbox_pickup` (boolean), `hubbox_collect_point_id`, `hubbox_dpd_shop_id`, `hubbox_point_name`, `hubbox_network`, `hubbox_home_address` (json). If any already exists as editable, change it to not editable.
   - Written by the workflows, private access: `hubbox_order_id`, `hubbox_linked_order_ids`.

   Subbly makes each slug from the name you give, and usually writes it with dashes, so `hubbox_order_id` becomes `hubbox-order-id`. That is expected: the checkout and every workflow treat a dash and an underscore as the same. Never create a second field to get the other spelling, and never stop setup over it. If a shop has both spellings of one field, stop and ask the user which one to keep, because the workflows would read only one of them.

   Done when each of the eight exists once, in either spelling. HubBox Order Sync fails with an alert if either workflow metafield is missing.

4. **Build the checkout.** Load the `hubbox-checkout` skill and follow it. If step 1 created the shipping method, publish it as Creating the shipping method says before you test. Done when its done criteria hold in the preview. **Stop**: show the preview on desktop and at 360px wide, the structure of one confirmed widget payload, and the cart address and metadata saved by a test selection.

5. **Check the workflows.** The plugin ships three workflows, all switched off on a new install. Say what each does, in one line each:
   - **HubBox Order Sync** sends each pickup order, from a checkout or a renewal, to HubBox once and saves the HubBox order ID and the pickup point on the Subbly orders. A renewal goes to the point saved on its order, its subscription or an earlier order. It alerts instead when the point is missing or does not match the order address.
   - **HubBox Order Cancel** removes the HubBox order when its Subbly orders are all cancelled.
   - **HubBox Missing Order Check** emails a daily digest of pickup orders, checkouts and renewals, from the last 8 days that have no HubBox order ID.

   Run each with its fixtures, which pin every HubBox call, Subbly write and email. Done when each fixture run succeeds and the home-delivery fixture skips at the first switch. If the Workflows page still lists HubBox Renewal Sync from an older version, say that Order Sync has replaced it and it can no longer start.

6. **Send one real sandbox order.** Ask the user's approval first. Then enable HubBox Order Sync in sandbox only, place one pickup test order in the preview, and confirm that HubBox answered 201, that the order now holds `hubbox_order_id`, `hubbox_collect_point_id` and `hubbox_dpd_shop_id`, and, if the order started a subscription, that the subscription holds `hubbox_collect_point_id`. If the user approves a test renewal, which charges the test payment method, bring the subscription's next payment date forward and confirm the renewal order reaches HubBox with the same collect point. Cancel that order and confirm HubBox Order Cancel removed it once. Done when each is confirmed or the failure is reported with its run.

7. **Acceptance checks.** Load the `hubbox-checkout` skill's `references/acceptance.md` and report pass or fail for each check. **Stop**: send the results and wait for the user's approval to go live.

8. **Go live, only after the user approves.**
   1. Ask the user to change the plugin settings to the production config ID, and to a client ID and secret created in the production console, and to set the environment to `production`.
   2. Enable the workflows **before** publishing the checkout, so the first pickup order is not missed.
   3. Confirm pickup is still `true` and publish the site. If you unpublished the pickup shipping method after testing, publish it again straight after the site.
   4. Read the workflows back and confirm each one in use is enabled and on the current version.
   5. Tell the user the quick switch-off: set pickup to `false` in the plugin settings, which hides the pickup method at checkout. The workflows can stay on.

   Done when the user has the switch-off instructions.

Finish with a short plain-English summary: what changed, which files were added, the alert address in the settings, and anything still open.

## Creating the shipping method

1. **Find the United Kingdom's shipping rule.** A country belongs to one rule at most, so the method goes in the rule that already covers it. If no published rule does, stop and ask the user to set up UK shipping in Subbly first: never move a country between rules. Done when you have the rule's ID.
2. **Ask the price** customers pay for pickup, in the shop's currency. Free is fine. Suggest the name "DPD Pickup".
3. **Create it once the user confirms the name and price:** a `flat_price` shipping option in that rule, with the price in cents (£2.99 is `299`, free is `0`). Read it back and keep its `shippingMethodId`. Done when the name and price match what the user confirmed.
4. **Tell the user what else it affects.** If the rule covers other countries, the checkout must offer pickup only for UK addresses. If some products are limited to certain shipping methods, pickup is not offered for them until it is added to them.

The new method starts unpublished. Leave it so until the checkout is built, because any checkout already live would offer it at once, with no map, and send pickup orders to the customer's home. Before you publish it for testing, ask whether the shop has a live checkout taking orders. If it does, say this plainly, publish only with the user's approval, and unpublish it as soon as testing ends.
