import { mkdir, readFile, readdir, writeFile } from "fs/promises";
import { createHash } from "crypto";
import { extname } from "path";
import { rollup } from "rollup";
import commonjs from "@rollup/plugin-commonjs";
import nodeResolve from "@rollup/plugin-node-resolve";
import esbuild from "rollup-plugin-esbuild";
import swc from "@swc/core";

const extensions = [".js", ".jsx", ".mjs", ".ts", ".tsx", ".cts", ".mts"];

const plugins = [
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

for (const plugin of await readdir("./plugins")) {
  const manifestPath = `./plugins/${plugin}/manifest.json`;
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const outDir = `./dist/${plugin}`;
  const outFile = `${outDir}/index.js`;

  await mkdir(outDir, { recursive: true });

  const bundle = await rollup({
    input: `./plugins/${plugin}/${manifest.main}`,
    onwarn: () => {},
    plugins,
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
  console.log(`Built ${manifest.name}`);
}
