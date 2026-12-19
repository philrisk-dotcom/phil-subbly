---
name: install
description: Set up HubBox DPD Pickup right after the user installs it. Use only in the setup chat of this plugin.
---

# Set up HubBox DPD Pickup

**The Custom Cart & Checkout plugin is required.** Pickup works only in the checkout page that plugin adds to this project, because the HubBox map, the saved shop and the payment guard live in it. Subbly's hosted checkout and checkout widget cannot hold them. A custom customer portal is optional: with one, subscribers can also change their pickup shop or switch to home delivery for renewals.

Lead the user through these steps in order, one at a time. Each step ending in **Stop** waits for the user's reply before the next one. Build and test against HubBox sandbox. Publish the site, enable a workflow or switch to production only when step 9 says so and the user has approved it.

The settings live in three places:

| Where | Holds | Read by |
|---|---|---|
| The plugin's settings, filled in on the install form | Widget config ID (`NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__CONFIG_ID`), client ID and client secret (`PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_ID`, `PLUGIN_HUBBOX_DPD_PICKUP__HUBBOX_CLIENT_SECRET`) | The checkout reads the config ID, the workflows read the other two |
| The shop's `hubbox_settings` record, which you create in step 1 | Environment, pickup shipping method ID, alert email, and a copy of the shop's name | The workflows |
| The project's HubBox settings file, which you create in step 4 | Environment, pickup shipping method ID, pickup on or off | The checkout |

The environment and the shipping method ID are in both the record and the file. Change them in both at once: if they differ, the checkout and the workflows talk to different HubBox systems.

Never print the client ID or secret, and never ask for a secret in chat. When one of the three install-form values is wrong, tell the user to change it in the plugin's settings.

HubBox keeps sandbox and production apart, each with its own API Client v2 credentials under Setup, Credentials Management: sandbox at `https://sandbox.console.hub-box.com`, production at `https://console.hub-box.com`. A 401 `unauthorized_client` from a workflow usually means the client ID and secret belong to the other one. NPM credentials are not used here.

## Steps

1. **Settle the remaining settings.** First check that the Custom Cart & Checkout plugin is installed in this project, and that its checkout page is in the project's code. If you cannot see which plugins are installed, ask the user that one question.

   If the plugin is not installed, or its checkout page is missing, end setup here, before asking or creating anything else. Reply only: "HubBox DPD Pickup needs the Custom Cart & Checkout plugin, which isn't set up in this project. Install it and finish its setup, then start this setup again." A checkout page that did not come from that plugin does not count. Building a checkout is not part of this plugin, so make no offer to build one and suggest no workaround.

   The install form asks only for the widget config ID, client ID and client secret, so the rest is asked here. If the shop already has the `hubbox_settings` record, read it and ask only about what is missing or wrong. Look each answer up first, then settle these three settings with the user, one question at a time and no other setting, offering what you found for the user to confirm or correct:
   - **Environment:** ask which HubBox console the client ID and secret were created in. Setup tests in sandbox, so the value is `sandbox`. If they came from the production console, ask the user to create a sandbox credential and put it in the plugin's settings before you go on.
   - **Pickup shipping method:** ask whether the shop already has a shipping method for DPD Pickup. If yes, list its shipping methods by name and price, let the user pick, and look the ID up yourself: never ask the user to find one. If no, have the user type its name and price, then create it, as [Creating the shipping method](#creating-the-shipping-method) says. Either way, use the `shippingMethodId` the cart uses, not the shipping option ID.
   - **Failure alert email:** workflow failures and the daily missing-order check go there. Suggest the shop's contact email.

   Read the shop's name from Subbly yourself and save it with the answers. It is a lookup, not a question: HubBox requires a name on every line item and the workflows cannot look it up, while HubBox already knows the store from its client ID and secret.

   Once the user confirms the three answers, save them in the shop as a metaobject with one entry. Create only what is missing, and update the entry if it exists:
   - The metaobject: key `hubbox_settings`, name "HubBox settings", access level `private`, because the alert email must not reach the Storefront API. All four fields are `single_line_string` and required: `environment` (options `sandbox` and `production`), `shipping_method_id`, `alert_email`, `shop_name`. A record from an older version holds the name in `brand` instead: leave that as it is, because the workflows read either.
   - The entry: handle `settings`, name "HubBox settings", with the four values. The workflows read exactly this key and this handle, and every run fails without them.

   Done when you have read the entry back and all four values are right. **Stop**: show the user their three saved answers.

2. **Check the project.** Change nothing yet. Answer each point from the code and the Subbly API, and say plainly where you cannot:
   - The pickup shipping method: its name, price, countries and whether it is live, and that the ID in the settings record is the `shippingMethodId` the cart uses, not a shipping option ID.
   - The exact shipping address fields Subbly accepts, including whether there is a company field, and any length limits.
   - Whether cart metadata reaches the order, the subscription or both, and whether the metafields must exist first.
   - Whether changing the cart's shipping address resets the shipping method, recalculates the price or overwrites the customer's saved address.
   - Whether the subscription keeps the first order's shipping address and method for renewals, and whether checkout saves the cart's metadata on the subscription. Renewals reach HubBox only through the point saved there or on an earlier order, so say plainly if either is not the case.
   - Which express payments are on (Apple Pay, Google Pay, PayPal), where their buttons show, and which handlers copy the wallet's shipping address or method into the cart. Each one must follow the `hubbox-checkout` skill's `references/express-payments.md`, so a wallet never replaces the chosen shop.
   - How the checkout sets the billing address. Subbly copies the shipping address when the cart has none, so with pickup the checkout must write it, as Billing and saved addresses in the `hubbox-checkout` skill's `references/cart-address.md` says.
   - Whether the project has a custom customer portal: account pages in its own code that show the signed-in customer's subscriptions, often inside `CustomerPortalProvider` from `@subbly/react`. A link to Subbly's hosted portal is not one.

   Done when every point has an answer or a stated gap. **Stop**: give the findings and anything that changes the plan.

3. **Create the metafields.** Read the shop's metafields first and create only the missing ones. Each is a single-line string unless noted:
   - Written by the checkout, storefront access, saved to the subscription, not editable by customers (`editable: 0`, so a customer cannot change the point their renewals go to from their account): `hubbox_pickup` (boolean), `hubbox_collect_point_id`, `hubbox_dpd_shop_id`, `hubbox_point_name`, `hubbox_network`, `hubbox_home_address` (json). If any already exists as editable, change it to not editable, unless this project's portal already has the pickup change: step 5 makes these fields editable for it.
   - Written by the workflows, private access: `hubbox_order_id`, `hubbox_linked_order_ids`.

   Subbly makes each slug from the name you give, and usually writes it with dashes, so `hubbox_order_id` becomes `hubbox-order-id`. That is expected: the checkout and every workflow treat a dash and an underscore as the same. Never create a second field to get the other spelling, and never stop setup over it. If a shop has both spellings of one field, stop and ask the user which one to keep, because the workflows would read only one of them.

   Done when each of the eight exists once, in either spelling. HubBox Order Sync fails with an alert if either workflow metafield is missing.

4. **Build the checkout.** Load the `hubbox-checkout` skill and follow it. Its HubBox settings file takes the environment and the shipping method ID from the record, and pickup starts switched on, because the preview shows pickup only then. Tell the user that customers see nothing until the site is published in step 9. If step 1 created the shipping method, publish it as Creating the shipping method says before you test. Done when its done criteria hold in the preview. **Stop**: show the preview on desktop and at 360px wide, the structure of one confirmed widget payload, and the cart address and metadata saved by a test selection.

5. **Add pickup changes to the customer portal, only if step 2 found a custom one.** Load the `hubbox-portal` skill and follow it, so a subscriber who cannot collect from their first shop can choose another, or switch to their home address, for future renewals. Done when its checks pass in the preview. **Stop**: show both changes on a test subscription.

   Without a custom portal, skip this step and say so: renewals keep going to the first shop, the shop changes it for a customer who asks, and the `hubbox-portal` skill can add this later if a portal is built.

6. **Check the workflows.** The plugin ships three workflows, all switched off on a new install. Say what each does, in one line each:
   - **HubBox Order Sync** sends each pickup order, from a checkout or a renewal, to HubBox once and saves the HubBox order ID and the pickup point on the Subbly orders. A renewal goes to the point saved on its order, its subscription or an earlier order. It alerts instead when the point is missing or does not match the order address.
   - **HubBox Order Cancel** removes the HubBox order when its Subbly orders are all cancelled.
   - **HubBox Missing Order Check** emails a daily digest of pickup orders, checkouts and renewals, from the last 8 days that have no HubBox order ID.

   Run each with its fixtures, which pin every HubBox call, Subbly write and email. Done when each fixture run succeeds and the home-delivery fixture skips at the first switch. If the Workflows page still lists HubBox Renewal Sync from an older version, say that Order Sync has replaced it and it can no longer start.

7. **Send one real sandbox order.** Ask the user's approval first. Then enable HubBox Order Sync in sandbox only, place one pickup test order in the preview, and confirm that HubBox answered 201, that the order now holds `hubbox_order_id`, `hubbox_collect_point_id` and `hubbox_dpd_shop_id`, that its billing address is the customer's own and not the shop, and, if the order started a subscription, that the subscription holds `hubbox_collect_point_id`. If the user approves a test renewal, which charges the test payment method, bring the subscription's next payment date forward and confirm the renewal order reaches HubBox with the same collect point. Cancel that order and confirm HubBox Order Cancel removed it once. Done when each is confirmed or the failure is reported with its run.

8. **Acceptance checks.** Load the `hubbox-checkout` skill's `references/acceptance.md` and report pass or fail for each check, and for the `hubbox-portal` skill's checks if step 5 was done. **Stop**: send the results and wait for the user's approval to go live.

9. **Go live, only after the user approves.**
   1. Ask the user to change the plugin's settings to the production config ID, and to a client ID and secret created in the production console. Then set the environment to `production` in both the `hubbox_settings` record and the project's HubBox settings file, and read both back.
   2. Enable the workflows **before** publishing the checkout, so the first pickup order is not missed.
   3. Confirm pickup is still on in the HubBox settings file and publish the site. If you unpublished the pickup shipping method after testing, publish it again straight after the site.
   4. Read the workflows back and confirm each one in use is enabled and on the current version.
   5. Tell the user the quick switch-off: ask in chat to turn HubBox pickup off, which sets it to `false` in the HubBox settings file, and publish. That hides the pickup method at checkout. The workflows can stay on. The alert email changes in the `hubbox_settings` record, by asking in chat or in the Subbly dashboard.

   Done when the user has the switch-off instructions.

Finish with a short plain-English summary: what changed, which files were added, the alert address in the `hubbox_settings` record, and anything still open.

## Creating the shipping method

1. **Find the United Kingdom's shipping rule.** A country belongs to one rule at most, so the method goes in the rule that already covers it. If no published rule does, stop and ask the user to set up UK shipping in Subbly first: never move a country between rules. Done when you have the rule's ID.
2. **Ask the user to type the name and the price.** Ask for both together, as two empty text inputs: "Shipping method name", which customers see at checkout, and "Price", labelled with the shop's currency and "enter 0 for free". Both values are the user's own: offer no suggested name or price, no example values, no choices and no "recommended" answer. If your question tool can only show a text input beside choices, ask for both in a plain chat message instead and wait for the reply. Ask again only for a value that is missing or a price that is not a number of 0 or more. Done when you have both.
3. **Create it with exactly what the user typed:** a `flat_price` shipping option in that rule, with the price in cents (£2.99 is `299`, free is `0`). Typing the two values is the go-ahead, so do not ask for another confirmation. Read it back and keep its `shippingMethodId`. Done when the name and price match what the user typed, and you have told them both.
4. **Tell the user what else it affects.** If the rule covers other countries, the checkout must offer pickup only for UK addresses. If some products are limited to certain shipping methods, pickup is not offered for them until it is added to them.

The new method starts unpublished. Leave it so until the checkout is built, because any checkout already live would offer it at once, with no map, and send pickup orders to the customer's home. Before you publish it for testing, ask whether the shop has a live checkout taking orders. If it does, say this plainly, publish only with the user's approval, and unpublish it as soon as testing ends.
