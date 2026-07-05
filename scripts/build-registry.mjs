#!/usr/bin/env node
/**
 * Build shadcn-vue registry items from registry.json → public/r/<name>.json
 *
 * For each item in registry.json:
 *  - Reads each referenced source file
 *  - Rewrites `@/registry/map` → `@/components/ui/map` in the emitted content
 *    (so installed consumers get the correct import path)
 *  - Emits public/r/<name>.json with $schema, name, type, title, description,
 *    dependencies, registryDependencies, css (if present), and files[]
 */

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = path.join(root, "public", "r");

const REGISTRY_ITEM_SCHEMA =
  "https://shadcn-vue.com/schema/registry-item.json";

// Import-path rewrite: source uses @/registry/map, installed consumers need
// @/components/ui/map (both top-level `from "@/registry/map"` and sub-path
// `from "@/registry/map/composables"` etc.)
function rewriteImports(content) {
  return content.replaceAll("@/registry/map", "@/components/ui/map");
}

function main() {
  const registryPath = path.join(root, "registry.json");
  if (!fs.existsSync(registryPath)) {
    console.error("registry.json not found at", registryPath);
    process.exit(1);
  }

  const registry = JSON.parse(fs.readFileSync(registryPath, "utf8"));
  const items = registry.items ?? [];

  fs.mkdirSync(outDir, { recursive: true });

  for (const item of items) {
    const builtFiles = [];

    for (const fileEntry of item.files ?? []) {
      const srcPath = path.join(root, fileEntry.path);
      if (!fs.existsSync(srcPath)) {
        console.error(`  [error] File not found: ${srcPath}`);
        process.exit(1);
      }
      const raw = fs.readFileSync(srcPath, "utf8");
      const content = rewriteImports(raw);

      builtFiles.push({
        path: fileEntry.path,
        content,
        type: fileEntry.type,
        target: fileEntry.target,
      });
    }

    // Build the output object, only including keys that are present / non-empty
    const out = {
      $schema: REGISTRY_ITEM_SCHEMA,
      name: item.name,
      type: item.type,
    };

    if (item.title) out.title = item.title;
    if (item.description) out.description = item.description;
    if (item.dependencies?.length) out.dependencies = item.dependencies;
    if (item.devDependencies?.length)
      out.devDependencies = item.devDependencies;
    if (item.registryDependencies?.length)
      out.registryDependencies = item.registryDependencies;
    if (item.css) out.css = item.css;

    out.files = builtFiles;

    const outPath = path.join(outDir, `${item.name}.json`);
    fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n");
    console.log(`  built  ${item.name}.json  (${builtFiles.length} files)`);
  }

  console.log(`\nRegistry built → ${outDir}`);
}

main();
