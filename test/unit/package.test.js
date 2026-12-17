import assert from 'node:assert/strict';
import fs from 'node:fs';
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
