import { testCommand } from './run.js';

// Background checkouts ignore Ctrl-C, so only a caller that kills the whole process group can enable them.
testCommand(
  'fails to parse real-world SQL files only as listed in script/known-failures/',
  ['script/parse-examples', '--check', '--private-process-group'],
  1_800_000
);
