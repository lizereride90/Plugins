# Raizel Plugins

Personal plugins for Bunny/Revenge, the Vendetta-style Discord mobile client mods.

## Site

The GitHub Pages homepage lists every plugin built from `plugins/*` and shows its install link.

```text
https://lizereride90.github.io/Plugins
```

## Plugins

### AskAI

Ask Groq AI from Discord with a local `/ask` command.

Install URL:

```text
https://lizereride90.github.io/Plugins/AskAI
```

Setup:

1. Install AskAI.
2. Open the plugin wrench/settings page.
3. Paste your Groq API key and save it.

Commands:

```text
/ask setup
/ask prompt question: your question here
/ask status
/ask clear
```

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
