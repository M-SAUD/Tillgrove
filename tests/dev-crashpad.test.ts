import { expect, test } from 'vitest';
import { clearStaleCrashpadPipe } from '../scripts/dev-crashpad';

test('only discard a confirmed missing Windows Crashpad pipe for Forge start', () => {
  const pipe = '\\\\.\\pipe\\crashpad_1234_TEST';
  const env = { CHROME_CRASHPAD_PIPE_NAME: pipe, OTHER: 'keep' };
  clearStaleCrashpadPipe(env, 'linux', () => []);
  expect(env.CHROME_CRASHPAD_PIPE_NAME).toBe(pipe);
  clearStaleCrashpadPipe(env, 'win32', () => ['Crashpad_1234_test']);
  expect(env.CHROME_CRASHPAD_PIPE_NAME).toBe(pipe);
  clearStaleCrashpadPipe(env, 'win32', () => { throw Error('access denied'); });
  expect(env.CHROME_CRASHPAD_PIPE_NAME).toBe(pipe);
  clearStaleCrashpadPipe(env, 'win32', () => ['crashpad_5678_OTHER']);
  expect(env).toEqual({ OTHER: 'keep' });
});
