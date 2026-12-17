import { createHash } from 'node:crypto';
import fs from 'node:fs';
import https from 'node:https';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';

const revision = '3eb870c10f62fd952c9febaae259699eab4a5cfe';
const builds = {
  ia32: {
    folder: 'Win32w',
    sha256: '54225a9055378ac689f7bf0f8697430cb977722885334046a3e24faf6b212f0d',
  },
  x64: {
    folder: 'x64w',
    sha256: '56f130c7f4bbb3c052bafd62e09d4affba90aeec2cc5861a2786871038f05ff0',
  },
};

export function getBuild(arch) {
  const build = Object.hasOwn(builds, arch) && builds[arch];
  if (!build) throw new Error(`Unsupported architecture: ${arch}`);
  return {
    ...build,
    url: `https://raw.githubusercontent.com/Slackwise/ahkdll-v2-release/${revision}/${build.folder}/AutoHotkey.dll`,
  };
}

function request(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    https.get(url, (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400 && response.headers.location) {
        response.resume();
        if (redirects >= 5) {
          reject(new Error('Too many DLL download redirects'));
          return;
        }
        resolve(request(new URL(response.headers.location, url), redirects + 1));
      } else if (response.statusCode !== 200) {
        response.resume();
        reject(new Error(`HTTP ${response.statusCode} when downloading ${url}`));
      } else {
        resolve(response);
      }
    }).on('error', reject);
  });
}

export async function downloadDll(url, destination, expectedHash, getResponse = request) {
  const tempDir = fs.mkdtempSync(path.join(path.dirname(destination), '.dll-download-'));
  const tempFile = path.join(tempDir, 'AutoHotkey.dll');
  try {
    const response = await getResponse(url);
    await pipeline(response, fs.createWriteStream(tempFile, { flags: 'wx' }));
    const hash = createHash('sha256');
    await pipeline(fs.createReadStream(tempFile), hash);
    const actualHash = hash.digest('hex');
    if (actualHash !== expectedHash) {
      throw new Error(`DLL SHA-256 mismatch: expected ${expectedHash}, got ${actualHash}`);
    }
    fs.renameSync(tempFile, destination);
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
}
