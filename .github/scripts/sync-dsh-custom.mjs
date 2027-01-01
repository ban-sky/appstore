#!/usr/bin/env node
// Pulls the DeepSeek Harness release selected by dsh-selfhosted's main VERSION
// and refreshes apps/dsh-custom (version directory, latest alias and README row).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const UPSTREAM_REPO = process.env.UPSTREAM_REPO || 'ban-sky/dsh-selfhosted';
const TOKEN = process.env.GH_TOKEN || process.env.GITHUB_TOKEN || '';

const headers = {
  accept: 'application/vnd.github+json',
  'user-agent': 'appstore-sync-dsh-custom',
};
if (TOKEN) headers.authorization = `Bearer ${TOKEN}`;

function parseVersion(value) {
  const version = String(value).trim().replace(/^v/, '');
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`invalid project version in VERSION: ${JSON.stringify(value)}`);
  }
  return version;
}

async function api(path, accept = 'application/vnd.github+json') {
  const response = await fetch(`https://api.github.com${path}`, {
    headers: { ...headers, accept },
  });
  if (!response.ok) {
    throw new Error(`GitHub API request failed: ${response.status} ${response.statusText} (${path})`);
  }
  return response;
}

async function rawText(path) {
  const response = await api(path, 'application/vnd.github.raw+json');
  return response.text();
}

async function findRelease(version) {
  const response = await fetch(
    `https://api.github.com/repos/${UPSTREAM_REPO}/releases/tags/v${version}`,
    { headers },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`GitHub API request failed: ${response.status} ${response.statusText} (release v${version})`);
  }
  return response.json();
}

async function download(url, destination) {
  const response = await fetch(url, {
    headers: { ...headers, accept: 'application/octet-stream' },
    redirect: 'follow',
  });
  if (!response.ok) {
    throw new Error(`download failed: ${response.status} ${response.statusText} (${url})`);
  }
  writeFileSync(destination, Buffer.from(await response.arrayBuffer()));
}

function verifyChecksum(file, sumsFile, fileName) {
  const expected = readFileSync(sumsFile, 'utf8')
    .split(/\r?\n/)
    .map((line) => /^([0-9a-f]{64})\s+\*?(.+)$/i.exec(line.trim()))
    .filter(Boolean)
    .find((match) => match[2] === fileName)?.[1];
  if (!expected) throw new Error(`SHA256SUMS has no entry for ${fileName}`);
  const actual = createHash('sha256').update(readFileSync(file)).digest('hex');
  if (actual !== expected.toLowerCase()) {
    throw new Error(`checksum mismatch for ${fileName}: expected ${expected}, got ${actual}`);
  }
}

function assertCleanTree(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      assertCleanTree(path);
      continue;
    }
    if (/\.(md|yml|yaml|txt)$/.test(entry.name)) {
      if (/__DSH_VERSION__|__PROJECT_VERSION__|__DSH_IMAGE_TAG__/.test(readFileSync(path, 'utf8'))) {
        throw new Error(`unrendered placeholder in ${path}`);
      }
    }
  }
}

async function main() {
  const version = parseVersion(
    await rawText(`/repos/${UPSTREAM_REPO}/contents/VERSION`),
  );
  const release = await findRelease(version);
  if (!release || release.draft) {
    console.log(`skip: release v${version} is not published yet`);
    return;
  }

  const archiveName = `dsh-selfhosted-${version}.tar.gz`;
  const assets = new Map((release.assets ?? []).map((asset) => [asset.name, asset]));
  if (!assets.has(archiveName) || !assets.has('SHA256SUMS')) {
    console.log(`skip: release v${version} assets are not ready`);
    return;
  }

  const work = mkdtempSync(join(tmpdir(), 'appstore-dsh-custom-'));

  try {
    const archive = join(work, archiveName);
    const sums = join(work, 'SHA256SUMS');
    await download(assets.get(archiveName).browser_download_url, archive);
    await download(assets.get('SHA256SUMS').browser_download_url, sums);
    verifyChecksum(archive, sums, archiveName);

    execFileSync('tar', ['-xzf', archive, '-C', work], { stdio: 'inherit' });
    const sourceApp = join(work, `dsh-selfhosted-${version}`, '1panel', 'dsh-custom');
    for (const relative of [
      'data.yml',
      'logo.png',
      'README.md',
      'README_en.md',
      `${version}/data.yml`,
      `${version}/docker-compose.yml`,
      'latest/data.yml',
      'latest/docker-compose.yml',
    ]) {
      if (!existsSync(join(sourceApp, relative))) {
        throw new Error(`release archive is missing 1panel/dsh-custom/${relative}`);
      }
    }
    assertCleanTree(sourceApp);

    const versionCompose = readFileSync(join(sourceApp, version, 'docker-compose.yml'), 'utf8');
    if (!versionCompose.includes(`ghcr.io/ban-sky/dsh-selfhosted:${version}`)) {
      throw new Error('version docker-compose.yml does not reference the expected image tag');
    }
    const latestCompose = readFileSync(join(sourceApp, 'latest', 'docker-compose.yml'), 'utf8');
    if (!latestCompose.includes('ghcr.io/ban-sky/dsh-selfhosted:latest')) {
      throw new Error('latest docker-compose.yml does not reference the latest image tag');
    }

    // Merge the new release into apps/dsh-custom instead of replacing the
    // directory, so already-built version directories stay available for
    // installing or rolling back to older versions.
    const targetApp = join(ROOT, 'apps', 'dsh-custom');
    mkdirSync(targetApp, { recursive: true });
    // Keep the cached official logo; do not overwrite it with release assets.
    for (const name of ['data.yml', 'README.md', 'README_en.md']) {
      cpSync(join(sourceApp, name), join(targetApp, name));
    }
    rmSync(join(targetApp, 'latest'), { recursive: true, force: true });
    cpSync(join(sourceApp, 'latest'), join(targetApp, 'latest'), { recursive: true });
    rmSync(join(targetApp, version), { recursive: true, force: true });
    cpSync(join(sourceApp, version), join(targetApp, version), { recursive: true });

    const readmePath = join(ROOT, 'README.md');
    const readme = readFileSync(readmePath, 'utf8');
    const marker = /<!-- dsh-custom:begin -->[\s\S]*?<!-- dsh-custom:end -->/;
    if (!marker.test(readme)) {
      throw new Error('README.md is missing the dsh-custom row markers');
    }
    const row = [
      '<!-- dsh-custom:begin -->',
      `| [dsh-custom](apps/dsh-custom) | \`${version}\` | DeepSeek Harness（DSH）自托管版：优化登录页与安全会话 |`,
      '<!-- dsh-custom:end -->',
    ].join('\n');
    writeFileSync(readmePath, readme.replace(marker, row));

    console.log(`synced apps/dsh-custom to v${version}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(`sync-dsh-custom: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
