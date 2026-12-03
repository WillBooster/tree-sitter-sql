# @willbooster/tree-sitter-sql

[![npm version](https://img.shields.io/npm/v/@willbooster/tree-sitter-sql.svg)](https://www.npmjs.com/package/@willbooster/tree-sitter-sql)
[![license](https://img.shields.io/npm/l/@willbooster/tree-sitter-sql.svg)](https://www.npmjs.com/package/@willbooster/tree-sitter-sql)
[![Test](https://github.com/WillBooster/tree-sitter-sql/actions/workflows/test.yml/badge.svg)](https://github.com/WillBooster/tree-sitter-sql/actions/workflows/test.yml)
[![Test rust](https://github.com/WillBooster/tree-sitter-sql/actions/workflows/test-rust.yml/badge.svg)](https://github.com/WillBooster/tree-sitter-sql/actions/workflows/test-rust.yml)
[![semantic-release](https://img.shields.io/badge/%20%20%F0%9F%93%A6%F0%9F%9A%80-semantic--release-e10079.svg)](https://github.com/semantic-release/semantic-release)
[![wbfy](https://img.shields.io/badge/wbfy-22.4.0-1e90ff.svg)](https://github.com/WillBooster/shared/tree/main/packages/wbfy)
[![crates.io](https://img.shields.io/crates/v/willbooster-tree-sitter-sql.svg)](https://crates.io/crates/willbooster-tree-sitter-sql)

SQL grammars for [tree-sitter](https://github.com/tree-sitter/tree-sitter), generated with the
[WillBooster/tree-sitter](https://github.com/WillBooster/tree-sitter) generator. Each generated `TSLanguage` carries
the WillBooster ABI (`0x5742000d`), which upstream `tree-sitter` runtimes and WillBooster runtimes prior to 22.0.0
reject. The supported WillBooster runtime is version 23.0.0 or later in the 23.x series.

## Dialects

Each dialect has its own grammar and, except MySQL, an external scanner in `<dialect>/`, built independently on top of
the small DSL helpers in `common/common.mjs`:

| Dialect                                                                                      | Directory     | Wasm file                     | Rust constants                                 | Cargo feature |
| -------------------------------------------------------------------------------------------- | ------------- | ----------------------------- | ---------------------------------------------- | ------------- |
| [SQLite](https://sqlite.org/lang.html) 3.54                                                  | `sqlite/`     | `tree-sitter-sqlite.wasm`     | `LANGUAGE_SQLITE`, `SQLITE_NODE_TYPES`         | `sqlite`      |
| [PostgreSQL](https://www.postgresql.org/docs/18/sql-syntax.html) 18                          | `postgresql/` | `tree-sitter-postgresql.wasm` | `LANGUAGE_POSTGRESQL`, `POSTGRESQL_NODE_TYPES` | `postgresql`  |
| [MySQL](https://dev.mysql.com/doc/refman/8.4/en/sql-statements.html) 8.4                     | `mysql/`      | `tree-sitter-mysql.wasm`      | `LANGUAGE_MYSQL`, `MYSQL_NODE_TYPES`           | `mysql`       |
| [Oracle Database](https://docs.oracle.com/en/database/oracle/oracle-database/23/sqlrf/) 23ai | `oracle/`     | `tree-sitter-oracle.wasm`     | `LANGUAGE_ORACLE`, `ORACLE_NODE_TYPES`         | `oracle`      |

`sqlite` rejects what SQLite's parser grammar and tokenizer reject, plus single-clause shape checks; semantic,
compile-time, scope, label, numeric-range, limit, catalog, and cross-clause errors are accepted without `ERROR` nodes.
The other three grammars favor size and speed over completeness: they target the SQL found in application code and
schema scripts, give structured trees to its common statements, and parse most other statements as a
`generic_statement` of words, literals, operators, and parenthesized groups up to the next statement terminator; a
statement whose body is in another language, such as Oracle's CREATE JAVA SOURCE or CREATE MLE MODULE with inline
code, is not one of them. Rarely written clauses
inside structured statements (such as Oracle's MODEL, MATCH_RECOGNIZE, and PIVOT, or PostgreSQL's GROUP BY DISTINCT
and WHERE CURRENT OF) yield `ERROR` nodes, and some invalid input parses without them:

- `sqlite` follows SQLite's parser (`src/parse.y`) and tokenizer (`src/tokenize.c`) in its default build, except for
  `OVER` as an alias without `AS` before `WINDOW` after a non-call closing parenthesis (such as
  `SELECT (1) OVER WINDOW w AS ()`), a NUL character (which ends input for SQLite's C parser), and invalid UTF-8/UTF-16.
- `postgresql` targets PostgreSQL 18. Queries (WITH, set operations, window functions), INSERT (including ON CONFLICT
  and RETURNING), UPDATE, DELETE, CREATE TABLE/INDEX/VIEW/MATERIALIZED VIEW/SEQUENCE/FUNCTION/PROCEDURE/TRIGGER, ALTER
  TABLE, DROP TABLE/VIEW/MATERIALIZED VIEW/INDEX/SEQUENCE, COMMENT ON, DO, CALL, and EXPLAIN are structured; MERGE,
  GRANT, REVOKE, SET, BEGIN/START TRANSACTION, COMMIT/END, and ROLLBACK/ABORT have their own node with a generic tail. Only PostgreSQL's reserved keywords are reserved. Client `psql` meta-commands
  (`\c`, `\i`) yield syntax errors.
- `mysql` targets MySQL 8.4 scripts and dumps in the default SQL mode. Queries, data manipulation, table and index
  definitions, views, and stored programs (procedures, functions, triggers, events, and compound statements) are
  structured. Executable versioned comments (`/*! ... */`) are read as SQL. The `mysql` client's `DELIMITER` command is not
  supported: `DELIMITER ;` parses, and any other `DELIMITER` line is read as `DELIMITER ;` followed by SQL when the new
  delimiter starts with `;` (as the `;;` that `mysqldump --routines` writes does), and yields a syntax error otherwise.
- `oracle` targets Oracle Database 23ai SQL and PL/SQL as found in application code. Queries, DML (including RETURNING
  INTO and LOG ERRORS), CREATE/ALTER TABLE, CREATE INDEX/VIEW, DROP, COMMENT ON, and PL/SQL blocks, subprograms,
  packages, triggers, and type bodies are structured. Storage, partitioning, and constraint-state clauses and the
  keyword arguments of built-in functions are kept as token sequences. A `/` line after a terminated statement or
  PL/SQL unit is accepted.

## Support Scope

This repository maintains only full parsing: valid input yields a correct tree, and input a grammar does not accept
yields `ERROR` or `MISSING` nodes without crashing, hanging, or taking more than linear time. The grammars do not
validate SQL: as [Dialects](#dialects) describes, some invalid input parses without them. Incremental parsing is not supported, and no
queries (highlights, locals, injections, tags) are shipped. Node types, field names, and the trees that error recovery
produces may change; such changes are released as new major versions.

## Usage

The npm package ships one `.wasm` file per dialect for
[@willbooster/web-tree-sitter](https://www.npmjs.com/package/@willbooster/web-tree-sitter) version 23.0.0 or later in
the 23.x series, which runs in Node.js, Bun, browsers, and Cloudflare Workers. Replace `tree-sitter-sqlite.wasm` in the
examples below with `tree-sitter-postgresql.wasm`, `tree-sitter-mysql.wasm`, or `tree-sitter-oracle.wasm` for another
dialect.

In Node.js and Bun, load the grammar from its path:

```js
import { fileURLToPath } from 'node:url';

import { Language, Parser } from '@willbooster/web-tree-sitter';

await Parser.init();
const parser = new Parser();
const wasmPath = fileURLToPath(import.meta.resolve('@willbooster/tree-sitter-sql/tree-sitter-sqlite.wasm'));
parser.setLanguage(await Language.load(wasmPath));
const tree = parser.parse('SELECT a FROM t WHERE b = 1;\n');
```

In browsers, serve both `.wasm` files and load them by URL (the example uses Vite's `?url` imports):

```js
import sqliteUrl from '@willbooster/tree-sitter-sql/tree-sitter-sqlite.wasm?url';
import { Language, Parser } from '@willbooster/web-tree-sitter';
import runtimeUrl from '@willbooster/web-tree-sitter/web-tree-sitter.wasm?url';

await Parser.init({ locateFile: () => runtimeUrl });
const parser = new Parser();
parser.setLanguage(await Language.load(sqliteUrl));
```

Cloudflare Workers do not allow compiling Wasm at run time, so import both `.wasm` files as modules, with or without
Node.js compatibility:

```js
import sqlite from '@willbooster/tree-sitter-sql/tree-sitter-sqlite.wasm';
import { Language, Parser } from '@willbooster/web-tree-sitter';
import runtime from '@willbooster/web-tree-sitter/web-tree-sitter.wasm';

await Parser.init({ wasmModule: runtime });
const parser = new Parser();
parser.setLanguage(await Language.load(sqlite));
```

The package also ships each dialect's `src/node-types.json`, `sqlite/grammar.js` and `sqlite/package.json`,
`common/common.mjs`, and `tree-sitter.json`.

In Rust, depend on [willbooster-tree-sitter-sql](https://crates.io/crates/willbooster-tree-sitter-sql) and on
[willbooster-tree-sitter](https://crates.io/crates/willbooster-tree-sitter) version 23.0.0 or later in the 23.x series:

```sh
cargo add willbooster-tree-sitter@23 --rename tree-sitter
cargo add willbooster-tree-sitter-sql --rename tree-sitter-sql
```

```rust
let mut parser = tree_sitter::Parser::new();
parser.set_language(&tree_sitter_sql::LANGUAGE_POSTGRESQL.into())?;
```

All four dialect features (`sqlite`, `postgresql`, `mysql`, `oracle`) are enabled by default. Disable default features
to compile only selected dialects:

```sh
cargo add willbooster-tree-sitter-sql --no-default-features --features postgresql --rename tree-sitter-sql
```

## Development

```sh
mise install
bun install --frozen-lockfile
bun run test/ci-setup # installs Chromium for the browser test
bun run build/ci
bun run verify
bun run test
cargo test
```

- Run tree-sitter CLI subcommands through `script/tree-sitter`. Upstream's `tree-sitter` CLI uses a generator and
  runtime ABI incompatible with `Cargo.lock`.
- After changing `<dialect>/grammar.js`, `<dialect>/src/scanner.c`, `common/common.mjs`, `tree-sitter.json`, or
  `test/corpus/<dialect>/`, run `bun run build/ci` (`script/generate --build-wasm`) and commit `<dialect>/src/`. Do not
  commit `.tmp/`.
- Every corpus case in `test/corpus/<dialect>/*.txt` requires `:language(<dialect>)` in its header. Each dialect keeps
  raw NUL byte cases in `test/corpus/<dialect>/null-characters.txt` for `.github/workflows/robustness.yml`.
- Run `script/parse-examples` without `--check` to refresh `script/known-failures/<dialect>.txt` after a grammar change
  or moved commit pin alters a list. Confirm every listed file is also rejected by that dialect's SQL parser.
