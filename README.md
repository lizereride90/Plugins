# Raizel Plugins

Personal plugins for Bunny/Revenge, the Vendetta-style Discord mobile client mods.

## Site

The GitHub Pages homepage lists every plugin built from `plugins/*` and shows its install link.

```text
https://lizereride90.github.io/Plugins
```

## Plugins

### AskAI

Ask Groq AI from the plugin wrench/settings page.

Install URL:

```text
https://lizereride90.github.io/Plugins/AskAI
```

Setup:

1. Open the AskAI wrench/settings page.
2. Paste your Groq API key.
3. Press **Save key**.
4. Type a prompt in the prompt box and press **Ask**.

The `/ask` command only shows instructions. This avoids Discord/Bunny slash option validation and alert popup crashes on clients where those APIs are broken.

### BulkGuildleaver

Select several servers from the plugin settings page and leave them with one confirmed action.

Install URL when this repo is published with GitHub Pages:

```text
https://lizereride90.github.io/Plugins/BulkGuildleaver
```

## Build

```sh
npm install
npm run build
```

The build output is written to `dist/`.
