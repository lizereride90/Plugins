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

```text
/ask setup
```

That opens a key input box. You can also save the key from the plugin wrench/settings page.

Commands:

```text
/ask setup
/ask prompt
/ask status
/ask clear
```

`/ask prompt` opens a prompt box, so Discord does not validate or reject your question text.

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
