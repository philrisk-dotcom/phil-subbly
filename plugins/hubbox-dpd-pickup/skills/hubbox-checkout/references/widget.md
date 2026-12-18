# The HubBox map widget

The map, its search and the selected point stay between the browser and HubBox's own iframe, through their SDK. Send none of it through the project's server or a workflow.

## One instance

Create one widget instance per checkout and reuse it:

```js
const manager = new SingleWidgetManager({
  deferRender: true,
  iframeUrl: env === 'production'
    ? SingleWidgetManager.iframeUrls.PRODUCTION
    : SingleWidgetManager.iframeUrls.SANDBOX,
  iframeParams: { configId, locale: 'en-GB', searchQuery: postcode }
})
```

- `env` is the environment from the project's HubBox settings file and `configId` is `NEXT_PUBLIC_PLUGIN_HUBBOX_DPD_PICKUP__CONFIG_ID`.
- `searchQuery` is the postcode the customer already entered, or empty.
- Put `manager.iframeElem` inside `<hubbox-modal>` and toggle its `open` property.
- For a later search, emit `manager.topics.emit.MAP_SEARCH_QUERY` with the new postcode.
- If the iframe is removed and added again, call `manager.resetMessageManager()` before adding it back. Unsubscribe from every event on unmount.

## Events

Subscribe with `manager.events.subscribe(topic, callback)`. The data is in `payload.message`.

| Topic | What the checkout does |
|---|---|
| `COLLECT_POINT_CONFIRMED` | Verify, save, read back, then confirm, as Confirming a point in [cart-address.md](cart-address.md) says |
| `COLLECT_POINT_SELECTED` | A pin was clicked. At most preview the shop; never save it |
| `COLLECT_POINT_UNSELECTED` | Keep any saved point. This also fires when the customer moves the map or goes back |
| `SEARCH_FAILED` | Leave the modal open so they can search again |
| `BOOT_FAILED` | Close the modal, say pickup is unavailable right now, and offer home delivery |

HubBox's SDK guide also names `WIDGET_READY`, but their Manager.js reference does not list it. Subscribe only if the constant exists, and never depend on it.

## Two IDs

| ID | Example | Used for |
|---|---|---|
| DPD shop ID | `GB24944` | Delivery routing, in the shipping address |
| HubBox collect point ID | `6d3b56dd-6f5b-4ea4-8797-547cd945284f` | The HubBox Orders API, sent by the order sync workflow |

HubBox's docs disagree on which one the widget returns as `id`, so resolve them like this:

- **DPD shop ID:** `meta.dpdMeta.shipToShopID`, otherwise `id` when it matches `/^GB\d+$/`.
- **HubBox collect point ID:** `hubboxCollectPointId`, otherwise whichever of `slug` or `id` is a valid UUID.

In sandbox, log one full confirmed payload, show the user its structure, then remove the log. If either ID is missing, or the point is not a DPD point in GB, save nothing and ask the customer to choose another point.
