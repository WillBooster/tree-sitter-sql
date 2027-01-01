import { execFileSync } from 'node:child_process';

import { expect, test } from 'vitest';

import packageJson from '../../package.json';

test('locks the same runtime version in package.json and Cargo.lock', () => {
  const crateVersion = execFileSync(`${import.meta.dirname}/../../script/runtime-version`, { encoding: 'utf8' }).trim();
  expect(crateVersion).toBe(packageJson.devDependencies['@willbooster/web-tree-sitter']);
});
