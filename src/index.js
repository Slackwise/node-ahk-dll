import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import koffi from 'koffi';
import { createScriptedUtilities } from './scripted-utilities.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function resolveDllPath() {
  if (process.env.AHK_DLL_PATH && fs.existsSync(process.env.AHK_DLL_PATH)) {
    return process.env.AHK_DLL_PATH;
  }

  const bundledPath = path.resolve(__dirname, '../bin/AutoHotkey.dll');
  if (fs.existsSync(bundledPath)) {
    return bundledPath;
  }

  const systemPath = 'C:\\Program Files\\AutoHotkey\\v2\\AutoHotkey.dll';
  if (fs.existsSync(systemPath)) {
    return systemPath;
  }

  throw new Error(
    'AutoHotkey.dll not found. Run "npm run postinstall", place AutoHotkey.dll in bin/, or set AHK_DLL_PATH.'
  );
}

const dllPath = resolveDllPath();
const ahk = koffi.load(dllPath);

// Core engine C exports
const ahktextdll = ahk.func('__cdecl', 'ahktextdll', 'intptr_t', ['str16', 'str16', 'str16']);
const ahkExec = ahk.func('__cdecl', 'ahkExec', 'intptr_t', ['str16']);
const ahkReady = ahk.func('__cdecl', 'ahkReady', 'int', []);
const ahkTerminate = ahk.func('__cdecl', 'ahkTerminate', 'int', ['int']);
const ahkFunction = ahk.func('__cdecl', 'ahkFunction', 'str16', [
  'str16', 'str16', 'str16', 'str16', 'str16', 'str16'
]);
const ahkPostFunction = ahk.func('__cdecl', 'ahkPostFunction', 'int', [
  'str16', 'str16', 'str16', 'str16', 'str16', 'str16'
]);
const ahkGetVar = ahk.func('__cdecl', 'ahkgetvar', 'str16', ['str16', 'uint']);

// Pre-compiled RPC shim parsed once at startup
const bootstrap = `
  #Persistent
  #NoTrayIcon
  SetTitleMatchMode 2

  global _dispatchPtr := 0

  _SetCallback(ptr) {
    global _dispatchPtr := Integer(ptr)
  }

  _Fire(key) {
    global _dispatchPtr
    if (_dispatchPtr != 0)
      DllCall(_dispatchPtr, "WStr", key)
  }

  _Send(keys) => Send(keys)
  _SendInput(keys) => SendInput(keys)
  _Click(x, y, btn) => Click(Integer(x), Integer(y), btn)
  _MouseMove(x, y, speed) => MouseMove(Integer(x), Integer(y), Integer(speed))
  _WinActivate(title) => WinActivate(title)
  _WinWaitActive(title, timeout) => String(WinWaitActive(title, , Number(timeout)))
  _WinClose(title) => WinClose(title)
  _WinMove(title, x, y, w, h) => WinMove(Integer(x), Integer(y), Integer(w), Integer(h), title)
  _WinExist(title) => String(WinExist(title))
  _PixelGetColor(x, y) => String(PixelGetColor(Integer(x), Integer(y)))
  _Beep(freq, dur) => SoundBeep(Integer(freq), Integer(dur))
  _RegisterHotkey(combo) => Hotkey(combo, (*) => _Fire(combo))
  _SetScriptResult(value) {
    global _scriptResult
    _scriptResult := value
  }

  _ClearScriptResult() {
    global _scriptResult
    _scriptResult := ""
  }
`;

ahktextdll(bootstrap, '', '');

// Wait for engine thread initialization
while (!ahkReady()) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10);
}

// Bidirectional callback bridge for global hotkeys
const hotkeyMap = new Map();
const CallbackType = koffi.proto('__stdcall', 'void', ['str16']);
const nativeCallback = koffi.register((key) => {
  const handler = hotkeyMap.get(key);
  if (handler) handler();
}, koffi.pointer(CallbackType));

const setCallbackPtr = ahk.func('__cdecl', 'ahkFunction', 'intptr_t', ['str16', 'intptr_t']);
setCallbackPtr('_SetCallback', nativeCallback);

export const AHK = {
  /**
   * Bind an exported DLL function using Koffi C type names.
   * @template TResult
   * @template {unknown[]} TArguments
   * @param {string} name Exported DLL function name.
   * @param {string} returnType Koffi C return type.
   * @param {readonly string[]} argumentTypes Koffi C argument types.
   * @returns {(...args: TArguments) => TResult} Native callable.
   */
  bind(name, returnType, argumentTypes) {
    return ahk.func('__cdecl', name, returnType, argumentTypes);
  },

  /**
   * Execute an AutoHotkey script through ahkExec.
   * @param {string} code AutoHotkey script text.
   * @returns {number | bigint} Native ahkExec result.
   */
  exec(code) {
    return ahkExec(code);
  },

  /**
   * Call a pre-compiled or registered AutoHotkey function synchronously.
   * @param {string} fnName AutoHotkey function name.
   * @param {unknown} [p1=''] First argument.
   * @param {unknown} [p2=''] Second argument.
   * @param {unknown} [p3=''] Third argument.
   * @param {unknown} [p4=''] Fourth argument.
   * @param {unknown} [p5=''] Fifth argument.
   * @returns {string | null} DLL function result.
   */
  call(fnName, p1 = '', p2 = '', p3 = '', p4 = '', p5 = '') {
    return ahkFunction(fnName, String(p1), String(p2), String(p3), String(p4), String(p5));
  },

  /**
   * Post a call to a pre-compiled or registered AutoHotkey function.
   * @param {string} fnName AutoHotkey function name.
   * @param {unknown} [p1=''] First argument.
   * @param {unknown} [p2=''] Second argument.
   * @param {unknown} [p3=''] Third argument.
   * @param {unknown} [p4=''] Fourth argument.
   * @param {unknown} [p5=''] Fifth argument.
   * @returns {number | bigint} Native ahkPostFunction result.
   */
  post(fnName, p1 = '', p2 = '', p3 = '', p4 = '', p5 = '') {
    return ahkPostFunction(fnName, String(p1), String(p2), String(p3), String(p4), String(p5));
  },

  /**
   * Send keystrokes using AutoHotkey Send.
   * @param {string} keys Keystroke sequence.
   * @returns {void}
   */
  send(keys) {
    ahkFunction('_Send', String(keys), '', '', '', '');
  },

  /**
   * Send keystrokes using AutoHotkey SendInput.
   * @param {string} keys Keystroke sequence.
   * @returns {void}
   */
  sendInput(keys) {
    ahkFunction('_SendInput', String(keys), '', '', '', '');
  },

  /**
   * Click at screen coordinates.
   * @param {number} x Horizontal screen coordinate.
   * @param {number} y Vertical screen coordinate.
   * @param {string} [btn='Left'] Mouse button or Click options.
   * @returns {void}
   */
  click(x, y, btn = 'Left') {
    ahkFunction('_Click', String(x), String(y), btn, '', '');
  },

  /**
   * Move the mouse pointer.
   * @param {number} x Horizontal screen coordinate.
   * @param {number} y Vertical screen coordinate.
   * @param {number} [speed=0] Movement speed.
   * @returns {void}
   */
  mouseMove(x, y, speed = 0) {
    ahkFunction('_MouseMove', String(x), String(y), String(speed), '', '');
  },

  /**
   * Activate a matching window.
   * @param {string} title Window title or title criteria.
   * @returns {void}
   */
  winActivate(title) {
    ahkFunction('_WinActivate', title, '', '', '', '');
  },

  /**
   * Wait for a matching window to become active.
   * @param {string} title Window title or title criteria.
   * @param {number} [timeout=3] Timeout in seconds.
   * @returns {boolean} Whether the window became active.
   */
  winWaitActive(title, timeout = 3) {
    return ahkFunction('_WinWaitActive', title, String(timeout), '', '', '') !== '0';
  },

  /**
   * Close a matching window.
   * @param {string} title Window title or title criteria.
   * @returns {void}
   */
  winClose(title) {
    ahkFunction('_WinClose', title, '', '', '', '');
  },

  /**
   * Move and resize a matching window.
   * @param {string} title Window title or title criteria.
   * @param {number} x X coordinate.
   * @param {number} y Y coordinate.
   * @param {number} width Window width.
   * @param {number} height Window height.
   * @returns {void}
   */
  winMove(title, x, y, width, height) {
    ahkFunction('_WinMove', title, String(x), String(y), String(width), String(height));
  },

  /**
   * Check whether a matching window exists.
   * @param {string} title Window title or title criteria.
   * @returns {boolean} Whether the window exists.
   */
  winExist(title) {
    const hwnd = ahkFunction('_WinExist', title, '', '', '', '');
    return hwnd !== '0' && hwnd !== '';
  },

  /**
   * Get the color of a screen pixel.
   * @param {number} x Horizontal screen coordinate.
   * @param {number} y Vertical screen coordinate.
   * @returns {number} Numeric RGB color.
   */
  pixelGetColor(x, y) {
    return Number(ahkFunction('_PixelGetColor', String(x), String(y), '', '', ''));
  },

  /**
   * Play an audible beep.
   * @param {number} [freq=750] Frequency in hertz.
   * @param {number} [duration=150] Duration in milliseconds.
   * @returns {void}
   */
  beep(freq = 750, duration = 150) {
    ahkFunction('_Beep', String(freq), String(duration), '', '', '');
  },

  /**
   * Register a global hotkey callback.
   * @param {string} combo AutoHotkey hotkey combination.
   * @param {() => void} callback Function invoked when the hotkey is pressed.
   * @returns {void}
   */
  hotkey(combo, callback) {
    hotkeyMap.set(combo, callback);
    ahkFunction('_RegisterHotkey', combo, '', '', '', '');
  },

  /**
   * Terminate the embedded AutoHotkey engine.
   * @param {number} [timeout=1000] Timeout in milliseconds.
   * @returns {number | bigint} Native ahkTerminate result.
   */
  terminate(timeout = 1000) {
    return ahkTerminate(timeout);
  }
};

/**
 * Convenience namespace for operations implemented by short AutoHotkey scripts.
 * These methods are script wrappers, not direct DLL exports.
 */
export const ScriptedUtilities = createScriptedUtilities({
  exec: (script) => ahkExec(script),
  clearScriptResult: () => ahkFunction('_ClearScriptResult', '', '', '', '', ''),
  getVar: (name, getVar) => ahkGetVar(name, getVar),
});
