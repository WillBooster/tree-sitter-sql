import fs from 'node:fs';
import path from 'node:path';

import { Language, Parser, type Tree, type TreeCursor } from '@willbooster/web-tree-sitter';
import { describe, expect, test } from 'vitest';

const Root = path.join(import.meta.dirname, '../..');

type ReadVolumeCase = [name: string, buildSource: (lines: number) => string, forbiddenNodeType?: string];
type CpuTimeCase = [name: string, buildSource: (count: number) => string, smallCount: number, largeCount: number];

interface DialectChecks {
  errorLine: string;
  readVolumeCases: ReadVolumeCase[];
  cpuTimeCases?: CpuTimeCase[];
}

const DialectSuites: Record<string, DialectChecks> = {
  mysql: {
    errorLine: 'SELECT a FROM WHERE b;\n',
    readVolumeCases: [
      [
        'unclosed backslash-escaped string',
        (lines) => `SELECT 'a\n${"SELECT \\'b;\n".repeat(lines)}`,
        'string_literal',
      ],
      ['unclosed versioned comment', (lines) => 'SELECT /*!50700 (a\n'.repeat(lines), 'comment'],
    ],
    cpuTimeCases: [
      [
        'unclosed parenthesis in each WHERE clause',
        (count) => 'SELECT a FROM t WHERE (a\n'.repeat(count),
        2000,
        20_000,
      ],
      [
        'unfinished CREATE TABLE with block comments',
        (count) => `CREATE TABLE t (${'a /*x*/\n'.repeat(count)}`,
        500,
        5000,
      ],
    ],
  },
  oracle: {
    errorLine: 'SELECT a FROM WHERE b;\n',
    readVolumeCases: [
      ['unclosed alternative-quoted literal', (lines) => "SELECT q'[hello\n".repeat(lines), 'string_literal'],
      ['unclosed block comment', (lines) => 'SELECT /* hello\n'.repeat(lines), 'comment'],
    ],
    cpuTimeCases: [
      ['unfinished CREATE TABLE with line comments', (count) => `CREATE TABLE t (${'a--x\n'.repeat(count)}`, 500, 5000],
      ['statements without terminators on one line', (count) => 'SELECT a FROM t '.repeat(count), 500, 5000],
    ],
  },
  postgresql: {
    errorLine: 'SELECT a FROM WHERE b;\n',
    readVolumeCases: [
      ['unclosed nested block comment', (lines) => 'SELECT /* /* a\n'.repeat(lines), 'comment'],
      ['plus-minus operator run', (lines) => `SELECT ${'+-'.repeat(lines)}`, 'custom_operator'],
      [
        'unclosed dollar-quoted string',
        (lines) => Array.from({ length: lines }, (_, index) => `SELECT $tag${index}$ a\n`).join(''),
        'string_literal',
      ],
    ],
    cpuTimeCases: [
      [
        'unfinished CASE with custom operators',
        (count) => `SELECT CASE ${"'x' ! FETCH REFERENCES ! ".repeat(count)}`,
        200,
        2000,
      ],
      ['repeated prefix NOT before reserved keyword', (count) => `SELECT ${'NOT LATERAL '.repeat(count)}`, 500, 5000],
      ['unfinished CREATE VIEW with line comments', (count) => `CREATE VIEW v (${'a--x\n'.repeat(count)}`, 500, 5000],
    ],
  },
  sqlite: {
    errorLine: 'SELECT a FROM WHERE b;\n',
    // An unbalanced parenthesis or quote in a module argument must not make the lexer read the rest of the input again
    // for each later statement.
    readVolumeCases: [
      ['parenthesis in module argument', (lines) => 'CREATE VIRTUAL TABLE t USING m((a\n'.repeat(lines)],
      [
        'quote in module argument',
        (lines) => `CREATE VIRTUAL TABLE t USING m(a, 'b\n${'CREATE VIRTUAL TABLE u USING m(a, [b\n'.repeat(lines)}`,
        'string_literal',
      ],
    ],
  },
};

await Parser.init();

for (const [grammar, { errorLine, readVolumeCases, cpuTimeCases = [] }] of Object.entries(DialectSuites)) {
  // The Wasm build is the one the package ships.
  const wasmPath = path.join(Root, `tree-sitter-${grammar}.wasm`);
  const parser = new Parser();
  parser.setLanguage(await Language.load(wasmPath));

  describe(grammar, () => {
    // The tests load the existing Wasm build, so a stale one would hide an edit that makes error recovery slower than
    // linear. `tree-sitter build --wasm` compiles src/ without regenerating it, so each step is checked on its own.
    test('uses a Wasm build built from the current parser', () => {
      const mtime = (file: string): number => fs.statSync(path.join(Root, file)).mtimeMs;
      expect(
        Math.max(mtime('tree-sitter.json'), mtime('common/common.mjs'), mtime(`${grammar}/grammar.js`)) >
          mtime(`${grammar}/src/parser.c`),
        `generation inputs changed after ${grammar}/src/parser.c was generated; run \`bun run build/ci\``
      ).toBe(false);
      const cSources = [
        'parser.c',
        ...(fs.existsSync(path.join(Root, grammar, 'src/scanner.c')) ? ['scanner.c'] : []),
        'tree_sitter/parser.h',
        'tree_sitter/alloc.h',
        'tree_sitter/array.h',
      ].map((file) => mtime(`${grammar}/src/${file}`));
      expect(
        Math.max(...cSources) > fs.statSync(wasmPath).mtimeMs,
        `${grammar}/src/ changed after the Wasm build was built; run \`bun run build/ci\``
      ).toBe(false);
    });

    // Consumers parse files being edited, so recovering from many errors must stay linear: ten times the lines take
    // about ten times as long, against a hundred times for quadratic recovery. The ratio catches a cost that grows
    // faster than the input even on a slow CI runner. The parses are timed in the CPU time of the thread that runs them:
    // wall-clock time is inflated unevenly by the test files running alongside, and the process's CPU time also counts
    // the engine's background threads, which compile the Wasm build and collect garbage during the parses. 2,000 and
    // 20,000 lines are measured after warm-up parses and in alternation, each keeping its fastest run; their ratio is
    // about 10 locally, and 18 leaves a margin over that while failing for growth faster than about n^1.25.
    test('recovers from an error on each line in linear time', { timeout: 60_000 }, () => {
      expectLinearParse(parser, errorLine.repeat(2000), errorLine.repeat(20_000));
    });

    // The runtime balances the nodes of `repeat`, but not those of a hidden rule that calls itself on the left. A list
    // written as such a rule parses to the same tree, and walking it takes quadratic time.
    test('yields a tree of a long list that is walked in linear time', { timeout: 60_000 }, () => {
      const [small, large] = [1000, 10_000].map((count) => {
        const names = `${'a, '.repeat(count)}a`;
        const tree = parser.parse(`SELECT ${names}, sum(a) OVER (PARTITION BY ${names}) FROM t WHERE a IN (${names});`);
        if (!tree) throw new Error('The parser returned no tree');
        expect(tree.rootNode.hasError).toBe(false);
        return tree;
      }) as [Tree, Tree];
      try {
        expectLinearCpuTime(
          () => walk(small),
          () => walk(large)
        );
      } finally {
        small.delete();
        large.delete();
      }
    });

    if (cpuTimeCases.length > 0) {
      test.each(cpuTimeCases)(
        'recovers from %s in linear time',
        { timeout: 60_000 },
        (_, buildSource, smallCount, largeCount) => {
          expectLinearParse(parser, buildSource(smallCount), buildSource(largeCount));
        }
      );
    }

    test.each(readVolumeCases)('reads repeated %s in linear input volume', (_, buildSource, forbiddenNodeType) => {
      const small = countReads(parser, buildSource(200), forbiddenNodeType);
      const large = countReads(parser, buildSource(2000), forbiddenNodeType);
      expect(small).toBeGreaterThan(0);
      expect(large / small).toBeLessThan(18);
    });
  });
}

function expectLinearParse(parser: Parser, small: string, large: string): void {
  expectLinearCpuTime(
    () => parseWithError(parser, small),
    () => parseWithError(parser, large)
  );
}

function expectLinearCpuTime(runSmall: () => void, runLarge: () => void): void {
  cpuTime(runLarge);
  cpuTime(runLarge);
  let smallFastest = Infinity;
  let largeFastest = Infinity;
  for (let run = 0; run < 5; run++) {
    smallFastest = Math.min(smallFastest, cpuTime(runSmall));
    largeFastest = Math.min(largeFastest, cpuTime(runLarge));
  }
  expect(largeFastest / smallFastest).toBeLessThan(18);
}

function parseWithError(parser: Parser, source: string): void {
  const tree = parser.parse(source);
  if (!tree) throw new Error('The parser returned no tree');
  const { hasError } = tree.rootNode;
  tree.delete();
  expect(hasError).toBe(true);
}

function walk(tree: Tree): void {
  const cursor = tree.walk();
  while (cursor.gotoFirstChild() || cursor.gotoNextSibling() || gotoNextAncestorSibling(cursor)) continue;
  cursor.delete();
}

function gotoNextAncestorSibling(cursor: TreeCursor): boolean {
  while (cursor.gotoParent()) {
    if (cursor.gotoNextSibling()) return true;
  }
  return false;
}

function countReads(parser: Parser, source: string, forbiddenNodeType?: string): number {
  let reads = 0;
  const tree = parser.parse((index) => {
    reads++;
    return source.slice(index, index + 64);
  });
  if (!tree) throw new Error('The parser returned no tree');
  try {
    expect(tree.rootNode.hasError).toBe(true);
    if (forbiddenNodeType) {
      expect(tree.rootNode.descendantsOfType(forbiddenNodeType)).toHaveLength(0);
    }
  } finally {
    tree.delete();
  }
  return reads;
}

// The thread's CPU clock may tick only every few milliseconds, so an operation is repeated until the clock has advanced
// many ticks, and its mean time is returned.
const MinMeasuredMicroseconds = 100_000;

function cpuTime(operation: () => void): number {
  const start = process.threadCpuUsage();
  let runs = 0;
  let elapsed = 0;
  do {
    operation();
    runs++;
    const { system, user } = process.threadCpuUsage(start);
    elapsed = system + user;
  } while (elapsed < MinMeasuredMicroseconds);
  return elapsed / runs;
}
