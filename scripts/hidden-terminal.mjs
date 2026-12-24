// Questions in the terminal, for scripts that ask for something nobody should see on the screen.
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';

/** Needs a real terminal: check `process.stdin.isTTY` first. `onCancel` answers Ctrl+C and must exit. */
export function hiddenTerminal(onCancel) {
  let hidden = false;
  const output = new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) process.stdout.write(chunk);
      done();
    },
  });
  const terminal = createInterface({
    input: process.stdin,
    output,
    terminal: true,
    historySize: 0,
  });
  terminal.on('SIGINT', onCancel);

  return {
    ask: (label) => terminal.question(label),
    /** Nothing typed shows up, not even its length. */
    async askHidden(label) {
      process.stdout.write(label);
      hidden = true;
      const answer = await terminal.question('');
      hidden = false;
      process.stdout.write('\n');
      return answer;
    },
    close: () => terminal.close(),
  };
}
