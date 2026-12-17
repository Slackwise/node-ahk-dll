import assert from 'node:assert/strict';
import test from 'node:test';

const supported = process.platform === 'win32' && Boolean(process.env.AHK_DLL_PATH);

test('native AHK package loads and exposes core APIs', {
  skip: supported ? false : 'Requires Windows and AHK_DLL_PATH',
}, async () => {
  const { AHK, ScriptedUtilities } = await import('../../src/index.js');
  assert.equal(typeof AHK.exec, 'function');
  assert.equal(typeof AHK.bind, 'function');
  assert.equal(typeof ScriptedUtilities.clipboard.get, 'function');
});
