import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import koffi from 'koffi';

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
  // Bind any exported function using its Koffi return and argument types.
  bind(name, returnType, argumentTypes) {
    return ahk.func('__cdecl', name, returnType, argumentTypes);
  },

  // Raw execution fallback
  exec(code) {
    return ahkExec(code);
  },

  // Direct call to any pre-compiled AHK function
  call(fnName, p1 = '', p2 = '', p3 = '', p4 = '', p5 = '') {
    return ahkFunction(fnName, String(p1), String(p2), String(p3), String(p4), String(p5));
  },

  post(fnName, p1 = '', p2 = '', p3 = '', p4 = '', p5 = '') {
    return ahkPostFunction(fnName, String(p1), String(p2), String(p3), String(p4), String(p5));
  },

  // Input Simulation
  send(keys) {
    ahkFunction('_Send', String(keys), '', '', '', '');
  },

  sendInput(keys) {
    ahkFunction('_SendInput', String(keys), '', '', '', '');
  },

  click(x, y, btn = 'Left') {
    ahkFunction('_Click', String(x), String(y), btn, '', '');
  },

  mouseMove(x, y, speed = 0) {
    ahkFunction('_MouseMove', String(x), String(y), String(speed), '', '');
  },

  // Window Management
  winActivate(title) {
    ahkFunction('_WinActivate', title, '', '', '', '');
  },

  winWaitActive(title, timeout = 3) {
    return ahkFunction('_WinWaitActive', title, String(timeout), '', '', '') !== '0';
  },

  winClose(title) {
    ahkFunction('_WinClose', title, '', '', '', '');
  },

  winMove(title, x, y, width, height) {
    ahkFunction('_WinMove', title, String(x), String(y), String(width), String(height));
  },

  winExist(title) {
    const hwnd = ahkFunction('_WinExist', title, '', '', '', '');
    return hwnd !== '0' && hwnd !== '';
  },

  // Screen Inspection
  pixelGetColor(x, y) {
    return Number(ahkFunction('_PixelGetColor', String(x), String(y), '', '', ''));
  },

  // Audio Feedback
  beep(freq = 750, duration = 150) {
    ahkFunction('_Beep', String(freq), String(duration), '', '', '');
  },

  // Global Hotkeys
  hotkey(combo, callback) {
    hotkeyMap.set(combo, callback);
    ahkFunction('_RegisterHotkey', combo, '', '', '', '');
  },

  // Clean shutdown
  terminate(timeout = 1000) {
    return ahkTerminate(timeout);
  }
};
