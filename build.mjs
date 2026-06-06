import { mkdir, readFile, readdir, writeFile } from "fs/promises";
import { createHash } from "crypto";
import { extname } from "path";
import { rollup } from "rollup";
import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import esbuild from "rollup-plugin-esbuild";
import swc from "@swc/core";

const extensions = [".js", ".jsx", ".mjs", ".ts", ".tsx", ".cts", ".mts"];

const rollupPlugins = [
  nodeResolve(),
  commonjs(),
  {
    name: "swc",
    async transform(code, id) {
      const ext = extname(id);
      if (!extensions.includes(ext)) return null;

      const isTs = ext.includes("ts");
      const result = await swc.transform(code, {
        filename: id,
        jsc: {
          externalHelpers: true,
          parser: {
            syntax: isTs ? "typescript" : "ecmascript",
            tsx: isTs ? ext.endsWith("x") : undefined,
            jsx: !isTs ? ext.endsWith("x") : undefined,
          },
          transform: {
            react: {
              runtime: "classic",
            },
          },
        },
        env: {
          targets: "defaults",
          include: ["transform-classes", "transform-arrow-functions"],
        },
      });

      return result.code;
    },
  },
  esbuild({ minify: true }),
];

await mkdir("./dist", { recursive: true });

const builtPlugins = [];

for (const plugin of await readdir("./plugins")) {
  const manifestPath = `./plugins/${plugin}/manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const outDir = `./dist/${plugin}`;
  const outFile = `${outDir}/index.js`;

  await mkdir(outDir, { recursive: true });

  const bundle = await rollup({
    input: `./plugins/${plugin}/${manifest.main}`,
    onwarn: () => {},
    plugins: rollupPlugins,
  });

  await bundle.write({
    file: outFile,
    format: "iife",
    compact: true,
    exports: "named",
    globals(id) {
      if (id.startsWith("@vendetta")) return id.substring(1).replace(/\//g, ".");
      if (id === "react") return "vendetta.metro.common.React";
      return null;
    },
  });

  await bundle.close();

  const builtCode = await readFile(outFile);
  const builtManifest = {
    ...manifest,
    main: "index.js",
    hash: createHash("sha256").update(builtCode).digest("hex"),
  };

  await writeFile(`${outDir}/manifest.json`, JSON.stringify(builtManifest));
  builtPlugins.push({
    slug: plugin,
    name: manifest.name,
    description: manifest.description,
    authors: manifest.authors ?? [],
  });
  console.log(`Built ${manifest.name}`);
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function makePluginCard(plugin) {
  const author = plugin.authors[0]?.name ? `by ${plugin.authors[0].name}` : "Bunny / Revenge plugin";
  const installUrl = `https://lizereride90.github.io/Plugins/${plugin.slug}`;

  return `
    <article class="plugin-card">
      <div class="plugin-copy">
        <p class="eyebrow">${escapeHtml(author)}</p>
        <h2>${escapeHtml(plugin.name)}</h2>
        <p>${escapeHtml(plugin.description)}</p>
      </div>
      <div class="install-box">
        <label for="url-${escapeHtml(plugin.slug)}">Install link</label>
        <div class="install-row">
          <input id="url-${escapeHtml(plugin.slug)}" readonly value="${escapeHtml(installUrl)}" />
          <button type="button" data-copy="${escapeHtml(installUrl)}">Copy</button>
        </div>
        <a href="${escapeHtml(installUrl)}">Open plugin manifest</a>
      </div>
    </article>`;
}

const page = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Raizel Plugins</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #101114;
        --panel: #1a1c20;
        --panel-strong: #22252b;
        --text: #f3f4f6;
        --muted: #a9adb7;
        --line: #343741;
        --accent: #56a6ff;
      }

      * { box-sizing: border-box; }

      body {
        margin: 0;
        background: var(--bg);
        color: var(--text);
        font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      }

      main {
        width: min(960px, calc(100% - 32px));
        margin: 0 auto;
        padding: 48px 0;
      }

      header {
        border-bottom: 1px solid var(--line);
        margin-bottom: 24px;
        padding-bottom: 24px;
      }

      h1 {
        font-size: clamp(32px, 8vw, 56px);
        letter-spacing: 0;
        line-height: 1;
        margin: 0 0 14px;
      }

      header p {
        color: var(--muted);
        font-size: 17px;
        line-height: 1.6;
        margin: 0;
        max-width: 680px;
      }

      .plugin-list {
        display: grid;
        gap: 14px;
      }

      .plugin-card {
        align-items: stretch;
        background: var(--panel);
        border: 1px solid var(--line);
        border-radius: 8px;
        display: grid;
        gap: 18px;
        grid-template-columns: minmax(0, 1fr) minmax(280px, 420px);
        padding: 18px;
      }

      .eyebrow {
        color: var(--accent);
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.08em;
        margin: 0 0 8px;
        text-transform: uppercase;
      }

      h2 {
        font-size: 24px;
        letter-spacing: 0;
        margin: 0 0 8px;
      }

      .plugin-copy p:last-child {
        color: var(--muted);
        line-height: 1.5;
        margin: 0;
      }

      .install-box {
        background: var(--panel-strong);
        border: 1px solid var(--line);
        border-radius: 8px;
        padding: 12px;
      }

      label {
        color: var(--muted);
        display: block;
        font-size: 12px;
        font-weight: 700;
        margin-bottom: 8px;
        text-transform: uppercase;
      }

      .install-row {
        display: flex;
        gap: 8px;
      }

      input {
        background: #111318;
        border: 1px solid var(--line);
        border-radius: 6px;
        color: var(--text);
        flex: 1;
        font: inherit;
        min-width: 0;
        padding: 10px;
      }

      button, a {
        border-radius: 6px;
        font-size: 14px;
        font-weight: 700;
      }

      button {
        background: var(--accent);
        border: 0;
        color: #07101c;
        cursor: pointer;
        padding: 0 14px;
      }

      a {
        color: var(--accent);
        display: inline-block;
        margin-top: 10px;
        text-decoration: none;
      }

      a:hover { color: #8bc1ff; }

      @media (max-width: 760px) {
        main { padding: 32px 0; }
        .plugin-card { grid-template-columns: 1fr; }
        .install-row { flex-direction: column; }
        button { min-height: 40px; }
      }
    </style>
  </head>
  <body>
    <main>
      <header>
        <h1>Raizel Plugins</h1>
        <p>Plugins for Bunny and Revenge. Open a plugin below, copy its install link, then paste it into your client plugin installer.</p>
      </header>
      <section class="plugin-list" aria-label="Plugins">
        ${builtPlugins.map(makePluginCard).join("\n")}
      </section>
    </main>
    <script>
      for (const button of document.querySelectorAll("[data-copy]")) {
        button.addEventListener("click", async () => {
          const url = button.getAttribute("data-copy");
          await navigator.clipboard.writeText(url);
          const oldText = button.textContent;
          button.textContent = "Copied";
          setTimeout(() => {
            button.textContent = oldText;
          }, 1200);
        });
      }
    </script>
  </body>
</html>`;

await writeFile("./dist/index.html", page);
console.log("Built site");
