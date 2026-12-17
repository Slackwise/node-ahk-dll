export function ahkString(value) {
  return `"${String(value)
    .replace(/`/g, '``')
    .replace(/"/g, '""')
    .replace(/\r/g, '`r')
    .replace(/\n/g, '`n')
    .replace(/\t/g, '`t')}"`;
}

export function ahkArguments(values) {
  return values.map(ahkString).join(', ');
}

export function createScriptedUtilities({ exec, clearScriptResult, getVar }) {
  function execAndRead(script) {
    clearScriptResult();
    exec(script);
    return getVar('_scriptResult', 0) ?? '';
  }

  return {
    clipboard: {
      get() {
        return String(getVar('A_Clipboard', 0) ?? '');
      },
      set(text) {
        exec(`A_Clipboard := ${ahkString(text)}`);
      },
      all() {
        return execAndRead('_SetScriptResult(ClipboardAll())');
      },
    },
    file: {
      read(fileName, encoding = 'UTF-8') {
        return execAndRead(`_SetScriptResult(FileRead(${ahkString(fileName)}, ${ahkString(encoding)}))`);
      },
      write(fileName, text, encoding = 'UTF-8') {
        exec(`FileDelete(${ahkString(fileName)})
FileAppend(${ahkString(text)}, ${ahkString(fileName)}, ${ahkString(encoding)})`);
      },
      append(fileName, text, encoding = 'UTF-8') {
        exec(`FileAppend(${ahkString(text)}, ${ahkString(fileName)}, ${ahkString(encoding)})`);
      },
      move(source, destination, overwrite = false) {
        exec(`FileMove(${ahkString(source)}, ${ahkString(destination)}, ${overwrite ? '1' : '0'})`);
      },
      copy(source, destination, overwrite = false) {
        exec(`FileCopy(${ahkString(source)}, ${ahkString(destination)}, ${overwrite ? '1' : '0'})`);
      },
      delete(fileName) {
        exec(`FileDelete(${ahkString(fileName)})`);
      },
      exists(fileName) {
        return execAndRead(`_SetScriptResult(FileExist(${ahkString(fileName)}) != "")`) === '1';
      },
    },
    process: {
      run(target, args = '', workingDir = '') {
        const command = [target, args].filter(Boolean).join(' ');
        exec(`Run(${ahkArguments([command, workingDir])})`);
      },
      runWait(target, args = '', workingDir = '', options = '') {
        const command = [target, args].filter(Boolean).join(' ');
        exec(`RunWait(${ahkArguments([command, workingDir, options])})`);
      },
      close(criteria) {
        exec(`ProcessClose(${ahkString(criteria)})`);
      },
      wait(criteria, timeout = '') {
        exec(`ProcessWait(${ahkString(criteria)}, ${ahkString(timeout)})`);
      },
    },
    registry: {
      read(keyName, valueName = '') {
        return execAndRead(`_SetScriptResult(RegRead(${ahkString(keyName)}, ${ahkString(valueName)}))`);
      },
      write(keyName, valueName, value, valueType = 'REG_SZ') {
        exec(`RegWrite(${ahkString(value)}, ${ahkString(valueType)}, ${ahkString(keyName)}, ${ahkString(valueName)})`);
      },
      delete(keyName, valueName = '') {
        exec(`RegDelete(${ahkString(keyName)}, ${ahkString(valueName)})`);
      },
    },
    dialog: {
      msgBox(text = '', title = '', options = '') {
        return execAndRead(`_SetScriptResult(MsgBox(${ahkArguments([text, title, options])}))`);
      },
      inputBox(prompt = '', title = '', options = '', defaultText = '') {
        return execAndRead(`_SetScriptResult(InputBox(${ahkArguments([prompt, title, options, defaultText])}).Value)`);
      },
    },
    window: {
      getList(titleCriteria = '') {
        return execAndRead(`result := WinGetList(${ahkString(titleCriteria)}).Join("\n")\n_SetScriptResult(result)`);
      },
      getText(titleCriteria = '') {
        return execAndRead(`_SetScriptResult(WinGetText(${ahkString(titleCriteria)}))`);
      },
      getPos(titleCriteria = '') {
        return execAndRead(`pos := WinGetPos(${ahkString(titleCriteria)})
_SetScriptResult(pos.X "," pos.Y "," pos.W "," pos.H)`);
      },
      setAlwaysOnTop(titleCriteria, enabled = true) {
        exec(`WinSetAlwaysOnTop(${enabled ? '1' : '0'}, ${ahkString(titleCriteria)})`);
      },
    },
    control: {
      send(control, keys, titleCriteria = '') {
        exec(`ControlSend(${ahkString(keys)}, ${ahkString(control)}, ${ahkString(titleCriteria)})`);
      },
      click(control, titleCriteria = '', options = '') {
        exec(`ControlClick(${ahkString(control)}, ${ahkString(titleCriteria)}, , , ${ahkString(options)})`);
      },
    },
    screen: {
      pixelSearch(x1, y1, x2, y2, color) {
        const result = execAndRead(`found := PixelSearch(&x, &y, ${x1}, ${y1}, ${x2}, ${y2}, ${ahkString(color)})
_SetScriptResult(found ? x "," y : "")`);
        return result ? result.split(',').map(Number) : null;
      },
      imageSearch(imageFile, x1 = 0, y1 = 0, x2 = '*', y2 = '*') {
        const result = execAndRead(`found := ImageSearch(&foundX, &foundY, ${x1}, ${y1}, ${x2}, ${y2}, ${ahkString(imageFile)})
_SetScriptResult(found ? foundX "," foundY : "")`);
        return result ? result.split(',').map(Number) : null;
      },
      mouseGetPos() {
        const result = execAndRead(`MouseGetPos(&x, &y)\n_SetScriptResult(x "," y)`);
        return result ? result.split(',').map(Number) : [0, 0];
      },
    },
    text: {
      replace(text, search, replacement) {
        return execAndRead(`_SetScriptResult(StrReplace(${ahkArguments([text, search, replacement])}))`);
      },
      find(text, search, startingPosition = 1) {
        return Number(execAndRead(`_SetScriptResult(InStr(${ahkArguments([text, search])}, false, ${startingPosition}))`) || 0);
      },
    },
    system: {
      sleep(milliseconds) {
        exec(`Sleep(${Number(milliseconds)})`);
      },
      envGet(name) {
        return execAndRead(`_SetScriptResult(EnvGet(${ahkString(name)}))`);
      },
      envSet(name, value) {
        exec(`EnvSet(${ahkString(name)}, ${ahkString(value)})`);
      },
    },
    com: {
      call(progId, member, args = []) {
        const argumentList = args.map(ahkString).join(', ');
        const callArguments = argumentList ? `(${argumentList})` : '';
        return execAndRead(`comObject := ComObject(${ahkString(progId)})
memberName := ${ahkString(member)}
_SetScriptResult(comObject.%memberName%${callArguments})`);
      },
    },
    download(url, destination) {
      exec(`Download(${ahkArguments([url, destination])})`);
    },
  };
}
