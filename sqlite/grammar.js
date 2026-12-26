// @ts-check
/* oxlint-disable no-control-regex -- Tokens exclude NUL characters, which end the input of SQLite. */

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// The SQL dialect that SQLite's parser accepts in its default build. The rules follow SQLite's own grammar, src/parse.y,
// and its tokenizer, src/tokenize.c.

import { commaSep, commaSep1, keyword, keywords } from '../common/common.mjs';

// The CLI injects the DSL before loading this grammar.
const { grammar, alias, choice, field, optional, prec, repeat, repeat1, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

// The tokens below contain no NUL character, which ends the input of SQLite and is therefore an error wherever it
// appears.
/**
 * A literal enclosed in `quote`, in which two consecutive quotes stand for one.
 *
 * @param {string} quote
 */
const quoted = (quote) => new RegExp(`${quote}([^${quote}\\x00]|${quote}${quote})*${quote}`);

const lineComment = seq('--', /[^\n\u0000]*/);

const blockComment = /\/\*[^*\u0000]*\*+([^/*\u0000][^*\u0000]*\*+)*\//;

const PREC = {
  OR: 1,
  AND: 2,
  NOT: 3,
  EQUALITY: 4,
  RELATIONAL: 5,
  ESCAPE: 6,
  BITWISE: 7,
  ADDITIVE: 8,
  MULTIPLICATIVE: 9,
  CONCAT: 10,
  COLLATE: 11,
  UNARY: 12,
};

// The keywords that are never identifiers: those that parse.y does not let fall back to an identifier.
const RESERVED = [
  'ADD',
  'ALL',
  'ALTER',
  'AND',
  'AS',
  'AUTOINCREMENT',
  'BETWEEN',
  'CASE',
  'CHECK',
  'COLLATE',
  'COMMIT',
  'CONSTRAINT',
  'CREATE',
  'DEFAULT',
  'DEFERRABLE',
  'DELETE',
  'DISTINCT',
  'DROP',
  'ELSE',
  'ESCAPE',
  'EXCEPT',
  'EXISTS',
  'FOREIGN',
  'FROM',
  'GROUP',
  'HAVING',
  'IN',
  'INDEX',
  'INSERT',
  'INTERSECT',
  'INTO',
  'IS',
  'ISNULL',
  'JOIN',
  'LIMIT',
  'NOT',
  'NOTHING',
  'NOTNULL',
  'NULL',
  'ON',
  'OR',
  'ORDER',
  'PRIMARY',
  'REFERENCES',
  'RETURNING',
  'SELECT',
  'SET',
  'TABLE',
  'THEN',
  'TO',
  'TRANSACTION',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'USING',
  'VALUES',
  'WHEN',
  'WHERE',
];
// SQLite's identifier characters: ASCII letters, digits, `_`, `$`, and every non-ASCII character. A byte order mark
// before an identifier is white space instead.
const IDENTIFIER_START = String.raw`A-Za-z_\u0080-\uFEFE\uFF00-\u{10FFFF}`;
const IDENTIFIER_PART = String.raw`A-Za-z0-9_$\u0080-\u{10FFFF}`;

// Digit separators (`_`) may appear only between two digits.
const DIGITS = '[0-9](_?[0-9])*';
const HEX_DIGITS = '[0-9a-fA-F](_?[0-9a-fA-F])*';

export default grammar({
  caseInsensitiveKeywords: true,
  name: 'sqlite',

  // A byte order mark is white space anywhere.
  extras: ($) => [/[\t\n\v\f\r ]+/, new RegExp(String.raw`\uFEFF`), $.comment],

  word: ($) => $.identifier,

  reserved: {
    global: () => RESERVED.map(keyword),
  },

  supertypes: ($) => [$._statement],

  // Copied into the rules that use them, which takes fewer states than sharing them.
  inline: ($) => [$._name, $._identifier, $._case_branches],

  conflicts: ($) => [
    // `OVER`, `FILTER`, and `WINDOW` are keywords only when the tokens after them make them one (`analyzeOverKeyword`
    // and its siblings in src/tokenize.c); otherwise they are an alias.
    [$.function_call],
    [$.result_column],
    [$.table],
    [$.table_function],
    [$.subquery_table],
    [$.join_table],
  ],

  rules: {
    source_file: ($) => seq(optional($._statement), repeat(seq(';', optional($._statement)))),

    _statement: ($) => choice($.explain_statement, $._explainable_statement),

    _explainable_statement: ($) =>
      choice(
        $.select_statement,
        $.insert_statement,
        $.update_statement,
        $.delete_statement,
        $.create_table_statement,
        $.create_virtual_table_statement,
        $.create_view_statement,
        $.create_index_statement,
        $.create_trigger_statement,
        $.drop_statement,
        $.alter_table_statement,
        $.begin_statement,
        $.commit_statement,
        $.rollback_statement,
        $.savepoint_statement,
        $.release_statement,
        $.pragma_statement,
        $.vacuum_statement,
        $.attach_statement,
        $.detach_statement,
        $.reindex_statement,
        $.analyze_statement
      ),

    explain_statement: ($) => seq(keyword('EXPLAIN'), optional(keywords('QUERY PLAN')), $._explainable_statement),

    // Transactions

    begin_statement: ($) =>
      seq(
        keyword('BEGIN'),
        optional(choice(keyword('DEFERRED'), keyword('IMMEDIATE'), keyword('EXCLUSIVE'))),
        optional($._transaction)
      ),

    commit_statement: ($) => seq(choice(keyword('COMMIT'), keyword('END')), optional($._transaction)),

    rollback_statement: ($) =>
      seq(
        keyword('ROLLBACK'),
        optional($._transaction),
        optional(seq(keyword('TO'), optional(keyword('SAVEPOINT')), field('savepoint', $._name)))
      ),

    _transaction: ($) => seq(keyword('TRANSACTION'), optional(field('name', $._name))),

    savepoint_statement: ($) => seq(keyword('SAVEPOINT'), field('name', $._name)),

    release_statement: ($) => seq(keyword('RELEASE'), optional(keyword('SAVEPOINT')), field('name', $._name)),

    // Schema statements

    create_table_statement: ($) =>
      seq(
        $._create_table_head,
        field('name', $.qualified_name),
        choice(
          seq(
            '(',
            commaSep1($.column_definition),
            optional(seq(',', $._table_constraint, repeat(seq(optional(','), $._table_constraint)))),
            ')',
            commaSep($.table_option)
          ),
          seq(keyword('AS'), $.select_statement)
        )
      ),

    _create_table_head: ($) => seq($._create, keyword('TABLE'), optional($.if_not_exists)),

    _create: ($) => seq(keyword('CREATE'), optional($.temporary)),

    temporary: () => choice(keyword('TEMP'), keyword('TEMPORARY')),

    _new_name: ($) => seq(optional($.if_not_exists), field('name', $.qualified_name)),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    table_option: () => choice(keywords('WITHOUT ROWID'), keyword('STRICT')),

    column_definition: ($) => seq(field('name', $._name), optional($.type_name), repeat($._column_constraint)),

    type_name: ($) =>
      seq(repeat1($._name), optional(seq('(', $._signed_number, optional(seq(',', $._signed_number)), ')'))),

    _column_constraint: ($) =>
      choice(
        $.constraint_name,
        $.default_constraint,
        $.null_constraint,
        $.not_null_constraint,
        $.primary_key_constraint,
        $.unique_constraint,
        $.check_constraint,
        $.foreign_key_clause,
        $.deferrable_clause,
        $.collate_clause,
        $.generated_column_constraint
      ),

    constraint_name: ($) => seq(keyword('CONSTRAINT'), field('name', $._name)),

    default_constraint: ($) =>
      seq(
        keyword('DEFAULT'),
        field(
          'value',
          choice($._term, seq('(', $._expression, ')'), alias($._signed_term, $.unary_expression), $._identifier)
        )
      ),

    _signed_term: ($) => seq(field('operator', choice('+', '-')), field('operand', $._term)),

    null_constraint: ($) => seq(keyword('NULL'), optional($.conflict_clause)),

    not_null_constraint: ($) => seq(keywords('NOT NULL'), optional($.conflict_clause)),

    primary_key_constraint: ($) =>
      seq(
        keywords('PRIMARY KEY'),
        optional(choice(keyword('ASC'), keyword('DESC'))),
        optional($.conflict_clause),
        optional(keyword('AUTOINCREMENT'))
      ),

    unique_constraint: ($) => seq(keyword('UNIQUE'), optional($.conflict_clause)),

    check_constraint: ($) => seq(keyword('CHECK'), '(', $._expression, ')', optional($.conflict_clause)),

    collate_clause: ($) => seq(keyword('COLLATE'), field('collation', $._name)),

    generated_column_constraint: ($) =>
      seq(
        optional(keywords('GENERATED ALWAYS')),
        keyword('AS'),
        '(',
        $._expression,
        ')',
        optional(choice(keyword('STORED'), keyword('VIRTUAL')))
      ),

    conflict_clause: ($) => seq(keywords('ON CONFLICT'), $._conflict_resolution),

    _conflict_resolution: () =>
      choice(keyword('ROLLBACK'), keyword('ABORT'), keyword('FAIL'), keyword('IGNORE'), keyword('REPLACE')),

    foreign_key_clause: ($) =>
      seq(
        keyword('REFERENCES'),
        field('table', $._name),
        optional($.column_list),
        repeat(choice($.foreign_key_action, $.foreign_key_match))
      ),

    foreign_key_action: () =>
      seq(
        keyword('ON'),
        choice(keyword('DELETE'), keyword('UPDATE'), keyword('INSERT')),
        choice(
          keywords('SET NULL'),
          keywords('SET DEFAULT'),
          keyword('CASCADE'),
          keyword('RESTRICT'),
          keywords('NO ACTION')
        )
      ),

    foreign_key_match: ($) => seq(keyword('MATCH'), field('name', $._name)),

    deferrable_clause: () =>
      seq(
        optional(keyword('NOT')),
        keyword('DEFERRABLE'),
        optional(seq(keyword('INITIALLY'), choice(keyword('DEFERRED'), keyword('IMMEDIATE'))))
      ),

    _table_constraint: ($) =>
      choice(
        $.constraint_name,
        alias($._table_primary_key_constraint, $.primary_key_constraint),
        alias($._table_unique_constraint, $.unique_constraint),
        $.check_constraint,
        $.foreign_key_constraint
      ),

    _table_primary_key_constraint: ($) =>
      seq(
        keywords('PRIMARY KEY'),
        '(',
        $._indexed_columns,
        optional(keyword('AUTOINCREMENT')),
        ')',
        optional($.conflict_clause)
      ),

    _table_unique_constraint: ($) => seq(keyword('UNIQUE'), '(', $._indexed_columns, ')', optional($.conflict_clause)),

    foreign_key_constraint: ($) =>
      seq(keywords('FOREIGN KEY'), $.column_list, $.foreign_key_clause, optional($.deferrable_clause)),

    _indexed_columns: ($) => commaSep1($.indexed_column),

    column_list: ($) => seq('(', commaSep1($._name), ')'),

    create_virtual_table_statement: ($) =>
      seq(
        keywords('CREATE VIRTUAL TABLE'),
        $._new_name,
        keyword('USING'),
        field('module', $._name),
        optional(seq('(', optional($.module_argument), repeat(seq(',', optional($.module_argument))), ')'))
      ),

    // A module receives the text of each argument and parses it itself.
    module_argument: ($) => repeat1(choice($._module_argument_token, $._module_argument_group)),

    // `-` and `/` may start a comment. `\x5B` is `[`, which the generator takes for a nested class.
    _module_argument_token: () =>
      token(
        choice(
          /[^\t\n\v\f\r \uFEFF\u0000(),'"`\u005B\-/]+/,
          '-',
          '/',
          quoted("'"),
          quoted('"'),
          quoted('`'),
          /\[[^\]\u0000]*\]/
        )
      ),

    _module_argument_group: ($) =>
      seq('(', repeat(choice($._module_argument_token, ',', $._module_argument_group)), ')'),

    create_view_statement: ($) => seq($._create, keyword('VIEW'), $._new_name, $._columns_as, $.select_statement),

    _columns_as: ($) => seq(optional($.column_list), keyword('AS')),

    create_index_statement: ($) =>
      seq(
        $._create_index_head,
        field('name', $.qualified_name),
        keyword('ON'),
        field('table', $._name),
        '(',
        $._indexed_columns,
        ')',
        optional($.where_clause)
      ),

    _create_index_head: ($) =>
      seq(keyword('CREATE'), optional(keyword('UNIQUE')), keyword('INDEX'), optional($.if_not_exists)),

    create_trigger_statement: ($) =>
      seq(
        $._trigger_head,
        $._trigger_event,
        field('table', $.qualified_name),
        optional(keywords('FOR EACH ROW')),
        optional(seq(keyword('WHEN'), field('condition', $._expression))),
        $._trigger_body
      ),

    _trigger_head: ($) =>
      seq(
        $._create,
        keyword('TRIGGER'),
        $._new_name,
        optional(choice(keyword('BEFORE'), keyword('AFTER'), keywords('INSTEAD OF')))
      ),

    _trigger_event: ($) =>
      seq(
        choice(
          keyword('DELETE'),
          keyword('INSERT'),
          seq(keyword('UPDATE'), optional(seq(keyword('OF'), commaSep1($._name))))
        ),
        keyword('ON')
      ),

    _trigger_body: ($) =>
      seq(
        keyword('BEGIN'),
        repeat1(seq(choice($.update_statement, $.insert_statement, $.delete_statement, $.select_statement), ';')),
        keyword('END')
      ),

    drop_statement: ($) =>
      seq(
        keyword('DROP'),
        choice(keyword('TABLE'), keyword('VIEW'), keyword('INDEX'), keyword('TRIGGER')),
        optional($.if_exists),
        field('name', $.qualified_name)
      ),

    alter_table_statement: ($) =>
      seq(
        keywords('ALTER TABLE'),
        field('table', $.qualified_name),
        choice(
          seq(keywords('RENAME TO'), field('new_name', $._name)),
          seq(
            keyword('RENAME'),
            optional(keyword('COLUMN')),
            field('column', $._name),
            keyword('TO'),
            field('new_name', $._name)
          ),
          seq(keyword('ADD'), optional(keyword('COLUMN')), $.column_definition),
          seq(keyword('DROP'), optional(keyword('COLUMN')), field('column', $._name)),
          seq(keywords('DROP CONSTRAINT'), field('constraint', $._name)),
          seq(
            keyword('ALTER'),
            optional(keyword('COLUMN')),
            field('column', $._name),
            choice(keywords('DROP NOT NULL'), seq(keywords('SET NOT NULL'), optional($.conflict_clause)))
          ),
          seq(keyword('ADD'), optional($.constraint_name), $.check_constraint)
        )
      ),

    // Other statements

    pragma_statement: ($) =>
      seq(
        keyword('PRAGMA'),
        field('name', $.qualified_name),
        optional(choice(seq('=', field('value', $._pragma_value)), seq('(', field('value', $._pragma_value), ')')))
      ),

    _pragma_value: ($) => choice($._signed_number, $._name, keyword('ON'), keyword('DELETE'), keyword('DEFAULT')),

    vacuum_statement: ($) =>
      seq(
        keyword('VACUUM'),
        optional(field('schema', $._name)),
        optional(seq(keyword('INTO'), field('file', $._expression)))
      ),

    attach_statement: ($) =>
      seq(
        keyword('ATTACH'),
        optional(keyword('DATABASE')),
        field('file', $._expression),
        keyword('AS'),
        field('schema', $._expression),
        optional(seq(keyword('KEY'), field('key', $._expression)))
      ),

    detach_statement: ($) => seq(keyword('DETACH'), optional(keyword('DATABASE')), field('schema', $._expression)),

    reindex_statement: ($) => seq(keyword('REINDEX'), optional(field('name', $.qualified_name))),

    analyze_statement: ($) => seq(keyword('ANALYZE'), optional(field('name', $.qualified_name))),

    // Data manipulation

    insert_statement: ($) =>
      seq(
        $._insert_head,
        field('table', $.table_target),
        optional($.column_list),
        choice(seq($.select_statement, repeat($.upsert_clause)), keywords('DEFAULT VALUES')),
        optional($.returning_clause)
      ),

    _insert_head: ($) =>
      seq(
        optional($.with_clause),
        choice(seq(keyword('INSERT'), optional($._or_conflict)), keyword('REPLACE')),
        keyword('INTO')
      ),

    _or_conflict: ($) => seq(keyword('OR'), $._conflict_resolution),

    table_target: ($) => seq(field('name', $.qualified_name), optional(seq(keyword('AS'), field('alias', $._name)))),

    upsert_clause: ($) => seq(keywords('ON CONFLICT'), optional($.conflict_target), keyword('DO'), $._upsert_action),

    conflict_target: ($) => seq('(', $._indexed_columns, ')', optional($.where_clause)),

    _upsert_action: ($) => choice(keyword('NOTHING'), seq(keyword('UPDATE'), $.set_clause, optional($.where_clause))),

    update_statement: ($) =>
      seq(
        $._update_target,
        $.set_clause,
        optional($.from_clause),
        optional($.where_clause),
        optional($.returning_clause)
      ),

    _update_target: ($) =>
      seq(
        optional($.with_clause),
        keyword('UPDATE'),
        optional($._or_conflict),
        field('table', $.table_target),
        optional($.indexed_clause)
      ),

    set_clause: ($) => seq(keyword('SET'), commaSep1($.assignment)),

    assignment: ($) => seq(field('left', choice($._name, $.column_list)), '=', field('right', $._expression)),

    delete_statement: ($) =>
      seq(
        optional($.with_clause),
        keywords('DELETE FROM'),
        field('table', $.table_target),
        optional($.indexed_clause),
        optional($.where_clause),
        optional($.returning_clause)
      ),

    returning_clause: ($) => seq(keyword('RETURNING'), $._result_columns),

    // Queries

    select_statement: ($) =>
      seq(
        optional($.with_clause),
        choice($.select_core, $.values_clause),
        repeat(seq($.compound_operator, choice($.select_core, $.values_clause))),
        // An ORDER BY or LIMIT clause applies to the whole compound query.
        optional($.order_by_clause),
        optional($.limit_clause)
      ),

    with_clause: ($) => seq(keyword('WITH'), optional(keyword('RECURSIVE')), commaSep1($.common_table_expression)),

    common_table_expression: ($) =>
      seq(
        field('name', $._name),
        $._columns_as,
        optional(choice(keyword('MATERIALIZED'), keywords('NOT MATERIALIZED'))),
        '(',
        $.select_statement,
        ')'
      ),

    compound_operator: () => choice(keyword('UNION'), keywords('UNION ALL'), keyword('INTERSECT'), keyword('EXCEPT')),

    values_clause: ($) => seq(keyword('VALUES'), commaSep1($.row)),

    row: ($) => seq('(', $._expressions, ')'),

    select_core: ($) =>
      seq(
        keyword('SELECT'),
        optional(choice(keyword('DISTINCT'), keyword('ALL'))),
        $._result_columns,
        optional($.from_clause),
        optional($.where_clause),
        optional($.group_by_clause),
        optional($.having_clause),
        optional($.window_clause)
      ),

    _result_columns: ($) => commaSep1(choice($.result_column, $._star, $.table_columns)),

    result_column: ($) => seq(field('value', $._expression), optional($._alias)),

    _star: ($) => alias('*', $.all_columns),

    table_columns: ($) => seq(field('table', $._name), '.', '*'),

    _alias: ($) =>
      choice(
        seq(keyword('AS'), field('alias', $._name)),
        field(
          'alias',
          choice(
            $._name,
            alias(keyword('OVER'), $.identifier),
            alias(keyword('FILTER'), $.identifier),
            alias(keyword('WINDOW'), $.identifier)
          )
        )
      ),

    from_clause: ($) => seq(keyword('FROM'), $._join_list),

    _join_list: ($) => prec.right(seq($._table_or_subquery, repeat($._join))),

    // ON after a joined table starts its join constraint rather than an upsert clause.
    _join: ($) => prec.right(seq($.join_operator, $._table_or_subquery, optional($.join_constraint))),

    _table_or_subquery: ($) => choice($.table, $.table_function, $.subquery_table, $.join_table),

    table: ($) => seq(field('name', $.qualified_name), optional($._alias), optional($.indexed_clause)),

    table_function: ($) => seq(field('name', $.qualified_name), $._values_start, ')', optional($._alias)),

    subquery_table: ($) => seq('(', $.select_statement, ')', optional($._alias)),

    join_table: ($) => seq('(', $._join_list, ')', optional($._alias)),

    indexed_clause: ($) => choice(seq(keywords('INDEXED BY'), field('index', $._name)), keywords('NOT INDEXED')),

    // SQLite accepts one to three join keywords in any order (`sqlite3JoinType` in src/select.c).
    join_operator: () =>
      choice(
        ',',
        seq(
          repeat(
            choice(
              keyword('NATURAL'),
              keyword('LEFT'),
              keyword('RIGHT'),
              keyword('FULL'),
              keyword('INNER'),
              keyword('CROSS'),
              keyword('OUTER')
            )
          ),
          keyword('JOIN')
        )
      ),

    join_constraint: ($) => choice(seq(keyword('ON'), $._condition), seq(keyword('USING'), $.column_list)),

    where_clause: ($) => seq(keyword('WHERE'), $._condition),

    group_by_clause: ($) => seq(keywords('GROUP BY'), $._expressions),

    having_clause: ($) => seq(keyword('HAVING'), $._condition),

    window_clause: ($) => seq(keyword('WINDOW'), commaSep1($.named_window)),

    named_window: ($) => seq(field('name', $._name), keyword('AS'), $._window_start, ')'),

    _window_start: ($) => seq('(', optional($.window_definition)),

    window_definition: ($) =>
      choice(seq(field('base', $._name), optional($._window_specification)), $._window_specification),

    _window_specification: ($) =>
      choice(
        seq($.partition_by_clause, optional($.order_by_clause), optional($.frame_clause)),
        seq($.order_by_clause, optional($.frame_clause)),
        $.frame_clause
      ),

    partition_by_clause: ($) => seq(keywords('PARTITION BY'), $._expressions),

    frame_clause: ($) =>
      seq(
        choice(keyword('RANGE'), keyword('ROWS'), keyword('GROUPS')),
        choice($.frame_bound, seq(keyword('BETWEEN'), $.frame_bound, keyword('AND'), $.frame_bound)),
        optional($.frame_exclusion)
      ),

    frame_bound: ($) =>
      choice(
        keywords('CURRENT ROW'),
        seq(choice(keyword('UNBOUNDED'), $._expression), choice(keyword('PRECEDING'), keyword('FOLLOWING')))
      ),

    frame_exclusion: () =>
      seq(
        keyword('EXCLUDE'),
        choice(keywords('NO OTHERS'), keywords('CURRENT ROW'), keyword('GROUP'), keyword('TIES'))
      ),

    order_by_clause: ($) => seq(keywords('ORDER BY'), commaSep1($.ordering_term)),

    // NULLS FIRST and NULLS LAST order query results only (`sqlite3HasExplicitNulls` in src/build.c).
    indexed_column: ($) => seq(field('value', $._expression), optional(choice(keyword('ASC'), keyword('DESC')))),

    ordering_term: ($) =>
      seq(
        field('value', $._expression),
        optional(choice(keyword('ASC'), keyword('DESC'))),
        optional(choice(keywords('NULLS FIRST'), keywords('NULLS LAST')))
      ),

    limit_clause: ($) =>
      seq(
        keyword('LIMIT'),
        choice(
          seq(field('limit', $._expression), optional(seq(keyword('OFFSET'), field('offset', $._expression)))),
          // The offset comes first after a comma.
          seq(field('offset', $._expression), ',', field('limit', $._expression))
        )
      ),

    // Expressions

    _expression: ($) =>
      choice(
        $._term,
        $.column_reference,
        $.bind_parameter,
        $.parenthesized_expression,
        $.row_value,
        $.subquery,
        $.exists_expression,
        $.function_call,
        $.cast_expression,
        $.case_expression,
        $.raise_expression,
        $.unary_expression,
        $.binary_expression,
        $.collate_expression,
        $.like_expression,
        $.between_expression,
        $.in_expression,
        $.null_test_expression
      ),

    _expressions: ($) => commaSep1($._expression),

    _values_start: ($) => seq('(', optional($._expressions)),

    _condition: ($) => field('condition', $._expression),

    _term: ($) => choice($.null, $.numeric_literal, $.string_literal, $.blob_literal, $.current_time),

    null: () => keyword('NULL'),

    current_time: () => choice(keyword('CURRENT_DATE'), keyword('CURRENT_TIME'), keyword('CURRENT_TIMESTAMP')),

    column_reference: ($) =>
      choice(
        field('name', $._identifier),
        seq(field('table', $._name), '.', field('name', $._name)),
        seq(field('schema', $._name), '.', field('table', $._name), '.', field('name', $._name))
      ),

    parenthesized_expression: ($) => seq('(', $._expression, ')'),

    row_value: ($) => seq('(', $._expression, ',', $._expressions, ')'),

    subquery: ($) => seq('(', $.select_statement, ')'),

    exists_expression: ($) => seq(keyword('EXISTS'), '(', $.select_statement, ')'),

    function_call: ($) =>
      seq(
        field('name', $._identifier),
        '(',
        optional(choice($._star, $._arguments)),
        ')',
        optional($.filter_clause),
        optional($.over_clause)
      ),

    _arguments: ($) =>
      seq(optional(choice(keyword('DISTINCT'), keyword('ALL'))), $._expressions, optional($.order_by_clause)),

    filter_clause: ($) => seq(keyword('FILTER'), '(', $.where_clause, ')'),

    over_clause: ($) => seq(keyword('OVER'), choice(seq($._window_start, ')'), field('window', $._name))),

    cast_expression: ($) =>
      seq(keyword('CAST'), '(', field('value', $._expression), keyword('AS'), optional($.type_name), ')'),

    case_expression: ($) => seq($._case_branches, keyword('END')),

    _case_branches: ($) =>
      seq(
        keyword('CASE'),
        optional(field('operand', $._expression)),
        repeat1($.when_clause),
        optional(seq(keyword('ELSE'), field('else', $._expression)))
      ),

    when_clause: ($) =>
      seq(keyword('WHEN'), field('condition', $._expression), keyword('THEN'), field('result', $._expression)),

    raise_expression: ($) =>
      seq(
        keyword('RAISE'),
        '(',
        choice(
          keyword('IGNORE'),
          seq(choice(keyword('ROLLBACK'), keyword('ABORT'), keyword('FAIL')), ',', field('message', $._expression))
        ),
        ')'
      ),

    unary_expression: ($) =>
      choice(
        prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', $._expression))),
        prec.right(PREC.UNARY, seq(field('operator', choice('~', '+', '-')), field('operand', $._expression)))
      ),

    binary_expression: ($) => {
      /** @type {[number, RuleOrLiteral][]} */
      const operators = [
        [PREC.OR, keyword('OR')],
        [PREC.AND, keyword('AND')],
        [
          PREC.EQUALITY,
          choice(
            '=',
            '==',
            '!=',
            '<>',
            keyword('IS'),
            keywords('IS NOT'),
            keywords('IS DISTINCT FROM'),
            keywords('IS NOT DISTINCT FROM')
          ),
        ],
        [PREC.RELATIONAL, choice('<', '<=', '>', '>=')],
        [PREC.BITWISE, choice('&', '|', '<<', '>>')],
        [PREC.ADDITIVE, choice('+', '-')],
        [PREC.MULTIPLICATIVE, choice('*', '/', '%')],
        [PREC.CONCAT, choice('||', '->', '->>')],
      ];
      return choice(
        ...operators.map(([precedence, operator]) =>
          prec.left(
            precedence,
            seq(field('left', $._expression), field('operator', operator), field('right', $._expression))
          )
        )
      );
    },

    collate_expression: ($) =>
      prec.left(PREC.COLLATE, seq(field('value', $._expression), keyword('COLLATE'), field('collation', $._name))),

    // An ESCAPE belongs to the innermost LIKE whose pattern it follows, since it binds more tightly than LIKE (src/parse.y),
    // while the whole expression with its escape operand binds as LIKE. The precedence of a region governs the positions
    // between its steps, where ESCAPE is shifted, and that of the last step governs the reduction.
    like_expression: ($) =>
      choice(
        prec.left(PREC.EQUALITY, seq($._like_head, field('right', $._expression))),
        seq(
          $._like_head,
          prec(PREC.ESCAPE, seq(field('right', $._expression), keyword('ESCAPE'))),
          prec.left(PREC.EQUALITY, field('escape', $._expression))
        )
      ),

    _like_head: ($) =>
      prec.left(
        PREC.EQUALITY,
        seq(
          field('left', $._expression),
          optional(keyword('NOT')),
          field('operator', choice(keyword('LIKE'), keyword('GLOB'), keyword('REGEXP'), keyword('MATCH')))
        )
      ),

    between_expression: ($) =>
      prec.left(
        PREC.EQUALITY,
        seq(
          field('value', $._expression),
          $._between_operator,
          field('low', $._expression),
          keyword('AND'),
          field('high', $._expression)
        )
      ),

    // Writing these two in their only users takes a larger table.
    _in_operator: () => seq(optional(keyword('NOT')), keyword('IN')),

    _between_operator: () => seq(optional(keyword('NOT')), keyword('BETWEEN')),

    in_expression: ($) =>
      prec.left(
        PREC.EQUALITY,
        seq(
          field('value', $._expression),
          $._in_operator,
          choice(
            seq('(', choice($.select_statement, optional($._expressions)), ')'),
            seq(field('table', $.qualified_name), optional(seq($._values_start, ')')))
          )
        )
      ),

    null_test_expression: ($) =>
      choice(
        prec.left(PREC.EQUALITY, seq(field('value', $._expression), choice(keyword('ISNULL'), keyword('NOTNULL')))),
        prec.left(PREC.NOT, seq(field('value', $._expression), keywords('NOT NULL')))
      ),

    // Names

    qualified_name: ($) => seq(optional(seq(field('schema', $._name), '.')), field('name', $._name)),

    // `nm` in parse.y: a name, which may also be a string literal.
    _name: ($) => choice($._identifier, $.string_literal),

    _identifier: ($) => choice($.identifier, $.quoted_identifier),

    identifier: () => new RegExp(`[${IDENTIFIER_START}][${IDENTIFIER_PART}]*`, 'u'),

    quoted_identifier: () => token(choice(quoted('"'), quoted('`'), /\[[^\]\u0000]*\]/)),

    // Literals

    string_literal: () => quoted("'"),

    numeric_literal: () =>
      token(
        choice(
          new RegExp(`0[xX]${HEX_DIGITS}`),
          new RegExp(`(${DIGITS}(\\.(${DIGITS})?)?|\\.${DIGITS})([eE][+-]?${DIGITS})?`)
        )
      ),

    _signed_number: ($) => choice($.numeric_literal, alias($._signed_numeric_literal, $.unary_expression)),

    _signed_numeric_literal: ($) => seq(field('operator', choice('+', '-')), field('operand', $.numeric_literal)),

    blob_literal: () => /[xX]'([0-9a-fA-F][0-9a-fA-F])*'/,

    // A `#` followed by a digit names a register, which only SQLite's own nested statements may use, and a numbered
    // parameter counts from 1 (`sqlite3ExprAssignVarNumber` in src/expr.c).
    bind_parameter: () =>
      new RegExp(
        `\\?([0-9]*[1-9][0-9]*)?|([:@$](::)*[${IDENTIFIER_PART}]|#((::)+[${IDENTIFIER_PART}]|[${IDENTIFIER_START}$]))([${IDENTIFIER_PART}]|::)*(\\([^\\t\\n\\v\\f\\r )\\x00]*\\))?`,
        'u'
      ),

    // SQLite reads an unterminated block comment as a comment to the end of the input, except for `/*` alone at the end.
    comment: () => token(choice(lineComment, blockComment, /\/\*(([^*\u0000]|\*+[^*/\u0000])+\**|\*+)/)),
  },
});
