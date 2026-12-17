import assert from 'node:assert/strict';
import test from 'node:test';

import {
  ahkString,
  createScriptedUtilities,
} from '../../src/scripted-utilities.js';

function createHarness() {
  const executed = [];
  const reads = [];
  const variables = new Map();

  return {
    executed,
    reads,
    variables,
    utilities: createScriptedUtilities({
      exec(script) {
        executed.push(script);
      },
      clearScriptResult() {
        reads.push({ action: 'clear' });
      },
      getVar(name, getVar) {
        reads.push({ action: 'get', name, getVar });
        return variables.get(name) ?? '';
      },
    }),
  };
}

test('ahkString escapes AHK string literals', () => {
  assert.equal(ahkString('A "quoted" `value\nline'), '"A ""quoted"" ``value`nline"');
});

test('clipboard get, set, and all', () => {
  const h = createHarness();
  h.variables.set('A_Clipboard', 'copy');
  h.variables.set('_scriptResult', 'binary');
  assert.equal(h.utilities.clipboard.get(), 'copy');
  h.utilities.clipboard.set('hello');
  assert.equal(h.utilities.clipboard.all(), 'binary');
  assert.match(h.executed[0], /A_Clipboard := "hello"/);
});

test('file methods build script calls', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', 'contents');
  assert.equal(h.utilities.file.read('C:\\notes.txt'), 'contents');
  h.utilities.file.write('C:\\out.txt', 'hello');
  h.utilities.file.append('C:\\out.txt', 'world');
  h.utilities.file.move('a.txt', 'b.txt', true);
  h.utilities.file.copy('a.txt', 'c.txt', false);
  h.utilities.file.delete('a.txt');
  h.variables.set('_scriptResult', '1');
  assert.equal(h.utilities.file.exists('a.txt'), true);
  assert.equal(h.executed.some((script) => script.includes('FileAppend')), true);
  assert.equal(h.executed.some((script) => script.includes('FileMove')), true);
  assert.equal(h.executed.some((script) => script.includes('FileCopy')), true);
});

test('process methods build script calls', () => {
  const h = createHarness();
  h.utilities.process.run('notepad.exe', 'file.txt', 'C:\\temp');
  h.utilities.process.runWait('cmd.exe', '/c echo ok');
  h.utilities.process.close('notepad.exe');
  h.utilities.process.wait('notepad.exe', '5');
  assert.equal(h.executed.length, 4);
  assert.match(h.executed[0], /Run\(/);
  assert.match(h.executed[1], /RunWait\(/);
  assert.match(h.executed[2], /ProcessClose/);
  assert.match(h.executed[3], /ProcessWait/);
});

test('registry read, write, and delete', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', 'Enabled');
  assert.equal(h.utilities.registry.read('HKCU\\Software\\Example'), 'Enabled');
  h.utilities.registry.write('HKCU\\Software\\Example', 'State', '1', 'REG_SZ');
  h.utilities.registry.delete('HKCU\\Software\\Example', 'State');
  assert.equal(h.executed.some((script) => script.includes('RegWrite')), true);
  assert.equal(h.executed.some((script) => script.includes('RegDelete')), true);
});

test('dialog utilities read script results', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', 'Yes');
  assert.equal(h.utilities.dialog.msgBox('Continue?', 'Test'), 'Yes');
  h.variables.set('_scriptResult', 'answer');
  assert.equal(h.utilities.dialog.inputBox('Name', 'Test'), 'answer');
});

test('window utilities read and execute scripts', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', '10\n20');
  assert.equal(h.utilities.window.getList(), '10\n20');
  h.variables.set('_scriptResult', 'window text');
  assert.equal(h.utilities.window.getText('Untitled'), 'window text');
  h.variables.set('_scriptResult', '1,2,300,400');
  assert.equal(h.utilities.window.getPos('Untitled'), '1,2,300,400');
  h.utilities.window.setAlwaysOnTop('Untitled', true);
  assert.match(h.executed.at(-1), /WinSetAlwaysOnTop/);
});

test('control send and click build scripts', () => {
  const h = createHarness();
  h.utilities.control.send('Edit1', '^a', 'Untitled');
  h.utilities.control.click('Button1', 'Untitled', 'Left');
  assert.match(h.executed[0], /ControlSend/);
  assert.match(h.executed[1], /ControlClick/);
});

test('screen utilities parse results', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', '100,200');
  assert.deepEqual(h.utilities.screen.pixelSearch(0, 0, 500, 500, 'FF0000'), [100, 200]);
  h.variables.set('_scriptResult', '300,400');
  assert.deepEqual(h.utilities.screen.imageSearch('C:\\a.png'), [300, 400]);
  h.variables.set('_scriptResult', '10,20');
  assert.deepEqual(h.utilities.screen.mouseGetPos(), [10, 20]);
  h.variables.set('_scriptResult', '');
  assert.equal(h.utilities.screen.pixelSearch(0, 0, 500, 500, 'FFFFFF'), null);
});

test('text and system utilities', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', 'a-b');
  assert.equal(h.utilities.text.replace('a b', ' ', '-'), 'a-b');
  h.variables.set('_scriptResult', '4');
  assert.equal(h.utilities.text.find('abcabc', 'b'), 4);
  h.utilities.system.sleep(25);
  h.variables.set('_scriptResult', 'value');
  assert.equal(h.utilities.system.envGet('EXAMPLE'), 'value');
  h.utilities.system.envSet('EXAMPLE', 'value');
  assert.match(h.executed.at(-1), /EnvSet/);
});

test('COM and download utilities build scripts', () => {
  const h = createHarness();
  h.variables.set('_scriptResult', 'done');
  assert.equal(h.utilities.com.call('Shell.Application', 'NameSpace', ['C:\\']), 'done');
  h.utilities.download('https://example.com/a.txt', 'C:\\a.txt');
  assert.match(h.executed.at(-1), /Download/);
});
