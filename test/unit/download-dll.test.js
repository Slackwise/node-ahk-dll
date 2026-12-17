import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { downloadDll, getBuild } from '../../scripts/download-dll.js';

test('selects pinned builds and rejects unsupported architectures', () => {
  for (const [arch, folder] of [['x64', 'x64w'], ['ia32', 'Win32w']]) {
    const build = getBuild(arch);
    assert.equal(build.url, `https://raw.githubusercontent.com/Slackwise/ahkdll-v2-release/3eb870c10f62fd952c9febaae259699eab4a5cfe/${folder}/AutoHotkey.dll`);
    assert.match(build.sha256, /^[0-9a-f]{64}$/);
  }
  assert.throws(() => getBuild('arm64'), /Unsupported architecture/);
});

test('installs only a completely downloaded DLL with the expected hash', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'node-ahk-dll-test-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const destination = path.join(dir, 'AutoHotkey.dll');
  const body = Buffer.from('test binary');
  const hash = createHash('sha256').update(body).digest('hex');

  await assert.rejects(
    downloadDll('https://example.test/dll', destination, '0'.repeat(64), () => Readable.from([body])),
    /SHA-256 mismatch/
  );
  assert.deepEqual(fs.readdirSync(dir), []);

  await assert.rejects(
    downloadDll('https://example.test/dll', destination, hash, () => {
      const stream = new Readable({ read() { this.destroy(new Error('interrupted')); } });
      return stream;
    }),
    /interrupted/
  );
  assert.deepEqual(fs.readdirSync(dir), []);

  await downloadDll('https://example.test/dll', destination, hash, () => Readable.from([body]));
  assert.deepEqual(fs.readFileSync(destination), body);
  assert.deepEqual(fs.readdirSync(dir), ['AutoHotkey.dll']);
});
