import { readdirSync } from 'node:fs';

// An editor terminal can outlive its parent crash handler. Never connect to
// the pipe to test it, since that would consume a handler connection.
export function clearStaleCrashpadPipe(
  env: NodeJS.ProcessEnv,
  platform: NodeJS.Platform,
  list = () => readdirSync('//./pipe/'),
) {
  const pipe = env.CHROME_CRASHPAD_PIPE_NAME;
  if (platform !== 'win32' || !pipe) return;
  const name = /^\\\\\.\\pipe\\(crashpad_[\w-]+)$/i.exec(pipe)?.[1];
  if (!name) return;
  try {
    if (!list().some(entry => entry.toLowerCase() === name.toLowerCase())) {
      delete env.CHROME_CRASHPAD_PIPE_NAME;
    }
  } catch {
    // Preserve the inherited setting when Windows cannot enumerate pipes.
  }
}
