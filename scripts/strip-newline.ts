/**
 * Script to remove trailing newlines from JSON and YAML files
 * Run after prettier: bun run format && bun scripts/strip-newline.ts
 */

import { readdir, readFile, writeFile, stat } from "fs/promises";
import { join, extname } from "path";

const EXTENSIONS = [".json", ".yml", ".yaml"];
const DIRS_TO_SCAN = ["src"];

async function* walkDir(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      yield* walkDir(fullPath);
    } else if (EXTENSIONS.includes(extname(entry.name).toLowerCase())) {
      yield fullPath;
    }
  }
}

async function stripTrailingNewline(filePath: string): Promise<boolean> {
  const content = await readFile(filePath, "utf-8");
  const trimmed = content.replace(/\n+$/, "");
  
  if (content !== trimmed) {
    await writeFile(filePath, trimmed, "utf-8");
    return true;
  }
  return false;
}

async function main() {
  let count = 0;
  
  for (const dir of DIRS_TO_SCAN) {
    try {
      await stat(dir);
      for await (const file of walkDir(dir)) {
        const modified = await stripTrailingNewline(file);
        if (modified) {
          console.log(`Stripped: ${file}`);
          count++;
        }
      }
    } catch {
      // Directory doesn't exist, skip
    }
  }
  
  // Also process root-level config files
  const rootFiles = ["tsconfig.json", "package.json", ".prettierrc"];
  for (const file of rootFiles) {
    try {
      const modified = await stripTrailingNewline(file);
      if (modified) {
        console.log(`Stripped: ${file}`);
        count++;
      }
    } catch {
      // File doesn't exist
    }
  }
  
  console.log(`\nDone! Modified ${count} files.`);
}

main();
