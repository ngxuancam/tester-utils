#!/usr/bin/env bun

import { parseArgs } from 'util';

interface PackageJson {
  version: string;
  [key: string]: unknown;
}

// Parse command line arguments
const { values } = parseArgs({
  args: Bun.argv.slice(2),
  options: {
    up: {
      type: 'boolean',
      short: 'u',
      default: false,
    },
    major: {
      type: 'boolean',
      default: false,
    },
    minor: {
      type: 'boolean',
      default: false,
    },
  },
  strict: true,
});

// Read package.json
const packageJsonPath = './package.json';
const packageJson: PackageJson = await Bun.file(packageJsonPath).json();

// Parse version
function parseVersion(version: string): [number, number, number] {
  const parts = version.split('.').map(Number);
  return [parts[0] || 0, parts[1] || 0, parts[2] || 0];
}

// Increment version based on flags
function incrementVersion(
  version: string,
  type: 'major' | 'minor' | 'patch'
): string {
  const [major, minor, patch] = parseVersion(version);

  switch (type) {
    case 'major':
      return `${major + 1}.0.0`;
    case 'minor':
      return `${major}.${minor + 1}.0`;
    case 'patch':
      return `${major}.${minor}.${patch + 1}`;
  }
}

let currentVersion = packageJson.version;
let versionBumped = false;

// Bump version if requested
if (values.up || values.major || values.minor) {
  const bumpType = values.major ? 'major' : values.minor ? 'minor' : 'patch';
  const newVersion = incrementVersion(currentVersion, bumpType);

  console.log(`📦 Version bump: ${currentVersion} → ${newVersion} (${bumpType})`);

  currentVersion = newVersion;
  versionBumped = true;
}

const buildTime = new Date().toISOString();

console.log(`\n🔨 Building version ${currentVersion}...`);
console.log(`📅 Build time: ${buildTime}\n`);

// Update package.json if version was bumped
if (versionBumped) {
  const updatedPackageJson = {
    ...packageJson,
    version: currentVersion,
  };

  await Bun.write(
    packageJsonPath,
    JSON.stringify(updatedPackageJson, null, 2) + '\n'
  );
  console.log(`✅ Updated package.json version to ${currentVersion}`);
}

// Build frontend with Vite
console.log('\n🎨 Building frontend with Vite...');
const isWindows = process.platform === 'win32';
const viteCmd = isWindows ? 'npx.cmd' : 'npx';
const viteResult = Bun.spawnSync([viteCmd, 'vite', 'build'], {
  stdout: 'inherit',
  stderr: 'inherit',
  env: {
    ...process.env,
    VITE_BUILD_VERSION: currentVersion,
    VITE_BUILD_TIME: buildTime,
  },
});

if (viteResult.exitCode !== 0) {
  console.error('❌ Vite build failed');
  process.exit(1);
}

// Copy PWA files to dist
console.log('\n📋 Copying PWA files...');
const pwaFiles = ['public/sw.js', 'public/manifest.json'];

for (const file of pwaFiles) {
  const destFile = file.replace('public/', 'dist/');
  await Bun.write(destFile, Bun.file(file));
  console.log(`  ✓ ${file} → ${destFile}`);
}

console.log(`\n✅ Build complete!`);
console.log(`   Version: ${currentVersion}`);
console.log(`   Output: ./dist`);
