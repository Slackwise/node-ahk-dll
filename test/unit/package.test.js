import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('package metadata declares exports and types', () => {
  const packageJson = JSON.parse(fs.readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  assert.equal(packageJson.name, 'node-ahk-dll');
  assert.equal(packageJson.types, 'src/index.d.ts');
  assert.equal(packageJson.scripts.test, 'node --test test/unit/*.test.js');
  assert.equal(packageJson.bin['node-ahk-dll-tasks'], 'scripts/install-vscode-tasks.js');
});

test('public declarations include AHK and ScriptedUtilities', () => {
  const declaration = fs.readFileSync(new URL('../../src/index.d.ts', import.meta.url), 'utf8');
  assert.match(declaration, /export interface AHK/);
  assert.match(declaration, /export interface ScriptedUtilities/);
  assert.match(declaration, /export const ScriptedUtilities/);
});

test('npm package excludes a local DLL but includes the installer', (t) => {
  const npmCli = process.env.npm_execpath;
  assert.ok(npmCli, 'Run this test through npm test so npm_execpath is available');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'node-ahk-pack-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.copyFileSync(new URL('../../package.json', import.meta.url), path.join(dir, 'package.json'));
  fs.mkdirSync(path.join(dir, 'bin'));
  fs.writeFileSync(path.join(dir, 'bin', 'AutoHotkey.dll'), 'test DLL');
  fs.mkdirSync(path.join(dir, 'scripts'));
  for (const name of ['postinstall.js', 'download-dll.js']) {
    fs.copyFileSync(new URL(`../../scripts/${name}`, import.meta.url), path.join(dir, 'scripts', name));
  }
  const output = execFileSync(process.execPath, [npmCli, 'pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: dir,
    encoding: 'utf8',
  });
  const files = JSON.parse(output)[0].files.map((file) => file.path);
  assert.ok(!files.includes('bin/AutoHotkey.dll'), 'DLL must not be published');
  assert.ok(files.includes('scripts/postinstall.js'));
  assert.ok(files.includes('scripts/download-dll.js'));
});
