# phil-subbly

A [Subbly](https://www.subbly.co) plugin marketplace. A plugin extends Subbly Builder, the AI agent inside a shop's project. `marketplace.json` lists each plugin, and each plugin lives in `plugins/<slug>/`.

What a plugin can hold, with a working example of each: [subbly-plugin-examples](https://github.com/subbly/subbly-plugin-examples).

## Start

```bash
pnpm install                  # also turns on the pre-commit lint hook
pnpm skill                    # install the plugin-creator skill for your coding agent
pnpm plugins new acme-notes   # a plugin with one skill
pnpm plugins add skill acme-notes summarize
```

`pnpm plugins help` lists every content type and option. Put your company in front of a generic slug: a slug is claimed once for the whole platform, and it is permanent once released.

Each placeholder the CLI writes says TODO. Replace them all with real text.

## Check

```bash
pnpm lint          # 0 errors is the release gate
pnpm lint:strict   # warnings fail too, and so does each TODO that is left
```

The pre-commit hook and the CI job in `.github/workflows/lint.yml` run the same check. One error in one plugin stops the release of every plugin.

## Release

```bash
pnpm plugins release   # patch; or minor, major, or an exact X.Y.Z
```

Commit the bump and merge to `main`. The version bump is the only release trigger, and it releases every plugin in the repo. Keep `main` append-only: released commits are pinned by sha.
