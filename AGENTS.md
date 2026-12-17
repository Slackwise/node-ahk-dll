# Repository guide

The project is independent and has no affiliation with AutoHotkey, AutoHotkey_H,
or the authors of `AutoHotkey.dll`.

## Project shape

- This is an ES-module Node.js package. The public entry point is `src/index.js`.
- `src/index.js` loads `AutoHotkey.dll` with Koffi and starts the AHK engine
  during import.
- `AHK` contains direct DLL/convenience operations. `ScriptedUtilities` contains
  convenience wrappers implemented through short `ahkExec` calls and must remain
  clearly documented as script-based rather than direct native exports.
- `scripts/postinstall.js` downloads the DLL on Windows. Do not treat a
  successful npm installation on a non-Windows host as proof that the module
  can run there.
- `bin/AutoHotkey.dll` is generated/provided native code and is not committed.

## Changes and validation

- Keep the documented API and package metadata synchronized with exports in
  `src/index.js`.
- Preserve the license declared in `LICENSE`; package metadata must not claim a
  different license.
- Do not silently hide DLL download or native loading failures.
- For documentation or metadata edits, check the package contents with
  `npm pack --dry-run --json`.
- For JavaScript changes, run `node --check` on the changed file. Runtime tests
  require a supported Windows host and a compatible AutoHotkey.dll.
- Use `npm test` for unit tests and `npm run test:runtime` for optional native
  Windows smoke tests. VS Code tasks are in `.vscode/tasks.json`.
