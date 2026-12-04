# phil-subbly

A Subbly plugin marketplace. `marketplace.json` lists each plugin, and each plugin lives in `plugins/<slug>/`.

1. Load the `plugin-creator` skill before you change anything under `plugins/` or `marketplace.json`. Run `pnpm skill` if it is not installed. Done when the skill is loaded.
2. Create each plugin and each piece of content with `pnpm plugins`, so the paths and manifest keys match what the builder reads. `pnpm plugins help` lists the commands. Done when the files exist.
3. Replace every TODO the CLI wrote with the real text. Done when `pnpm lint` shows no `content/todo` warning.
4. Run `pnpm lint` before each commit. Done at 0 errors.
5. To release, run `pnpm plugins release` and merge to `main`. A merge without the version bump releases nothing.

Rules that hold on every task:

- Write plugin files with `pnpm plugins` or by editing the file itself. Write no helper scripts to generate or patch them.
- Keep released names. A renamed plugin slug drops every installation, and a renamed connector drops every user's credentials. Change `displayName` instead.
- Build workflows from the nodes the builder has. Find them with `pnpm plugins nodes search <words>` and read each contract with `pnpm plugins nodes show <type>`. Never guess a node type or an input.
- Keep secrets out of the repo. A key or token is a `secret` config field the user fills at install.
