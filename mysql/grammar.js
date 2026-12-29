// @ts-check

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// MySQL 8.4 SQL grammar for real-world scripts and dumps. Queries, data manipulation, table definitions, and stored
// programs have structured rules; other statements parse as a generic statement, a word followed by any tokens.

import { commaSep, commaSep1 } from '../common/common.mjs';

// The CLI injects the DSL before loading this grammar.
const { grammar, alias, choice, field, optional, prec, repeat, repeat1, reserved, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

// With contextual reservations, the spelling alias keeps the generated parse table smaller.
/** @param {string} word */
const keyword = (word) => alias(word, word);

/** @param {string} phrase */
const keywords = (phrase) => seq(...phrase.split(' ').map(keyword));

// MySQL's operator precedence, lowest first.
const PREC = {
  ASSIGN: 1,
  OR: 2,
  XOR: 3,
  AND: 4,
  NOT: 5,
  COMPARE: 6,
  // MySQL's parser takes a BETWEEN, IN, LIKE, or MEMBER OF predicate as an operand of comparisons and IS, unlike its
  // manual's precedence table.
  PREDICATE: 7,
  ESCAPE: 8,
  BIT_OR: 9,
  BIT_AND: 10,
  SHIFT: 11,
  ADD: 12,
  MUL: 13,
  BIT_XOR: 14,
  UNARY: 15,
  BANG: 16,
  COLLATE: 17,
  JSON: 18,
};

// MySQL's reserved words that this grammar also uses as keywords, except those that also name built-in functions, such
// as LEFT, or stand for a default value, DEFAULT. Other words are identifiers wherever their keyword is not expected.
const RESERVED = [
  'ADD',
  'ALL',
  'ALTER',
  'AND',
  'AS',
  'ASC',
  'BETWEEN',
  'BINARY',
  'BOTH',
  'BY',
  'CALL',
  'CASE',
  'CHANGE',
  'CHECK',
  'COLLATE',
  'COLUMN',
  'CONDITION',
  'CONSTRAINT',
  'CONTINUE',
  'CREATE',
  'CROSS',
  'CURSOR',
  'DECLARE',
  'DELAYED',
  'DELETE',
  'DESC',
  'DISTINCT',
  'DISTINCTROW',
  'DIV',
  'DROP',
  'EACH',
  'ELSE',
  'ELSEIF',
  'EXISTS',
  'EXIT',
  'FALSE',
  'FOR',
  'FORCE',
  'FOREIGN',
  'FROM',
  'FULLTEXT',
  'FUNCTION',
  'GENERATED',
  'GROUP',
  'HAVING',
  'HIGH_PRIORITY',
  'IGNORE',
  'IN',
  'INDEX',
  'INNER',
  'INOUT',
  'INTERSECT',
  'INTERVAL',
  'INTO',
  'IS',
  'JOIN',
  'KEY',
  'LATERAL',
  'LEADING',
  'LIKE',
  'LIMIT',
  'LOCK',
  'LOOP',
  'LOW_PRIORITY',
  'MATCH',
  'NATURAL',
  'NOT',
  'NULL',
  'OF',
  'ON',
  'OR',
  'ORDER',
  'OUT',
  'OUTER',
  'PARTITION',
  'PRIMARY',
  'PROCEDURE',
  'RANGE',
  'REFERENCES',
  'REGEXP',
  'RETURN',
  'RLIKE',
  'ROWS',
  'SELECT',
  'SEPARATOR',
  'SET',
  'SPATIAL',
  'STORED',
  'STRAIGHT_JOIN',
  'TABLE',
  'THEN',
  'TRAILING',
  'TRIGGER',
  'TRUE',
  'UNDO',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'USE',
  'USING',
  'VIRTUAL',
  'WHEN',
  'WHERE',
  'WHILE',
  'WINDOW',
  'WITH',
  'XOR',
];

// MySQL's identifier characters (`ident_map` in sql/sql_lex.cc).
const IDENTIFIER_PART_WITHOUT_DOLLAR = String.raw`A-Za-z0-9_\u0080-\u{10FFFF}`;
// Identifier characters in which a `$` is followed by another identifier character (or, in a variable, a `.`), so that
// `END$$` and `@v$$` end with the delimiter `$$`.
const IDENTIFIER_PARTS = `([${IDENTIFIER_PART_WITHOUT_DOLLAR}]|\\$+[${IDENTIFIER_PART_WITHOUT_DOLLAR}])`;

/**
 * A quoted literal in which the quote is escaped by doubling it or by a backslash.
 *
 * @param {string} quote
 */
const escapedQuoted = (quote) => `${quote}([^${quote}\\\\]|\\\\(.|\\n)|${quote}${quote})*${quote}`;

const STRING = `(${escapedQuoted("'")}|${escapedQuoted('"')})`;

// A name in backticks, as an identifier or a variable name. MySQL rejects a NUL character in it.
// oxlint-disable-next-line no-control-regex -- excludes NUL.
const QUOTED_IDENTIFIER = /`([^`\u0000]|``)+`/;

/**
 * A word that is an identifier, even a reserved word, wherever no keyword is expected.
 *
 * @param {GrammarSymbols<string>} $
 */
const word = ($) => reserved('none', $.identifier);

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} body
 */
const labeled = ($, body) =>
  seq(optional(seq(field('label', $._name), ':')), body, optional(field('end_label', $._name)));

/** @param {GrammarSymbols<string>} $ */
const assignmentParts = ($) => [field('left', choice($.column_reference, $.variable)), $._assigned_value];

/** @param {GrammarSymbols<string>} $ */
const statementList = ($) => repeat1(seq($._body_statement, ';'));

export default grammar({
  name: 'mysql',
  caseInsensitiveKeywords: true,

  // Scripts for the mysql client set a delimiter such as `$$` with a DELIMITER command to keep the semicolons in the body
  // of a stored program; the scanner reads that command and then the delimiter, which ends a statement as `;` does.
  externals: ($) => [$.delimiter_command, $._custom_delimiter],

  // The mysql client ends a statement at the delimiter wherever it stands, so a state that merges with one accepting
  // `_custom_delimiter` may read it too.
  mergeableExternals: ($) => [$._custom_delimiter],

  extras: ($) => [/[\t\n\v\f\r ]+/, /\uFEFF/, $.comment, $._version_comment_start, $._version_comment_end],

  word: ($) => $.identifier,

  reserved: {
    global: () => RESERVED,
    none: () => [],
  },

  supertypes: ($) => [$._statement],

  inline: ($) => [
    $._routine_characteristic,
    $._delimiter,
    $._generic_token,
    $._table_elements,
    $._collation,
    $._type_arguments,
    $._column_attribute,
    $._not_enforced,
    $._set_quantifier,
    $._select_option,
    $._table_element,
    $._default_value,
    $._export_option,
    $._dotted_name,
  ],

  rules: {
    source_file: ($) =>
      seq(repeat(choice(seq($._statement, $._delimiter), $.delimiter_command, $._delimiter)), optional($._statement)),

    _delimiter: ($) => choice(';', $._custom_delimiter),

    _statement: ($) =>
      choice(
        $.select_statement,
        $.insert_statement,
        $.update_statement,
        $.delete_statement,
        $.create_table_statement,
        $.alter_table_statement,
        $.create_index_statement,
        $.create_view_statement,
        $.create_routine_statement,
        $.create_trigger_statement,
        $.create_event_statement,
        $.alter_event_statement,
        alias($._alter_view_statement, $.generic_statement),
        $.drop_statement,
        $.set_statement,
        $.use_statement,
        $.call_statement,
        $.generic_statement
      ),

    // A statement that this grammar does not structure: a word, or CREATE, ALTER, or DROP, followed by any tokens.
    generic_statement: ($) =>
      prec.right(seq(choice(word($), keyword('CREATE'), keyword('ALTER'), keyword('DROP')), repeat($._generic_token))),

    _generic_token: ($) => choice($._generic_element, ','),

    _generic_element: ($) =>
      choice(
        word($),
        $.quoted_identifier,
        $._literal,
        $.variable,
        $._generic_group,
        '.',
        '=',
        ':=',
        '<',
        '>',
        '<=',
        '>=',
        '<>',
        '!=',
        '+',
        '-',
        '*',
        '/',
        '%',
        '@',
        '?',
        '!',
        '~',
        '&',
        '|',
        '^'
      ),

    _generic_group: ($) => seq('(', repeat($._generic_token), ')'),

    // Stored programs

    _body_statement: ($) =>
      choice(
        $._statement,
        $.declare_statement,
        $.block,
        $.if_statement,
        $.case_statement,
        $.loop_statement,
        $.while_statement,
        $.repeat_statement,
        $.return_statement
      ),

    block: ($) => labeled($, seq(keyword('BEGIN'), optional(statementList($)), keyword('END'))),

    loop_statement: ($) => labeled($, seq(keyword('LOOP'), statementList($), keywords('END LOOP'))),

    while_statement: ($) =>
      labeled(
        $,
        seq(keyword('WHILE'), field('condition', $._expression), keyword('DO'), statementList($), keywords('END WHILE'))
      ),

    repeat_statement: ($) =>
      labeled(
        $,
        seq(
          keyword('REPEAT'),
          statementList($),
          keyword('UNTIL'),
          field('condition', $._expression),
          keywords('END REPEAT')
        )
      ),

    if_statement: ($) =>
      seq(
        keyword('IF'),
        field('condition', $._expression),
        keyword('THEN'),
        statementList($),
        repeat(seq(keyword('ELSEIF'), field('condition', $._expression), keyword('THEN'), statementList($))),
        optional(seq(keyword('ELSE'), statementList($))),
        keywords('END IF')
      ),

    case_statement: ($) =>
      seq(
        $._case_start,
        repeat1(seq(keyword('WHEN'), field('condition', $._expression), keyword('THEN'), statementList($))),
        optional(seq(keyword('ELSE'), statementList($))),
        keywords('END CASE')
      ),

    return_statement: ($) => seq(keyword('RETURN'), $._expression),

    declare_statement: ($) =>
      seq(
        keyword('DECLARE'),
        choice(
          seq(commaSep1(field('name', $._name)), $.data_type, optional(seq(keyword('DEFAULT'), $._expression))),
          seq(field('name', $._name), keywords('CONDITION FOR'), $._condition_value),
          seq(field('name', $._name), keywords('CURSOR FOR'), $.select_statement),
          seq(
            choice(keyword('CONTINUE'), keyword('EXIT'), keyword('UNDO')),
            keyword('HANDLER'),
            keyword('FOR'),
            commaSep1($._condition_value),
            $._body_statement
          )
        )
      ),

    _condition_value: ($) =>
      choice(
        seq(keyword('SQLSTATE'), optional(keyword('VALUE')), $.string_literal),
        seq(keyword('NOT'), $.identifier),
        $.identifier,
        $.numeric_literal
      ),

    // Routines, triggers, and events

    _create_head: ($) =>
      seq(
        keyword('CREATE'),
        optional(keywords('OR REPLACE')),
        repeat(
          choice(
            seq(keyword('ALGORITHM'), '=', word($)),
            seq(keyword('DEFINER'), '=', $.user_name),
            seq(keywords('SQL SECURITY'), word($))
          )
        )
      ),

    user_name: ($) => seq(choice($._name, $.string_literal), optional(choice($.variable, seq('(', ')')))),

    create_routine_statement: ($) =>
      seq(
        $._create_head,
        choice(
          seq(keyword('PROCEDURE'), $._new_name, $.parameter_list),
          seq(keyword('FUNCTION'), $._new_name, $.parameter_list, keyword('RETURNS'), field('return_type', $.data_type))
        ),
        repeat($._routine_characteristic),
        field('body', $._body_statement)
      ),

    parameter_list: ($) => seq('(', commaSep($.parameter), ')'),

    parameter: ($) =>
      seq(
        optional(choice(keyword('IN'), keyword('OUT'), keyword('INOUT'))),
        field('name', $._name),
        field('type', $.data_type)
      ),

    _routine_characteristic: ($) =>
      choice(
        seq(keyword('COMMENT'), $.string_literal),
        keywords('LANGUAGE SQL'),
        seq(optional(keyword('NOT')), keyword('DETERMINISTIC')),
        keywords('CONTAINS SQL'),
        keywords('NO SQL'),
        keywords('READS SQL DATA'),
        keywords('MODIFIES SQL DATA'),
        seq(keywords('SQL SECURITY'), word($))
      ),

    create_trigger_statement: ($) =>
      seq(
        $._create_head,
        keyword('TRIGGER'),
        $._new_name,
        choice(keyword('BEFORE'), keyword('AFTER')),
        choice(keyword('INSERT'), keyword('UPDATE'), keyword('DELETE')),
        keyword('ON'),
        field('table', $.qualified_name),
        keywords('FOR EACH ROW'),
        optional(seq(choice(keyword('FOLLOWS'), keyword('PRECEDES')), $._name)),
        field('body', $._body_statement)
      ),

    create_event_statement: ($) =>
      seq(
        $._create_head,
        keyword('EVENT'),
        $._new_name,
        keywords('ON SCHEDULE'),
        repeat1($._generic_token),
        keyword('DO'),
        field('body', $._body_statement)
      ),

    // ALTER with the definer and security options of an event or view, which tools such as HeidiSQL write.
    _alter_head: ($) =>
      seq(
        keyword('ALTER'),
        repeat(
          choice(
            seq(keyword('ALGORITHM'), '=', word($)),
            seq(keyword('DEFINER'), '=', $.user_name),
            seq(keywords('SQL SECURITY'), word($))
          )
        )
      ),

    // ALTER VIEW keeps its options and query as tokens.
    _alter_view_statement: ($) => seq($._alter_head, keyword('VIEW'), repeat($._generic_token)),

    // ALTER EVENT with a new body keeps its options as tokens but parses the body, which may hold semicolons.
    alter_event_statement: ($) =>
      prec.right(
        seq(
          $._alter_head,
          keyword('EVENT'),
          field('name', $.qualified_name),
          optional(seq(choice(word($), keyword('ON')), repeat($._generic_token))),
          optional(seq(keyword('DO'), field('body', $._body_statement)))
        )
      ),

    // Views and indexes

    create_view_statement: ($) =>
      seq(
        $._view_head,
        keyword('AS'),
        $.select_statement,
        optional(
          seq(keyword('WITH'), optional(choice(keyword('CASCADED'), keyword('LOCAL'))), keywords('CHECK OPTION'))
        )
      ),

    _view_head: ($) => seq($._create_head, keyword('VIEW'), $._new_name, optional($.column_list)),

    create_index_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(choice(keyword('UNIQUE'), keyword('FULLTEXT'), keyword('SPATIAL'))),
        keyword('INDEX'),
        field('name', $._name),
        optional($._index_type),
        keyword('ON'),
        field('table', $.qualified_name),
        $.key_part_list,
        repeat($._generic_token)
      ),

    _index_type: ($) => seq(keyword('USING'), word($)),

    key_part_list: ($) => seq('(', commaSep1($.key_part), ')'),

    key_part: ($) =>
      seq(
        choice(seq($._name, optional(seq('(', $.numeric_literal, ')'))), seq('(', $._expression, ')')),
        optional(choice(keyword('ASC'), keyword('DESC')))
      ),

    // Tables

    // Writing this in its only user takes a larger table.
    _table_elements: ($) => commaSep1($._table_element),

    create_table_statement: ($) =>
      seq(
        $._create_table_head,
        field('name', $.qualified_name),
        choice(
          seq(
            '(',
            $._table_elements,
            ')',
            optional($.table_options),
            optional(seq(optional(keyword('AS')), $.select_statement))
          ),
          seq(keyword('LIKE'), $.qualified_name),
          seq('(', keyword('LIKE'), $.qualified_name, ')'),
          seq(optional($.table_options), optional(keyword('AS')), $.select_statement)
        )
      ),

    _create_table_head: ($) =>
      seq(keyword('CREATE'), optional(keyword('TEMPORARY')), keyword('TABLE'), optional($.if_not_exists)),

    // Table options and partitioning.
    table_options: ($) => prec.right(seq(word($), repeat($._generic_token))),

    _new_name: ($) => seq(optional($.if_not_exists), field('name', $.qualified_name)),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    _table_element: ($) => choice($.column_definition, $.table_constraint),

    column_definition: ($) => seq(field('name', $._name), field('type', $.data_type), repeat($._column_attribute)),

    // Type names and their attributes, such as `INT(11) UNSIGNED` or `VARCHAR(10) CHARACTER SET utf8mb4`.
    data_type: ($) =>
      prec.right(
        seq(
          word($),
          repeat(
            choice(
              word($),
              $._type_arguments,
              seq(keyword('SET'), choice(word($), $.quoted_identifier, $.string_literal)),
              seq(keyword('COLLATE'), $._collation)
            )
          )
        )
      ),

    // A collation name, which MySQL also accepts as a string or as BINARY.
    _collation: ($) => choice($._name, $.string_literal, alias(keyword('BINARY'), $.identifier)),

    _type_arguments: ($) => seq('(', commaSep1(choice($.numeric_literal, $.string_literal)), ')'),

    _column_attribute: ($) =>
      choice(
        keyword('NULL'),
        keywords('NOT NULL'),
        seq(keyword('DEFAULT'), $._default_value),
        keyword('AUTO_INCREMENT'),
        seq(optional(keyword('PRIMARY')), keyword('KEY')),
        prec.right(seq(keyword('UNIQUE'), optional(keyword('KEY')))),
        seq(keyword('COMMENT'), $.string_literal),
        seq(keyword('COLLATE'), $._collation),
        seq(keywords('ON UPDATE'), choice($.column_reference, $.function_call)),
        seq(
          optional(keywords('GENERATED ALWAYS')),
          keyword('AS'),
          '(',
          $._expression,
          ')',
          optional(choice(keyword('VIRTUAL'), keyword('STORED')))
        ),
        $.check_constraint,
        $.references_clause,
        word($),
        $.numeric_literal
      ),

    _default_value: ($) =>
      choice(
        $._literal,
        alias($._signed_number, $.unary_expression),
        $.parenthesized_expression,
        $.column_reference,
        $.function_call
      ),

    _signed_number: ($) => seq(field('operator', choice('-', '+')), field('operand', $.numeric_literal)),

    check_constraint: ($) =>
      seq(keyword('CHECK'), '(', $._expression, ')', optional(choice(keyword('ENFORCED'), $._not_enforced))),

    // One token, so that a column's NOT NULL after a CHECK constraint does not conflict with NOT ENFORCED.
    _not_enforced: () => alias(token(seq('NOT', /\s+/, 'ENFORCED')), 'NOT ENFORCED'),

    references_clause: ($) =>
      prec.right(
        seq(
          keyword('REFERENCES'),
          field('table', $.qualified_name),
          optional($.column_list),
          repeat(
            choice(
              seq(
                keyword('ON'),
                choice(keyword('DELETE'), keyword('UPDATE')),
                choice(
                  keyword('CASCADE'),
                  keyword('RESTRICT'),
                  keywords('SET NULL'),
                  keywords('SET DEFAULT'),
                  keywords('NO ACTION')
                )
              ),
              seq(keyword('MATCH'), word($))
            )
          )
        )
      ),

    table_constraint: ($) =>
      seq(
        optional(seq(keyword('CONSTRAINT'), optional(field('name', $._name)))),
        choice(
          seq($._key_head, $.key_part_list, repeat($._index_option)),
          seq(keywords('FOREIGN KEY'), optional(field('name', $._name)), $.column_list, $.references_clause),
          $.check_constraint
        )
      ),

    _key_head: ($) =>
      seq(
        choice(
          keywords('PRIMARY KEY'),
          seq(
            choice(keyword('UNIQUE'), keyword('FULLTEXT'), keyword('SPATIAL')),
            optional(choice(keyword('INDEX'), keyword('KEY')))
          ),
          keyword('INDEX'),
          keyword('KEY')
        ),
        optional(field('name', $._name)),
        optional($._index_type)
      ),

    // Index options, such as `USING BTREE`, `COMMENT 'text'`, or `INVISIBLE`.
    _index_option: ($) => choice(word($), $.quoted_identifier, $.string_literal, $.numeric_literal, '='),

    alter_table_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(keyword('IGNORE')),
        keyword('TABLE'),
        field('name', $.qualified_name),
        commaSep($.alter_action)
      ),

    alter_action: ($) =>
      choice(
        seq(
          keyword('ADD'),
          optional(keyword('COLUMN')),
          choice(seq($.column_definition, optional($._column_position)), seq('(', commaSep1($._table_element), ')'))
        ),
        seq(keyword('ADD'), $.table_constraint),
        seq(keyword('MODIFY'), optional(keyword('COLUMN')), $.column_definition, optional($._column_position)),
        seq(
          keyword('CHANGE'),
          optional(keyword('COLUMN')),
          field('old_name', $._name),
          $.column_definition,
          optional($._column_position)
        ),
        // A partition operation, whose operands may be a comma-separated list, as in `DROP PARTITION p1, p2`.
        prec.right(seq(choice(keyword('ADD'), word($)), keyword('PARTITION'), repeat(choice($._generic_element, ',')))),
        prec.right(seq(word($), repeat($._generic_element)))
      ),

    _column_position: ($) => choice(keyword('FIRST'), seq(keyword('AFTER'), $._name)),

    drop_statement: ($) =>
      seq(
        keyword('DROP'),
        optional(keyword('TEMPORARY')),
        choice(
          keyword('TABLE'),
          keyword('VIEW'),
          keyword('PROCEDURE'),
          keyword('FUNCTION'),
          keyword('TRIGGER'),
          keyword('EVENT'),
          keyword('DATABASE'),
          keyword('SCHEMA')
        ),
        optional($.if_exists),
        $._qualified_names,
        optional(choice(keyword('CASCADE'), keyword('RESTRICT')))
      ),

    use_statement: ($) => seq(keyword('USE'), field('name', $._name)),

    call_statement: ($) =>
      seq(keyword('CALL'), field('name', $.qualified_name), optional(seq('(', optional($._expressions), ')'))),

    set_statement: ($) =>
      seq(
        keyword('SET'),
        choice(
          commaSep1(alias($._scoped_assignment, $.assignment)),
          seq(
            optional($._variable_scope),
            choice(
              keyword('NAMES'),
              keyword('CHARSET'),
              keywords('CHARACTER SET'),
              keyword('TRANSACTION'),
              keyword('PASSWORD'),
              keyword('ROLE'),
              keywords('DEFAULT ROLE')
            ),
            repeat($._generic_token)
          )
        )
      ),

    _variable_scope: () =>
      choice(keyword('GLOBAL'), keyword('SESSION'), keyword('LOCAL'), keyword('PERSIST'), keyword('PERSIST_ONLY')),

    // Data manipulation

    insert_statement: ($) =>
      seq(
        $._insert_head,
        field('table', $.qualified_name),
        optional($.partition_clause),
        optional(choice($.column_list, seq('(', ')'))),
        $._insert_source
      ),

    _insert_source: ($) =>
      seq(
        choice(
          seq($.values_clause, optional(seq(keyword('AS'), $._name, optional($.column_list)))),
          seq(keyword('SET'), commaSep1($.assignment)),
          $.select_statement
        ),
        optional(seq(keywords('ON DUPLICATE KEY UPDATE'), commaSep1($.assignment)))
      ),

    _insert_head: () =>
      seq(
        choice(keyword('INSERT'), keyword('REPLACE')),
        repeat(choice(keyword('LOW_PRIORITY'), keyword('DELAYED'), keyword('HIGH_PRIORITY'), keyword('IGNORE'))),
        optional(keyword('INTO'))
      ),

    values_clause: ($) => seq(choice(keyword('VALUES'), keyword('VALUE')), commaSep1($.row)),

    _values_start: ($) => seq('(', commaSep($._value)),

    row: ($) => seq(optional(keyword('ROW')), $._values_start, ')'),

    // A value to insert or assign, which may be DEFAULT, the column's default.
    _value: ($) => choice($._expression, alias(keyword('DEFAULT'), $.default)),

    _assigned_value: ($) =>
      seq(choice('=', ':='), field('right', choice($._value, alias(keyword('ON'), $.identifier)))),

    assignment: ($) => seq(...assignmentParts($)),

    // Only SET statements take a variable scope, so a column or table named session or global can be assigned to in
    // data manipulation.
    _scoped_assignment: ($) => seq(optional($._variable_scope), ...assignmentParts($)),

    update_statement: ($) =>
      seq(
        $._update_head,
        $._table_references,
        keyword('SET'),
        commaSep1($.assignment),
        optional($.where_clause),
        optional($.order_by_clause),
        optional($.limit_clause)
      ),

    _update_head: ($) =>
      seq(optional($.with_clause), keyword('UPDATE'), repeat(choice(keyword('LOW_PRIORITY'), keyword('IGNORE')))),

    delete_statement: ($) =>
      seq(
        $._delete_head,
        $._table_references,
        optional(seq(keyword('USING'), $._table_references)),
        optional($.where_clause),
        optional($.order_by_clause),
        optional($.limit_clause)
      ),

    _delete_head: ($) =>
      seq(
        optional($.with_clause),
        keyword('DELETE'),
        repeat(choice(keyword('LOW_PRIORITY'), keyword('QUICK'), keyword('IGNORE'))),
        optional($._qualified_names),
        keyword('FROM')
      ),

    partition_clause: ($) => seq(keyword('PARTITION'), $._names_start, ')'),

    _names_start: ($) => seq('(', commaSep1($._name)),

    column_list: ($) => seq($._names_start, ')'),

    // Queries

    select_statement: ($) =>
      seq(
        optional($.with_clause),
        $._query,
        optional($.order_by_clause),
        optional($.limit_clause),
        repeat($.locking_clause),
        optional($.into_clause)
      ),

    with_clause: ($) => seq(keyword('WITH'), optional(keyword('RECURSIVE')), commaSep1($.common_table_expression)),

    common_table_expression: ($) =>
      seq(field('name', $._name), optional($.column_list), keyword('AS'), '(', $.select_statement, ')'),

    _query: ($) => choice($.select_core, $.parenthesized_query, $.compound_query, $.table_value_constructor),

    // `VALUES ROW(...), ...` as a query, whose rows need ROW, unlike the rows of INSERT. `VALUES ROW` is one token, so
    // that `(VALUES(col))` in an upsert still reads as a call.
    table_value_constructor: ($) =>
      prec.right(
        seq(
          alias(token(seq('VALUES', /\s+/, 'ROW')), 'VALUES ROW'),
          $._values_start,
          ')',
          repeat(seq(',', keyword('ROW'), $._values_start, ')'))
        )
      ),

    parenthesized_query: ($) => seq('(', $.select_statement, ')'),

    compound_query: ($) =>
      choice(
        prec.left(1, seq($._query, $._union_operator, $._query)),
        prec.left(2, seq($._query, keyword('INTERSECT'), optional($._set_quantifier), $._query))
      ),

    _union_operator: ($) => seq(choice(keyword('UNION'), keyword('EXCEPT')), optional($._set_quantifier)),

    _set_quantifier: () => choice(keyword('ALL'), keyword('DISTINCT')),

    // An INTO clause right after the columns belongs to them, not to the statement.
    select_core: ($) =>
      prec.right(
        seq(
          keyword('SELECT'),
          repeat($._select_option),
          commaSep1(choice($.result_column, $.all_columns)),
          optional($.into_clause),
          optional($.from_clause),
          optional($.where_clause),
          optional($.group_by_clause),
          optional($.having_clause),
          optional($.window_clause)
        )
      ),

    _select_option: () =>
      choice(
        keyword('ALL'),
        keyword('DISTINCT'),
        keyword('DISTINCTROW'),
        keyword('HIGH_PRIORITY'),
        keyword('STRAIGHT_JOIN'),
        keyword('SQL_SMALL_RESULT'),
        keyword('SQL_BIG_RESULT'),
        keyword('SQL_BUFFER_RESULT'),
        keyword('SQL_NO_CACHE'),
        keyword('SQL_CALC_FOUND_ROWS')
      ),

    result_column: ($) => seq(field('value', $._expression), optional($._alias)),

    all_columns: ($) =>
      seq(
        optional(
          seq(choice(field('table', $._name), seq(field('schema', $._name), '.', field('table', $._dotted_name))), '.')
        ),
        '*'
      ),

    // ESCAPE lexes as a keyword wherever it may follow a LIKE pattern, so an alias accepts the keyword as a name; the
    // token after it tells the two apart.
    _alias: ($) =>
      seq(
        optional(keyword('AS')),
        field('alias', choice($._name, $.string_literal, alias(keyword('ESCAPE'), $.identifier)))
      ),

    into_clause: ($) =>
      seq(
        keyword('INTO'),
        choice(
          commaSep1(choice($.variable, $._name)),
          seq(choice(keyword('OUTFILE'), keyword('DUMPFILE')), $.string_literal, repeat($._export_option))
        )
      ),

    _export_option: ($) =>
      choice(
        seq(choice(keywords('CHARACTER SET'), keyword('CHARSET')), word($)),
        seq(
          choice(keyword('FIELDS'), keyword('COLUMNS'), keyword('LINES')),
          repeat1(
            seq(
              choice(
                keyword('TERMINATED'),
                seq(optional(keyword('OPTIONALLY')), keyword('ENCLOSED')),
                keyword('ESCAPED'),
                keyword('STARTING')
              ),
              keyword('BY'),
              $.string_literal
            )
          )
        )
      ),

    from_clause: ($) => seq(keyword('FROM'), $._table_references),

    _table_references: ($) => prec.right(seq($._table_reference, repeat($.join))),

    join: ($) =>
      prec.right(
        seq(
          field('operator', $.join_operator),
          $._table_reference,
          optional(choice(seq(keyword('ON'), field('condition', $._expression)), seq(keyword('USING'), $.column_list)))
        )
      ),

    join_operator: () =>
      choice(
        ',',
        keyword('STRAIGHT_JOIN'),
        seq(
          repeat(
            choice(
              keyword('NATURAL'),
              keyword('INNER'),
              keyword('CROSS'),
              keyword('LEFT'),
              keyword('RIGHT'),
              keyword('OUTER')
            )
          ),
          keyword('JOIN')
        )
      ),

    _table_reference: ($) => choice($.table, $.derived_table, $.table_function, $.join_group),

    table: ($) =>
      prec.right(
        seq(field('name', $.qualified_name), optional($.partition_clause), optional($._alias), repeat($.index_hint))
      ),

    index_hint: ($) =>
      seq(
        choice(keyword('USE'), keyword('FORCE'), keyword('IGNORE')),
        choice(keyword('INDEX'), keyword('KEY')),
        optional(seq(keyword('FOR'), choice(keyword('JOIN'), keywords('ORDER BY'), keywords('GROUP BY')))),
        '(',
        commaSep(choice($._name, keyword('PRIMARY'))),
        ')'
      ),

    // MySQL requires the alias, which tells `((SELECT ...)) AS t` from a parenthesized join group.
    derived_table: ($) =>
      prec(1, seq(optional(keyword('LATERAL')), $.parenthesized_query, $._alias, optional($.column_list))),

    // A table function such as JSON_TABLE, whose arguments are not structured.
    table_function: ($) => seq(field('name', $.qualified_name), $._generic_group, optional($._alias)),

    join_group: ($) => seq('(', $._table_references, ')'),

    where_clause: ($) => seq(keyword('WHERE'), field('condition', $._expression)),

    group_by_clause: ($) =>
      prec.right(seq(keywords('GROUP BY'), commaSep1($.ordering_term), optional(keywords('WITH ROLLUP')))),

    having_clause: ($) => seq(keyword('HAVING'), field('condition', $._expression)),

    window_clause: ($) =>
      seq(keyword('WINDOW'), commaSep1(seq(field('name', $._name), keyword('AS'), $._window_start, ')'))),

    order_by_clause: ($) => seq(keywords('ORDER BY'), commaSep1($.ordering_term)),

    ordering_term: ($) => seq(field('value', $._expression), optional(choice(keyword('ASC'), keyword('DESC')))),

    limit_clause: ($) =>
      seq(
        keyword('LIMIT'),
        choice(
          seq(field('offset', $._expression), ',', field('limit', $._expression)),
          seq(field('limit', $._expression), optional(seq(keyword('OFFSET'), field('offset', $._expression))))
        )
      ),

    locking_clause: ($) =>
      choice(
        seq(
          keyword('FOR'),
          choice(keyword('UPDATE'), keyword('SHARE')),
          optional(seq(keyword('OF'), $._qualified_names)),
          optional(choice(keyword('NOWAIT'), keywords('SKIP LOCKED')))
        ),
        keywords('LOCK IN SHARE MODE')
      ),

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
        choice(keyword('ROWS'), keyword('RANGE')),
        choice($.frame_bound, seq(keyword('BETWEEN'), $.frame_bound, keyword('AND'), $.frame_bound))
      ),

    frame_bound: ($) =>
      choice(
        keywords('CURRENT ROW'),
        seq(choice(keyword('UNBOUNDED'), $._expression), choice(keyword('PRECEDING'), keyword('FOLLOWING')))
      ),

    // Expressions

    _expression: ($) =>
      choice(
        $._literal,
        $.column_reference,
        $.variable,
        $.parameter_marker,
        $.parenthesized_expression,
        $.row_expression,
        $.subquery,
        $.exists_expression,
        $.function_call,
        $.case_expression,
        $.match_expression,
        $.interval_expression,
        $.unary_expression,
        $.binary_expression,
        $.is_expression,
        $.like_expression,
        $.between_expression,
        $.in_expression,
        $.collate_expression
      ),

    _expressions: ($) => commaSep1($._expression),

    _qualified_names: ($) => commaSep1($.qualified_name),

    _literal: ($) => choice($.numeric_literal, $.string_literal, $.typed_literal, $.boolean_literal, $.null),

    null: () => keyword('NULL'),

    boolean_literal: () => choice(keyword('TRUE'), keyword('FALSE')),

    column_reference: ($) =>
      choice(
        field('name', $._name),
        seq(field('table', $._name), '.', field('name', $._dotted_name)),
        seq(field('schema', $._name), '.', field('table', $._dotted_name), '.', field('name', $._dotted_name))
      ),

    parameter_marker: () => '?',

    parenthesized_expression: ($) => seq('(', $._expression, ')'),

    row_expression: ($) => seq('(', $._expression, ',', $._expressions, ')'),

    subquery: ($) => prec(1, seq('(', $.select_statement, ')')),

    exists_expression: ($) => seq(keyword('EXISTS'), $.subquery),

    function_call: ($) => seq($._function_name, '(', optional($._call_arguments), ')', optional($.over_clause)),

    _function_name: ($) =>
      choice(
        field('name', choice($._name, alias(keyword('DEFAULT'), $.identifier))),
        seq(field('schema', $._name), '.', field('name', $._dotted_name))
      ),

    _call_arguments: ($) =>
      choice(
        '*',
        seq(
          optional(
            choice(
              keyword('DISTINCT'),
              keyword('DISTINCTROW'),
              keyword('ALL'),
              keyword('BOTH'),
              keyword('LEADING'),
              keyword('TRAILING')
            )
          ),
          $._call_argument_list,
          optional($.order_by_clause),
          optional(seq(keyword('SEPARATOR'), choice($.string_literal, $.numeric_literal)))
        )
      ),

    _call_argument_list: ($) => commaSep1($._call_argument),

    // An argument, or the keyword-separated arguments of CAST, CONVERT, EXTRACT, SUBSTRING, and TRIM.
    _call_argument: ($) =>
      choice(
        seq(
          $._expression,
          optional(
            choice(
              seq(keyword('AS'), $.data_type),
              seq(keyword('USING'), choice(word($), $.string_literal)),
              seq(keyword('FROM'), $._expression, optional(seq(keyword('FOR'), $._expression))),
              seq(keyword('FOR'), $._expression),
              // The clauses of JSON functions, such as `RETURNING type`, `DEFAULT 0 ON EMPTY`, and `ERROR ON ERROR`.
              prec.right(
                seq(
                  choice(keyword('RETURNING'), keyword('DEFAULT'), keyword('NULL'), keyword('ERROR')),
                  repeat($._generic_element)
                )
              )
            )
          )
        ),
        // TRIM without a removal string, such as `TRIM(LEADING FROM s)`.
        seq(keyword('FROM'), $._expression),
        // The type of `CONVERT(expr, BINARY)`, which the token after it tells from the BINARY operator.
        alias(keyword('BINARY'), $.data_type)
      ),

    _window_start: ($) => seq('(', optional($.window_definition)),

    over_clause: ($) => seq(keyword('OVER'), choice($._name, seq($._window_start, ')'))),

    case_expression: ($) => seq($._case_branches, keyword('END')),

    _case_start: ($) => seq(keyword('CASE'), optional(field('operand', $._expression))),

    _case_branches: ($) =>
      seq($._case_start, repeat1($.when_clause), optional(seq(keyword('ELSE'), field('else', $._expression)))),

    when_clause: ($) =>
      seq(keyword('WHEN'), field('condition', $._expression), keyword('THEN'), field('result', $._expression)),

    match_expression: ($) =>
      seq(
        keyword('MATCH'),
        '(',
        commaSep1($.column_reference),
        ')',
        keyword('AGAINST'),
        // The search string and modifier, such as `IN BOOLEAN MODE`.
        $._generic_group
      ),

    interval_expression: ($) => seq(keyword('INTERVAL'), field('value', $._expression), field('unit', word($))),

    unary_expression: ($) =>
      choice(
        prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', $._expression))),
        prec.right(PREC.UNARY, seq(field('operator', choice('-', '+', '~')), field('operand', $._expression))),
        prec.right(PREC.BANG, seq(field('operator', '!'), field('operand', $._expression))),
        prec.right(PREC.COLLATE, seq(field('operator', keyword('BINARY')), field('operand', $._expression)))
      ),

    binary_expression: ($) => {
      /** @type {[number, RuleOrLiteral][]} */
      const operators = [
        [PREC.OR, choice(keyword('OR'), '||')],
        [PREC.XOR, keyword('XOR')],
        [PREC.AND, choice(keyword('AND'), '&&')],
        [PREC.COMPARE, choice('=', '<=>', '<>', '!=', '<', '<=', '>', '>=')],
        [PREC.PREDICATE, keywords('MEMBER OF')],
        [PREC.BIT_OR, '|'],
        [PREC.BIT_AND, '&'],
        [PREC.SHIFT, choice('<<', '>>')],
        [PREC.ADD, choice('+', '-')],
        [PREC.MUL, choice('*', '/', '%', keyword('DIV'), keyword('MOD'))],
        [PREC.BIT_XOR, '^'],
        [PREC.JSON, choice('->', '->>')],
      ];
      return choice(
        prec.right(
          PREC.ASSIGN,
          seq(field('left', $._expression), field('operator', ':='), field('right', $._expression))
        ),
        ...operators.map(([precedence, operator]) =>
          prec.left(
            precedence,
            seq(field('left', $._expression), field('operator', operator), field('right', $._expression))
          )
        ),
        prec.left(
          PREC.COMPARE,
          seq(
            field('left', $._expression),
            field('operator', choice('=', '<>', '!=', '<', '<=', '>', '>=')),
            choice(keyword('ANY'), keyword('SOME'), keyword('ALL')),
            field('right', $.subquery)
          )
        )
      );
    },

    is_expression: ($) =>
      prec.left(
        PREC.COMPARE,
        seq(
          field('value', $._expression),
          keyword('IS'),
          optional(keyword('NOT')),
          choice(keyword('NULL'), keyword('TRUE'), keyword('FALSE'), keyword('UNKNOWN'))
        )
      ),

    collate_expression: ($) =>
      prec.left(PREC.COLLATE, seq(field('value', $._expression), keyword('COLLATE'), field('collation', $._collation))),

    // An ESCAPE belongs to the LIKE whose pattern it follows.
    like_expression: ($) =>
      choice(
        prec.left(PREC.PREDICATE, seq($._like_head, field('right', $._expression))),
        seq(
          $._like_head,
          prec(PREC.ESCAPE, seq(field('right', $._expression), keyword('ESCAPE'))),
          prec.left(PREC.PREDICATE, field('escape', $._expression))
        )
      ),

    _like_head: ($) =>
      prec.left(
        PREC.PREDICATE,
        seq(
          field('left', $._expression),
          field(
            'operator',
            choice(
              seq(optional(keyword('NOT')), choice(keyword('LIKE'), keyword('REGEXP'), keyword('RLIKE'))),
              keywords('SOUNDS LIKE')
            )
          )
        )
      ),

    // The upper bound is itself a predicate, as in `a BETWEEN 1 AND b LIKE c`.
    between_expression: ($) =>
      prec.right(
        PREC.PREDICATE,
        seq(
          field('value', $._expression),
          optional(keyword('NOT')),
          keyword('BETWEEN'),
          field('low', $._expression),
          keyword('AND'),
          field('high', $._expression)
        )
      ),

    in_expression: ($) =>
      prec.left(
        PREC.PREDICATE,
        seq(
          field('value', $._expression),
          optional(keyword('NOT')),
          keyword('IN'),
          // A list is a row or a parenthesized expression, and POSITION(substr IN str) takes a single operand.
          $._expression
        )
      ),

    // Names

    qualified_name: ($) =>
      choice(field('name', $._name), seq(field('schema', $._name), '.', field('name', $._dotted_name))),

    _name: ($) => choice($.identifier, $.quoted_identifier),

    // Reserved words are names after a dot.
    _dotted_name: ($) => choice(word($), $.quoted_identifier),

    // An identifier that starts with a byte order mark, which is white space, would overlap `extras`, and the generator
    // could then hardly merge states that accept different keywords: the Wasm would be 70 % larger.
    identifier: () => new RegExp(`[0-9]*[A-Za-z_\\u0080-\\uFEFE\\uFF00-\\u{10FFFF}]${IDENTIFIER_PARTS}*`, 'u'),

    quoted_identifier: () => QUOTED_IDENTIFIER,

    variable: () =>
      token(
        seq(
          /@@?/,
          choice(
            new RegExp(`([${IDENTIFIER_PART_WITHOUT_DOLLAR}.]|\\$+[${IDENTIFIER_PART_WITHOUT_DOLLAR}.])+`, 'u'),
            new RegExp(STRING),
            QUOTED_IDENTIFIER
          )
        )
      ),

    // Literals

    numeric_literal: () =>
      token(prec(1, choice(/0x[0-9a-fA-F]+/, /0b[01]+/, /([0-9]+(\.[0-9]*)?|\.[0-9]+)([eE][+-]?[0-9]+)?/))),

    // A string, the strings that adjacent string literals concatenate into, or a national, hexadecimal, bit-value, or
    // character set introduced string.
    string_literal: () =>
      token(
        choice(
          new RegExp(`([nN]|_[A-Za-z0-9]+[\\t\\n\\r ]*)?${STRING}([\\t\\n\\r ]*${STRING})*`),
          /(_[A-Za-z0-9]+[\t\n\r ]*)?([xX]'[0-9a-fA-F]*'|[bB]'[01]*')/,
          // A hexadecimal or bit-value number after a character set introducer, such as `_binary 0x4142`.
          /_[A-Za-z0-9]+[\t\n\r ]*(0x[0-9a-fA-F]+|0b[01]+)/
        )
      ),

    typed_literal: () => token(seq(choice('DATE', 'TIME', 'TIMESTAMP'), /[\t\n\r ]*/, new RegExp(STRING))),

    comment: () =>
      token(
        choice(
          // A NUL character is illegal even inside a comment.
          // oxlint-disable-next-line no-control-regex -- excludes NUL.
          /#[^\n\u0000]*/,
          // A newline right after `--` ends the comment.
          // oxlint-disable-next-line no-control-regex -- `--` starts a comment only before white space or a control character.
          /--(\n|[\u0001-\u0009\u000B-\u0020\u007F][^\n\u0000]*)/,
          // A block comment, except one starting with `/*!`, which MySQL executes.
          // oxlint-disable-next-line no-control-regex -- excludes NUL.
          /\/\*(\*|[^!*\u0000][^*\u0000]*\*)(\*|[^*/\u0000][^*\u0000]*\*)*\//,
          // A `/*!` comment gated to version 9.0 or later, which MySQL 8.4 skips, such as the `/*!999999\- enable the
          // sandbox mode */` line that MariaDB's dump tools wrote. MySQL reads six version digits only before white
          // space and five otherwise.
          // oxlint-disable-next-line no-control-regex -- excludes NUL.
          /\/\*!(9[0-9]{4}|(09|[1-9][0-9])[0-9]{4}\s)[^*\u0000]*\*+([^*/\u0000][^*\u0000]*\*+)*\//
        )
      ),

    _version_comment_start: () => /\/\*!([0-9]{6}\s|[0-9]{5})?/,

    _version_comment_end: () => '*/',
  },
});
