export type NativeInteger = number | bigint;

export type NativeCallable<
  TResult = unknown,
  TArguments extends unknown[] = unknown[]
> = (...args: TArguments) => TResult;

export interface AHK {
  bind<TResult = unknown, TArguments extends unknown[] = unknown[]>(
    name: string,
    returnType: string,
    argumentTypes: readonly string[]
  ): NativeCallable<TResult, TArguments>;

  exec(code: string): NativeInteger;

  call(
    name: string,
    p1?: unknown,
    p2?: unknown,
    p3?: unknown,
    p4?: unknown,
    p5?: unknown
  ): string | null;

  post(
    name: string,
    p1?: unknown,
    p2?: unknown,
    p3?: unknown,
    p4?: unknown,
    p5?: unknown
  ): NativeInteger;

  send(keys: string): void;
  sendInput(keys: string): void;
  click(x: number, y: number, btn?: string): void;
  mouseMove(x: number, y: number, speed?: number): void;

  winActivate(title: string): void;
  winWaitActive(title: string, timeout?: number): boolean;
  winClose(title: string): void;
  winMove(title: string, x: number, y: number, width: number, height: number): void;
  winExist(title: string): boolean;

  pixelGetColor(x: number, y: number): number;
  beep(freq?: number, duration?: number): void;
  hotkey(combo: string, callback: () => void): void;
  terminate(timeout?: number): NativeInteger;
}

export const AHK: AHK;

export interface ScriptedUtilities {
  clipboard: {
    get(): string;
    set(text: string): void;
    all(): string;
  };
  file: {
    read(fileName: string, encoding?: string): string;
    write(fileName: string, text: string, encoding?: string): void;
    append(fileName: string, text: string, encoding?: string): void;
    move(source: string, destination: string, overwrite?: boolean): void;
    copy(source: string, destination: string, overwrite?: boolean): void;
    delete(fileName: string): void;
    exists(fileName: string): boolean;
  };
  process: {
    run(target: string, args?: string, workingDir?: string): void;
    runWait(target: string, args?: string, workingDir?: string, options?: string): void;
    close(criteria: string): void;
    wait(criteria: string, timeout?: string): void;
  };
  registry: {
    read(keyName: string, valueName?: string): string;
    write(keyName: string, valueName: string, value: unknown, valueType?: string): void;
    delete(keyName: string, valueName?: string): void;
  };
  dialog: {
    msgBox(text?: string, title?: string, options?: string): string;
    inputBox(prompt?: string, title?: string, options?: string, defaultText?: string): string;
  };
  window: {
    getList(titleCriteria?: string): string;
    getText(titleCriteria?: string): string;
    getPos(titleCriteria?: string): string;
    setAlwaysOnTop(titleCriteria: string, enabled?: boolean): void;
  };
  control: {
    send(control: string, keys: string, titleCriteria?: string): void;
    click(control: string, titleCriteria?: string, options?: string): void;
  };
  screen: {
    pixelSearch(x1: number, y1: number, x2: number, y2: number, color: string): [number, number] | null;
    imageSearch(imageFile: string, x1?: number, y1?: number, x2?: number | "*", y2?: number | "*"): [number, number] | null;
    mouseGetPos(): [number, number];
  };
  text: {
    replace(text: string, search: string, replacement: string): string;
    find(text: string, search: string, startingPosition?: number): number;
  };
  system: {
    sleep(milliseconds: number): void;
    envGet(name: string): string;
    envSet(name: string, value: string): void;
  };
  com: {
    call(progId: string, member: string, args?: unknown[]): string;
  };
  download(url: string, destination: string): void;
}

export const ScriptedUtilities: ScriptedUtilities;
