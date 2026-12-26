// @ts-check

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// PostgreSQL 18 SQL as it appears in application code and schema scripts: queries, data manipulation, and the common
// schema statements have structured rules, while every other statement, and the options of some structured ones, are
// read as a generic sequence of words, literals, operators, and parenthesized groups up to the next `;`. Rarely written
// clauses inside structured statements are left out for size, so they yield ERROR nodes.

import { commaSep, commaSep1, keyword, keywords } from '../common/common.mjs';

// The CLI injects the DSL before loading this grammar.
const { grammar, alias, choice, field, optional, prec, repeat, repeat1, reserved, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

const PREC = {
  OR: 1,
  AND: 2,
  NOT: 3,
  IS: 4,
  COMPARISON: 5,
  PATTERN: 6,
  // A column default ends before the operators that bind more loosely than the custom ones, so that `NOT` after it
  // starts a `NOT NULL` constraint.
  DEFAULT: 7,
  OP: 8,
  ADDITIVE: 9,
  MULTIPLICATIVE: 10,
  EXPONENT: 11,
  AT: 12,
  COLLATE: 13,
  UNARY: 14,
  CAST: 15,
  POSTFIX: 16,
};

// PostgreSQL 18 `RESERVED_KEYWORD`s: never an unquoted name, except as a column label after `AS` or `.`.
const RESERVED_KEYWORDS = [
  'ALL',
  'ANALYSE',
  'ANALYZE',
  'AND',
  'ANY',
  'ARRAY',
  'AS',
  'ASC',
  'ASYMMETRIC',
  'BOTH',
  'CASE',
  'CAST',
  'CHECK',
  'COLLATE',
  'COLUMN',
  'CONSTRAINT',
  'CREATE',
  'CURRENT_CATALOG',
  'CURRENT_DATE',
  'CURRENT_ROLE',
  'CURRENT_TIME',
  'CURRENT_TIMESTAMP',
  'CURRENT_USER',
  'DEFAULT',
  'DEFERRABLE',
  'DESC',
  'DISTINCT',
  'DO',
  'ELSE',
  'END',
  'EXCEPT',
  'FALSE',
  'FETCH',
  'FOR',
  'FOREIGN',
  'FROM',
  'GRANT',
  'GROUP',
  'HAVING',
  'IN',
  'INITIALLY',
  'INTERSECT',
  'INTO',
  'LATERAL',
  'LEADING',
  'LIMIT',
  'LOCALTIME',
  'LOCALTIMESTAMP',
  'NOT',
  'NULL',
  'OFFSET',
  'ON',
  'ONLY',
  'OR',
  'ORDER',
  'PLACING',
  'PRIMARY',
  'REFERENCES',
  'RETURNING',
  'SELECT',
  'SESSION_USER',
  'SOME',
  'SYMMETRIC',
  'SYSTEM_USER',
  'TABLE',
  'THEN',
  'TO',
  'TRAILING',
  'TRUE',
  'UNION',
  'UNIQUE',
  'USER',
  'USING',
  'VARIADIC',
  'WHEN',
  'WHERE',
  'WINDOW',
  'WITH',
];

/** @param {RuleOrLiteral} rule */
const parens = (rule) => seq('(', rule, ')');

const createHead = () => seq(keyword('CREATE'), optional(seq(keyword('OR'), keyword('REPLACE'))));

export default grammar({
  caseInsensitiveKeywords: true,
  name: 'postgresql',

  extras: ($) => [/[ \t\n\r\f\v]+/, $.comment],

  // The scanner reads the tokens whose extent depends on more than a regular expression. It reads `+` and `-` too,
  // because a run of operator characters ending in them is one operator only when it also holds another character.
  externals: ($) => [
    $.comment,
    $.string_literal,
    $.bit_string_literal,
    $.quoted_identifier,
    $.positional_parameter,
    $.custom_operator,
    '+',
    '-',
    $._illegal_token,
    $._unreachable,
    $._json_options,
    $._type_reference,
  ],

  word: ($) => $.identifier,

  reserved: {
    global: () => RESERVED_KEYWORDS.map(keyword),
    // Generic statement words, column labels, and names after `.`.
    none: () => [],
  },

  supertypes: ($) => [$._statement],

  inline: ($) => [
    $._name,
    $._drop_behavior,
    $._generic_word,
    $._table_element,
    $._constraint_columns,
    $._key_column,
    $._parameter_mode,
    $._set_quantifier,
    $._sort_direction,
  ],

  conflicts: ($) => [[$._query, $._from_item], [$.parenthesized_select, $.subquery], [$._from_item]],

  rules: {
    source_file: ($) => seq(optional($._statement), repeat(seq(';', optional($._statement)))),

    _statement: ($) =>
      choice(
        $._dml_statement,
        $.explain_statement,
        $.create_table_statement,
        $.create_index_statement,
        $.create_view_statement,
        $.create_sequence_statement,
        $.create_function_statement,
        $.create_trigger_statement,
        $.alter_table_statement,
        $.drop_statement,
        $.comment_statement,
        $.grant_statement,
        $.revoke_statement,
        $.set_statement,
        $.begin_statement,
        $.commit_statement,
        $.rollback_statement,
        $.do_statement,
        $.call_statement,
        $.generic_statement
      ),

    _dml_statement: ($) =>
      choice($.select_statement, $.insert_statement, $.update_statement, $.delete_statement, $.merge_statement),

    // MERGE keeps its clauses as a generic token sequence.
    merge_statement: ($) => seq(optional($.with_clause), keyword('MERGE'), $._generic_tail),

    // =========================================================================
    // Generic statements
    // =========================================================================

    generic_statement: ($) =>
      seq(choice($._generic_word, createHead(), keyword('ALTER'), keyword('DROP')), optional($._generic_tail)),

    _generic_tail: ($) => repeat1(choice($._generic_token, ',')),

    _generic_token: ($) =>
      choice(
        $._generic_word,
        $.quoted_identifier,
        $._literal,
        $.positional_parameter,
        $.custom_operator,
        $._illegal,
        alias($._generic_group, $.generic_group),
        '+',
        '-',
        '*',
        '/',
        '%',
        '^',
        '<',
        '>',
        '=',
        '<=',
        '>=',
        '<>',
        '!=',
        '=>',
        ':=',
        '::',
        ':',
        '.',
        alias($._generic_bracket_group, $.generic_group)
      ),

    _generic_group: ($) => parens(optional($._generic_tail)),

    // Brackets are balanced like parentheses, so that a comma inside `ARRAY[a, b]` stays in its group.
    _generic_bracket_group: ($) => seq('[', optional($._generic_tail), ']'),

    _generic_word: ($) => reserved('none', $.identifier),

    explain_statement: ($) =>
      seq(
        keyword('EXPLAIN'),
        optional(alias($._generic_group, $.generic_group)),
        optional(choice(keyword('ANALYZE'), keyword('ANALYSE'))),
        optional(keyword('VERBOSE')),
        $._dml_statement
      ),

    set_statement: ($) => seq(keyword('SET'), $._generic_tail),

    grant_statement: ($) => seq(keyword('GRANT'), $._generic_tail),

    revoke_statement: ($) => seq(keyword('REVOKE'), $._generic_tail),

    begin_statement: ($) => seq(choice(keyword('BEGIN'), keyword('START')), optional($._generic_tail)),

    commit_statement: ($) => seq(choice(keyword('COMMIT'), keyword('END')), optional($._generic_tail)),

    rollback_statement: ($) => seq(choice(keyword('ROLLBACK'), keyword('ABORT')), optional($._generic_tail)),

    comment_statement: ($) =>
      seq(keywords('COMMENT ON'), $._generic_tail, keyword('IS'), field('comment', choice($.string_literal, $.null))),

    do_statement: ($) =>
      seq(keyword('DO'), optional($.language_clause), field('body', $.string_literal), optional($.language_clause)),

    language_clause: ($) => seq(keyword('LANGUAGE'), field('name', choice($._name, $.string_literal))),

    call_statement: ($) => seq(keyword('CALL'), $.function_call),

    // =========================================================================
    // Schema statements
    // =========================================================================

    create_table_statement: ($) =>
      seq(
        $._create_table_head,
        field('name', $.qualified_name),
        choice(
          seq(parens(commaSep($._table_element)), optional($._generic_tail)),
          seq(optional($.column_list), $._words_as, $.select_statement, optional($.with_data)),
          $._word_tail
        )
      ),

    _create_table_head: ($) =>
      seq(keyword('CREATE'), optional($.temporary), keyword('TABLE'), optional($.if_not_exists)),

    _words_as: ($) => seq(optional($._word_tail), keyword('AS')),

    // Options that start with a word, which keeps them apart from a parenthesized list.
    _word_tail: ($) => seq($._generic_word, optional($._generic_tail)),

    with_data: () => seq(keyword('WITH'), optional(keyword('NO')), keyword('DATA')),

    temporary: () => choice(keyword('TEMP'), keyword('TEMPORARY'), keyword('UNLOGGED')),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    _table_element: ($) => choice($.column_definition, $._table_constraint, $.like_clause),

    like_clause: ($) =>
      seq(
        keyword('LIKE'),
        field('table', $.qualified_name),
        repeat(seq(choice(keyword('INCLUDING'), keyword('EXCLUDING')), choice($._name, keyword('ALL'))))
      ),

    column_definition: ($) => seq(field('name', $._name), field('type', $.type_name), repeat($._column_constraint)),

    _column_constraint: ($) =>
      choice(
        $.constraint_name,
        $.default_constraint,
        $.null_constraint,
        $.not_null_constraint,
        $.primary_key_constraint,
        $.unique_constraint,
        $.check_constraint,
        $.references_clause,
        $.deferrable_clause,
        $.collate_clause,
        $.generated_constraint,
        $.storage_clause
      ),

    storage_clause: ($) => seq(choice(keyword('STORAGE'), keyword('COMPRESSION')), choice($._name, keyword('DEFAULT'))),

    constraint_name: ($) => seq(keyword('CONSTRAINT'), field('name', $._name)),

    default_constraint: ($) => prec(PREC.DEFAULT, seq(keyword('DEFAULT'), field('value', $._expression))),

    null_constraint: ($) => $.null,

    not_null_constraint: () => keywords('NOT NULL'),

    primary_key_constraint: ($) => seq(keywords('PRIMARY KEY'), optional($._index_parameters)),

    unique_constraint: ($) => seq(keyword('UNIQUE'), optional($._nulls_distinct), optional($._index_parameters)),

    check_constraint: ($) => seq(keyword('CHECK'), $._expression_start, ')', optional(keywords('NO INHERIT'))),

    collate_clause: ($) => seq(keyword('COLLATE'), field('collation', $.qualified_name)),

    generated_constraint: ($) =>
      seq(
        keyword('GENERATED'),
        choice(keyword('ALWAYS'), keywords('BY DEFAULT')),
        keyword('AS'),
        choice(
          seq($._expression_start, ')', optional(choice(keyword('STORED'), keyword('VIRTUAL')))),
          seq(keyword('IDENTITY'), optional(alias($._generic_group, $.generic_group)))
        )
      ),

    references_clause: ($) =>
      seq(
        keyword('REFERENCES'),
        field('table', $.qualified_name),
        optional(alias($._key_column_list, $.column_list)),
        repeat(choice($.referential_action, seq(keyword('MATCH'), choice(keyword('FULL'), $._name))))
      ),

    referential_action: ($) =>
      seq(
        keyword('ON'),
        choice(keyword('DELETE'), keyword('UPDATE')),
        choice(
          keyword('CASCADE'),
          keyword('RESTRICT'),
          keywords('NO ACTION'),
          seq(keyword('SET'), choice($.null, keyword('DEFAULT')), optional($.column_list))
        )
      ),

    deferrable_clause: () =>
      choice(
        seq(optional(keyword('NOT')), choice(keyword('DEFERRABLE'), keyword('ENFORCED'))),
        seq(keyword('INITIALLY'), choice(keyword('DEFERRED'), keyword('IMMEDIATE')))
      ),

    _table_constraint: ($) =>
      seq(
        optional($.constraint_name),
        choice($.table_constraint, $.foreign_key_constraint),
        repeat($.deferrable_clause),
        optional(keywords('NOT VALID'))
      ),

    table_constraint: ($) =>
      choice(
        seq(keywords('PRIMARY KEY'), $._constraint_columns),
        seq(keyword('UNIQUE'), optional($._nulls_distinct), $._constraint_columns),
        seq(keyword('CHECK'), $._expression_start, ')', optional(keywords('NO INHERIT'))),
        seq(keywords('NOT NULL'), $._name, optional(keywords('NO INHERIT'))),
        seq(keyword('EXCLUDE'), repeat1($._generic_token))
      ),

    _constraint_columns: ($) =>
      choice(
        seq(alias($._key_column_list, $.column_list), optional($._index_parameters)),
        seq(keywords('USING INDEX'), $._name)
      ),

    _index_parameters: ($) =>
      repeat1(
        choice(
          seq(keyword('INCLUDE'), $.column_list),
          seq(keyword('WITH'), alias($._generic_group, $.generic_group)),
          seq(keywords('USING INDEX TABLESPACE'), $._name)
        )
      ),

    _nulls_distinct: () => seq(keyword('NULLS'), optional(keyword('NOT')), keyword('DISTINCT')),

    foreign_key_constraint: ($) =>
      seq(keywords('FOREIGN KEY'), alias($._key_column_list, $.column_list), $.references_clause),

    column_list: ($) => parens($._names),

    _key_column_list: ($) => parens($._key_columns),

    _key_columns: ($) =>
      choice($._key_column, seq($._key_columns, ',', $._key_column), seq($._key_columns, keywords('WITHOUT OVERLAPS'))),

    // PERIOD is not reserved, so a column may have that name.
    _key_column: ($) => choice($._name, seq(keyword('PERIOD'), $._name), alias(keyword('PERIOD'), $.identifier)),

    // VALUES is not reserved, so a column may be named values, even first in an INSERT column list, where VALUES would
    // otherwise start a parenthesized source query.
    _insert_column_list: ($) => parens(commaSep1(choice($._name, alias(keyword('VALUES'), $.identifier)))),

    create_index_statement: ($) =>
      seq(
        $._index_head,
        $._index_elements_start,
        ')',
        repeat(
          choice(
            seq(keyword('INCLUDE'), $.column_list),
            $._nulls_distinct,
            seq(keyword('WITH'), alias($._generic_group, $.generic_group)),
            seq(keyword('TABLESPACE'), $._name)
          )
        ),
        optional($.where_clause)
      ),

    _index_head: ($) =>
      seq($._index_name, keyword('ON'), $._only_table, optional(seq(keyword('USING'), field('method', $._name)))),

    _index_name: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('UNIQUE')),
        keyword('INDEX'),
        optional(keyword('CONCURRENTLY')),
        optional(seq(optional($.if_not_exists), field('name', $._name)))
      ),

    _index_elements_start: ($) => seq('(', commaSep1($.index_element)),

    index_element: ($) =>
      seq(
        field('value', $._expression),
        optional(seq(field('operator_class', $.qualified_name), optional(alias($._generic_group, $.generic_group)))),
        optional($._sort_direction),
        optional($._nulls_order)
      ),

    create_view_statement: ($) =>
      seq(
        $._view_kind,
        field('name', $.qualified_name),
        optional($.column_list),
        $._words_as,
        $.select_statement,
        optional(
          choice(
            $.with_data,
            seq(keyword('WITH'), optional(choice(keyword('CASCADED'), keyword('LOCAL'))), keywords('CHECK OPTION'))
          )
        )
      ),

    _view_kind: ($) =>
      seq(
        createHead(),
        optional($.temporary),
        choice(
          seq(optional(keyword('RECURSIVE')), keyword('VIEW')),
          seq(keywords('MATERIALIZED VIEW'), optional($.if_not_exists))
        )
      ),

    create_sequence_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($.temporary),
        keyword('SEQUENCE'),
        optional($.if_not_exists),
        field('name', $.qualified_name),
        optional($._generic_tail)
      ),

    create_function_statement: ($) =>
      seq(
        createHead(),
        choice(keyword('FUNCTION'), keyword('PROCEDURE')),
        field('name', $.qualified_name),
        '(',
        optional($._parameters),
        ')',
        repeat(
          choice(
            $.returns_clause,
            keywords('RETURNS NULL ON NULL INPUT'),
            $.function_body,
            $.atomic_body,
            $._generic_token,
            ','
          )
        )
      ),

    atomic_body: ($) =>
      seq(
        keywords('BEGIN ATOMIC'),
        repeat(seq(optional(choice($._dml_statement, $.return_statement)), ';')),
        keyword('END')
      ),

    return_statement: ($) => seq(keyword('RETURN'), $._expression),

    _parameters: ($) => commaSep1($.parameter),

    returns_clause: ($) =>
      seq(
        keyword('RETURNS'),
        choice(
          prec.right(seq(optional(keyword('SETOF')), $.type_name, optional(alias($._type_reference, '%TYPE')))),
          seq(keyword('TABLE'), '(', $._parameters, ')')
        )
      ),

    parameter: ($) =>
      seq(
        $._parameter_type,
        optional(alias($._type_reference, '%TYPE')),
        optional(seq(choice(keyword('DEFAULT'), '='), field('default', $._expression)))
      ),

    _parameter_type: ($) =>
      seq(
        optional($._parameter_mode),
        optional(field('name', $._name)),
        optional($._parameter_mode),
        field('type', $.type_name)
      ),

    _parameter_mode: () => choice(keyword('IN'), keyword('OUT'), keyword('INOUT'), keyword('VARIADIC')),

    function_body: ($) => prec.right(seq(keyword('AS'), $.string_literal, optional(seq(',', $.string_literal)))),

    create_trigger_statement: ($) =>
      seq(
        $._trigger_head,
        $.trigger_event,
        repeat(seq(keyword('OR'), $.trigger_event)),
        keyword('ON'),
        field('table', $.qualified_name),
        repeat(
          choice(
            $._generic_word,
            seq(keyword('FROM'), $.qualified_name),
            $.quoted_identifier,
            $.deferrable_clause,
            seq(keyword('FOR'), optional(keyword('EACH')), choice(keyword('ROW'), keyword('STATEMENT'))),
            seq(keyword('WHEN'), $._expression_start, ')')
          )
        ),
        keyword('EXECUTE'),
        choice(keyword('FUNCTION'), keyword('PROCEDURE')),
        $.function_call
      ),

    _trigger_head: ($) =>
      seq(
        createHead(),
        optional(keyword('CONSTRAINT')),
        keyword('TRIGGER'),
        field('name', $._name),
        choice(keyword('BEFORE'), keyword('AFTER'), keywords('INSTEAD OF'))
      ),

    trigger_event: ($) =>
      choice(
        keyword('INSERT'),
        keyword('DELETE'),
        keyword('TRUNCATE'),
        seq(keyword('UPDATE'), optional(seq(keyword('OF'), $._names)))
      ),

    alter_table_statement: ($) =>
      seq(
        keywords('ALTER TABLE'),
        optional($.if_exists),
        $._only_name,
        optional('*'),
        commaSep1($._alter_table_action)
      ),

    _alter_table_action: ($) =>
      choice(
        $.add_column,
        $.add_constraint,
        $.drop_column,
        $.drop_constraint,
        $.alter_column,
        $.alter_constraint,
        $.rename_action,
        alias($._word_action, $.generic_action)
      ),

    alter_constraint: ($) =>
      seq(keywords('ALTER CONSTRAINT'), field('name', $._name), repeat(choice($.deferrable_clause, $._generic_word))),

    _word_action: ($) => seq($._generic_word, repeat($._generic_token)),

    add_column: ($) => seq(keyword('ADD'), optional(keyword('COLUMN')), optional($.if_not_exists), $.column_definition),

    add_constraint: ($) => seq(keyword('ADD'), $._table_constraint),

    drop_column: ($) =>
      seq(
        keyword('DROP'),
        optional(keyword('COLUMN')),
        optional($.if_exists),
        field('name', $._name),
        optional($._drop_behavior)
      ),

    drop_constraint: ($) =>
      seq(keywords('DROP CONSTRAINT'), optional($.if_exists), field('name', $._name), optional($._drop_behavior)),

    alter_column: ($) =>
      seq(
        $._alter_column_head,
        field('name', $._name),
        choice(
          seq(
            optional(keywords('SET DATA')),
            keyword('TYPE'),
            field('type', $.type_name),
            optional($.collate_clause),
            optional(seq(keyword('USING'), $._expression))
          ),
          seq(keywords('SET DEFAULT'), field('default', $._expression)),
          seq(choice(keyword('SET'), keyword('DROP')), keywords('NOT NULL')),
          keywords('DROP DEFAULT'),
          seq(optional(choice(keyword('SET'), keyword('DROP'))), $._word_action),
          seq(keyword('SET'), alias($._generic_group, $.generic_group)),
          seq(keyword('ADD'), $.generated_constraint)
        )
      ),

    _alter_column_head: () => seq(keyword('ALTER'), optional(keyword('COLUMN'))),

    rename_action: ($) =>
      seq(
        keyword('RENAME'),
        optional(seq(optional(choice(keyword('COLUMN'), keyword('CONSTRAINT'))), field('name', $._name))),
        keyword('TO'),
        field('new_name', $._name)
      ),

    _drop_behavior: () => choice(keyword('CASCADE'), keyword('RESTRICT')),

    drop_statement: ($) =>
      seq(
        keyword('DROP'),
        choice(
          keyword('TABLE'),
          keyword('VIEW'),
          keywords('MATERIALIZED VIEW'),
          seq(keyword('INDEX'), optional(keyword('CONCURRENTLY'))),
          keyword('SEQUENCE')
        ),
        optional($.if_exists),
        commaSep1($.qualified_name),
        optional($._drop_behavior)
      ),

    // =========================================================================
    // Data manipulation
    // =========================================================================

    insert_statement: ($) =>
      seq(
        $._insert_head,
        optional(alias($._insert_column_list, $.column_list)),
        optional(seq(keyword('OVERRIDING'), choice(keyword('SYSTEM'), keyword('USER')), keyword('VALUE'))),
        choice(keywords('DEFAULT VALUES'), $.select_statement),
        optional($.on_conflict_clause),
        optional($.returning_clause)
      ),

    _insert_head: ($) =>
      seq(
        optional($.with_clause),
        keywords('INSERT INTO'),
        field('table', $.qualified_name),
        optional(seq(keyword('AS'), field('alias', $._name)))
      ),

    on_conflict_clause: ($) =>
      seq(
        keywords('ON CONFLICT'),
        optional(
          choice(
            seq($._index_elements_start, ')', optional($.where_clause)),
            seq(keywords('ON CONSTRAINT'), field('constraint', $._name))
          )
        ),
        keyword('DO'),
        choice(keyword('NOTHING'), seq(keyword('UPDATE'), $.set_clause, optional($.where_clause)))
      ),

    update_statement: ($) =>
      seq(
        $._update_head,
        $.set_clause,
        optional($.from_clause),
        optional($.where_clause),
        optional($.returning_clause)
      ),

    _update_head: ($) => seq(optional($.with_clause), keyword('UPDATE'), $._target_table),

    _delete_head: ($) => seq(optional($.with_clause), keywords('DELETE FROM'), $._target_table),

    _only_table: ($) => seq(optional(keyword('ONLY')), field('table', $.qualified_name)),

    _only_name: ($) => seq(optional(keyword('ONLY')), field('name', $.qualified_name)),

    _target_table: ($) =>
      seq($._only_table, optional('*'), optional(seq(optional(keyword('AS')), field('alias', $._name)))),

    set_clause: ($) => seq(keyword('SET'), commaSep1($.assignment)),

    assignment: ($) =>
      seq(
        field('left', choice(seq($.qualified_name, optional($.subscript)), $.column_list)),
        '=',
        field('right', $._expression)
      ),

    delete_statement: ($) =>
      seq(
        $._delete_head,
        optional(seq(keyword('USING'), $._join_list)),
        optional($.where_clause),
        optional($.returning_clause)
      ),

    returning_clause: ($) => seq(keyword('RETURNING'), commaSep1($._select_target)),

    // =========================================================================
    // Queries
    // =========================================================================

    select_statement: ($) =>
      seq(
        optional($.with_clause),
        $._query,
        optional($.order_by_clause),
        repeat(choice($.limit_clause, $.offset_clause, $.fetch_clause, $.locking_clause))
      ),

    _query: ($) => choice($.select_clause, $.values_clause, $.table_query, $.parenthesized_select, $.compound_query),

    // `TABLE t`, short for `SELECT * FROM t`.
    table_query: ($) => seq(keyword('TABLE'), $._only_table, optional('*')),

    parenthesized_select: ($) => parens($.select_statement),

    compound_query: ($) =>
      choice(
        prec.left(1, seq($._query, choice(keyword('UNION'), keyword('EXCEPT')), optional($._set_quantifier), $._query)),
        prec.left(2, seq($._query, keyword('INTERSECT'), optional($._set_quantifier), $._query))
      ),

    _set_quantifier: () => choice(keyword('ALL'), keyword('DISTINCT')),

    with_clause: ($) => seq(keyword('WITH'), optional(keyword('RECURSIVE')), commaSep1($.common_table_expression)),

    common_table_expression: ($) =>
      seq(
        field('name', $._name),
        optional($.column_list),
        keyword('AS'),
        optional(seq(optional(keyword('NOT')), keyword('MATERIALIZED'))),
        parens($._dml_statement),
        optional($.search_clause),
        optional($.cycle_clause)
      ),

    // The traversal order of a recursive common table expression.
    search_clause: ($) =>
      seq(
        keyword('SEARCH'),
        choice(keyword('DEPTH'), keyword('BREADTH')),
        keywords('FIRST BY'),
        $._names,
        keyword('SET'),
        $._name
      ),

    // The cycle detection of a recursive common table expression.
    cycle_clause: ($) =>
      seq(
        keyword('CYCLE'),
        $._names,
        keyword('SET'),
        $._name,
        optional(seq(keyword('TO'), $._expression, keyword('DEFAULT'), $._expression)),
        keyword('USING'),
        $._name
      ),

    values_clause: ($) => seq(keyword('VALUES'), commaSep1($.row)),

    row: ($) => parens($._expressions),

    select_clause: ($) =>
      prec.right(
        seq(
          $._select_head,
          commaSep($._select_target),
          repeat(
            choice($.into_clause, $.from_clause, $.where_clause, $.group_by_clause, $.having_clause, $.window_clause)
          )
        )
      ),

    _select_head: ($) =>
      prec.right(
        seq(keyword('SELECT'), optional(seq(keyword('DISTINCT'), optional(seq(keyword('ON'), parens($._expressions))))))
      ),

    into_clause: ($) =>
      seq(keyword('INTO'), optional($.temporary), optional(keyword('TABLE')), field('table', $.qualified_name)),

    _select_target: ($) => choice($.select_target, alias('*', $.all_columns)),

    select_target: ($) => seq(field('value', $._expression), optional($._alias)),

    _alias: ($) => choice(seq(keyword('AS'), field('alias', $._label)), field('alias', $._name)),

    from_clause: ($) => seq(keyword('FROM'), $._join_list),

    _join_list: ($) => seq($._from_item, repeat(choice(seq(',', $._from_item), $.join_clause))),

    // A join that takes a condition may nest the joins written before it, as in `a JOIN b JOIN c ON p ON q`; a cross or
    // natural join takes none, so an `ON` after it belongs to the enclosing statement, as in `ON CONFLICT`.
    join_clause: ($) =>
      choice(
        prec.right(
          seq(
            optional($._join_kind),
            keyword('JOIN'),
            $._from_item,
            repeat($.join_clause),
            optional(choice(seq(keyword('ON'), $._condition), seq(keyword('USING'), $.column_list)))
          )
        ),
        seq(choice(keyword('CROSS'), seq(keyword('NATURAL'), optional($._join_kind))), keyword('JOIN'), $._from_item)
      ),

    _join_kind: () =>
      choice(
        keyword('INNER'),
        seq(choice(keyword('LEFT'), keyword('RIGHT'), keyword('FULL')), optional(keyword('OUTER')))
      ),

    _from_item: ($) =>
      seq(
        optional(keyword('LATERAL')),
        choice(
          $.table_reference,
          seq(choice($.function_call, $.rows_from), optional(keywords('WITH ORDINALITY'))),
          $.parenthesized_select,
          $.parenthesized_join
        ),
        optional($._table_alias),
        optional($.tablesample_clause)
      ),

    // `ROWS FROM (` is one token, so that a table named rows, even with an alias starting with `from`, still parses.
    rows_from: ($) =>
      seq(
        alias(token(seq(keyword('ROWS'), /\s+/, keyword('FROM'), /\s*\(/)), 'ROWS FROM ('),
        commaSep1(seq($.function_call, optional(seq(keyword('AS'), $.column_definition_list)))),
        ')'
      ),

    tablesample_clause: ($) =>
      seq(
        keyword('TABLESAMPLE'),
        field('method', $.qualified_name),
        $.argument_list,
        optional(seq(keyword('REPEATABLE'), $._expression_start, ')'))
      ),

    table_reference: ($) => seq($._only_name, optional('*')),

    parenthesized_join: ($) => parens($._join_list),

    // A function returning `record` takes a column definition list, such as `AS x(a int)` or `AS (a int)`.
    _table_alias: ($) =>
      choice(
        seq(
          choice(seq(keyword('AS'), field('alias', $._label)), field('alias', $._name)),
          optional(choice($.column_list, $.column_definition_list))
        ),
        seq(keyword('AS'), $.column_definition_list)
      ),

    column_definition_list: ($) => parens(commaSep1(seq($._name, $.type_name, optional($.collate_clause)))),

    where_clause: ($) => seq(keyword('WHERE'), $._condition),

    group_by_clause: ($) => seq(keywords('GROUP BY'), commaSep1($._grouping_element)),

    _grouping_element: ($) =>
      choice(
        $._expression,
        seq('(', ')'),
        seq(
          // One token, so that a column named grouping, such as the output of GROUPING(), still reads as a name.
          alias(token(seq(keyword('GROUPING'), /\s+/, keyword('SETS'))), 'GROUPING SETS'),
          parens(commaSep1($._grouping_element))
        )
      ),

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
        optional(
          seq(
            keyword('EXCLUDE'),
            choice(keywords('CURRENT ROW'), keyword('GROUP'), keyword('TIES'), keywords('NO OTHERS'))
          )
        )
      ),

    frame_bound: ($) =>
      choice(
        keywords('CURRENT ROW'),
        seq(choice(keyword('UNBOUNDED'), $._expression), choice(keyword('PRECEDING'), keyword('FOLLOWING')))
      ),

    order_by_clause: ($) => seq(keywords('ORDER BY'), commaSep1($.ordering_term)),

    ordering_term: ($) =>
      seq(
        field('value', $._expression),
        optional(choice($._sort_direction, seq(keyword('USING'), choice($._operator, $.operator_invocation)))),
        optional($._nulls_order)
      ),

    _sort_direction: () => choice(keyword('ASC'), keyword('DESC')),

    _nulls_order: () => seq(keyword('NULLS'), choice(keyword('FIRST'), keyword('LAST'))),

    limit_clause: ($) => seq(keyword('LIMIT'), choice(keyword('ALL'), $._expression)),

    offset_clause: ($) =>
      prec.right(seq(keyword('OFFSET'), $._expression, optional(choice(keyword('ROW'), keyword('ROWS'))))),

    fetch_clause: ($) =>
      seq(
        keyword('FETCH'),
        choice(keyword('FIRST'), keyword('NEXT')),
        optional($._expression),
        choice(keyword('ROW'), keyword('ROWS')),
        choice(keyword('ONLY'), keywords('WITH TIES'))
      ),

    locking_clause: ($) =>
      seq(
        $._lock_strength,
        optional(seq(keyword('OF'), commaSep1($.qualified_name))),
        optional(choice(keyword('NOWAIT'), keywords('SKIP LOCKED')))
      ),

    _lock_strength: () =>
      seq(
        keyword('FOR'),
        choice(keyword('UPDATE'), keyword('SHARE'), keywords('NO KEY UPDATE'), keywords('KEY SHARE'))
      ),

    // =========================================================================
    // Expressions
    // =========================================================================

    _expression: ($) =>
      choice(
        $._literal,
        // Bare CURRENT_SCHEMA is a value; with parentheses it is a call of the function of that name.
        alias(keyword('CURRENT_SCHEMA'), $.current_value),
        alias($.qualified_name, $.column_reference),
        $.positional_parameter,
        $.typed_literal,
        $.current_value,
        $.parenthesized_expression,
        $.row_expression,
        $.subquery,
        $.exists_expression,
        // EXISTS is not reserved, so a column or table may be named exists.
        alias($._exists_column_reference, $.column_reference),
        $.array_expression,
        $.quantified_expression,
        $.function_call,
        $.cast_expression,
        $.case_expression,
        $.field_selection,
        $.subscript_expression,
        $.unary_expression,
        $.binary_expression,
        $.null_test_expression,
        $.between_expression,
        $.collate_expression,
        alias(keyword('DEFAULT'), $.default),
        $._illegal
      ),

    _expressions: ($) => commaSep1($._expression),

    _expression_start: ($) => seq('(', $._expression),

    _condition: ($) => field('condition', $._expression),

    _literal: ($) => choice($.numeric_literal, $.string_literal, $.bit_string_literal, $.boolean_literal, $.null),

    // A token that PostgreSQL's lexer rejects, which the scanner reports where a literal may appear. It never completes
    // a rule, so it always leaves an error.
    _illegal: ($) => seq($._illegal_token, $._unreachable),

    null: () => keyword('NULL'),

    boolean_literal: () => choice(keyword('TRUE'), keyword('FALSE')),

    current_value: ($) =>
      seq(
        choice(
          keyword('CURRENT_CATALOG'),
          keyword('CURRENT_DATE'),
          keyword('CURRENT_ROLE'),
          keyword('CURRENT_USER'),
          keyword('SESSION_USER'),
          keyword('SYSTEM_USER'),
          keyword('USER'),
          keyword('CURRENT_TIME'),
          keyword('CURRENT_TIMESTAMP'),
          keyword('LOCALTIME'),
          keyword('LOCALTIMESTAMP')
        ),
        optional(parens($.numeric_literal))
      ),

    // One token, so that an expression before `WITH DATA` (`CREATE MATERIALIZED VIEW v AS SELECT a::timestamp WITH
    // DATA`) does not conflict with a type such as `TIMESTAMP WITH TIME ZONE`.
    time_zone_suffix: () =>
      token(seq(choice(keyword('WITH'), keyword('WITHOUT')), /\s+/, keyword('TIME'), /\s+/, keyword('ZONE'))),

    typed_literal: ($) =>
      prec.right(
        seq(
          field('type', $.qualified_name),
          optional($.time_zone_suffix),
          field('value', $.string_literal),
          optional($.interval_fields)
        )
      ),

    // The fields of an interval type or literal, such as `DAY TO SECOND(3)`.
    interval_fields: ($) => prec.right(seq($._interval_field, optional(seq(keyword('TO'), $._interval_field)))),

    _interval_field: ($) =>
      prec.right(
        seq(
          choice(
            keyword('YEAR'),
            keyword('MONTH'),
            keyword('DAY'),
            keyword('HOUR'),
            keyword('MINUTE'),
            keyword('SECOND')
          ),
          optional(parens($.numeric_literal))
        )
      ),

    parenthesized_expression: ($) => seq($._expression_start, ')'),

    row_expression: ($) => seq($._expression_start, ',', $._expressions, ')'),

    subquery: ($) => parens($.select_statement),

    _exists_column_reference: ($) =>
      prec.right(seq(alias(keyword('EXISTS'), $.identifier), repeat(seq('.', $._label)))),

    exists_expression: ($) => seq(keyword('EXISTS'), $.subquery),

    array_expression: ($) => seq(keyword('ARRAY'), choice($.array_elements, $.subquery)),

    _array_element: ($) => choice($._expression, $.array_elements),

    array_elements: ($) => seq('[', commaSep($._array_element), ']'),

    quantified_expression: ($) =>
      seq(choice(keyword('ANY'), keyword('SOME'), keyword('ALL')), parens(choice($.select_statement, $._expression))),

    function_call: ($) => prec.right($._call),

    _call: ($) =>
      choice(
        seq(
          field('name', choice($.qualified_name, alias(keyword('CURRENT_SCHEMA'), $.qualified_name))),
          field('arguments', $.argument_list)
        ),
        seq(
          $._call,
          choice(
            seq(keywords('WITHIN GROUP'), parens($.order_by_clause)),
            seq(keyword('FILTER'), parens($.where_clause)),
            seq(keyword('OVER'), choice($._name, seq($._window_start, ')')))
          )
        )
      ),

    // Special forms such as `EXTRACT(YEAR FROM t)`, `SUBSTRING(s FROM 1 FOR 2)`, and `TRIM(BOTH 'x' FROM s)` separate
    // their arguments with keywords.
    argument_list: ($) => parens(optional($._arguments)),

    _arguments: ($) =>
      choice(
        alias('*', $.all_columns),
        seq(
          optional(keyword('DISTINCT')),
          $._argument_items,
          optional(
            seq(
              $.order_by_clause,
              // The null policy and result type of JSON_ARRAYAGG.
              optional(seq(choice(keyword('ABSENT'), keyword('NULL'), keyword('RETURNING')), repeat($._generic_token)))
            )
          )
        ),
        // A SQL/JSON constructor without arguments, such as `JSON_OBJECT(RETURNING jsonb)`.
        seq(choice(keyword('RETURNING'), keyword('WITH')), repeat($._generic_token))
      ),

    _argument_items: ($) => commaSep1($._argument),

    _argument: ($) =>
      choice(
        seq(
          optional(choice(keyword('VARIADIC'), keyword('BOTH'), keyword('LEADING'), keyword('TRAILING'))),
          $._expression,
          repeat(seq(choice(keyword('FROM'), keyword('FOR'), keyword('PLACING')), $._expression)),
          optional($._argument_clauses)
        ),
        seq(optional(choice(keyword('BOTH'), keyword('LEADING'), keyword('TRAILING'))), keyword('FROM'), $._expression),
        $.named_argument
      ),

    // The clauses of SQL/JSON and XML functions, such as `VALUE v`, `: v`, `RETURNING jsonb`, `NULL ON NULL`, and
    // `PASSING x COLUMNS (...)`, kept as tokens.
    _argument_clauses: ($) => prec.right(seq(choice($._generic_word, ':'), repeat($._generic_token))),

    named_argument: ($) => seq(field('name', $._name), choice('=>', ':='), field('value', $._expression)),

    cast_expression: ($) =>
      choice(
        seq(keyword('CAST'), '(', field('value', $._expression), keyword('AS'), field('type', $.type_name), ')'),
        prec.left(PREC.CAST, seq(field('value', $._expression), '::', field('type', $.type_name)))
      ),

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

    field_selection: ($) =>
      prec(PREC.POSTFIX, seq(field('value', $.parenthesized_expression), '.', field('field', $._label))),

    subscript_expression: ($) => prec(PREC.POSTFIX, seq(field('value', $._expression), $.subscript)),

    subscript: ($) => seq($._subscript_bounds, ']'),

    _subscript_bounds: ($) => seq('[', optional($._expression), optional(seq(':', optional($._expression)))),

    unary_expression: ($) =>
      choice(
        prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', $._expression))),
        prec.right(PREC.UNARY, seq(field('operator', $._additive_operator), field('operand', $._expression))),
        prec.right(PREC.OP, seq(field('operator', $.custom_operator), field('operand', $._expression)))
      ),

    binary_expression: ($) => {
      /** @type {[number, RuleOrLiteral][]} */
      const operators = [
        [PREC.OR, keyword('OR')],
        [PREC.AND, keyword('AND')],
        [PREC.IS, $._is_operator],
        [PREC.COMPARISON, $._comparison_operator],
        [PREC.PATTERN, $._pattern_operator],
        [PREC.OP, $._custom_operator],
        [PREC.ADDITIVE, $._additive_operator],
        [PREC.MULTIPLICATIVE, $._multiplicative_operator],
        [PREC.EXPONENT, '^'],
        [PREC.AT, keywords('AT TIME ZONE')],
      ];
      return choice(
        ...operators.map(([precedence, operator]) =>
          prec.left(
            precedence,
            seq(field('left', $._expression), field('operator', operator), field('right', $._expression))
          )
        ),
        // `IS JSON OBJECT WITH UNIQUE KEYS` and `IS NFC NORMALIZED` read their words as one token, so that the words do
        // not follow every expression.
        prec.left(
          PREC.IS,
          seq(
            field('left', $._expression),
            field('operator', seq(keyword('IS'), optional(keyword('NOT')))),
            field(
              'right',
              alias(
                choice(
                  $._json_options,
                  token(seq(choice(...['NFC', 'NFD', 'NFKC', 'NFKD'].map(keyword)), /\s+/, keyword('NORMALIZED')))
                ),
                $.identifier
              )
            )
          )
        )
      );
    },

    _is_operator: () => prec.right(seq(keyword('IS'), optional(keyword('NOT')), optional(keywords('DISTINCT FROM')))),

    // `ESCAPE` binds as a pattern operator, so that it applies to the pattern match before it. `OVERLAPS` compares two
    // periods.
    _pattern_operator: () =>
      choice(
        seq(optional(keyword('NOT')), choice(keyword('IN'), keyword('LIKE'), keyword('ILIKE'), keywords('SIMILAR TO'))),
        keyword('ESCAPE'),
        keyword('OVERLAPS')
      ),

    _comparison_operator: () => choice('=', '<>', '!=', '<', '<=', '>', '>='),

    _additive_operator: () => choice('+', '-'),

    _multiplicative_operator: () => choice('*', '/', '%'),

    _custom_operator: ($) => choice($.custom_operator, $.operator_invocation),

    operator_invocation: ($) => seq(keyword('OPERATOR'), parens(seq(repeat(seq($._name, '.')), $._operator))),

    _operator: ($) => choice('+', '-', '*', '/', '%', '^', '<', '>', '=', '<=', '>=', '<>', '!=', $.custom_operator),

    between_expression: ($) =>
      prec.left(
        PREC.PATTERN,
        seq(
          field('value', $._expression),
          $._between_operator,
          field('low', $._expression),
          keyword('AND'),
          field('high', $._expression)
        )
      ),

    _between_operator: () =>
      seq(optional(keyword('NOT')), keyword('BETWEEN'), optional(choice(keyword('SYMMETRIC'), keyword('ASYMMETRIC')))),

    null_test_expression: ($) =>
      prec.left(PREC.IS, seq(field('value', $._expression), choice(keyword('ISNULL'), keyword('NOTNULL')))),

    collate_expression: ($) =>
      prec.left(
        PREC.COLLATE,
        seq(field('value', $._expression), keyword('COLLATE'), field('collation', $.qualified_name))
      ),

    // =========================================================================
    // Types and names
    // =========================================================================

    _signed_number: ($) => seq(optional('-'), $.numeric_literal),

    type_name: ($) => prec.right($._type),

    // `_type`, `_dotted_name`, and `_call` call themselves on the left, which takes fewer states than `repeat`. The
    // runtime does not balance such rules, so walking a long one takes quadratic time: write only constructs that are
    // short in real SQL this way, never lists.
    _type: ($) =>
      choice(
        $._name,
        keywords('DOUBLE PRECISION'),
        seq(
          $._type,
          choice(
            seq('.', $._label),
            keyword('VARYING'),
            parens(commaSep1(choice($._signed_number, $.string_literal, $._name))),
            $.time_zone_suffix,
            $.interval_fields,
            seq('[', optional($.numeric_literal), ']'),
            keyword('ARRAY')
          )
        )
      ),

    qualified_name: ($) => prec.right($._dotted_name),

    _dotted_name: ($) => choice($._name, seq($._dotted_name, '.', $._label)),

    _names: ($) => commaSep1($._name),

    _name: ($) => choice($.identifier, $.quoted_identifier),

    // A column label may also be a reserved keyword.
    _label: ($) => choice(reserved('none', $.identifier), $.quoted_identifier, alias('*', $.all_columns)),

    identifier: () => /[A-Za-z_\u0080-\u{10FFFF}][A-Za-z0-9_$\u0080-\u{10FFFF}]*/u,

    numeric_literal: () =>
      /0[xX]_?[0-9a-fA-F](_?[0-9a-fA-F])*|0[oO]_?[0-7](_?[0-7])*|0[bB]_?[01](_?[01])*|([0-9](_?[0-9])*(\.([0-9](_?[0-9])*)?)?|\.[0-9](_?[0-9])*)([eE][+-]?[0-9](_?[0-9])*)?/,
  },
});
