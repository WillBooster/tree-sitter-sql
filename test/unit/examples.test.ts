import { testCommand } from './run.js';

testCommand(
  'fails to parse real-world SQL files only as listed in script/known-failures/',
  ['script/parse-examples', '--check', '--private-process-group'],
  1_800_000
);
