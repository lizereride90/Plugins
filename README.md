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

1. Open the AskAI wrench/settings page.
2. Paste your Groq API key.
3. Press **Save key**.

Command:

```text
/ask
```

`/ask` opens a prompt box. This avoids Discord/Bunny slash option validation entirely.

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
