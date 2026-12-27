#!/usr/bin/env node
// Pulls the newest DeepSeek Harness release published by dsh-selfhosted and
// refreshes apps/dsh-custom (version directory, latest alias and README row).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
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

function parseTag(tag) {
  const match = /^v(\d+)\.(\d+)\.(\d+)(?:-(rc)\.(\d+))?$/.exec(tag);
  if (!match) return null;
  const [, major, minor, patch, pre, preNumber] = match;
  return {
    version: `${major}.${minor}.${patch}${pre ? `-${pre}.${preNumber}` : ''}`,
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? { name: pre, number: Number(preNumber) } : null,
  };
}

function compareParsed(a, b) {
  for (const key of ['major', 'minor', 'patch']) {
    if (a[key] !== b[key]) return a[key] - b[key];
  }
  if (a.prerelease && !b.prerelease) return -1;
  if (!a.prerelease && b.prerelease) return 1;
  if (!a.prerelease && !b.prerelease) return 0;
  return a.prerelease.number - b.prerelease.number;
}

async function api(path) {
  const response = await fetch(`https://api.github.com${path}`, { headers });
  if (!response.ok) {
    throw new Error(`GitHub API request failed: ${response.status} ${response.statusText} (${path})`);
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
      if (readFileSync(path, 'utf8').includes('__DSH_VERSION__')) {
        throw new Error(`unrendered placeholder in ${path}`);
      }
    }
  }
}

async function main() {
  const releases = await api(`/repos/${UPSTREAM_REPO}/releases?per_page=50`);
  const candidates = releases
    .filter((release) => !release.draft)
    .map((release) => ({ release, parsed: parseTag(release.tag_name) }))
    .filter(({ parsed, release }) => {
      if (!parsed) return false;
      const names = new Set((release.assets ?? []).map((asset) => asset.name));
      return names.has(`dsh-selfhosted-${parsed.version}.tar.gz`) && names.has('SHA256SUMS');
    })
    .sort((a, b) => compareParsed(b.parsed, a.parsed));

  if (candidates.length === 0) {
    throw new Error(`no published dsh-selfhosted release with assets found in ${UPSTREAM_REPO}`);
  }

  const { release, parsed } = candidates[0];
  const version = parsed.version;
  const archiveName = `dsh-selfhosted-${version}.tar.gz`;
  const work = mkdtempSync(join(tmpdir(), 'appstore-dsh-custom-'));

  try {
    const assets = new Map((release.assets ?? []).map((asset) => [asset.name, asset]));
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

    rmSync(join(ROOT, 'apps', 'dsh-custom'), { recursive: true, force: true });
    cpSync(sourceApp, join(ROOT, 'apps', 'dsh-custom'), { recursive: true });

    const readmePath = join(ROOT, 'README.md');
    const readme = readFileSync(readmePath, 'utf8');
    const marker = /<!-- dsh-custom:begin -->[\s\S]*?<!-- dsh-custom:end -->/;
    if (!marker.test(readme)) {
      throw new Error('README.md is missing the dsh-custom row markers');
    }
    const row = [
      '<!-- dsh-custom:begin -->',
      `| [dsh-custom](apps/dsh-custom) | \`${version}\` | DeepSeek Harness 自托管版：优化登录页与安全会话 |`,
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
