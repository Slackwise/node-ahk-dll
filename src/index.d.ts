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
