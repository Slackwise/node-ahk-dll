# node-ahk-dll

> [!NOTE]
> This project is independent and is not affiliated with, endorsed by, or
> sponsored by AutoHotkey or the authors of AutoHotkey_H and
> `AutoHotkey.dll`. AutoHotkey and AutoHotkey_H names and trademarks belong to
> their respective owners.

`node-ahk-dll` is an ES module for calling AutoHotkey_H v2's `AutoHotkey.dll`
from Node.js. It uses [Koffi](https://koffi.dev/) for native FFI and provides
both direct DLL calls and convenience methods for common AutoHotkey actions.

The package is intended for Windows. On Windows, its install script downloads
the DLL for the current process architecture from the
[Slackwise fork of AutoHotkey_H's release repository](https://github.com/Slackwise/ahkdll-v2-release) at commit
`3eb870c10f62fd952c9febaae259699eab4a5cfe`. Downloads are checked against
the following pinned SHA-256 values before installation:

| Architecture | SHA-256 |
| --- | --- |
| x86 | `54225a9055378ac689f7bf0f8697430cb977722885334046a3e24faf6b212f0d` |
| x64 | `56f130c7f4bbb3c052bafd62e09d4affba90aeec2cc5861a2786871038f05ff0` |

**Runtime compatibility warning:** the pinned x64 DLL does not export
`ahktextdll` or `ahkTerminate`, which the current entry point requires.
Importing the package with this DLL fails; the pinned download is not yet a
verified working runtime. Use a compatible DLL supplied through
`AHK_DLL_PATH` until the wrapper or DLL build is corrected.

## Requirements

- Windows x64 or 32-bit x86. ARM64 is not currently supported.
- Node.js 18 or newer.
- The appropriate AutoHotkey_H v2 `AutoHotkey.dll`.

The install script skips the download on non-Windows systems, but the native
module cannot be loaded there. Importing the package loads the DLL and starts
the AutoHotkey engine immediately.

## Installation

```sh
npm install node-ahk-dll
```

The npm package does not bundle `AutoHotkey.dll`. On Windows, the `postinstall`
script downloads it into the package's `bin/` directory if it is not already
present. If the download fails, installation fails rather than reporting a
usable installation.
To provide your own DLL, install without lifecycle scripts and set the
environment variable before starting Node:

```sh
npm install node-ahk-dll --ignore-scripts
```

```powershell
$env:AHK_DLL_PATH = 'C:\path\to\AutoHotkey.dll'
node .\your-script.js
```

At runtime, DLL lookup checks these locations in order:

1. `AHK_DLL_PATH`, if it names an existing file.
2. The package's `bin/AutoHotkey.dll`.
3. `C:\Program Files\AutoHotkey\v2\AutoHotkey.dll`.

The postinstall download URL can be overridden with `AHK_DLL_URL`; the
download must still match the pinned hash for the current architecture.
Existing files in `bin/`, DLLs supplied through `AHK_DLL_PATH`, and the system
fallback are not checksum-verified by the package. A DLL is native executable
code; only use one from a source you trust.

## Quick start

```js
import { AHK } from 'node-ahk-dll';

AHK.sendInput('Hello from AutoHotkey');
AHK.click(500, 300);

if (AHK.winExist('Untitled - Notepad')) {
  AHK.winActivate('Untitled - Notepad');
  AHK.send('^s');
}

AHK.terminate();
```

Importing the module initializes a persistent AutoHotkey engine, so run this
in a Windows process with permission to interact with the desktop. Call
`AHK.terminate()` when finished. Desktop automation can affect the active
user session; test scripts carefully.

## API

| Method | Behavior |
| --- | --- |
| `AHK.bind(name, returnType, argumentTypes)` | Bind any exported DLL function with its Koffi C return type and argument types; returns the native callable. |
| `AHK.exec(code)` | Execute raw AutoHotkey code using the DLL's `ahkExec`; returns its native result. |
| `AHK.call(name, p1?, p2?, p3?, p4?, p5?)` | Call a DLL-exposed AutoHotkey function by name; arguments are converted to strings and the function result is returned. |
| `AHK.post(name, p1?, p2?, p3?, p4?, p5?)` | Post a call to a DLL-exposed function; returns the native status. |
| `AHK.send(keys)` | Send keys using AutoHotkey `Send`. |
| `AHK.sendInput(keys)` | Send keys using AutoHotkey `SendInput`. |
| `AHK.click(x, y, button = 'Left')` | Click at screen coordinates; button is passed to AutoHotkey `Click`. |
| `AHK.mouseMove(x, y, speed = 0)` | Move the mouse to screen coordinates. |
| `AHK.winActivate(title)` | Activate a matching window. |
| `AHK.winWaitActive(title, timeout = 3)` | Wait for a matching window to become active; returns a boolean. Timeout is in seconds. |
| `AHK.winClose(title)` | Close a matching window. |
| `AHK.winMove(title, x, y, width, height)` | Move and resize a matching window. |
| `AHK.winExist(title)` | Return whether a matching window exists. |
| `AHK.pixelGetColor(x, y)` | Read the pixel color at screen coordinates; returns a number parsed from AutoHotkey's color result. |
| `AHK.beep(freq = 750, duration = 150)` | Play a beep; frequency and duration are in hertz and milliseconds. |
| `AHK.hotkey(combo, callback)` | Register a global hotkey and invoke the JavaScript callback when pressed. |
| `AHK.terminate(timeout = 1000)` | Request engine shutdown; returns the DLL's native result. |

Window titles use AutoHotkey's title matching behavior. The convenience methods
mostly return `undefined`; only methods documented above as returning a value
provide a JavaScript result.

TypeScript declaration files and source JSDoc are included in the package.
TypeScript consumers can import `AHK` normally:

```ts
import { AHK, type NativeCallable } from 'node-ahk-dll';

const pause = AHK.bind<number, [string]>('ahkPause', 'int', ['str16']);
pause('');
```

### Binding other DLL exports

`AHK.bind()` is the low-level escape hatch for DLL exports that do not have a
dedicated convenience method. It uses Koffi's C type names and the DLL's
`__cdecl` calling convention:

```js
const pause = AHK.bind('ahkPause', 'int', ['str16']);
const isPaused = pause('');

const reload = AHK.bind('ahkReload', 'int', ['int']);
reload(1000);
```

The function signature, pointer types, argument lifetimes, and return-value
interpretation must match the specific DLL build. Incorrect native signatures
can crash the Node.js process. This API makes the DLL's exported functions
available without maintaining a version-specific JavaScript wrapper for each
one; it does not make every export safe or portable across DLL builds.

### AHK language convenience wrappers

For common operations implemented by AutoHotkey rather than exported DLL
functions, import the optional `ScriptedUtilities` namespace:

```js
import { ScriptedUtilities } from 'node-ahk-dll';

ScriptedUtilities.clipboard.set('Copied by Node.js');
const text = ScriptedUtilities.clipboard.get();

ScriptedUtilities.file.append('C:\\temp\\node-ahk.log', 'done\n');
ScriptedUtilities.process.run('notepad.exe');
ScriptedUtilities.registry.write(
  'HKCU\\Software\\Example',
  'Enabled',
  '1',
  'REG_SZ'
);
```

`ScriptedUtilities` is a compatibility convenience layer. Every operation is executed
through a short AutoHotkey script and is therefore distinct from a direct DLL
export call such as `AHK.bind()`. The namespace includes:

- Clipboard text operations
- File read, write, append, move, copy, delete, and existence checks
- Process launch and wait operations
- Registry read, write, and delete operations
- Message and input dialogs
- Window listing, text, position, and always-on-top operations
- Control send and click operations
- Pixel search, image search, and mouse position operations
- Text replacement and search
- Sleep and environment variable operations
- COM object member calls
- Downloads

Use `AHK.exec()` for the full AutoHotkey language when an operation is not
covered by `ScriptedUtilities`.

## Testing

Run all unit tests:

```sh
npm test
```

Run only unit tests or native Windows smoke tests:

```sh
npm run test:unit
AHK_DLL_PATH=C:\path\to\AutoHotkey.dll npm run test:runtime
```

On Windows, set `AHK_DLL_PATH` to a compatible DLL before native runtime tests.
Runtime tests remain skipped on unsupported hosts or when the DLL path is not
set.

### VS Code tasks

This repository includes VS Code tasks for unit tests, native runtime tests, and
syntax/package checks. Users installing the npm package can add the same tasks
to their VS Code workspace:

```sh
npx node-ahk-dll-tasks
```

The command creates `.vscode/tasks.json`, or merges the tasks into an existing
file without replacing unrelated tasks. The installed task templates run tests
from `node_modules/node-ahk-dll`.

## Limitations

- This package currently targets Windows x64 and 32-bit x86 only.
- The engine starts when the module is imported; this package does not expose
  configuration for startup arguments or a custom AutoHotkey script.
- The automatic DLL download is pinned and checksum-verified. A manually
  supplied DLL is not verified by the package.
- Koffi 3 uses BigInt values for pointers. Callers using `AHK.bind()` must
  account for this when passing native pointers.
- AutoHotkey.dll is a separate third-party component. Its licensing and
  redistribution terms are not changed by this package's license.

## License

This package's repository license is
[CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/), not MIT. It
does not grant commercial-use rights. The AutoHotkey DLL and Koffi are separate
third-party components with their own terms; review those terms before
redistribution or commercial use.
