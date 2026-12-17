import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const binDir = path.resolve(__dirname, '../bin');
const dllPath = path.join(binDir, 'AutoHotkey.dll');

if (process.platform !== 'win32') {
  console.log('[ahk-dll-js] Skipping AutoHotkey.dll download: non-Windows OS detected.');
  process.exit(0);
}

if (fs.existsSync(dllPath)) {
  console.log('[ahk-dll-js] AutoHotkey.dll already present.');
  process.exit(0);
}

fs.mkdirSync(binDir, { recursive: true });

const archFolder = process.arch === 'ia32' ? 'Win32w' : 'x64w';
const DLL_URL = process.env.AHK_DLL_URL || `https://raw.githubusercontent.com/HotKeyIt/v2/master/${archFolder}/AutoHotkey.dll`;

console.log(`[ahk-dll-js] Downloading AutoHotkey.dll (${archFolder}) from ${DLL_URL}...`);

function download(url, dest) {
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return resolve(download(res.headers.location, dest));
      }
      if (res.statusCode !== 200) {
        return reject(new Error(`HTTP ${res.statusCode} when downloading ${url}`));
      }
      const file = fs.createWriteStream(dest);
      res.pipe(file);
      file.on('finish', () => {
        file.close(() => resolve());
      });
      file.on('error', (err) => {
        fs.unlink(dest, () => {});
        reject(err);
      });
    });
    req.on('error', reject);
  });
}

download(DLL_URL, dllPath)
  .then(() => {
    console.log('[ahk-dll-js] AutoHotkey.dll downloaded successfully.');
  })
  .catch((err) => {
    console.error('[ahk-dll-js] Failed to download AutoHotkey.dll:', err.message);
    console.error('[ahk-dll-js] You can manually place AutoHotkey.dll in bin/ or set AHK_DLL_PATH.');
    process.exit(0);
  });
