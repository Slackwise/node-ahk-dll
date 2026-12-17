import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { downloadDll, getBuild } from './download-dll.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const binDir = path.resolve(__dirname, '../bin');
const dllPath = path.join(binDir, 'AutoHotkey.dll');

if (process.platform !== 'win32') {
  console.log('[node-ahk-dll] Skipping AutoHotkey.dll download: non-Windows OS detected.');
  process.exit(0);
}

if (fs.existsSync(dllPath)) {
  console.log('[node-ahk-dll] AutoHotkey.dll already present.');
  process.exit(0);
}

fs.mkdirSync(binDir, { recursive: true });

const build = getBuild(process.arch);
const dllUrl = process.env.AHK_DLL_URL || build.url;

console.log(`[node-ahk-dll] Downloading AutoHotkey.dll (${build.folder}) from ${dllUrl}...`);

downloadDll(dllUrl, dllPath, build.sha256)
  .then(() => {
    console.log('[node-ahk-dll] AutoHotkey.dll downloaded successfully.');
  })
  .catch((err) => {
    console.error('[node-ahk-dll] Failed to download AutoHotkey.dll:', err.message);
    console.error('[node-ahk-dll] You can manually place AutoHotkey.dll in bin/ or set AHK_DLL_PATH.');
    process.exitCode = 1;
  });
