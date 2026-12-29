// @ts-check

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// Oracle Database SQL and PL/SQL as it appears in application code: queries, DML, the DDL of schema scripts, and PL/SQL
// units. Administrative statements and some clauses are accepted as generic token sequences instead of being parsed
// precisely, and other rarely written clauses are left out for size, so they yield ERROR nodes.

import { commaSep, commaSep1, keyword, keywords } from '../common/common.mjs';

// The CLI injects the DSL before loading this grammar.
const { grammar, alias, choice, field, optional, prec, repeat, repeat1, reserved, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

// `**` binds tighter than unary `+` and `-` (PL/SQL Language Reference, Operator Precedence).
const PREC = {
  OR: 1,
  AND: 2,
  NOT: 3,
  COMPARISON: 4,
  ADDITIVE: 5,
  MULTIPLICATIVE: 6,
  UNARY: 7,
  EXPONENT: 8,
  AT_TIME_ZONE: 9,
  COLLATE: 10,
  POSTFIX: 11,
};

// The words of Oracle's reserved words (`V$RESERVED_WORDS.RESERVED = 'Y'`) that this grammar uses as keywords.
const RESERVED = [
  'ADD',
  'ALL',
  'ALTER',
  'AND',
  'ANY',
  'AS',
  'ASC',
  'BETWEEN',
  'BY',
  'CHECK',
  'COLUMN',
  'COMMENT',
  'CONNECT',
  'CREATE',
  'CURRENT',
  'DEFAULT',
  'DELETE',
  'DESC',
  'DISTINCT',
  'DROP',
  'ELSE',
  'EXISTS',
  'FOR',
  'FROM',
  'GRANT',
  'GROUP',
  'HAVING',
  'IMMEDIATE',
  'IN',
  'INDEX',
  'INSERT',
  'INTERSECT',
  'INTO',
  'IS',
  'LIKE',
  'LOCK',
  'MINUS',
  'MODIFY',
  'NOAUDIT',
  'NOT',
  'NOWAIT',
  'NULL',
  'OF',
  'ON',
  'OPTION',
  'OR',
  'ORDER',
  'PRIOR',
  'RENAME',
  'REVOKE',
  'ROW',
  'SELECT',
  'SET',
  'START',
  'TABLE',
  'THEN',
  'TO',
  'TRIGGER',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'VALUES',
  'VIEW',
  'WHERE',
  'WITH',
];

// The words of RESERVED that PL/SQL does not reserve (PL/SQL Language Reference, PL/SQL Reserved Words), so that they
// may name a packaged subprogram, as in `PROCEDURE delete`.
const PLSQL_NONRESERVED = new Set([
  'ADD',
  'COLUMN',
  'COMMENT',
  'CURRENT',
  'DELETE',
  'EXISTS',
  'IMMEDIATE',
  'MODIFY',
  'NOAUDIT',
  'PRIOR',
  'RENAME',
  'ROW',
  'SET',
  'TRIGGER',
]);

const IDENTIFIER_START = String.raw`A-Za-z\u0080-\uFEFE\uFF00-\u{10FFFF}`;
const IDENTIFIER_PART = String.raw`A-Za-z0-9_$#\u0080-\u{10FFFF}`;
// SQL*Plus replaces `&name` and `&&name` before it runs a statement. A period right after the name ends it, so
// `&owner..t` stands for a table in the schema that `owner` holds.
const SUBSTITUTION_VARIABLE = String.raw`&&?[${IDENTIFIER_PART}]+\.?`;

/** @param {RuleOrLiteral} rule */
const parens = (rule) => seq('(', rule, ')');

/**
 * @param {number} precedence
 * @param {RuleOrLiteral} operand
 * @param {RuleOrLiteral} operator
 */
const binary = (precedence, operand, operator) =>
  prec.left(precedence, seq(field('left', operand), field('operator', operator), field('right', operand)));

/** @param {GrammarSymbols<string>} $ */
const orReplace = ($) => optional($._or_replace);

export default grammar({
  caseInsensitiveKeywords: true,
  name: 'oracle',

  extras: ($) => [/[\t\n\v\f\r ]+/, /\uFEFF/, $.comment],

  externals: ($) => [
    $._illegal_token,
    $._error_sentinel,
    $.comment,
    $.string_literal,
    $.quoted_identifier,
    $._number,
    $.size_literal,
    $.bind_variable,
    $._json_options,
    $._slash_line,
    $._generalized_invocation_start,
    $.sqlplus_command,
    $._constructor_new,
    $._bare_constructor_new,
  ],

  // SQL*Plus ends a statement at a `/` alone on its line wherever it stands, so a state that merges with one accepting
  // `_slash_line` may read it too.
  mergeableExternals: ($) => [$._slash_line],

  word: ($) => $.identifier,

  // The set with the highest index applies where several meet, so a word that may be any word wins there.
  reserved: {
    global: () => RESERVED.map(keyword),
    plsql: () => RESERVED.filter((word) => !PLSQL_NONRESERVED.has(word)).map(keyword),
    any_word: () => [],
  },

  supertypes: ($) => [$._statement],

  inline: ($) => [
    $._call_suffix,
    $._generic_token,
    $._token,
    $._word,
    $._cycle_value,
    $._insert_target,
    $._default_value,
    $._plsql_statement,
    $._conditional_token,
    $._column_item,
    $._declaration,
    $._plsql_name,
    $._plsql_unit,
  ],

  conflicts: ($) => [
    [$._insert_into],
    [$.create_table_statement],
    [$.table_reference],
    [$._table_primary],
    [$.select_item],
    [$.create_package_statement, $._body_name],
  ],

  rules: {
    // SQL*Plus runs the statement before a line holding only `/`, which therefore ends a statement without `;`.
    source_file: ($) =>
      seq(
        repeat(
          choice(seq($._statement, choice(';', alias($._slash_line, '/'))), $._plsql_unit, $.sqlplus_command, ';', '/')
        ),
        optional($._statement)
      ),

    _statement: ($) =>
      choice(
        $._dml_statement,
        $.create_table_statement,
        $.alter_table_statement,
        $.create_index_statement,
        $.create_view_statement,
        $.materialized_view_log_statement,
        $.create_type_statement,
        $.drop_statement,
        $.comment_statement,
        $.generic_statement
      ),

    _dml_statement: ($) =>
      choice($.select_statement, $.insert_statement, $.update_statement, $.delete_statement, $.merge_statement),

    // Statements whose structure this grammar does not model: a leading keyword and the tokens up to the terminator.
    generic_statement: ($) =>
      prec.right(
        seq(
          choice(
            seq(keyword('CREATE'), orReplace($), optional($._editionable)),
            keyword('ALTER'),
            keyword('DROP'),
            keyword('GRANT'),
            keyword('REVOKE'),
            keyword('AUDIT'),
            keyword('NOAUDIT'),
            keyword('TRUNCATE'),
            keyword('RENAME'),
            keyword('LOCK'),
            keyword('SET'),
            keyword('COMMIT'),
            keyword('ROLLBACK'),
            keyword('SAVEPOINT'),
            keyword('CALL'),
            keyword('EXPLAIN'),
            keyword('ANALYZE'),
            keyword('FLASHBACK'),
            keyword('PURGE'),
            keyword('ASSOCIATE'),
            keyword('DISASSOCIATE'),
            keyword('ADMINISTER')
          ),
          repeat($._generic_token)
        )
      ),

    // Braces and brackets nest in a generic statement, as in the `JSON{...}` and `[...]` constructors of a duality view.
    _generic_token: ($) => choice($._element_atom, ',', alias($._generic_group, $.token_group)),

    _generic_group: ($) =>
      choice(
        seq('(', repeat($._generic_token), ')'),
        seq('{', repeat($._generic_token), '}'),
        seq('[', repeat($._generic_token), ']')
      ),

    // Any token but the statement terminator; parentheses nest.
    _token: ($) => choice($._element_token, ','),

    // Any token but a comma and the statement terminator.
    _element_token: ($) => choice($._element_atom, $.token_group),

    _element_atom: ($) =>
      choice(
        $._word,
        $.quoted_identifier,
        $.string_literal,
        $.numeric_literal,
        $.size_literal,
        $.bind_variable,
        $.inquiry_directive,
        '=',
        '!=',
        '<>',
        '^=',
        '~=',
        '<',
        '<=',
        '>',
        '>=',
        '+',
        '-',
        '*',
        '/',
        '**',
        '||',
        '.',
        '..',
        ':',
        ':=',
        '=>',
        '%',
        '@',
        '?'
      ),

    token_group: ($) => parens(repeat($._token)),

    // Clauses that this grammar keeps as tokens, which start with a word.
    _options: ($) => prec.right(seq($._word, repeat($._token))),

    // Options that may hold AS, such as `REFERENCING NEW AS n` in a trigger or `AUTHID CURRENT_USER AS OBJECT` in a
    // type, where no clause after them starts with AS.
    _options_with_as: ($) => prec.right(seq($._word, repeat(choice($._token, keyword('AS'))))),

    _word: ($) => reserved('any_word', $.identifier),

    _or_replace: () => keywords('OR REPLACE'),

    _editionable: () => choice(keyword('EDITIONABLE'), keyword('NONEDITIONABLE')),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    // =========================================================================
    // Queries
    // =========================================================================

    select_statement: ($) =>
      prec.right(
        seq(
          optional($.with_clause),
          $._query,
          optional($.order_by_clause),
          optional($.offset_clause),
          optional($.fetch_clause),
          optional($.for_update_clause)
        )
      ),

    with_clause: ($) =>
      seq(
        keyword('WITH'),
        choice(
          seq(repeat1(alias($._subprogram_definition, $.subprogram_definition)), commaSep($.common_table_expression)),
          commaSep1($.common_table_expression)
        )
      ),

    common_table_expression: ($) =>
      seq(
        field('name', $._name),
        optional($.column_list),
        keyword('AS'),
        parens($.select_statement),
        optional($.search_clause),
        optional($.cycle_clause)
      ),

    // The traversal order of a recursive common table expression.
    search_clause: ($) =>
      seq(
        keyword('SEARCH'),
        choice(keyword('DEPTH'), keyword('BREADTH')),
        keywords('FIRST BY'),
        commaSep1($.ordering_term),
        keyword('SET'),
        $._name
      ),

    // The cycle detection of a recursive common table expression.
    cycle_clause: ($) =>
      seq(
        keyword('CYCLE'),
        commaSep1($._name),
        keyword('SET'),
        $._name,
        keyword('TO'),
        $._cycle_value,
        keyword('DEFAULT'),
        $._cycle_value
      ),

    _cycle_value: ($) => choice($.string_literal, $.numeric_literal),

    _query: ($) => choice($.select_core, $.compound_query, prec(1, $.subquery)),

    compound_query: ($) =>
      prec.left(
        seq(
          field('left', $._query),
          field(
            'operator',
            choice(
              seq(
                choice(keyword('UNION'), keyword('INTERSECT'), keyword('MINUS'), keyword('EXCEPT')),
                optional(keyword('ALL'))
              )
            )
          ),
          field('right', $._query)
        )
      ),

    select_core: ($) =>
      prec.right(
        seq(
          keyword('SELECT'),
          optional(choice(keyword('DISTINCT'), keyword('UNIQUE'), keyword('ALL'))),
          commaSep1($.select_item),
          optional($.into_clause),
          optional($.from_clause),
          optional($.where_clause),
          repeat($.hierarchical_clause),
          optional($.group_by_clause),
          optional($.having_clause)
        )
      ),

    select_item: ($) =>
      choice(
        '*',
        $.all_columns,
        seq(
          field('value', $._expression),
          optional(
            choice(
              seq(optional(keyword('AS')), field('alias', $._name)),
              field('alias', alias(choice(keyword('LOG'), keyword('OFFSET')), $.identifier))
            )
          )
        )
      ),

    all_columns: ($) => seq($._dotted_name, '.', '*'),

    into_clause: ($) => seq(optional(keywords('BULK COLLECT')), keyword('INTO'), $._expressions),

    from_clause: ($) => seq(keyword('FROM'), commaSep1($._table_expression)),

    _table_expression: ($) => choice($._table_primary, $.join),

    pivot_table: ($) => seq($._table_primary, $.pivot_clause, optional($._alias)),

    _table_primary: ($) =>
      choice(
        $.table_reference,
        seq(optional(keyword('LATERAL')), $.subquery, optional($._source_alias)),
        seq(alias(choice($._table_call, $._parenthesized_table_call), $.function_call), optional($._source_alias)),
        parens(choice($.join, $.table_reference)),
        $.pivot_table
      ),

    table_reference: ($) =>
      seq(
        $._linked_table_name,
        optional($.partition_extension),
        optional($.sample_clause),
        optional($.flashback_query_clause),
        optional($._source_alias)
      ),

    _linked_table_name: ($) => seq(field('table', $.object_name), optional(seq('@', $._dotted_name))),

    // A PIVOT or UNPIVOT clause kept as tokens.
    pivot_clause: ($) =>
      seq(
        choice(
          seq(keyword('PIVOT'), optional(keyword('XML'))),
          seq(keyword('UNPIVOT'), optional(seq(choice(keyword('INCLUDE'), keyword('EXCLUDE')), keyword('NULLS'))))
        ),
        $.token_group
      ),

    sample_clause: ($) =>
      seq(
        keyword('SAMPLE'),
        optional(keyword('BLOCK')),
        parens($._expression),
        optional(seq(keyword('SEED'), parens($._expression)))
      ),

    flashback_query_clause: ($) => seq(keywords('AS OF'), choice(keyword('TIMESTAMP'), keyword('SCN')), $._expression),

    // A table alias named like a table suffix keyword; the token after it tells the two apart.
    _source_alias: ($) => choice($._alias, $._keyword_alias),

    _keyword_alias: ($) =>
      field(
        'alias',
        choice(
          alias(keyword('SAMPLE'), $.identifier),
          alias(keyword('PARTITION'), $.identifier),
          alias(keyword('SUBPARTITION'), $.identifier),
          alias(keyword('PIVOT'), $.identifier),
          alias(keyword('UNPIVOT'), $.identifier),
          alias(keyword('LOG'), $.identifier)
        )
      ),

    // `t PARTITION FOR` reads FOR as part of the partition extension, not FOR UPDATE after an alias.
    partition_extension: ($) =>
      prec(1, seq(choice(keyword('PARTITION'), keyword('SUBPARTITION')), optional(keyword('FOR')), $.expression_list)),

    // A table function or SQL macro may be called in parentheses, as in `FROM (pkg.macro(x)) m`.
    _parenthesized_table_call: ($) => parens($._table_call),

    _table_call: ($) =>
      seq(field('function', choice(alias(keyword('TABLE'), $.identifier), $.object_name)), $.argument_list),

    _alias: ($) => field('alias', $._name),

    join: ($) =>
      prec.left(
        seq(
          field('left', $._table_expression),
          choice(
            seq(
              $._join_operator,
              field('right', $._table_primary),
              optional(
                choice(seq(keyword('ON'), field('condition', $._expression)), seq(keyword('USING'), $.column_list))
              )
            ),
            seq(choice(keyword('CROSS'), keyword('OUTER')), keyword('APPLY'), field('right', $._table_primary))
          )
        )
      ),

    _join_operator: () =>
      seq(
        optional(keyword('NATURAL')),
        optional(
          choice(
            keyword('INNER'),
            seq(choice(keyword('LEFT'), keyword('RIGHT'), keyword('FULL')), optional(keyword('OUTER'))),
            keyword('CROSS')
          )
        ),
        keyword('JOIN')
      ),

    where_clause: ($) => seq(keyword('WHERE'), $._expression),

    hierarchical_clause: ($) =>
      choice(
        seq(keywords('START WITH'), $._expression),
        seq(keywords('CONNECT BY'), optional(keyword('NOCYCLE')), $._expression)
      ),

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

    having_clause: ($) => seq(keyword('HAVING'), $._expression),

    order_by_clause: ($) =>
      seq(keyword('ORDER'), optional(keyword('SIBLINGS')), keyword('BY'), commaSep1($.ordering_term)),

    ordering_term: ($) =>
      seq(
        $._expression,
        optional(choice(keyword('ASC'), keyword('DESC'))),
        optional(seq(keyword('NULLS'), choice(keyword('FIRST'), keyword('LAST'))))
      ),

    offset_clause: ($) => seq(keyword('OFFSET'), $._expression, choice(keyword('ROW'), keyword('ROWS'))),

    fetch_clause: ($) =>
      seq(
        keyword('FETCH'),
        choice(keyword('FIRST'), keyword('NEXT')),
        optional(seq($._expression, optional(keyword('PERCENT')))),
        choice(keyword('ROW'), keyword('ROWS')),
        choice(keyword('ONLY'), keywords('WITH TIES'))
      ),

    for_update_clause: ($) =>
      prec.right(
        seq(
          keywords('FOR UPDATE'),
          optional(seq(keyword('OF'), commaSep1($.column_reference))),
          optional(choice(keyword('NOWAIT'), seq(keyword('WAIT'), $._expression), keywords('SKIP LOCKED')))
        )
      ),

    // =========================================================================
    // DML
    // =========================================================================

    insert_statement: ($) =>
      seq(
        keyword('INSERT'),
        choice(
          seq(
            $._insert_into,
            choice($.values_clause, $.select_statement),
            optional($.returning_clause),
            optional($.error_logging_clause)
          ),
          seq(
            choice(keyword('ALL'), keyword('FIRST')),
            repeat1(choice($._insert_target, seq(keyword('WHEN'), $._expression, keyword('THEN')), keyword('ELSE'))),
            $.select_statement
          )
        )
      ),

    _insert_into: ($) =>
      seq(keyword('INTO'), field('table', $._dml_target), optional($._dml_alias), optional($.column_list)),

    _insert_target: ($) => seq($._insert_into, optional($.values_clause)),

    values_clause: ($) =>
      seq(keyword('VALUES'), commaSep1(choice(parens(commaSep1($._value)), $.column_reference, $.function_call))),

    _value: ($) => choice($._expression, alias(keyword('DEFAULT'), $.default)),

    update_statement: ($) =>
      seq(
        keyword('UPDATE'),
        field('table', $._dml_target),
        optional($._dml_alias),
        $.set_clause,
        optional($.from_clause),
        optional($._dml_where),
        optional($.returning_clause),
        optional($.error_logging_clause)
      ),

    set_clause: ($) => seq(keyword('SET'), commaSep1($.assignment)),

    // `ROW = record` updates a whole row from a PL/SQL record.
    assignment: ($) =>
      seq(
        field('left', choice($.column_reference, $.column_list, alias(keyword('ROW'), $.identifier))),
        '=',
        field('right', $._value)
      ),

    delete_statement: ($) =>
      seq(
        $._delete_head,
        field('table', $._dml_target),
        optional($._dml_alias),
        optional($.from_clause),
        optional($._dml_where),
        optional($.returning_clause),
        optional($.error_logging_clause)
      ),

    _delete_head: () => seq(keyword('DELETE'), optional(keyword('FROM'))),

    // A DML target may have the alias log, which the token after it tells from LOG ERRORS.
    _dml_alias: ($) => choice($._alias, field('alias', alias(keyword('LOG'), $.identifier))),

    _dml_target: ($) =>
      choice(
        seq($.object_name, optional(seq('@', $._dotted_name)), optional($.partition_extension)),
        $.subquery,
        alias($._table_collection, $.function_call)
      ),

    _table_collection: ($) => seq(field('function', alias(keyword('TABLE'), $.identifier)), $.argument_list),

    _dml_where: ($) => choice($.where_clause, $.current_of_clause),

    current_of_clause: ($) => seq(keywords('WHERE CURRENT OF'), $._name),

    returning_clause: ($) =>
      seq(
        choice(keyword('RETURN'), keyword('RETURNING')),
        $._expressions,
        optional(keywords('BULK COLLECT')),
        keyword('INTO'),
        $._expressions
      ),

    merge_statement: ($) =>
      seq(
        keywords('MERGE INTO'),
        field('table', $._dml_target),
        optional($._dml_alias),
        keyword('USING'),
        field('source', $._table_primary),
        keyword('ON'),
        field('condition', $._expression),
        repeat1($.merge_when_clause),
        optional($.returning_clause),
        optional($.error_logging_clause)
      ),

    error_logging_clause: ($) => prec.right(seq(keywords('LOG ERRORS'), repeat($._element_word))),

    merge_when_clause: ($) =>
      seq(
        keyword('WHEN'),
        choice(
          seq(
            keyword('MATCHED'),
            keyword('THEN'),
            keyword('UPDATE'),
            $.set_clause,
            optional($.where_clause),
            optional(seq(keyword('DELETE'), $.where_clause))
          ),
          seq(keywords('NOT MATCHED THEN INSERT'), optional($.column_list), $.values_clause, optional($.where_clause))
        )
      ),

    // =========================================================================
    // DDL
    // =========================================================================

    create_table_statement: ($) =>
      prec.right(
        seq(
          $._create_table_head,
          field('name', $.object_name),
          optional($.table_element_list),
          optional(seq($._word, repeat(choice($._token, keyword('AS'))))),
          optional(seq(keyword('AS'), $.select_statement))
        )
      ),

    _create_table_head: ($) =>
      seq(
        keyword('CREATE'),
        optional(seq(choice(keyword('GLOBAL'), keyword('PRIVATE')), keyword('TEMPORARY'))),
        keyword('TABLE'),
        optional($.if_not_exists)
      ),

    table_element_list: ($) => parens(commaSep1(choice($.column_definition, $.table_constraint))),

    column_definition: ($) =>
      prec.right(
        seq(
          field('name', $._name),
          optional(field('type', $.type_name)),
          optional(seq(keyword('COLLATE'), $._name)),
          repeat($._column_item)
        )
      ),

    _column_item: ($) => prec.right($._column_item_words),

    _column_item_words: ($) =>
      choice(
        seq($._default_head, $._default_value),
        seq(keyword('CONSTRAINT'), $._name),
        keywords('NOT NULL'),
        keyword('NULL'),
        keyword('VISIBLE'),
        keyword('INVISIBLE'),
        keyword('ENCRYPT'),
        keywords('PRIMARY KEY'),
        keyword('UNIQUE'),
        $.references_clause,
        seq(keyword('CHECK'), parens($._expression)),
        seq(
          optional(
            seq(
              keyword('GENERATED'),
              optional(choice(keyword('ALWAYS'), seq(keywords('BY DEFAULT'), optional(keywords('ON NULL')))))
            )
          ),
          keyword('AS'),
          choice(keyword('IDENTITY'), parens($._expression))
        ),
        seq($._column_item_words, $._element_word)
      ),

    _default_head: () =>
      seq(
        keyword('DEFAULT'),
        optional(
          seq(
            keywords('ON NULL'),
            optional(seq(keywords('FOR INSERT'), choice(keyword('ONLY'), keywords('AND UPDATE'))))
          )
        )
      ),

    _default_value: ($) => prec(PREC.COMPARISON + 1, $._expression),

    // Words of constraint states, storage, and other options after a column or constraint clause. A word may be
    // qualified, as in `USING INDEX "APP"."ORDERS_PK"`.
    _element_word: ($) =>
      choice(
        prec.right(seq(choice($._word, $.quoted_identifier), repeat(seq('.', $._name)))),
        $.numeric_literal,
        $.string_literal,
        $.token_group
      ),

    table_constraint: ($) => prec.right($._table_constraint_words),

    _table_constraint_words: ($) =>
      choice(
        seq(
          optional(seq(keyword('CONSTRAINT'), field('name', $._name))),
          choice(
            seq(keywords('PRIMARY KEY'), $.column_list),
            seq(keyword('UNIQUE'), $.column_list),
            seq(keywords('FOREIGN KEY'), $.column_list, $.references_clause),
            seq(keyword('CHECK'), parens($._expression))
          )
        ),
        seq($._table_constraint_words, $._element_word)
      ),

    references_clause: ($) =>
      prec.right(seq(keyword('REFERENCES'), field('table', $.object_name), optional($.column_list))),

    column_list: ($) => parens(commaSep1($._dotted_name)),

    alter_table_statement: ($) =>
      seq(keywords('ALTER TABLE'), optional($.if_exists), field('name', $.object_name), repeat1($._alter_table_action)),

    _alter_table_action: ($) =>
      choice(
        seq(
          choice(keyword('ADD'), keyword('MODIFY')),
          choice($.column_definition, $.table_constraint, $.table_element_list)
        ),
        // Partition maintenance and supplemental logging, kept as tokens.
        prec.right(
          seq(
            choice(keyword('ADD'), keyword('MODIFY')),
            choice(keyword('PARTITION'), keyword('SUBPARTITION'), keyword('SUPPLEMENTAL')),
            repeat($._token)
          )
        ),
        // A change of constraint state or LOB storage.
        prec.right(
          seq(
            keyword('MODIFY'),
            choice(seq(keyword('CONSTRAINT'), $._name), seq(keyword('LOB'), $.column_list)),
            repeat($._element_word)
          )
        ),
        prec.right(
          seq(
            keyword('DROP'),
            choice(
              seq(keyword('COLUMN'), $._name),
              $.column_list,
              seq(keyword('CONSTRAINT'), $._name),
              keywords('PRIMARY KEY'),
              seq(keyword('UNIQUE'), $.column_list),
              $._options
            ),
            repeat($._element_word)
          )
        ),
        seq(
          keyword('RENAME'),
          choice(
            seq(
              choice(keyword('COLUMN'), keyword('CONSTRAINT'), keyword('PARTITION'), keyword('SUBPARTITION')),
              $._name,
              keyword('TO'),
              $._name
            ),
            seq(keyword('TO'), $._name)
          )
        ),
        prec.right(seq($._word, repeat($._token)))
      ),

    create_index_statement: ($) =>
      prec.right(
        seq(
          keyword('CREATE'),
          optional(choice(keyword('UNIQUE'), keyword('BITMAP'))),
          keyword('INDEX'),
          optional($.if_not_exists),
          field('name', $.object_name),
          keyword('ON'),
          field('table', $.object_name),
          parens(commaSep1($.ordering_term)),
          repeat($._token)
        )
      ),

    // Without this rule, the view statements would read LOG as the name of a materialized view.
    materialized_view_log_statement: ($) =>
      prec.right(
        seq(
          choice(keyword('CREATE'), keyword('DROP')),
          keywords('MATERIALIZED VIEW LOG'),
          optional(choice($.if_exists, $.if_not_exists)),
          keyword('ON'),
          field('table', $.object_name),
          optional($._options)
        )
      ),

    create_view_statement: ($) =>
      prec.right(
        seq(
          $._view_head,
          field('name', $.object_name),
          optional($.column_list),
          optional($._options),
          keyword('AS'),
          $.select_statement,
          optional(
            seq(
              keyword('WITH'),
              choice(keywords('READ ONLY'), keywords('CHECK OPTION')),
              optional(seq(keyword('CONSTRAINT'), $._name))
            )
          )
        )
      ),

    _view_head: ($) =>
      seq(
        keyword('CREATE'),
        orReplace($),
        optional(choice(keyword('FORCE'), keywords('NO FORCE'))),
        optional($._editionable),
        optional(choice(keyword('EDITIONING'), keyword('MATERIALIZED'))),
        keyword('VIEW'),
        optional($.if_not_exists)
      ),

    // An object type specification has no statement inside, so its attributes and methods are kept as tokens.
    create_type_statement: ($) =>
      prec.right(
        seq(
          keyword('CREATE'),
          orReplace($),
          optional($._editionable),
          keyword('TYPE'),
          optional($.if_not_exists),
          field('name', $.object_name),
          optional($._options_with_as)
        )
      ),

    drop_statement: ($) =>
      prec.right(
        seq(
          keyword('DROP'),
          choice(
            keyword('TABLE'),
            keyword('INDEX'),
            keyword('VIEW'),
            keywords('MATERIALIZED VIEW'),
            keyword('SEQUENCE'),
            keyword('TRIGGER'),
            keyword('PROCEDURE'),
            keyword('FUNCTION'),
            seq(choice(keyword('PACKAGE'), keyword('TYPE')), optional(keyword('BODY')))
          ),
          optional($.if_exists),
          field('name', $.object_name),
          optional($._options)
        )
      ),

    comment_statement: ($) =>
      seq(
        keywords('COMMENT ON'),
        choice(keyword('TABLE'), keyword('COLUMN'), keywords('MATERIALIZED VIEW'), $._word),
        field('target', $.object_name),
        keyword('IS'),
        field('comment', $.string_literal)
      ),

    // =========================================================================
    // PL/SQL units
    // =========================================================================

    _plsql_unit: ($) =>
      choice(
        $.anonymous_block,
        alias($._labeled_anonymous_block, $.anonymous_block),
        $.create_subprogram_statement,
        $.create_package_statement,
        $.create_type_body_statement,
        $.create_trigger_statement
      ),

    anonymous_block: ($) => seq(optional($._declare_section), $.block),

    // Inside a block, a label belongs to the statement it precedes.
    _labeled_anonymous_block: ($) => seq(repeat1($.label), optional($._declare_section), $.block),

    _declare_section: ($) => seq(keyword('DECLARE'), repeat($._declaration)),

    block: ($) =>
      seq(
        keyword('BEGIN'),
        repeat1($._plsql_statement),
        optional($.exception_section),
        keyword('END'),
        optional($._plsql_name),
        ';'
      ),

    exception_section: ($) => seq(keyword('EXCEPTION'), repeat1($.exception_handler)),

    exception_handler: ($) =>
      seq(
        keyword('WHEN'),
        seq($._dotted_name, repeat(seq(keyword('OR'), $._dotted_name))),
        keyword('THEN'),
        repeat1($._plsql_statement)
      ),

    label: ($) => seq('<<', $._name, '>>'),

    create_subprogram_statement: ($) =>
      seq(
        keyword('CREATE'),
        orReplace($),
        optional($._editionable),
        // A heading alone names its implementation, as in `AGGREGATE USING type`.
        choice($._subprogram_definition, seq($._subprogram_heading, ';'))
      ),

    _subprogram_definition: ($) => seq($._subprogram_heading, $._subprogram_body),

    _subprogram_heading: ($) =>
      prec.right(
        seq(
          choice(keyword('PROCEDURE'), keyword('FUNCTION')),
          optional($.if_not_exists),
          field('name', alias($._subprogram_name, $.object_name)),
          optional($.parameter_list),
          optional(
            seq(keyword('RETURN'), field('return_type', choice($.type_name, alias($._self_as_result, $.type_name))))
          ),
          optional(
            seq(choice($._word, $.conditional_compilation), repeat(choice($._element_token, $.conditional_compilation)))
          )
        )
      ),

    _subprogram_body: ($) =>
      seq(
        choice(keyword('IS'), keyword('AS')),
        choice(
          seq(repeat($._declaration), $.block),
          seq(choice(keyword('LANGUAGE'), keyword('EXTERNAL')), repeat($._token), ';')
        )
      ),

    parameter_list: ($) => parens(commaSep1($.parameter)),

    parameter: ($) =>
      seq(
        field('name', $._name),
        optional(keyword('IN')),
        optional(keyword('OUT')),
        optional(keyword('NOCOPY')),
        field('type', $.type_name),
        optional(seq(choice(':=', keyword('DEFAULT')), field('default', $._expression)))
      ),

    create_package_statement: ($) =>
      seq(
        $._create_head,
        keyword('PACKAGE'),
        choice(
          seq(
            keyword('BODY'),
            optional($.if_not_exists),
            field('name', $.object_name),
            // The SHARING clause of an application container's package body, as one token.
            optional(
              alias(
                token(
                  seq(keyword('SHARING'), /\s*=\s*/, choice(keyword('METADATA'), keyword('DATA'), keyword('NONE')))
                ),
                'SHARING'
              )
            )
          ),
          // A specification, whose options such as AUTHID tell a specification named body from a package body.
          seq(
            choice(
              seq(optional($.if_not_exists), field('name', $.object_name)),
              field('name', alias($._body_name, $.object_name))
            ),
            optional(seq($._word, repeat($._element_token)))
          )
        ),
        $._package_tail
      ),

    _package_tail: ($) =>
      seq(
        choice(keyword('IS'), keyword('AS')),
        repeat($._declaration),
        optional(seq(keyword('BEGIN'), repeat1($._plsql_statement), optional($.exception_section))),
        keyword('END'),
        optional($._name),
        ';'
      ),

    _create_head: ($) => seq(keyword('CREATE'), orReplace($), optional($._editionable)),

    _body_name: ($) => alias(keyword('BODY'), $.identifier),

    create_type_body_statement: ($) =>
      seq(
        keyword('CREATE'),
        orReplace($),
        optional($._editionable),
        keywords('TYPE BODY'),
        optional($.if_not_exists),
        field('name', $.object_name),
        choice(keyword('IS'), keyword('AS')),
        repeat1(seq(repeat($._word), alias($._subprogram_definition, $.subprogram_definition))),
        keyword('END'),
        optional($._name),
        ';'
      ),

    create_trigger_statement: ($) =>
      seq(
        $._trigger_head,
        choice(
          seq(optional($._declare_section), $.block),
          seq(keyword('CALL'), repeat($._token), ';'),
          $._compound_trigger_body
        )
      ),

    _compound_trigger_body: ($) =>
      seq(
        keywords('COMPOUND TRIGGER'),
        repeat($._declaration),
        repeat1($.timing_point_section),
        keyword('END'),
        optional($._name),
        ';'
      ),

    _trigger_head: ($) =>
      seq(
        $._create_head,
        keyword('TRIGGER'),
        optional($.if_not_exists),
        field('name', $.object_name),
        optional($._options_with_as)
      ),

    timing_point_section: ($) =>
      seq(
        choice(keyword('BEFORE'), keyword('AFTER'), keywords('INSTEAD OF')),
        repeat1($._word),
        keyword('IS'),
        keyword('BEGIN'),
        repeat1($._plsql_statement),
        optional($.exception_section),
        keyword('END'),
        repeat($._word),
        ';'
      ),

    _declaration: ($) =>
      choice(
        $.conditional_compilation,
        $.variable_declaration,
        $.exception_declaration,
        $.cursor_declaration,
        $.type_declaration,
        $.pragma,
        $.subprogram_declaration,
        alias($._subprogram_definition, $.subprogram_definition)
      ),

    // The return type of a constructor.
    _self_as_result: () => keywords('SELF AS RESULT'),

    subprogram_declaration: ($) => seq($._subprogram_heading, ';'),

    variable_declaration: ($) =>
      seq(
        field('name', $._name),
        optional(keyword('CONSTANT')),
        field('type', $.type_name),
        optional(keywords('NOT NULL')),
        optional(seq(choice(':=', keyword('DEFAULT')), field('value', $._expression))),
        ';'
      ),

    exception_declaration: ($) => seq(field('name', $._name), keyword('EXCEPTION'), ';'),

    cursor_declaration: ($) =>
      seq(
        keyword('CURSOR'),
        field('name', $._name),
        optional($.parameter_list),
        optional(seq(keyword('RETURN'), $.type_name)),
        optional(seq(keyword('IS'), $.select_statement)),
        ';'
      ),

    // Record, collection, and REF CURSOR types are kept as tokens.
    type_declaration: ($) =>
      seq(choice(keyword('TYPE'), keyword('SUBTYPE')), field('name', $._name), keyword('IS'), repeat($._token), ';'),

    pragma: ($) => seq(keyword('PRAGMA'), repeat($._token), ';'),

    // =========================================================================
    // PL/SQL statements
    // =========================================================================

    _plsql_statement: ($) => choice($.conditional_compilation, $.pragma, seq(repeat($.label), $._labeled_statement)),

    _labeled_statement: ($) =>
      choice(
        seq($._dml_statement, ';'),
        alias($._transaction_statement, $.generic_statement),
        $.anonymous_block,
        $.assignment_statement,
        $.call_statement,
        $.if_statement,
        $.case_statement,
        $.loop_statement,
        $.forall_statement,
        $.exit_statement,
        $.continue_statement,
        $.return_statement,
        $.raise_statement,
        $.null_statement,
        $.goto_statement,
        $.execute_immediate_statement,
        $.open_statement,
        $.fetch_statement,
        $.close_statement,
        $.pipe_row_statement
      ),

    _transaction_statement: ($) =>
      seq(
        choice(keyword('COMMIT'), keyword('ROLLBACK'), keyword('SAVEPOINT'), keyword('SET'), keyword('LOCK')),
        repeat($._token),
        ';'
      ),

    _target: ($) => choice($.column_reference, $.function_call, $.member_expression, $.bind_variable),

    assignment_statement: ($) => seq(field('left', $._target), ':=', field('right', $._expression), ';'),

    call_statement: ($) => seq($._target, ';'),

    if_statement: ($) =>
      seq(
        keyword('IF'),
        $._expression,
        keyword('THEN'),
        repeat1($._plsql_statement),
        repeat($.elsif_clause),
        optional($.else_clause),
        keywords('END IF'),
        ';'
      ),

    elsif_clause: ($) => seq(keyword('ELSIF'), $._expression, keyword('THEN'), repeat1($._plsql_statement)),

    else_clause: ($) => seq(keyword('ELSE'), repeat1($._plsql_statement)),

    case_statement: ($) =>
      seq(
        keyword('CASE'),
        optional($._expression),
        repeat1(alias($._when_statements, $.when_clause)),
        optional($.else_clause),
        keywords('END CASE'),
        optional($._name),
        ';'
      ),

    _when_statements: ($) => seq(keyword('WHEN'), $._expression, keyword('THEN'), repeat1($._plsql_statement)),

    loop_statement: ($) =>
      seq(
        optional(
          choice(
            seq(keyword('WHILE'), $._expression),
            seq(keyword('FOR'), $._name, keyword('IN'), optional(keyword('REVERSE')), $._iteration_range)
          )
        ),
        keyword('LOOP'),
        repeat1($._plsql_statement),
        keywords('END LOOP'),
        optional($._name),
        ';'
      ),

    _iteration_range: ($) => seq($._expression, optional(seq('..', $._expression))),

    forall_statement: ($) =>
      seq(
        keyword('FORALL'),
        $._name,
        keyword('IN'),
        choice(
          $._iteration_range,
          seq(
            keywords('INDICES OF'),
            $.object_name,
            optional(prec(PREC.COMPARISON, seq(keyword('BETWEEN'), $._expression, keyword('AND'), $._expression)))
          ),
          seq(keywords('VALUES OF'), $.object_name)
        ),
        optional(keywords('SAVE EXCEPTIONS')),
        choice(seq($._dml_statement, ';'), $.execute_immediate_statement)
      ),

    exit_statement: ($) => seq(keyword('EXIT'), $._loop_control_tail),

    continue_statement: ($) => seq(keyword('CONTINUE'), $._loop_control_tail),

    _loop_control_tail: ($) => seq(optional($._name), optional(seq(keyword('WHEN'), $._expression)), ';'),

    return_statement: ($) => seq(keyword('RETURN'), optional($._expression), ';'),

    raise_statement: ($) => seq(keyword('RAISE'), optional($._dotted_name), ';'),

    null_statement: () => seq(keyword('NULL'), ';'),

    goto_statement: ($) => seq(keyword('GOTO'), $._name, ';'),

    execute_immediate_statement: ($) =>
      seq(
        keywords('EXECUTE IMMEDIATE'),
        $._expression,
        repeat(
          seq(
            choice(
              keyword('INTO'),
              keywords('BULK COLLECT INTO'),
              keyword('USING'),
              seq(choice(keyword('RETURN'), keyword('RETURNING')), optional(keywords('BULK COLLECT')), keyword('INTO'))
            ),
            commaSep1($._bind_argument)
          )
        ),
        ';'
      ),

    _bind_argument: ($) => seq(optional(keyword('IN')), optional(keyword('OUT')), $._expression),

    open_statement: ($) =>
      seq(
        keyword('OPEN'),
        $._target,
        optional(
          seq(
            keyword('FOR'),
            choice($.select_statement, $._expression),
            optional(seq(keyword('USING'), commaSep1($._bind_argument)))
          )
        ),
        ';'
      ),

    fetch_statement: ($) =>
      seq(keyword('FETCH'), $._target, $.into_clause, optional(seq(keyword('LIMIT'), $._expression)), ';'),

    close_statement: ($) => seq(keyword('CLOSE'), $._target, ';'),

    pipe_row_statement: ($) => seq(keywords('PIPE ROW'), parens($._expression), ';'),

    // =========================================================================
    // Expressions
    // =========================================================================

    _expression: ($) =>
      choice(
        $._primary,
        $.unary_expression,
        $.binary_expression,
        $.is_expression,
        $.like_expression,
        $.between_expression,
        $.in_expression,
        $.at_time_zone_expression,
        $.collate_expression
      ),

    _expressions: ($) => commaSep1($._expression),

    _primary: ($) =>
      choice(
        $.column_reference,
        $.function_call,
        alias($._set_call, $.function_call),
        $.member_expression,
        $.cursor_attribute,
        $.outer_join_column,
        $.string_literal,
        $.numeric_literal,
        $.typed_literal,
        $.interval_literal,
        $.boolean_literal,
        $.null,
        $.bind_variable,
        $.inquiry_directive,
        $.conditional_compilation,
        $.parenthesized_expression,
        $.generalized_invocation,
        $.subquery,
        $.exists_expression,
        $.case_expression
      ),

    // A `$IF ... $THEN ... $ELSE ... $END` block of whole declarations or statements, kept as tokens.
    conditional_compilation: ($) => seq(/\$[Ii][Ff]/, repeat($._conditional_token), /\$[Ee][Nn][Dd]/),

    _conditional_token: ($) =>
      choice(
        $._element_atom,
        ',',
        ';',
        /\$([Tt][Hh][Ee][Nn]|[Ee][Ll][Ss][Ee]|[Ee][Ll][Ss][Ii][Ff])/,
        $.conditional_compilation,
        // An error directive, which has its own $END.
        seq(/\$[Ee][Rr][Rr][Oo][Rr]/, repeat($._token), /\$[Ee][Nn][Dd]/),
        alias($._conditional_group, $.token_group)
      ),

    // A group may hold a directive, as in `nvl($IF $$a $THEN x $ELSE y $END, z)`.
    _conditional_group: ($) => parens(repeat($._conditional_token)),

    // A PL/SQL inquiry directive such as `$$PLSQL_UNIT`.
    inquiry_directive: () => /\$\$[A-Za-z_][A-Za-z0-9_$#]*/,

    unary_expression: ($) =>
      choice(
        prec(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', $._expression))),
        prec(
          PREC.UNARY,
          seq(
            field('operator', choice('+', '-', keyword('PRIOR'), keyword('CONNECT_BY_ROOT'))),
            field('operand', $._expression)
          )
        ),
        // An object type's constructor invocation, as in `NEW t(1)` or `NEW t`.
        prec.right(
          PREC.POSTFIX,
          choice(
            seq(field('operator', alias($._constructor_new, 'NEW')), field('operand', $.function_call)),
            seq(
              field('operator', alias($._bare_constructor_new, 'NEW')),
              field('operand', alias($._dotted_name, $.object_name))
            )
          )
        )
      ),

    binary_expression: ($) =>
      choice(
        binary(PREC.OR, $._expression, keyword('OR')),
        binary(PREC.AND, $._expression, keyword('AND')),
        prec.left(
          PREC.COMPARISON,
          seq(
            field('left', $._expression),
            field('operator', choice('=', '!=', '<>', '^=', '~=', '<', '<=', '>', '>=')),
            field('right', choice($._expression, $.quantified_expression))
          )
        ),
        // A collection membership test and the MULTISET operators of PL/SQL, each one token so that MEMBER and
        // MULTISET stay names elsewhere.
        binary(
          PREC.COMPARISON,
          $._expression,
          alias(token(seq(optional(seq(keyword('NOT'), /\s+/)), keyword('MEMBER'), /\s+/, keyword('OF'))), 'MEMBER OF')
        ),
        binary(
          PREC.ADDITIVE,
          $._expression,
          alias(
            token(
              seq(
                keyword('MULTISET'),
                /\s+/,
                choice(keyword('UNION'), keyword('INTERSECT'), keyword('EXCEPT')),
                // A modifier ends with the space after it, so that a name such as allowed_names stays whole.
                optional(seq(/\s+/, choice(keyword('ALL'), keyword('DISTINCT')), /\s/))
              )
            ),
            'MULTISET'
          )
        ),
        binary(PREC.ADDITIVE, $._expression, choice('+', '-', '||')),
        binary(PREC.MULTIPLICATIVE, $._expression, choice('*', '/')),
        prec.right(
          PREC.EXPONENT,
          seq(field('left', $._expression), field('operator', '**'), field('right', $._expression))
        )
      ),

    is_expression: ($) =>
      prec.left(
        PREC.COMPARISON,
        seq(
          $._expression,
          keyword('IS'),
          optional(keyword('NOT')),
          // Options may follow a word, as in `IS JSON (STRICT)`.
          choice(
            $.null,
            $.boolean_literal,
            // The options of IS JSON are one token with JSON, so that their words do not follow every IS predicate.
            seq(alias($._json_options, 'JSON'), optional($.token_group)),
            seq($._word, optional($.token_group))
          )
        )
      ),

    like_expression: ($) =>
      prec.left(PREC.COMPARISON, seq($._like_head, $._expression, optional(seq(keyword('ESCAPE'), $._expression)))),

    _like_head: ($) =>
      prec.left(
        PREC.COMPARISON,
        seq(
          $._expression,
          optional(keyword('NOT')),
          choice(keyword('LIKE'), keyword('LIKEC'), keyword('LIKE2'), keyword('LIKE4'))
        )
      ),

    between_expression: ($) => prec.left(PREC.COMPARISON, seq($._between_head, $._expression)),

    _between_head: ($) =>
      prec.left(
        PREC.COMPARISON,
        seq($._expression, optional(keyword('NOT')), keyword('BETWEEN'), $._expression, keyword('AND'))
      ),

    in_expression: ($) =>
      prec.left(
        PREC.COMPARISON,
        seq($._expression, optional(keyword('NOT')), keyword('IN'), choice($.subquery, $.expression_list))
      ),

    expression_list: ($) => parens(commaSep($._expression)),

    at_time_zone_expression: ($) =>
      prec.left(
        PREC.AT_TIME_ZONE,
        seq($._expression, keyword('AT'), choice(keyword('LOCAL'), seq(keywords('TIME ZONE'), $._expression)))
      ),

    collate_expression: ($) => prec.left(PREC.COLLATE, seq($._expression, keyword('COLLATE'), $._name)),

    quantified_expression: ($) =>
      seq(choice(keyword('ANY'), keyword('SOME'), keyword('ALL')), choice($.subquery, $.expression_list)),

    exists_expression: ($) => seq(keyword('EXISTS'), $.subquery),

    subquery: ($) => parens($.select_statement),

    parenthesized_expression: ($) => parens($._expressions),

    case_expression: ($) =>
      seq(
        keyword('CASE'),
        optional($._expression),
        repeat1($.when_clause),
        optional(seq(keyword('ELSE'), $._expression)),
        keyword('END')
      ),

    when_clause: ($) => seq(keyword('WHEN'), $._expression, keyword('THEN'), $._expression),

    column_reference: ($) => $._dotted_name,

    outer_join_column: ($) => seq($.column_reference, /\(\s*\+\s*\)/),

    member_expression: ($) =>
      prec(
        PREC.POSTFIX,
        seq(
          field(
            'object',
            choice($.function_call, $.member_expression, $.bind_variable, $.cursor_attribute, $.generalized_invocation)
          ),
          '.',
          field('member', $._member_name)
        )
      ),

    // `(SELF AS supertype)`, which calls the supertype's implementation of a method. The scanner reads its parenthesis
    // only before a name and AS, so that a parenthesis elsewhere needs no parse states for it.
    generalized_invocation: ($) =>
      seq(alias($._generalized_invocation_start, '('), $._name, keyword('AS'), $.type_name, ')'),

    cursor_attribute: ($) => prec(PREC.POSTFIX, seq(choice($.column_reference, $.bind_variable), '%', $._word)),

    // The SET function of a nested table; its name and parenthesis are one token, so that SET stays a keyword elsewhere.
    _set_call: ($) => seq(alias(token(seq(keyword('SET'), /\s*\(/)), 'SET ('), field('arguments', $._expression), ')'),

    // Calls also cover collection elements, object constructors, and the special forms of built-in functions, whose
    // keyword-separated arguments are kept as tokens after the leading expression of each argument.
    function_call: ($) =>
      prec(
        PREC.POSTFIX,
        seq(
          field('function', choice($.column_reference, $.member_expression, $.cursor_attribute, $.function_call)),
          field('arguments', $.argument_list),
          repeat($._call_suffix)
        )
      ),

    argument_list: ($) => seq('(', optional($._arguments), ')'),

    _arguments: ($) =>
      choice(
        seq('*', optional($._argument_tail)),
        $.select_statement,
        seq(
          optional(choice(keyword('DISTINCT'), keyword('UNIQUE'), keyword('ALL'))),
          $._argument_items,
          optional(seq($.order_by_clause, optional($._argument_tail)))
        )
      ),

    _argument_items: ($) => commaSep1($.argument),

    argument: ($) =>
      choice(
        seq(field('name', $._name), '=>', field('value', $._expression)),
        seq(choice($._expression, $.all_columns), optional($._argument_tail)),
        // An operation of JSON_TRANSFORM, such as `SET '$.a' = 1`, or the default namespace of XMLNAMESPACES, such as
        // `DEFAULT 'urn:x'`, which starts with a reserved word.
        prec.right(
          seq(
            choice(
              keyword('DEFAULT'),
              keyword('SET'),
              keyword('INSERT'),
              keyword('UPDATE'),
              keyword('RENAME'),
              keyword('UNION'),
              keyword('INTERSECT'),
              keyword('MINUS')
            ),
            repeat($._element_token)
          )
        )
      ),

    _argument_tail: ($) =>
      prec.right(
        seq(choice($._word, $.quoted_identifier, $.string_literal, $.numeric_literal, ':'), repeat($._element_token))
      ),

    _call_suffix: ($) =>
      choice(
        seq(keywords('WITHIN GROUP'), parens($.order_by_clause)),
        seq(keyword('KEEP'), $.token_group),
        seq(choice(keyword('IGNORE'), keyword('RESPECT')), keyword('NULLS')),
        seq(alias(token(seq(keyword('FILTER'), /\s*\(/)), 'FILTER ('), $.where_clause, ')'),
        $.over_clause
      ),

    over_clause: ($) => seq(keyword('OVER'), choice($._name, $.window_specification)),

    window_specification: ($) =>
      seq(
        $._window_head,
        optional(seq(choice(keyword('ROWS'), keyword('RANGE'), keyword('GROUPS')), repeat1($._element_token))),
        ')'
      ),

    _window_head: ($) => seq('(', optional(seq(keywords('PARTITION BY'), $._expressions)), optional($.order_by_clause)),

    // `DATE '...'` and `TIMESTAMP '...'`.
    typed_literal: ($) => prec(1, seq(field('type', $.identifier), $.string_literal)),

    interval_literal: ($) =>
      prec.right(
        seq(
          keyword('INTERVAL'),
          $.string_literal,
          $._word,
          optional($.type_arguments),
          optional(seq(keyword('TO'), $._word, optional($.type_arguments)))
        )
      ),

    boolean_literal: () => choice(keyword('TRUE'), keyword('FALSE')),

    null: () => keyword('NULL'),

    numeric_literal: ($) => $._number,

    // =========================================================================
    // Names and types
    // =========================================================================

    type_name: ($) =>
      prec.right(
        seq(
          $._type_base,
          optional(
            choice(
              seq(keyword('WITH'), optional(keyword('LOCAL')), keywords('TIME ZONE')),
              seq(keyword('TO'), choice(keyword('MONTH'), keyword('SECOND')), optional($.type_arguments))
            )
          )
        )
      ),

    _type_base: ($) =>
      prec.right(
        seq(
          // An object reference, as in `REF customer_t`. One token with the space after it, so that REF does not start
          // a separate path through every type.
          optional(alias(token(seq(keyword('REF'), /\s+/)), 'REF')),
          $._type_word,
          repeat(seq('.', $._type_word)),
          optional(
            choice(
              keyword('PRECISION'),
              keyword('RAW'),
              keyword('VARYING'),
              keyword('CURSOR'),
              keyword('DAY'),
              keyword('YEAR'),
              seq('%', $._word)
            )
          ),
          optional($.type_arguments)
        )
      ),

    _type_word: ($) => choice($._word, $.quoted_identifier),

    type_arguments: ($) => parens(repeat1($._token)),

    object_name: ($) => $._dotted_name,

    _subprogram_name: ($) => choice($._plsql_name, seq($._subprogram_name, '.', $._member_name)),

    _plsql_name: ($) => choice(reserved('plsql', $.identifier), $.quoted_identifier),

    _dotted_name: ($) => choice($._name, seq($._dotted_name, '.', $._member_name)),

    _name: ($) => choice($.identifier, $.quoted_identifier),

    _member_name: ($) => choice($._word, $.quoted_identifier),

    identifier: () =>
      new RegExp(
        `([${IDENTIFIER_START}]|${SUBSTITUTION_VARIABLE})([${IDENTIFIER_PART}]|${SUBSTITUTION_VARIABLE})*`,
        'u'
      ),
  },
});
