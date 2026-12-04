// Brings the release gate into the editor. The rules live in
// @subbly/plugins-cli, so ESLint and `subbly-plugins lint` always agree.

import json from '@eslint/json'
import markdown from '@eslint/markdown'
import subbly from '@subbly/plugins-cli/eslint'

const gate = {
  'subbly/errors': 'error',
  'subbly/warnings': 'warn',
}

export default [
  {
    ignores: ['node_modules/**', '**/node_modules/**'],
  },
  {
    // marketplace.json and every plugin.json / mcp.json / workflow.json.
    files: ['marketplace.json', 'plugins/**/*.json'],
    language: 'json/json',
    plugins: { json, subbly },
    rules: {
      ...gate,
      'json/no-duplicate-keys': 'error',
      'json/no-empty-keys': 'error',
    },
  },
  {
    // SKILL.md, AGENT.md and instructions.md.
    files: ['plugins/**/*.md'],
    language: 'markdown/gfm',
    languageOptions: { frontmatter: 'yaml' },
    plugins: { markdown, subbly },
    rules: gate,
  },
]
