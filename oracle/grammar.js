// @ts-check

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

import { commaSep, commaSep1, keyword, keywordPattern, keywords } from '../common/common.mjs';

const { grammar, alias, choice, field, optional, prec, repeat, repeat1, reserved, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

// PL/SQL exponentiation (`**`) binds tighter than unary `+` and `-` (PL/SQL Language Reference, Operator Precedence).
const PREC = {
  OR: 1,
  AND: 2,
  NOT: 3,
  PREDICATE: 4,
  COMPARISON: 5,
  MULTISET: 6,
  ADDITIVE: 7,
  MULTIPLICATIVE: 8,
  UNARY: 9,
  EXPONENT: 10,
  AT_TIME_ZONE: 11,
  COLLATE: 12,
  POSTFIX: 13,
};

const SQL_RESERVED = [
  'ACCESS',
  'ADD',
  'ALL',
  'ALTER',
  'AND',
  'ANY',
  'AS',
  'ASC',
  'AUDIT',
  'BETWEEN',
  'BY',
  'CHAR',
  'CHECK',
  'CLUSTER',
  'COLUMN',
  'COMMENT',
  'COMPRESS',
  'CONNECT',
  'CREATE',
  'CURRENT',
  'DATE',
  'DECIMAL',
  'DEFAULT',
  'DELETE',
  'DESC',
  'DISTINCT',
  'DROP',
  'ELSE',
  'EXCLUSIVE',
  'EXISTS',
  'FILE',
  'FLOAT',
  'FOR',
  'FROM',
  'GRANT',
  'GROUP',
  'HAVING',
  'IDENTIFIED',
  'IMMEDIATE',
  'IN',
  'INCREMENT',
  'INDEX',
  'INITIAL',
  'INSERT',
  'INTEGER',
  'INTERSECT',
  'INTO',
  'IS',
  'LEVEL',
  'LIKE',
  'LOCK',
  'LONG',
  'MAXEXTENTS',
  'MINUS',
  'MLSLABEL',
  'MODE',
  'MODIFY',
  'NOAUDIT',
  'NOCOMPRESS',
  'NOT',
  'NOWAIT',
  'NULL',
  'NUMBER',
  'OF',
  'OFFLINE',
  'ON',
  'ONLINE',
  'OPTION',
  'OR',
  'ORDER',
  'PCTFREE',
  'PRIOR',
  'PUBLIC',
  'RAW',
  'RENAME',
  'RESOURCE',
  'REVOKE',
  'ROW',
  'ROWID',
  'ROWNUM',
  'ROWS',
  'SELECT',
  'SESSION',
  'SET',
  'SHARE',
  'SIZE',
  'SMALLINT',
  'START',
  'SUCCESSFUL',
  'SYNONYM',
  'SYSDATE',
  'TABLE',
  'THEN',
  'TO',
  'TRIGGER',
  'UID',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'USER',
  'VALIDATE',
  'VALUES',
  'VARCHAR',
  'VARCHAR2',
  'VIEW',
  'WHENEVER',
  'WHERE',
  'WITH',
];

const TABLE_ALIAS_EXCLUDED = [
  ...SQL_RESERVED,
  'APPLY',
  'CROSS',
  'EXCEPT',
  'FETCH',
  'FULL',
  'INNER',
  'JOIN',
  'LEFT',
  'MATCH_RECOGNIZE',
  'NATURAL',
  'OFFSET',
  'OUTER',
  'PIVOT',
  'QUALIFY',
  'RIGHT',
  'UNPIVOT',
  'USING',
  'WHEN',
  'WINDOW',
];

const TABLE_ALIAS_CONTEXT_KEYWORDS = [
  'LOG',
  'MODEL',
  'NESTED',
  'PARTITION',
  'RETURN',
  'RETURNING',
  'SAMPLE',
  'SUBPARTITION',
  'VERSIONS',
];

const SQL_MEMBER_RESERVED = SQL_RESERVED.filter((word) => word !== 'ROWID');

// Oracle 23ai PL/SQL Table D-1 reserved words (subset of grammar keywords; Table D-2 keywords such as `DELETE`, `SET`,
// `LOOP`, `WHILE`, `ELSIF`, `OTHERS`, `CURRENT`, `PRIOR`, `EXISTS`, `DATE`, `NUMBER`, `INTEGER`, `VARCHAR2` are
// non-reserved in PL/SQL and valid as subprogram, parameter, variable, and member names).
const PLSQL_RESERVED = [
  'ALL',
  'ALTER',
  'AND',
  'ANY',
  'AS',
  'ASC',
  'BEGIN',
  'BETWEEN',
  'BY',
  'CASE',
  'CHECK',
  'CLUSTER',
  'COMPRESS',
  'CONNECT',
  'CREATE',
  'CURSOR',
  'DECLARE',
  'DEFAULT',
  'DESC',
  'DISTINCT',
  'DROP',
  'ELSE',
  'END',
  'EXCEPTION',
  'EXCLUSIVE',
  'FETCH',
  'FOR',
  'FROM',
  'FUNCTION',
  'GOTO',
  'GRANT',
  'GROUP',
  'HAVING',
  'IDENTIFIED',
  'IF',
  'IN',
  'INDEX',
  'INSERT',
  'INTERSECT',
  'INTO',
  'IS',
  'LIKE',
  'LOCK',
  'MINUS',
  'NOCOMPRESS',
  'NOT',
  'NOWAIT',
  'NULL',
  'OF',
  'ON',
  'OPTION',
  'OR',
  'ORDER',
  'PROCEDURE',
  'PUBLIC',
  'REVOKE',
  'SELECT',
  'SHARE',
  'START',
  'SUBTYPE',
  'TABLE',
  'THEN',
  'TO',
  'UNION',
  'UNIQUE',
  'UPDATE',
  'VALUES',
  'VIEW',
  'WHEN',
  'WHERE',
  'WITH',
];

const SQL_CALLABLE_MEMBER_KEYWORDS = [
  ...new Set([...SQL_MEMBER_RESERVED.filter((word) => !PLSQL_RESERVED.includes(word)), 'SIZE']),
];

const PLSQL_STMT_HEAD_KEYWORDS = [
  'CLOSE',
  'DELETE',
  'EXECUTE',
  'FORALL',
  'LOOP',
  'MERGE',
  'OPEN',
  'PIPE',
  'PRAGMA',
  'SAVEPOINT',
  'SET',
  'WHILE',
];

const PLSQL_BARE_STMT_KEYWORDS = ['COMMIT', 'CONTINUE', 'EXIT', 'RAISE', 'ROLLBACK'];

const CONVERSION_FUNCTION_KEYWORDS = [
  'TO_BINARY_DOUBLE',
  'TO_BINARY_FLOAT',
  'TO_BOOLEAN',
  'TO_DATE',
  'TO_DSINTERVAL',
  'TO_NUMBER',
  'TO_TIMESTAMP',
  'TO_TIMESTAMP_TZ',
  'TO_YMINTERVAL',
];

const CONVERSION_FUNCTION_TOKEN = () => token(choice(...CONVERSION_FUNCTION_KEYWORDS.map(keywordPattern)));

const APPROX_FUNCTION_KEYWORDS = [
  'APPROX_MEDIAN',
  'APPROX_PERCENTILE',
  'APPROX_PERCENTILE_AGG',
  'APPROX_PERCENTILE_DETAIL',
];

const APPROX_FUNCTION_TOKEN = () => token(choice(...APPROX_FUNCTION_KEYWORDS.map(keywordPattern)));

const MINING_FUNCTION_KEYWORDS = [
  'CLUSTER_DETAILS',
  'CLUSTER_DISTANCE',
  'CLUSTER_ID',
  'CLUSTER_PROBABILITY',
  'CLUSTER_SET',
  'FEATURE_COMPARE',
  'FEATURE_DETAILS',
  'FEATURE_ID',
  'FEATURE_SET',
  'FEATURE_VALUE',
  'PREDICTION',
  'PREDICTION_BOUNDS',
  'PREDICTION_COST',
  'PREDICTION_DETAILS',
  'PREDICTION_PROBABILITY',
  'PREDICTION_SET',
];

const MINING_FUNCTION_TOKEN = () => token(choice(...MINING_FUNCTION_KEYWORDS.map(keywordPattern)));

// Non-reserved keywords that initiate dedicated expression syntax (`CAST(...)`, `JSON {...}`, `XMLSERIALIZE(...)`,
// etc.) remain valid as unquoted column and variable names in non-syntax-head positions.
const SPECIAL_EXPR_KEYWORDS = [
  'CAST',
  'CHR',
  'CURSOR',
  'EXTRACT',
  'INTERVAL',
  'JSON',
  'JSON_ARRAY',
  'JSON_ARRAYAGG',
  'JSON_EXISTS',
  'JSON_MERGEPATCH',
  'JSON_OBJECT',
  'JSON_OBJECTAGG',
  'JSON_QUERY',
  'JSON_SERIALIZE',
  'JSON_TRANSFORM',
  'JSON_VALUE',
  'LISTAGG',
  'MULTISET',
  'NEW',
  'OLD',
  'TIMESTAMP',
  'TRANSLATE',
  'TREAT',
  'TRIM',
  'VALIDATE_CONVERSION',
  'XMLATTRIBUTES',
  'XMLCAST',
  'XMLELEMENT',
  'XMLEXISTS',
  'XMLFOREST',
  'XMLPARSE',
  'XMLPI',
  'XMLQUERY',
  'XMLROOT',
  'XMLSERIALIZE',
];

const COLUMN_ALIAS_CONTEXT_KEYWORDS = [
  'AT',
  'COLLATE',
  'DAY',
  'FETCH',
  'FILTER',
  'KEEP',
  'LOG',
  'MEMBER',
  'MODEL',
  'MULTISET',
  'OFFSET',
  'OVER',
  'QUALIFY',
  'RETURN',
  'RETURNING',
  'SUBMULTISET',
  'WINDOW',
  'WITHIN',
  'YEAR',
];

const TABLE_HEAD_CONTEXT_KEYWORDS = [
  'CONTAINERS',
  'GRAPH_TABLE',
  'JSON_TABLE',
  'LATERAL',
  'ONLY',
  'SHARDS',
  'XMLTABLE',
];

const COLUMN_HEAD_CONTEXT_KEYWORDS = ['DOMAIN', 'PERIOD', 'REF', 'SCOPE', 'SUPPLEMENTAL'];

const IDENTIFIER_START = String.raw`A-Za-z\u0080-\uFEFE\uFF00-\u{10FFFF}`;
const IDENTIFIER_PART = String.raw`A-Za-z0-9_$#\u0080-\u{10FFFF}`;

/** @param {GrammarSymbols<string>} $ */
const optionalIfNotExists = ($) => optional($.if_not_exists);

/** @param {GrammarSymbols<string>} $ */
const optionalIfExists = ($) => optional($.if_exists);

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral[]} beforeObject
 * @param {RuleOrLiteral} objectKeyword
 */
const createReplaceableHead = ($, beforeObject, objectKeyword) =>
  seq(
    keyword('CREATE'),
    choice(
      seq($._or_replace, ...beforeObject, objectKeyword),
      seq(...beforeObject, objectKeyword, optional($.if_not_exists))
    )
  );

const COMPARISON_OPERATOR = () => choice('=', '!=', '<>', '^=', '~=', '<', '<=', '>', '>=');

/** @returns {[number, RuleOrLiteral, 'left' | 'right'][]} */
const sqlArithmeticOperators = () => [
  [PREC.ADDITIVE, choice('+', '-', '||'), 'left'],
  [PREC.MULTIPLICATIVE, choice('*', '/'), 'left'],
];

/** @returns {[number, RuleOrLiteral, 'left' | 'right'][]} */
const plsqlArithmeticOperators = () => [...sqlArithmeticOperators(), [PREC.EXPONENT, '**', 'right']];

/**
 * @param {RuleOrLiteral} operand
 * @param {[number, RuleOrLiteral, 'left' | 'right'][]} operators
 */
const binaryExpression = (operand, operators) =>
  choice(
    ...operators.map(([precedence, operator, assoc]) =>
      prec[assoc](precedence, seq(field('left', operand), field('operator', operator), field('right', operand)))
    )
  );

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral | undefined} intoSlot
 */
const selectCoreBody = ($, intoSlot) =>
  seq(
    keyword('SELECT'),
    optional(choice(keyword('DISTINCT'), keyword('UNIQUE'), keyword('ALL'))),
    $.select_list,
    ...(intoSlot ? [intoSlot] : []),
    optional($._select_core_clauses)
  );

/** @param {GrammarSymbols<string>} $ */
const tableHeadSegment = ($) =>
  choice($._name, ...TABLE_HEAD_CONTEXT_KEYWORDS.map((word) => alias(keyword(word), $.identifier)));

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} firstSegment
 */
const qualifiedObjectName = ($, firstSegment) =>
  prec.right(
    seq(
      field('name', firstSegment),
      repeat(seq('.', field('member', $._member_name))),
      optional(seq('@', field('dblink', $.dblink_name)))
    )
  );

/** @param {'' | '_plsql'} prefix */
const buildExpressionFamily = (prefix) => {
  const isPlsql = prefix === '_plsql';
  const { k, ref, pub, def } = makeFamilyHelpers(prefix);
  /** @param {GrammarSymbols<string>} $ */
  const baseIdentifier = ($) => (isPlsql ? $._plsql_identifier : $._identifier);

  return Object.fromEntries([
    [
      k('_expression'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ref($, '_scalar_expression'),
          alias(ref($, '_comparison_expression'), $.binary_expression),
          ...(isPlsql ? [] : [pub($, 'quantified_comparison_expression')]),
          pub($, 'is_expression'),
          pub($, 'like_expression'),
          pub($, 'between_expression'),
          pub($, 'in_expression'),
          pub($, 'member_of_expression'),
          pub($, 'submultiset_expression'),
          $.exists_expression,
          pub($, 'unary_expression'),
          pub($, 'binary_expression')
        ),
    ],
    [k('_scalar_expression'), buildScalarExpressionRule(ref, pub, prefix)],
    ...buildPrimaryExpressionEntries(k, ref, pub, prefix),
    [k('_non_id_primary'), buildNonIdPrimaryRule(ref, pub, prefix)],
    [
      k('_expr_identifier'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(baseIdentifier($), $._special_expr_id, ...exprIdentifierExtras($, isPlsql)),
    ],
    def('parenthesized_expression', ($) => seq('(', ref($, '_expression'), ')')),
    ...(isPlsql
      ? []
      : [
          def('expression_list', ($) => seq('(', ref($, '_expression_list_body'), ')')),
          [
            k('_expression_list_body'),
            /** @param {GrammarSymbols<string>} $ */ ($) =>
              seq(ref($, '_expression'), ',', commaSep1(ref($, '_expression'))),
          ],
        ]),
    ...buildMemberExpressionRules(k, ref, pub, def, isPlsql),
    def('dblink_expression', ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field('object', isPlsql ? $._plsql_postfix_receiver : ref($, '_primary_expression')),
          '@',
          field('dblink', $.dblink_name)
        )
      )
    ),
    def('new_expression', ($) =>
      seq(
        keyword('NEW'),
        field('type', alias(ref($, '_new_type_name'), $.object_name)),
        '(',
        optional(ref($, '_new_args')),
        ')'
      )
    ),
    [
      k('_new_type_name'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(baseIdentifier($), repeat(seq('.', field('member', isPlsql ? $._plsql_name : $._member_name)))),
    ],
    ...buildCaseAndBuiltinRules(k, ref, pub, def, isPlsql),
    ...buildOperatorAndPredicateRules(k, ref, pub, def, isPlsql),
    ...modeTailEntries({ k, ref, pub, def }, prefix),
  ]);
};

/**
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {'' | '_plsql'} prefix
 * @returns {($: GrammarSymbols<string>) => RuleOrLiteral}
 */
function buildScalarExpressionRule(ref, pub, prefix) {
  return ($) =>
    choice(
      ref($, '_primary_expression'),
      ...(prefix === '_plsql' ? [] : [pub($, 'expression_list')]),
      $._literal,
      ...(prefix === '' ? [$._ret_old_new_literal] : []),
      alias(ref($, '_scalar_unary_expression'), $.unary_expression),
      alias(ref($, '_scalar_binary_expression'), $.binary_expression),
      pub($, 'multiset_operator_expression'),
      pub($, 'collate_expression'),
      pub($, 'at_time_zone_expression'),
      pub($, 'interval_expression')
    );
}

/**
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {'' | '_plsql'} prefix
 * @returns {($: GrammarSymbols<string>) => RuleOrLiteral}
 */
function buildNonIdPrimaryRule(ref, pub, prefix) {
  return ($) =>
    choice(
      $.bind_variable,
      $.pseudocolumn,
      $.inquiry_directive,
      pub($, 'parenthesized_expression'),
      $.subquery,
      pub($, 'dblink_expression'),
      ...primaryModeExtras($, prefix),
      pub($, 'function_call'),
      alias(ref($, '_conversion_function_call'), $.function_call),
      alias(ref($, '_set_function_call'), $.function_call),
      pub($, 'new_expression'),
      pub($, 'case_expression'),
      pub($, 'cast_expression'),
      pub($, 'validate_conversion_expression'),
      pub($, 'treat_expression'),
      $.cursor_expression,
      $.multiset_expression,
      pub($, 'extract_expression'),
      pub($, 'trim_expression'),
      pub($, 'translate_expression'),
      pub($, 'chr_expression'),
      ...primaryJsonXmlExtras($)
    );
}

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {'' | '_plsql'} prefix
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
function buildPrimaryExpressionEntries(k, ref, pub, prefix) {
  if (prefix === '_plsql') {
    return [
      [
        '_plsql_non_sql_primary',
        /** @param {GrammarSymbols<string>} $ */ ($) =>
          choice(ref($, '_expr_identifier'), pub($, 'member_expression'), ref($, '_non_id_primary')),
      ],
      [
        '_plsql_postfix_receiver',
        /** @param {GrammarSymbols<string>} $ */ ($) => choice($._plsql_non_sql_primary, $._plsql_sql_id),
      ],
      [
        k('_primary_expression'),
        /** @param {GrammarSymbols<string>} $ */ ($) => choice($._plsql_postfix_receiver, $._plsql_cursor_value),
      ],
    ];
  }
  return [
    [
      k('_primary_expression'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ref($, '_expr_identifier'),
          $._ret_old_new_id,
          pub($, 'member_expression'),
          pub($, 'json_array_access'),
          ref($, '_non_id_primary')
        ),
    ],
  ];
}

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {(publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral]} def
 * @param {boolean} isPlsql
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
function buildMemberExpressionRules(k, ref, pub, def, isPlsql) {
  if (isPlsql) {
    return [
      def('member_expression', ($) =>
        prec.left(
          PREC.POSTFIX,
          seq(
            field(
              'object',
              choice($._plsql_postfix_receiver, seq('(', $._plsql_expression, keyword('AS'), $.object_name, ')'))
            ),
            '.',
            field('member', $._plsql_name)
          )
        )
      ),
    ];
  }
  return [
    def('member_expression', ($) => choice(ref($, '_id_member'), ref($, '_field_member'), ref($, '_other_member'))),
    [
      k('_id_member'),
      ($) =>
        prec.left(
          PREC.POSTFIX,
          seq(field('object', choice($._expr_identifier, $._ret_old_new_id)), '.', field('member', $._member_name))
        ),
    ],
    [
      k('_field_member'),
      ($) =>
        prec.left(
          PREC.POSTFIX,
          seq(
            field(
              'object',
              choice(
                alias(ref($, '_id_member'), $.member_expression),
                alias(ref($, '_field_member'), $.member_expression),
                pub($, 'json_array_access'),
                alias($._dotted_whole_subscript, $.json_array_access)
              )
            ),
            '.',
            field('member', $._member_name)
          )
        ),
    ],
    [
      k('_other_member'),
      ($) =>
        prec.left(
          PREC.POSTFIX,
          seq(
            field('object', choice(ref($, '_non_id_primary'), alias(ref($, '_other_member'), $.member_expression))),
            '.',
            field('member', $._member_name)
          )
        ),
    ],
  ];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {'' | '_plsql'} prefix
 * @returns {RuleOrLiteral[]}
 */
const primaryModeExtras = ($, prefix) => {
  if (prefix === '_plsql') return [alias($._expr_cc_directive, $.conditional_compilation_directive)];
  return [
    $.outer_join_expression,
    $.model_cell_reference,
    alias($._ordered_aggregate_call, $.function_call),
    alias($._row_pattern_call, $.function_call),
    alias($._mining_function_call, $.function_call),
    alias($._approx_function_call, $.function_call),
    $.listagg_expression,
  ];
};

/**
 * @param {GrammarSymbols<string>} $
 * @returns {RuleOrLiteral[]}
 */
const primaryJsonXmlExtras = ($) => [
  $.json_function_expression,
  $.json_constructor_expression,
  $.xml_function_expression,
];

/**
 * @param {GrammarSymbols<string>} $
 * @param {boolean} isPlsql
 * @returns {RuleOrLiteral[]}
 */
const exprIdentifierExtras = ($, isPlsql) => {
  if (isPlsql) return [];
  return [
    alias(keyword('CURSOR'), $.identifier),
    alias(keyword('XMLAGG'), $.identifier),
    alias(keyword('COLLECT'), $.identifier),
    alias(keyword('RUNNING'), $.identifier),
    alias(keyword('FINAL'), $.identifier),
  ];
};

/**
 * @param {{
 *   k: (base: string) => string;
 *   ref: ($: GrammarSymbols<string>, base: string) => RuleOrLiteral;
 *   pub: ($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral;
 *   def: (publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral];
 * }} ctx
 * @param {'' | '_plsql'} prefix
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
const modeTailEntries = ({ k, ref, pub, def }, prefix) => [
  ...(prefix === '_plsql'
    ? []
    : [...buildJsonExpressionRules(k, ref, pub, def), ...buildXmlExpressionRules(k, ref, pub, def)]),
  ...Object.entries(prefix === '_plsql' ? plsqlOnlyExpressionRules() : sqlOnlyExpressionRules()),
];

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {(publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral]} def
 * @param {boolean} isPlsql
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
const buildOperatorAndPredicateRules = (k, ref, pub, def, isPlsql) => [
  def('interval_expression', ($) => seq(field('value', pub($, 'parenthesized_expression')), $._interval_qualifier)),
  [
    k('_scalar_unary_expression'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      prec.right(
        PREC.UNARY,
        seq(
          field('operator', choice('+', '-', keyword('PRIOR'), keyword('CONNECT_BY_ROOT'))),
          field('operand', ref($, '_scalar_expression'))
        )
      ),
  ],
  [
    k('_scalar_binary_expression'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      binaryExpression(ref($, '_scalar_expression'), isPlsql ? plsqlArithmeticOperators() : sqlArithmeticOperators()),
  ],
  [
    k('_comparison_expression'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      prec.left(
        PREC.COMPARISON,
        seq(
          field('left', ref($, '_scalar_expression')),
          field('operator', COMPARISON_OPERATOR()),
          field('right', ref($, '_scalar_expression'))
        )
      ),
  ],
  def('unary_expression', ($) =>
    prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', ref($, '_expression'))))
  ),
  def('binary_expression', ($) =>
    binaryExpression(ref($, '_expression'), [
      [PREC.OR, keyword('OR'), 'left'],
      [PREC.AND, keyword('AND'), 'left'],
    ])
  ),
  def('multiset_operator_expression', ($) =>
    prec.left(
      PREC.MULTISET,
      seq(
        field('left', ref($, '_scalar_expression')),
        keyword('MULTISET'),
        $._multiset_operator_head,
        field('right', ref($, '_scalar_expression'))
      )
    )
  ),
  def('is_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), $._is_predicate_tail))
  ),
  def('like_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), ref($, '_like_tail')))
  ),
  [
    k('_like_tail'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      seq(
        optional(keyword('NOT')),
        field('operator', choice(keyword('LIKE'), keyword('LIKEC'), keyword('LIKE2'), keyword('LIKE4'))),
        field('pattern', ref($, '_scalar_expression')),
        optional(seq(keyword('ESCAPE'), field('escape', ref($, '_scalar_expression'))))
      ),
  ],
  def('between_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), ref($, '_between_tail')))
  ),
  [
    k('_between_tail'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      seq(
        optional(keyword('NOT')),
        keyword('BETWEEN'),
        field('low', ref($, '_scalar_expression')),
        keyword('AND'),
        field('high', ref($, '_scalar_expression'))
      ),
  ],
  def('in_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), ref($, '_in_tail')))
  ),
  [
    k('_in_tail'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      seq(
        optional(keyword('NOT')),
        keyword('IN'),
        '(',
        isPlsql
          ? commaSep1(ref($, '_expression'))
          : choice(alias($._subquery_statement, $.select_statement), commaSep1(ref($, '_expression'))),
        ')'
      ),
  ],
  def('member_of_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), ref($, '_member_of_tail')))
  ),
  [
    k('_member_of_tail'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      seq(
        optional(keyword('NOT')),
        keyword('MEMBER'),
        optional(keyword('OF')),
        field('collection', ref($, '_scalar_expression'))
      ),
  ],
  def('submultiset_expression', ($) =>
    prec.left(PREC.PREDICATE, seq(field('value', ref($, '_scalar_expression')), ref($, '_submultiset_tail')))
  ),
  [
    k('_submultiset_tail'),
    /** @param {GrammarSymbols<string>} $ */ ($) =>
      seq(
        optional(keyword('NOT')),
        keyword('SUBMULTISET'),
        optional(keyword('OF')),
        field('collection', ref($, '_scalar_expression'))
      ),
  ],
  def('collate_expression', ($) =>
    prec.left(
      PREC.COLLATE,
      seq(field('value', ref($, '_scalar_expression')), keyword('COLLATE'), field('collation', $._name))
    )
  ),
  def('at_time_zone_expression', ($) =>
    prec.left(
      PREC.AT_TIME_ZONE,
      seq(
        field('value', ref($, '_scalar_expression')),
        keyword('AT'),
        choice(keyword('LOCAL'), seq(keywords('TIME ZONE'), field('zone', ref($, '_scalar_expression'))))
      )
    )
  ),
];

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {(publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral]} def
 * @param {boolean} isPlsql
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
function buildCaseAndBuiltinRules(k, ref, pub, def, isPlsql) {
  return [
    def('case_expression', ($) => seq(keyword('CASE'), ref($, '_case_body'), keyword('END'))),
    [
      k('_case_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          choice(
            seq(field('operand', ref($, '_expression')), repeat1(alias(ref($, '_simple_when_clause'), $.when_clause))),
            repeat1(pub($, 'when_clause'))
          ),
          optional(seq(keyword('ELSE'), field('else', ref($, '_expression'))))
        ),
    ],
    def('when_clause', ($) =>
      seq(
        keyword('WHEN'),
        field('condition', ref($, '_expression')),
        keyword('THEN'),
        field('result', ref($, '_expression'))
      )
    ),
    [
      k('_simple_when_clause'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          keyword('WHEN'),
          commaSep1(choice(ref($, '_expression'), ref($, '_dangling_predicate'))),
          keyword('THEN'),
          field('result', ref($, '_expression'))
        ),
    ],
    [
      k('_dangling_predicate'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(
            $._dangling_cmp_op,
            choice(
              ref($, '_scalar_expression'),
              ...(isPlsql
                ? []
                : [
                    seq(
                      field('quantifier', $._any_some_all),
                      '(',
                      choice(alias($._subquery_statement, $.select_statement), commaSep1(ref($, '_expression'))),
                      ')'
                    ),
                  ])
            )
          ),
          $._is_predicate_tail,
          ref($, '_like_tail'),
          ref($, '_between_tail'),
          ref($, '_in_tail'),
          ref($, '_member_of_tail'),
          ref($, '_submultiset_tail')
        ),
    ],
    def('cast_expression', ($) => seq(keyword('CAST'), '(', ref($, '_cast_body'), ')')),
    [
      k('_cast_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(field('value', ref($, '_expression')), keyword('AS'), $._cast_target, optional(ref($, '_cast_tail'))),
    ],
    [
      k('_cast_tail'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(
            keyword('DEFAULT'),
            field('default', ref($, '_expression')),
            keywords('ON CONVERSION ERROR'),
            optional(ref($, '_fmt_nlsparam_tail'))
          ),
          ref($, '_fmt_nlsparam_tail')
        ),
    ],
    [
      k('_fmt_nlsparam_tail'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(',', ref($, '_expression'), optional(seq(',', ref($, '_expression')))),
    ],
    def('validate_conversion_expression', ($) =>
      seq(keyword('VALIDATE_CONVERSION'), '(', ref($, '_validate_conversion_body'), ')')
    ),
    [
      k('_validate_conversion_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          field('value', ref($, '_expression')),
          keyword('AS'),
          field('type', $._any_type_name),
          optional(ref($, '_fmt_nlsparam_tail'))
        ),
    ],
    def('treat_expression', ($) =>
      seq(
        keyword('TREAT'),
        '(',
        field('value', ref($, '_expression')),
        keyword('AS'),
        field('type', $._any_type_name),
        ')'
      )
    ),
    def('extract_expression', ($) =>
      seq(
        keyword('EXTRACT'),
        '(',
        choice(
          seq(field('field', $._extract_field), keyword('FROM'), field('source', ref($, '_expression'))),
          seq(
            field('source', choice(ref($, '_expression'), alias($._extract_field, $.identifier))),
            ',',
            field('xpath', ref($, '_expression')),
            optional(seq(',', field('namespace', ref($, '_expression'))))
          )
        ),
        ')'
      )
    ),
    [
      k('_set_function_call'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          field('name', alias(keyword('SET'), $.identifier)),
          '(',
          alias(ref($, '_expression'), $.function_argument),
          ')'
        ),
    ],
    ...(isPlsql
      ? []
      : /** @type {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]} */ ([
          [
            k('_approx_function_call'),
            /** @param {GrammarSymbols<string>} $ */ ($) =>
              seq(
                field('name', alias($._approx_function_name, $.identifier)),
                '(',
                ref($, '_expression'),
                optional(keyword('DETERMINISTIC')),
                optional(seq(',', commaSep1(ref($, '_expression')))),
                ')',
                optional($._analytic_tail)
              ),
          ],
          def('listagg_expression', ($) =>
            seq(keyword('LISTAGG'), '(', ref($, '_listagg_body'), ')', optional($._listagg_post_tail))
          ),
          [
            k('_listagg_body'),
            /** @param {GrammarSymbols<string>} $ */ ($) =>
              seq(
                optional(choice(keyword('ALL'), keyword('DISTINCT'))),
                field('value', ref($, '_expression')),
                optional(ref($, '_listagg_args_tail'))
              ),
          ],
          [
            k('_listagg_args_tail'),
            /** @param {GrammarSymbols<string>} $ */ ($) =>
              choice(
                seq(',', field('delimiter', ref($, '_expression')), optional($.listagg_overflow_clause)),
                $.listagg_overflow_clause
              ),
          ],
        ])),
    def('trim_expression', ($) => seq(keyword('TRIM'), '(', ref($, '_trim_body'), ')')),
    [
      k('_trim_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(
            choice(
              seq(
                choice(keyword('LEADING'), keyword('TRAILING'), keyword('BOTH')),
                optional(field('trim_character', ref($, '_expression')))
              ),
              field('trim_character', ref($, '_expression'))
            ),
            keyword('FROM'),
            field('source', ref($, '_expression'))
          ),
          field('source', ref($, '_expression'))
        ),
    ],
    def('translate_expression', ($) => seq(keyword('TRANSLATE'), '(', ref($, '_translate_body'), ')')),
    [
      k('_translate_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          field('source', ref($, '_expression')),
          choice(
            seq(keyword('USING'), choice(keyword('CHAR_CS'), keyword('NCHAR_CS'))),
            seq(',', ref($, '_expression'), ',', ref($, '_expression'))
          )
        ),
    ],
    def('chr_expression', ($) => seq(keyword('CHR'), '(', ref($, '_chr_body'), ')')),
    [
      k('_chr_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(field('value', ref($, '_expression')), optional(seq(keyword('USING'), keyword('NCHAR_CS')))),
    ],
  ];
}

/** @param {'' | '_plsql'} prefix */
function makeFamilyHelpers(prefix) {
  const isAliased = prefix !== '';
  const k = (/** @type {string} */ base) => `${prefix}${base}`;
  /**
   * @param {GrammarSymbols<string>} $
   * @param {string} base
   */
  const ref = ($, base) => $[`${prefix}${base}`];
  /**
   * @param {GrammarSymbols<string>} $
   * @param {string} publicName
   */
  const pub = ($, publicName) => (isAliased ? alias($[`${prefix}_${publicName}`], $[publicName]) : $[publicName]);
  /**
   * @param {string} publicName
   * @param {(s: GrammarSymbols<string>) => RuleOrLiteral} fn
   * @returns {[string, (s: GrammarSymbols<string>) => RuleOrLiteral]}
   */
  const def = (publicName, fn) => [isAliased ? `${prefix}_${publicName}` : publicName, fn];
  return { k, ref, pub, def };
}

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {(publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral]} def
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
function buildJsonExpressionRules(k, ref, pub, def) {
  const isPlsql = k('') === '_plsql';
  const allowJsonAgg = !isPlsql;
  return [
    def('json_function_expression', ($) =>
      choice(
        seq(keyword('JSON_VALUE'), '(', ref($, '_json_value_body'), ')'),
        seq(keyword('JSON_QUERY'), '(', ref($, '_json_query_body'), ')'),
        seq(keyword('JSON_EXISTS'), '(', ref($, '_json_exists_body'), ')'),
        seq(keyword('JSON_SERIALIZE'), '(', ref($, '_json_serialize_body'), ')'),
        seq(keyword('JSON_MERGEPATCH'), '(', ref($, '_json_mergepatch_body'), ')'),
        seq(keyword('JSON_TRANSFORM'), '(', ref($, '_json_transform_body'), ')'),
        seq(keyword('JSON_OBJECT'), '(', optional(ref($, '_json_object_body')), ')'),
        seq(keyword('JSON_ARRAY'), '(', optional(ref($, '_json_array_body')), ')'),
        ...jsonAggFunctionBranches($, k, ref, pub, allowJsonAgg)
      )
    ),
    [
      k('_json_doc_and_path'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(ref($, '_expression'), optional(keywords('FORMAT JSON')), ',', $.string_literal),
    ],
    [
      k('_json_passing_clause'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(keyword('PASSING'), commaSep1(seq(ref($, '_expression'), keyword('AS'), $._name))),
    ],
    [
      k('_json_value_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_json_doc_and_path'),
          optional($._json_value_returning_clause),
          optional(ref($, '_json_val_handlers')),
          optional($._json_type_mode_clause)
        ),
    ],
    [
      k('_json_val_handlers'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        repeat1(choice(jsonValOnError($, ref), jsonValOnEmpty($, ref), jsonValOnMismatch())),
    ],
    [
      k('_json_query_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(ref($, '_json_doc_and_path'), optional(ref($, '_json_passing_clause')), optional($._json_query_tail)),
    ],
    [
      k('_json_exists_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(ref($, '_json_doc_and_path'), optional(ref($, '_json_passing_clause')), optional($._json_exists_tail)),
    ],
    [
      k('_json_serialize_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) => seq(ref($, '_expression'), optional($._json_serialize_tail)),
    ],
    [
      k('_json_mergepatch_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_expression'),
          optional(keywords('FORMAT JSON')),
          ',',
          ref($, '_expression'),
          optional(keywords('FORMAT JSON')),
          optional($._json_serialize_tail)
        ),
    ],
    [
      k('_json_transform_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_expression'),
          optional(keywords('FORMAT JSON')),
          ',',
          commaSep1(ref($, '_json_transform_op')),
          repeat(choice($._json_transform_static_opt, ref($, '_json_passing_or_behavior')))
        ),
    ],
    [k('_json_object_items'), /** @param {GrammarSymbols<string>} $ */ ($) => jsonObjectItemsRule($, pub, isPlsql)],
    [
      k('_json_object_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(seq(ref($, '_json_object_items'), repeat($._json_agg_option)), repeat1($._json_agg_option)),
    ],
    [
      k('_json_ctor_obj_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(seq(ref($, '_json_object_items'), repeat($._json_ctor_obj_option)), repeat1($._json_ctor_obj_option)),
    ],
    [
      k('_json_array_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(
            choice(
              alias($._subquery_statement, $.select_statement),
              commaSep1(seq(ref($, '_expression'), optional(keywords('FORMAT JSON'))))
            ),
            repeat($._json_agg_option)
          ),
          repeat1($._json_agg_option)
        ),
    ],
    def('json_object_entry', ($) =>
      choice(
        ...(isPlsql
          ? []
          : [
              seq(
                keyword('UNNEST'),
                '(',
                alias($._subquery_statement, $.select_statement),
                optional($._duality_with_annotations),
                ')',
                optional($._duality_column_tags)
              ),
            ]),
        seq(
          choice(
            seq(keyword('KEY'), field('key', ref($, '_expression'))),
            field('key', choice(ref($, '_expression'), alias(keyword('KEY'), $.identifier)))
          ),
          choice(keyword('VALUE'), ':'),
          ref($, '_json_object_val_tail'),
          ...(isPlsql ? [] : [optional($._duality_column_tags)])
        ),
        seq(
          field('value', choice(ref($, '_expression'), alias(keyword('KEY'), $.identifier))),
          optional(keywords('FORMAT JSON')),
          ...(isPlsql ? [] : [optional(seq(keyword('AS'), keyword('FLEX'))), optional($._duality_column_tags)])
        )
      )
    ),
    [
      k('_json_nested_value'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ref($, '_expression'),
          seq('{', optional(ref($, '_json_ctor_obj_body')), '}'),
          seq('[', optional(ref($, '_json_ctor_arr_body')), ']')
        ),
    ],
    [
      k('_json_object_val_tail'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ...(isPlsql ? [] : [seq(keywords('GENERATED USING'), optional(keyword('PATH')), $.string_literal)]),
          seq(field('value', ref($, '_json_nested_value')), optional(keywords('FORMAT JSON')))
        ),
    ],
    def('json_constructor_expression', ($) =>
      seq(
        keyword('JSON'),
        choice(
          seq('{', optional(ref($, '_json_ctor_obj_body')), '}'),
          seq('[', optional(ref($, '_json_ctor_arr_body')), ']'),
          seq('(', field('value', ref($, '_expression')), repeat($._json_ctor_ctor_paren_opt), ')')
        )
      )
    ),
    [
      k('_json_ctor_arr_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ...(isPlsql
            ? []
            : [seq(alias($._subquery_statement, $.select_statement), optional($._duality_with_annotations))]),
          commaSep1(seq(ref($, '_json_nested_value'), optional(keywords('FORMAT JSON'))))
        ),
    ],
    [
      k('_json_passing_or_behavior'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          ref($, '_json_passing_clause'),
          ref($, '_json_on_error_or_empty'),
          seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keyword('SCALARS'))
        ),
    ],
    [
      k('_json_on_error_or_empty'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          choice($._json_behavior_static_val, seq(keyword('DEFAULT'), ref($, '_expression'))),
          keyword('ON'),
          $._json_behavior_event
        ),
    ],
    [
      k('_json_transform_op'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq($._json_transform_assign_verb, $.string_literal, '=', ref($, '_json_transform_assign_tail')),
          prec.right(
            seq(
              keyword('RENAME'),
              $.string_literal,
              '=',
              ref($, '_expression'),
              repeat(ref($, '_json_transform_handler'))
            )
          ),
          prec.right(seq($._json_remove_or_keep_head, repeat(ref($, '_json_transform_handler')))),
          prec.right(
            seq(
              keyword('SORT'),
              $.string_literal,
              repeat(choice($._json_sort_static_opt, ref($, '_json_transform_handler')))
            )
          ),
          seq(
            keyword('NESTED'),
            optional(keyword('PATH')),
            $.string_literal,
            '(',
            commaSep1(ref($, '_json_transform_op')),
            ')'
          ),
          seq(keyword('CASE'), ref($, '_json_transform_case_body'), keyword('END'))
        ),
    ],
    [
      k('_json_transform_assign_tail'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        prec.right(
          seq(
            choice(
              seq(keyword('PATH'), $.string_literal),
              seq(ref($, '_expression'), optional(keywords('FORMAT JSON')))
            ),
            repeat(ref($, '_json_transform_handler'))
          )
        ),
    ],
    [
      k('_json_transform_case_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          repeat1(
            seq(
              keyword('WHEN'),
              ref($, '_expression'),
              keyword('THEN'),
              '(',
              commaSep1(ref($, '_json_transform_op')),
              ')'
            )
          ),
          optional(seq(keyword('ELSE'), '(', commaSep1(ref($, '_json_transform_op')), ')'))
        ),
    ],
    [
      k('_json_transform_handler'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          choice($._json_transform_handler_action, seq(keyword('DEFAULT'), ref($, '_expression'))),
          keyword('ON'),
          $._json_transform_handler_event
        ),
    ],
  ];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 */
const jsonValOnError = ($, ref) =>
  seq(choice(keyword('ERROR'), keyword('NULL'), seq(keyword('DEFAULT'), ref($, '_expression'))), keywords('ON ERROR'));

/**
 * @param {GrammarSymbols<string>} $
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 */
const jsonValOnEmpty = ($, ref) =>
  seq(choice(keyword('ERROR'), keyword('NULL'), seq(keyword('DEFAULT'), ref($, '_expression'))), keywords('ON EMPTY'));

const jsonValOnMismatch = () =>
  seq(
    choice(keyword('IGNORE'), keyword('ERROR'), keyword('NULL')),
    keywords('ON MISMATCH'),
    optional(seq('(', choice(keywords('MISSING DATA'), keywords('EXTRA DATA'), keywords('TYPE ERROR')), ')'))
  );

const jsonQryOnError = () =>
  seq(
    choice(
      keyword('ERROR'),
      keyword('NULL'),
      seq(keyword('EMPTY'), optional(choice(keyword('ARRAY'), keyword('OBJECT'))))
    ),
    keywords('ON ERROR')
  );

const jsonQryOnEmpty = () =>
  seq(
    choice(
      keyword('ERROR'),
      keyword('NULL'),
      seq(keyword('EMPTY'), optional(choice(keyword('ARRAY'), keyword('OBJECT'))))
    ),
    keywords('ON EMPTY')
  );

const jsonQryOnMismatch = () => seq(choice(keyword('ERROR'), keyword('NULL')), keywords('ON MISMATCH'));

/**
 * @param {GrammarSymbols<string>} $
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {boolean} allowJsonAgg
 * @returns {RuleOrLiteral[]}
 */
function jsonAggFunctionBranches($, k, ref, pub, allowJsonAgg) {
  if (!allowJsonAgg) return [];
  return [
    seq(
      keyword('JSON_OBJECTAGG'),
      '(',
      pub($, 'json_object_entry'),
      repeat($._json_agg_option),
      ')',
      optional($._analytic_filter_tail)
    ),
    seq(
      keyword('JSON_ARRAYAGG'),
      '(',
      ref($, '_expression'),
      optional($._json_arrayagg_tail),
      ')',
      optional($._analytic_filter_tail)
    ),
  ];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {boolean} isPlsql
 * @returns {RuleOrLiteral}
 */
function jsonObjectItemsRule($, pub, isPlsql) {
  const entry = pub($, 'json_object_entry');
  if (isPlsql) return commaSep1(entry);
  return choice(
    alias('*', $.all_columns),
    commaSep1(choice(entry, alias($._json_object_wildcard, $.qualified_wildcard)))
  );
}

/**
 * @param {(base: string) => string} k
 * @param {($: GrammarSymbols<string>, base: string) => RuleOrLiteral} ref
 * @param {($: GrammarSymbols<string>, publicName: string) => RuleOrLiteral} pub
 * @param {(publicName: string, fn: ($: GrammarSymbols<string>) => RuleOrLiteral) => [string, ($: GrammarSymbols<string>) => RuleOrLiteral]} def
 * @returns {[string, ($: GrammarSymbols<string>) => RuleOrLiteral][]}
 */
function buildXmlExpressionRules(k, ref, pub, def) {
  return [
    def('xml_function_expression', ($) =>
      choice(
        seq(keyword('XMLELEMENT'), '(', ref($, '_xmlelement_body'), ')'),
        seq(keyword('XMLFOREST'), '(', commaSep1(ref($, '_xml_aliased_value')), ')'),
        seq(keyword('XMLSERIALIZE'), '(', ref($, '_xmlserialize_body'), ')'),
        seq(keyword('XMLQUERY'), '(', ref($, '_xmlquery_body'), ')'),
        seq(keyword('XMLEXISTS'), '(', ref($, '_xmlexists_body'), ')'),
        seq(keyword('XMLPARSE'), '(', ref($, '_xmlparse_body'), ')'),
        seq(keyword('XMLCAST'), '(', ref($, '_xmlcast_body'), ')'),
        seq(keyword('XMLROOT'), '(', ref($, '_xmlroot_body'), ')'),
        seq(keyword('XMLPI'), '(', ref($, '_xmlpi_body'), ')')
      )
    ),
    [
      k('_xml_name_spec'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(seq(keyword('EVALNAME'), ref($, '_expression')), seq(optional(keyword('NAME')), $._name)),
    ],
    [
      k('_xmlelement_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          optional($._xml_entity_escaping),
          ref($, '_xml_name_spec'),
          optional(seq(',', pub($, 'xml_attributes_clause'))),
          repeat(seq(',', ref($, '_xml_aliased_value')))
        ),
    ],
    [
      k('_xml_aliased_value'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_expression'),
          optional(seq(keyword('AS'), choice($._name, seq(keyword('EVALNAME'), ref($, '_expression')))))
        ),
    ],
    [
      k('_xmlserialize_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          choice(keyword('DOCUMENT'), keyword('CONTENT')),
          field('value', ref($, '_expression')),
          optional(ref($, '_xmlserialize_after_val'))
        ),
    ],
    [
      k('_xmlserialize_after_val'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(
            keyword('AS'),
            field('type', alias($._xmlserialize_return_type, $.type_name)),
            optional(ref($, '_xmlserialize_after_as'))
          ),
          ref($, '_xmlserialize_after_as')
        ),
    ],
    [
      k('_xmlserialize_after_as'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        choice(
          seq(keyword('ENCODING'), ref($, '_expression'), optional($._xmlserialize_options_tail)),
          $._xmlserialize_options_tail
        ),
    ],
    [
      k('_xmlquery_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_expression'),
          optional(ref($, '_xml_passing_clause')),
          keywords('RETURNING CONTENT'),
          optional(keywords('NULL ON EMPTY'))
        ),
    ],
    [
      k('_xmlexists_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(ref($, '_expression'), optional(ref($, '_xml_passing_clause'))),
    ],
    [
      k('_xmlparse_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          choice(keyword('DOCUMENT'), keyword('CONTENT')),
          field('value', ref($, '_expression')),
          optional(keyword('WELLFORMED'))
        ),
    ],
    [
      k('_xmlcast_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(field('value', ref($, '_expression')), keyword('AS'), field('type', $._any_type_name)),
    ],
    [
      k('_xmlroot_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          ref($, '_expression'),
          ',',
          keyword('VERSION'),
          choice(ref($, '_expression'), keywords('NO VALUE')),
          optional($._xmlroot_standalone_tail)
        ),
    ],
    [
      k('_xmlpi_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(ref($, '_xml_name_spec'), optional(seq(',', ref($, '_expression')))),
    ],
    [
      k('_xml_passing_clause'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(
          keyword('PASSING'),
          optional(keywords('BY VALUE')),
          commaSep1(seq(ref($, '_expression'), optional(seq(keyword('AS'), $._name))))
        ),
    ],
    def('xml_attributes_clause', ($) => seq(keyword('XMLATTRIBUTES'), '(', ref($, '_xml_attributes_body'), ')')),
    [
      k('_xml_attributes_body'),
      /** @param {GrammarSymbols<string>} $ */ ($) =>
        seq(optional($._xml_attributes_flags), commaSep1(ref($, '_xml_aliased_value'))),
    ],
  ];
}

/** @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>} */
function plsqlOnlyExpressionRules() {
  return {
    _plsql_sql_id: ($) => alias(keyword('SQL'), $.identifier),
    _cursor_attribute_name: ($) =>
      choice(
        alias(keyword('ISOPEN'), $.identifier),
        alias(keyword('FOUND'), $.identifier),
        alias(keyword('NOTFOUND'), $.identifier),
        alias(keyword('ROWCOUNT'), $.identifier)
      ),
    _sql_bulk_rowcount_attr: ($) =>
      seq(field('cursor', $._plsql_sql_id), '%', field('attribute', alias(keyword('BULK_ROWCOUNT'), $.identifier))),
    _sql_bulk_exceptions_attr: ($) =>
      seq(field('cursor', $._plsql_sql_id), '%', field('attribute', alias(keyword('BULK_EXCEPTIONS'), $.identifier))),
    _sql_bulk_index: ($) => seq('(', alias($._plsql_expression, $.function_argument), ')'),
    _sql_bulk_rowcount_call: ($) =>
      seq(field('name', alias($._sql_bulk_rowcount_attr, $.cursor_attribute)), $._sql_bulk_index),
    _sql_bulk_exceptions_call: ($) =>
      seq(field('name', alias($._sql_bulk_exceptions_attr, $.cursor_attribute)), $._sql_bulk_index),
    _sql_bulk_exceptions_member: ($) =>
      choice(
        seq(
          field('object', alias($._sql_bulk_exceptions_attr, $.cursor_attribute)),
          '.',
          field('member', alias(keyword('COUNT'), $.identifier))
        ),
        seq(
          field('object', alias($._sql_bulk_exceptions_call, $.function_call)),
          '.',
          field(
            'member',
            choice(alias(keyword('ERROR_INDEX'), $.identifier), alias(keyword('ERROR_CODE'), $.identifier))
          )
        )
      ),
    _plsql_cursor_value: ($) =>
      choice(
        $.cursor_attribute,
        alias($._sql_bulk_rowcount_call, $.function_call),
        alias($._sql_bulk_exceptions_member, $.member_expression)
      ),
    cursor_attribute: ($) =>
      choice(
        prec.left(
          PREC.POSTFIX,
          seq(field('cursor', $._plsql_non_sql_primary), '%', field('attribute', $._cursor_attribute_name))
        ),
        seq(field('cursor', $._plsql_sql_id), '%', field('attribute', $._cursor_attribute_name))
      ),
    _plsql_callable_expression: ($) =>
      choice(
        $._plsql_identifier,
        $._plsql_sql_id,
        alias($._callable_pseudocolumn, $.identifier),
        alias($._plsql_member_expression, $.member_expression),
        alias($._plsql_dblink_expression, $.dblink_expression),
        alias($._plsql_function_call, $.function_call)
      ),
    _plsql_new_args: ($) => commaSep1(alias($._plsql_function_argument, $.function_argument)),
    _plsql_function_call: ($) =>
      seq(field('name', $._plsql_callable_expression), '(', optional($._plsql_func_args), ')'),
    _plsql_func_args: ($) => commaSep1(alias($._plsql_function_argument, $.function_argument)),
    _plsql_function_argument: ($) =>
      choice(
        seq(
          field('parameter', choice($._plsql_expression, keyword('OTHERS'))),
          '=>',
          field('value', $._plsql_expression)
        ),
        seq(
          keyword('FOR'),
          $._for_iterand_decl,
          optional(seq(',', $._for_iterand_decl)),
          keyword('IN'),
          commaSep1($._qual_iteration_ctl),
          optional(seq(keyword('INDEX'), $._plsql_expression)),
          '=>',
          field('value', $._plsql_expression)
        ),
        $._plsql_expression
      ),
    _plsql_conversion_function_call: ($) =>
      seq(field('name', alias($._conversion_function_name, $.identifier)), '(', $._plsql_conv_args, ')'),
    _plsql_conv_args: ($) =>
      seq(alias($._plsql_conversion_first_argument, $.function_argument), optional(seq(',', $._plsql_func_args))),
    _plsql_conversion_first_argument: ($) =>
      seq(
        choice(
          seq(field('parameter', $._plsql_expression), '=>', field('value', $._plsql_expression)),
          $._plsql_expression
        ),
        optional(seq(keyword('DEFAULT'), field('default', $._plsql_expression), keywords('ON CONVERSION ERROR')))
      ),
  };
}

/** @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>} */
function sqlOnlyExpressionRules() {
  return {
    _callable_expression: ($) =>
      choice(
        $._identifier,
        alias(keyword('RUNNING'), $.identifier),
        alias(keyword('FINAL'), $.identifier),
        alias($._callable_pseudocolumn, $.identifier),
        $.member_expression,
        alias($._sql_callable_member, $.member_expression),
        $.dblink_expression,
        $.function_call
      ),
    _sql_callable_member: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field(
            'object',
            choice(
              $._expr_identifier,
              $._ret_old_new_id,
              alias($._id_member, $.member_expression),
              alias($._field_member, $.member_expression),
              alias($._other_member, $.member_expression),
              $.json_array_access,
              alias($._dotted_whole_subscript, $.json_array_access),
              $._non_id_primary
            )
          ),
          '.',
          field('member', choice(...SQL_CALLABLE_MEMBER_KEYWORDS.map((word) => alias(keyword(word), $.identifier))))
        )
      ),
    _new_args: ($) => commaSep1($.function_argument),
    outer_join_expression: ($) =>
      seq(field('column', choice($._identifier, $.member_expression)), $.outer_join_indicator),
    _mining_function_call: ($) =>
      seq(
        field('name', alias($._mining_function_name, $.identifier)),
        '(',
        optional(
          seq(
            choice(commaSep1(alias($._expression, $.function_argument)), $._mining_analytic_head),
            optional($._mining_tail)
          )
        ),
        ')',
        optional($._analytic_tail)
      ),
    _mining_tail: ($) =>
      seq(
        optional(choice(keyword('DESC'), keyword('ASC'), keyword('ABS'))),
        optional($._cost_matrix_clause),
        $._mining_attribute_clause,
        optional(seq(optional(keyword('AND')), $._mining_attribute_clause))
      ),
    _mining_analytic_head: ($) =>
      repeat1(
        choice(
          seq(keywords('OF ANOMALY'), repeat(seq(',', alias($._expression, $.function_argument)))),
          seq(keyword('FOR'), commaSep1(alias($._expression, $.function_argument))),
          seq(keyword('INTO'), commaSep1(alias($._expression, $.function_argument)))
        )
      ),
    _cost_matrix_clause: ($) =>
      choice(
        seq(keywords('COST MODEL'), optional(keyword('AUTO'))),
        seq(
          keyword('COST'),
          '(',
          commaSep1($._expression),
          ')',
          keyword('VALUES'),
          '(',
          commaSep1(seq('(', commaSep1($._expression), ')')),
          ')'
        )
      ),
    _mining_attribute_clause: ($) =>
      seq(
        keyword('USING'),
        commaSep1(
          choice(
            alias('*', $.all_columns),
            $.qualified_wildcard,
            seq($._expression, optional(seq(optional(keyword('AS')), $._name)))
          )
        )
      ),
    _ordered_aggregate_call: ($) =>
      seq(
        choice(
          seq(field('name', alias(keyword('XMLAGG'), $.identifier)), '('),
          seq(
            field('name', alias(keyword('COLLECT'), $.identifier)),
            '(',
            optional(choice(keyword('DISTINCT'), keyword('UNIQUE')))
          )
        ),
        alias($._expression, $.function_argument),
        optional($.order_by_clause),
        ')',
        optional($.filter_clause)
      ),
    _row_pattern_call: ($) =>
      seq(
        choice(keyword('RUNNING'), keyword('FINAL')),
        field(
          'name',
          choice(
            $._identifier,
            alias(keyword('FIRST'), $.identifier),
            alias(keyword('LAST'), $.identifier),
            alias(keyword('COUNT'), $.identifier)
          )
        ),
        '(',
        optional($._sql_func_args),
        ')'
      ),
    function_call: ($) =>
      seq(field('name', $._callable_expression), '(', optional($._sql_func_args), ')', optional($._analytic_tail)),
    _sql_func_args: ($) =>
      choice(
        alias('*', $.all_columns),
        $.qualified_wildcard,
        seq(
          optional(choice(keyword('DISTINCT'), keyword('UNIQUE'), keyword('ALL'))),
          commaSep1($.function_argument),
          optional($._sql_function_in_parens_tail)
        )
      ),
    function_argument: ($) =>
      choice(seq(field('parameter', $._plsql_name), '=>', field('value', $._expression)), $._expression),
    _conversion_function_call: ($) =>
      seq(
        field('name', alias($._conversion_function_name, $.identifier)),
        '(',
        $._sql_conv_args,
        ')',
        optional($._analytic_tail)
      ),
    _sql_conv_args: ($) =>
      seq(alias($._conversion_first_argument, $.function_argument), optional(seq(',', commaSep1($.function_argument)))),
    _conversion_first_argument: ($) =>
      seq(
        choice(seq(field('parameter', $._plsql_name), '=>', field('value', $._expression)), $._expression),
        optional(seq(keyword('DEFAULT'), field('default', $._expression), keywords('ON CONVERSION ERROR')))
      ),
    quantified_comparison_expression: ($) =>
      prec.left(
        PREC.COMPARISON,
        seq(
          field('left', $._scalar_expression),
          field('operator', COMPARISON_OPERATOR()),
          field('quantifier', $._any_some_all),
          '(',
          $._quantified_in_list,
          ')'
        )
      ),
    _quantified_in_list: ($) => choice(alias($._subquery_statement, $.select_statement), commaSep1($._expression)),
  };
}

export default grammar({
  name: 'oracle',

  extras: ($) => [/[\t\n\f\r ][\t\n\v\f\r ]*/, new RegExp(String.raw`\uFEFF`), $.comment],

  externals: ($) => [
    $._illegal_token,
    $._unreachable,
    $._error_sentinel,
    $.comment,
    $.string_literal,
    $.quoted_identifier,
    $._numeric_literal,
    $._whole_number_literal,
    $.size_literal,
    $.bind_variable,
    $._pkg_spec_head,
    $._java_source_body,
    $._mle_source_body,
  ],

  word: ($) => $.identifier,

  reserved: {
    global: () => SQL_RESERVED.map(keywordPattern),
    table_alias: () => TABLE_ALIAS_EXCLUDED.map(keywordPattern),
    plsql: () => PLSQL_RESERVED.map(keywordPattern),
    member: () => SQL_MEMBER_RESERVED.map(keywordPattern),
    any_word: () => [],
  },

  supertypes: ($) => [$._sql_statement, $._plsql_statement],

  conflicts: ($) => [
    [$.select_item],
    [$._non_id_primary, $.interval_expression],
    [$._callable_expression, $.outer_join_expression],
    [$._ret_old_new_id, $._special_expr_id],
    [$._ret_old_new_id, $.new_expression, $._special_expr_id],
    [$._ret_old_new_literal, $._special_expr_id],
    [$._expr_identifier, $._row_pattern_call],
    [$._expr_identifier, $._new_type_name],
    [$._expr_identifier, $._json_object_wildcard, $._json_wildcard_rel_member],
    [$.table_reference],
    [$._non_lateral_table_primary],
    [$._dml_target],
    [$._context_table_alias_id, $._partition_or_subpartition],
    [$.table_collection_expression],
    [$._non_ref_column_constraint],
    [$._inline_references_constraint],
    [$.function_call],
    [$._ordered_aggregate_call],
    [$._conversion_function_call],
    [$._approx_function_call],
    [$._mining_function_call],
    [$.listagg_expression],
    [$.json_function_expression],
    [$._json_remove_or_keep_head],
    [$._json_sort_static_opt],
    [$.json_object_entry],
    [$.insert_into_clause],
    [$.error_logging_clause],
    [$._error_logging_tail],
    [$._object_privilege, $._system_privilege_or_role],
    [$.numeric_literal, $._json_step_index],
    [$._plsql_delete_statement, $._plsql_stmt_head_id],
    [$.loop_statement, $._plsql_stmt_head_id],
    [$.while_statement, $._plsql_stmt_head_id],
    [$._plsql_treat_expression, $._special_expr_id],
  ],

  rules: {
    source_file: ($) =>
      seq(
        repeat($._statement_terminator),
        repeat(choice($._terminated_sql_statement, $._terminated_plsql_statement)),
        optional($._sql_statement)
      ),

    _terminated_sql_statement: ($) => seq($._sql_statement, repeat1($._statement_terminator)),

    _terminated_plsql_statement: ($) => seq($._plsql_statement, repeat($._statement_terminator)),

    _statement_terminator: () => ';',

    _sql_statement: ($) =>
      choice(
        $.select_statement,
        $.insert_statement,
        $.update_statement,
        $.delete_statement,
        $.merge_statement,
        $.create_table_statement,
        $.alter_table_statement,
        $.create_index_statement,
        $.alter_index_statement,
        $.create_view_statement,
        $.create_duality_view_statement,
        $.alter_view_statement,
        $.create_materialized_view_statement,
        $.alter_materialized_view_statement,
        $.create_materialized_view_log_statement,
        $.alter_materialized_view_log_statement,
        $.create_cluster_statement,
        $.alter_cluster_statement,
        $.create_sequence_statement,
        $.alter_sequence_statement,
        $.create_synonym_statement,
        $.alter_synonym_statement,
        $.create_database_link_statement,
        $.alter_database_link_statement,
        $.create_directory_statement,
        $.create_context_statement,
        $.create_library_statement,
        $.create_domain_statement,
        $.alter_domain_statement,
        $.create_property_graph_statement,
        $.create_schema_statement,
        $.create_restore_point_statement,
        $.create_rollback_segment_statement,
        $.alter_rollback_segment_statement,
        $.create_flashback_archive_statement,
        $.alter_flashback_archive_statement,
        $.create_audit_policy_statement,
        $.alter_audit_policy_statement,
        $.create_user_statement,
        $.alter_user_statement,
        $.create_role_statement,
        $.alter_role_statement,
        $.create_profile_statement,
        $.alter_profile_statement,
        $.create_tablespace_statement,
        $.alter_tablespace_statement,
        $.create_dimension_statement,
        $.alter_dimension_statement,
        $.create_type_statement,
        $.alter_plsql_unit_statement,
        $.create_pluggable_database_statement,
        $.alter_database_statement,
        $.create_operator_statement,
        $.alter_operator_statement,
        $.create_indextype_statement,
        $.alter_indextype_statement,
        $.create_analytic_view_statement,
        $.alter_analytic_view_statement,
        $.create_attribute_dimension_statement,
        $.alter_attribute_dimension_statement,
        $.create_hierarchy_statement,
        $.alter_hierarchy_statement,
        $.create_inmemory_join_group_statement,
        $.alter_inmemory_join_group_statement,
        $.create_mle_statement,
        $.alter_mle_statement,
        $.create_edition_statement,
        $.create_outline_statement,
        $.alter_outline_statement,
        $.create_lockdown_profile_statement,
        $.alter_lockdown_profile_statement,
        $.create_diskgroup_statement,
        $.alter_diskgroup_statement,
        $.create_admin_storage_statement,
        alias($._create_java_using_statement, $.create_java_statement),
        $.alter_java_statement,
        $.alter_property_graph_statement,
        $.drop_statement,
        $.truncate_statement,
        $.rename_statement,
        $.comment_statement,
        $.grant_statement,
        $.revoke_statement,
        $.flashback_table_statement,
        $.flashback_database_statement,
        $.purge_statement,
        $.lock_table_statement,
        $.commit_statement,
        $.rollback_statement,
        $.savepoint_statement,
        $.set_transaction_statement,
        $.set_constraints_statement,
        $.set_role_statement,
        $.alter_session_statement,
        $.alter_system_statement,
        $.administer_key_management_statement,
        $.explain_plan_statement,
        $.analyze_statement,
        $.associate_statistics_statement,
        $.disassociate_statistics_statement,
        $.audit_statement,
        $.noaudit_statement,
        $.call_statement
      ),

    _plsql_statement: ($) =>
      choice(
        $.anonymous_block,
        $.create_procedure_statement,
        $.create_function_statement,
        $.create_package_statement,
        $.create_package_body_statement,
        $.create_type_body_statement,
        $.create_trigger_statement,
        $.create_java_statement
      ),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    _or_replace: () => keywords('OR REPLACE'),

    _editionable: () => choice(keyword('EDITIONABLE'), keyword('NONEDITIONABLE')),

    select_statement: ($) =>
      prec.right(seq(optional($.with_clause), $._query_expression, optional($._select_stmt_tail))),

    _select_stmt_tail: ($) =>
      prec.right(
        choice(
          seq($.order_by_clause, optional(choice($.row_limiting_clause, $.for_update_clause))),
          $.row_limiting_clause,
          $.for_update_clause
        )
      ),

    _subquery_statement: ($) =>
      prec.right(seq(optional($.with_clause), $._query_expression, optional($._subquery_stmt_tail))),

    _subquery_stmt_tail: ($) =>
      prec.right(choice(seq($.order_by_clause, optional($.row_limiting_clause)), $.row_limiting_clause)),

    _plsql_select_statement: ($) =>
      prec.right(seq(optional($.with_clause), $._plsql_query_expression, optional($._select_stmt_tail))),

    with_clause: ($) =>
      seq(
        keyword('WITH'),
        choice(
          seq(repeat1($._plsql_with_declaration), optional(commaSep1($.common_table_expression))),
          commaSep1($.common_table_expression)
        )
      ),

    _plsql_with_declaration: ($) => choice($.plsql_function_definition, $.plsql_procedure_definition),

    common_table_expression: ($) => seq($._cte_head, '(', $._cte_body, ')', optional($._cte_tail)),

    _cte_head: ($) => seq(field('name', $._name), optional($.column_list), keyword('AS')),

    _cte_body: ($) => choice(alias($._subquery_statement, $.select_statement), $.values_clause),

    _cte_tail: ($) => choice(seq($.search_clause, optional($.cycle_clause)), $.cycle_clause),

    search_clause: ($) =>
      seq(
        keyword('SEARCH'),
        choice(keyword('DEPTH'), keyword('BREADTH')),
        keywords('FIRST BY'),
        commaSep1($.ordering_term),
        keyword('SET'),
        field('ordering_column', $._name)
      ),

    cycle_clause: ($) =>
      seq(
        keyword('CYCLE'),
        commaSep1($._name),
        keyword('SET'),
        field('cycle_mark', $._name),
        keyword('TO'),
        field('cycle_value', $._literal),
        keyword('DEFAULT'),
        field('no_cycle_value', $._literal)
      ),

    _query_expression: ($) => choice($.select_core, $.compound_query, alias($._parenthesized_query, $.subquery)),

    _plsql_query_expression: ($) =>
      choice(alias($._plsql_select_core, $.select_core), alias($._plsql_compound_query, $.compound_query)),

    _parenthesized_query: ($) =>
      seq('(', alias($._subquery_statement, $.select_statement), optional($.subquery_restriction_clause), ')'),

    compound_query: ($) =>
      prec.left(
        1,
        seq(
          field('left', $._query_expression),
          field('operator', $.compound_operator),
          field('right', $._query_expression)
        )
      ),

    _plsql_compound_query: ($) =>
      prec.left(
        1,
        seq(
          field('left', $._plsql_query_expression),
          field('operator', $.compound_operator),
          field('right', $._query_expression)
        )
      ),

    compound_operator: () =>
      seq(
        choice(keyword('UNION'), keyword('INTERSECT'), keyword('MINUS'), keyword('EXCEPT')),
        optional(keyword('ALL'))
      ),

    values_clause: ($) => seq(keyword('VALUES'), commaSep1($.values_row)),

    values_row: ($) => seq('(', commaSep1(choice($._expression, keyword('DEFAULT'))), ')'),

    values_table_clause: ($) =>
      seq('(', $.values_clause, ')', choice(seq(keyword('AS'), field('alias', $._name)), $._dml_alias), $.column_list),

    select_core: ($) => selectCoreBody($, undefined),

    _plsql_select_core: ($) => selectCoreBody($, $.into_clause),

    _select_core_clauses: ($) => choice(seq($.from_clause, optional($._select_after_from)), $._select_after_from),

    _select_after_from: ($) => choice(seq($.where_clause, optional($._select_after_where)), $._select_after_where),

    _select_after_where: ($) =>
      choice(seq($.hierarchical_query_clause, optional($._select_after_hierarchical)), $._select_after_hierarchical),

    _select_after_hierarchical: ($) =>
      choice(
        seq(
          choice(seq($.group_by_clause, optional($.having_clause)), seq($.having_clause, optional($.group_by_clause))),
          optional($._select_after_grouping)
        ),
        $._select_after_grouping
      ),

    _select_after_grouping: ($) =>
      choice(
        seq($.window_clause, optional($.qualify_clause), optional($.model_clause)),
        seq($.qualify_clause, optional($.model_clause)),
        $.model_clause
      ),

    select_list: ($) => commaSep1(choice(alias('*', $.all_columns), $.qualified_wildcard, $.select_item)),

    qualified_wildcard: ($) =>
      seq(field('object', choice($._expr_identifier, alias($._id_member, $.member_expression))), '.', '*'),

    select_item: ($) => seq(field('value', $._expression), optional($._column_alias)),

    _column_alias: ($) =>
      choice(
        seq(keyword('AS'), field('alias', $._name)),
        field('alias', choice($.identifier, $.quoted_identifier, $._context_column_alias_id))
      ),

    _context_column_alias_id: ($) =>
      choice(...COLUMN_ALIAS_CONTEXT_KEYWORDS.map((word) => alias(keyword(word), $.identifier))),

    _dml_alias: ($) =>
      field(
        'alias',
        choice(prec(1, reserved('table_alias', $.identifier)), prec(1, $.quoted_identifier), $._context_table_alias_id)
      ),

    _context_table_alias_id: ($) =>
      choice(...TABLE_ALIAS_CONTEXT_KEYWORDS.map((word) => alias(keyword(word), $.identifier))),

    into_clause: ($) => choice($._scalar_into_clause, $._bulk_into_clause),

    from_clause: ($) => seq(keyword('FROM'), $._from_item, repeat(choice(seq(',', $._from_item), $.join_clause))),

    _from_item: ($) =>
      prec.right(
        choice(
          $._apply_from_item,
          seq(
            alias($._lateral_subquery_table, $.subquery_table),
            optional($._dml_alias),
            optional($._table_operator_chain)
          )
        )
      ),

    _apply_from_item: ($) =>
      prec.right(
        choice(
          seq($.values_table_clause, optional($._table_operator_chain)),
          seq($.table_reference, optional($._table_operator_chain)),
          seq($._non_lateral_table_primary, optional($._dml_alias), optional($._table_operator_chain))
        )
      ),

    _table_operator_chain: ($) =>
      repeat1(
        seq(
          choice($.pivot_clause, $.unpivot_clause, $.match_recognize_clause, $.nested_table_clause),
          optional($._dml_alias)
        )
      ),

    _non_table_ref_primary: ($) =>
      choice($._non_lateral_table_primary, alias($._lateral_subquery_table, $.subquery_table)),

    _non_lateral_table_primary: ($) =>
      choice(
        seq($.only_table_reference, optional($._table_flashback_clause)),
        alias($._plain_subquery_table, $.subquery_table),
        $.table_collection_expression,
        $.table_function_call,
        $.containers_expression,
        $.json_table_expression,
        $.xmltable_expression,
        $.graph_table_expression,
        seq('(', $._from_item, repeat1(choice(seq(',', $._from_item), $.join_clause)), ')')
      ),

    table_function_call: ($) =>
      seq(field('name', alias($._local_table_object_name, $.object_name)), '(', optional($._sql_func_args), ')'),

    only_table_reference: ($) =>
      seq(
        keyword('ONLY'),
        '(',
        choice(alias($._unaliased_table_reference, $.table_reference), $.subquery_table, $.values_table_clause),
        ')'
      ),

    _unaliased_table_reference: ($) =>
      prec.right(
        seq(
          choice(
            field('name', alias($._remote_table_object_name, $.object_name)),
            seq(field('name', alias($._local_table_object_name, $.object_name)), optional($.partition_extension_clause))
          ),
          optional($.sample_clause)
        )
      ),

    table_reference: ($) =>
      seq(
        choice(
          field('name', alias($._remote_table_object_name, $.object_name)),
          seq(
            field('name', alias($._local_table_object_name, $.object_name)),
            optional(prec.dynamic(1, $.partition_extension_clause))
          )
        ),
        optional($.sample_clause),
        optional($._table_flashback_clause),
        optional($._dml_alias),
        optional($._duality_with_annotations)
      ),

    _table_flashback_clause: ($) =>
      choice(
        alias($._versions_flashback_clause, $.flashback_query_clause),
        prec(1, alias($._as_of_flashback_clause, $.flashback_query_clause))
      ),

    _local_table_object_name: ($) =>
      prec.right(seq(field('name', tableHeadSegment($)), repeat(seq('.', field('member', $._member_name))))),

    _remote_table_object_name: ($) =>
      seq(
        field('name', tableHeadSegment($)),
        repeat(seq('.', field('member', $._member_name))),
        '@',
        field('dblink', $.dblink_name)
      ),

    partition_extension_clause: ($) => seq($._partition_or_subpartition, $._partition_ext_target),

    _partition_or_subpartition: () => choice(keyword('PARTITION'), keyword('SUBPARTITION')),

    _partition_ext_target: ($) =>
      choice(seq('(', field('partition', $._name), ')'), seq(keyword('FOR'), '(', $._expr_comma_list, ')')),

    _expr_comma_list: ($) => commaSep1($._expression),

    sample_clause: ($) =>
      seq(
        $._sample_head,
        '(',
        field('percent', $._expression),
        ')',
        optional(seq(keyword('SEED'), '(', field('seed', $._expression), ')'))
      ),

    _sample_head: () => seq(keyword('SAMPLE'), optional(keyword('BLOCK'))),

    flashback_query_clause: ($) => choice($._versions_flashback_clause, $._as_of_flashback_clause),

    _versions_flashback_clause: ($) =>
      choice(
        seq(keywords('VERSIONS BETWEEN'), $._scn_or_timestamp, $._versions_low, keyword('AND'), $._versions_high),
        seq(
          keywords('VERSIONS PERIOD FOR'),
          $._name,
          keyword('BETWEEN'),
          $._scalar_expression,
          keyword('AND'),
          $._scalar_expression
        )
      ),

    _as_of_flashback_clause: ($) =>
      choice(
        seq(keywords('AS OF'), $._scn_or_timestamp, $._scalar_expression),
        seq(keywords('AS OF PERIOD FOR'), $._name, $._scalar_expression)
      ),

    _scn_or_timestamp: () => choice(keyword('SCN'), keyword('TIMESTAMP')),

    _versions_low: ($) => choice($._scalar_expression, keyword('MINVALUE')),

    _versions_high: ($) => choice($._scalar_expression, keyword('MAXVALUE')),

    subquery_table: ($) => choice($._plain_subquery_table, $._lateral_subquery_table),

    _plain_subquery_table: ($) =>
      seq('(', alias($._subquery_statement, $.select_statement), optional($.subquery_restriction_clause), ')'),

    _lateral_subquery_table: ($) =>
      seq(
        keyword('LATERAL'),
        '(',
        alias($._subquery_statement, $.select_statement),
        optional($.subquery_restriction_clause),
        ')'
      ),

    subquery_restriction_clause: ($) =>
      seq(
        keyword('WITH'),
        choice(keywords('READ ONLY'), keywords('CHECK OPTION')),
        optional(seq(keyword('CONSTRAINT'), field('name', $._name))),
        optional($.annotations_clause)
      ),

    table_collection_expression: ($) =>
      seq(keyword('TABLE'), '(', $._expression, ')', optional($.outer_join_indicator)),

    containers_expression: ($) => seq(choice(keyword('CONTAINERS'), keyword('SHARDS')), '(', $.object_name, ')'),

    json_table_expression: ($) => seq(keyword('JSON_TABLE'), '(', $._json_table_body, ')'),

    _json_table_body: ($) =>
      seq(
        field('source', $._expression),
        optional(seq(optional(keyword('FORMAT')), keyword('JSON'))),
        $._json_table_after_fmt
      ),

    _json_table_after_fmt: ($) =>
      choice(seq(',', field('path', $.string_literal), $._json_table_after_path), $._json_table_after_path),

    _json_table_after_path: ($) =>
      choice(
        seq(
          keyword('PASSING'),
          commaSep1(seq($._expression, keyword('AS'), $._identifier)),
          $._json_table_after_passing
        ),
        $._json_table_after_passing
      ),

    _json_table_after_passing: ($) =>
      choice(seq($._json_row_handlers, $._json_table_after_handlers), $._json_table_after_handlers),

    _json_table_after_handlers: ($) =>
      seq(
        optional(seq(keyword('TYPE'), '(', choice(keyword('STRICT'), keyword('LAX')), ')')),
        $.json_table_columns_clause
      ),

    nested_table_clause: ($) =>
      seq(
        keyword('NESTED'),
        optional(keyword('PATH')),
        field('column', $.json_column_path),
        optional(seq(',', field('path', $.string_literal))),
        optional($._json_row_handlers),
        $.json_table_columns_clause
      ),

    _json_row_handlers: ($) =>
      choice(
        seq($._json_row_on_error, optional($._json_row_on_empty)),
        seq($._json_row_on_empty, optional($._json_row_on_error))
      ),

    _json_row_on_error: () => seq(choice(keyword('ERROR'), keyword('NULL')), keywords('ON ERROR')),

    _json_row_on_empty: () => seq(choice(keyword('ERROR'), keyword('NULL')), keywords('ON EMPTY')),

    _json_on_error_clause: ($) =>
      seq(choice($._json_behavior_static_val, seq(keyword('DEFAULT'), $._expression)), keywords('ON ERROR')),

    _json_on_empty_clause: ($) =>
      seq(choice($._json_behavior_static_val, seq(keyword('DEFAULT'), $._expression)), keywords('ON EMPTY')),

    _json_on_mismatch_clause: ($) =>
      seq(
        choice($._json_behavior_static_val, keyword('IGNORE'), seq(keyword('DEFAULT'), $._expression)),
        keywords('ON MISMATCH')
      ),

    json_column_path: ($) =>
      seq(
        field('name', $._name),
        optional($._json_array_step),
        repeat(seq('.', field('member', $._member_name), optional($._json_array_step)))
      ),

    json_relative_path: ($) =>
      seq(
        field('step', $._name),
        optional($._json_array_step),
        repeat(seq('.', field('member', $._member_name), optional($._json_array_step)))
      ),

    _json_array_step: ($) => seq('[', choice(alias('*', $.all_columns), $._json_any_step_list), ']'),

    json_table_columns_clause: ($) => seq(keyword('COLUMNS'), '(', commaSep1($.json_table_column), ')'),

    json_table_column: ($) =>
      choice(
        seq(
          keyword('NESTED'),
          optional(keyword('PATH')),
          field('path', choice($.string_literal, $.json_relative_path)),
          $.json_table_columns_clause
        ),
        seq(field('name', $._name), keywords('FOR ORDINALITY')),
        seq(
          field('name', $._name),
          optional($._any_type_name),
          optional(keyword('TRUNCATE')),
          optional($._json_col_mode),
          optional($._json_col_path_and_handlers)
        )
      ),

    _json_col_mode: ($) =>
      choice(
        keyword('EXISTS'),
        seq(keywords('FORMAT JSON'), optional($._json_scalars_clause), optional($._json_wrapper_clause)),
        seq($._json_scalars_clause, optional($._json_wrapper_clause)),
        $._json_wrapper_clause
      ),

    _json_scalars_clause: () => seq(choice(optional(keyword('ALLOW')), keyword('DISALLOW')), keywords('SCALARS')),

    _json_col_path_and_handlers: ($) =>
      choice(
        seq(keyword('PATH'), field('path', $.string_literal), repeat($._json_col_handler)),
        repeat1($._json_col_handler)
      ),

    _json_col_handler: ($) => choice($._json_on_error_clause, $._json_on_empty_clause, $._json_on_mismatch_clause),

    xmltable_expression: ($) => seq(keyword('XMLTABLE'), '(', $._xmltable_body, ')'),

    _xmltable_body: ($) => seq(optional(seq($.xmlnamespaces_clause, ',')), $._xmltable_from_xpath),

    _xmltable_from_xpath: ($) => seq(field('xpath', $._expression), optional($._xmltable_after_xpath)),

    _xmltable_after_xpath: ($) =>
      choice(seq($._xml_passing_clause, optional($._xmltable_after_passing)), $._xmltable_after_passing),

    _xmltable_after_passing: ($) =>
      choice(
        seq(keywords('RETURNING SEQUENCE BY REF'), optional(seq(keyword('COLUMNS'), commaSep1($.xmltable_column)))),
        seq(keyword('COLUMNS'), commaSep1($.xmltable_column))
      ),

    xmlnamespaces_clause: ($) =>
      seq(
        keyword('XMLNAMESPACES'),
        '(',
        commaSep1(choice(seq(keyword('DEFAULT'), $.string_literal), seq($.string_literal, keyword('AS'), $._name))),
        ')'
      ),

    xmltable_column: ($) =>
      choice(
        seq(field('name', $._name), keywords('FOR ORDINALITY')),
        seq(
          field('name', $._name),
          $._any_type_name,
          optional(keywords('BY REF')),
          optional(seq(keyword('PATH'), $.string_literal)),
          optional(seq(keyword('DEFAULT'), $._expression))
        )
      ),

    graph_table_expression: ($) => seq(keyword('GRAPH_TABLE'), '(', $._graph_table_body, ')'),

    _graph_table_body: ($) =>
      seq(
        field('graph', $.object_name),
        optional($.flashback_query_clause),
        keyword('MATCH'),
        commaSep1($.graph_path_pattern),
        optional($.where_clause),
        keyword('COLUMNS'),
        '(',
        commaSep1(choice(seq($._expr_identifier, '.', '*'), $._aliased_expr_item)),
        ')'
      ),

    _aliased_expr_item: ($) => seq($._expression, optional($._column_alias)),

    graph_path_pattern: ($) =>
      prec.right(
        seq(
          optional($._graph_path_head),
          $._graph_path_factor,
          repeat(choice(seq($._graph_edge_factor, $._graph_path_factor), $._graph_path_factor))
        )
      ),

    _graph_path_head: ($) =>
      choice(seq(field('variable', $._name), '=', optional($._graph_path_prefix)), $._graph_path_prefix),

    _graph_path_prefix: ($) =>
      choice(
        seq($._graph_search_prefix, optional($._graph_mode_word), optional($._graph_path_word)),
        seq(optional(keyword('ALL')), $._graph_mode_word, optional($._graph_path_word))
      ),

    _graph_search_prefix: () =>
      choice(
        keywords('ALL SHORTEST'),
        keywords('ANY SHORTEST'),
        keyword('SHORTEST'),
        keyword('ANY'),
        keyword('CHEAPEST')
      ),

    _graph_mode_word: () => choice(keyword('WALK'), keyword('TRAIL'), keyword('ACYCLIC'), keyword('SIMPLE')),

    _graph_path_word: () => choice(keyword('PATH'), keyword('PATHS')),

    _graph_path_factor: ($) =>
      prec.right(
        seq(choice($.graph_vertex_pattern, seq('(', $._graph_paren_path_body, ')')), optional($._graph_quantifier))
      ),

    _graph_paren_path_body: ($) =>
      seq($.graph_path_pattern, repeat(seq('|', $.graph_path_pattern)), optional($.where_clause)),

    _graph_edge_factor: ($) => prec.right(seq($.graph_edge_pattern, optional($._graph_quantifier))),

    graph_vertex_pattern: ($) => seq('(', optional($._graph_elem_body), ')'),

    graph_edge_pattern: ($) =>
      choice(
        seq('-', $._graph_edge_filler, '-', '>'),
        seq('<', '-', $._graph_edge_filler, '-'),
        seq('<', '-', $._graph_edge_filler, '-', '>'),
        seq('-', $._graph_edge_filler, '-'),
        seq('~', $._graph_edge_filler, '~'),
        seq('~', $._graph_edge_filler, '~', '>'),
        seq('<', '~', $._graph_edge_filler, '~'),
        seq('-', '>'),
        seq('<', '-'),
        seq('<', '-', '>'),
        '-',
        '~',
        seq('~', '>'),
        seq('<', '~')
      ),

    _graph_edge_filler: ($) => seq('[', optional($._graph_elem_body), ']'),

    _graph_elem_body: ($) =>
      choice(seq(field('variable', $._name), optional($._graph_label_where_tail)), $._graph_label_where_tail),

    _graph_label_where_tail: ($) => choice(seq($._graph_label_clause, optional($.where_clause)), $.where_clause),

    _graph_label_clause: ($) => seq(choice(keyword('IS'), ':'), $._graph_label_expr),

    _graph_label_expr: ($) =>
      choice(
        $._name,
        '%',
        prec(3, seq('!', $._graph_label_expr)),
        prec.left(2, seq($._graph_label_expr, '&', $._graph_label_expr)),
        prec.left(1, seq($._graph_label_expr, '|', $._graph_label_expr)),
        seq('(', $._graph_label_expr, ')')
      ),

    _graph_quantifier: ($) =>
      choice(
        '*',
        '+',
        '?',
        seq('{', optional($.numeric_literal), optional(seq(',', optional($.numeric_literal))), '}')
      ),

    pivot_clause: ($) =>
      choice(
        seq(keyword('PIVOT'), '(', $._pivot_head, '(', commaSep1($._aliased_expr_item), ')', ')'),
        seq(
          keywords('PIVOT XML'),
          '(',
          $._pivot_head,
          '(',
          choice(alias($._subquery_statement, $.select_statement), commaSep1(keyword('ANY'))),
          ')',
          ')'
        )
      ),

    _pivot_head: ($) =>
      seq(commaSep1($._aliased_expr_item), keyword('FOR'), choice($._name, $.column_list), keyword('IN')),

    unpivot_clause: ($) =>
      seq(
        keyword('UNPIVOT'),
        optional(seq(choice(keyword('INCLUDE'), keyword('EXCLUDE')), keyword('NULLS'))),
        '(',
        $._unpivot_body,
        ')'
      ),

    _unpivot_body: ($) =>
      seq(
        choice($._name, $.column_list),
        keyword('FOR'),
        choice($._name, $.column_list),
        keyword('IN'),
        '(',
        commaSep1(seq(choice($._name, $.column_list), optional(seq(keyword('AS'), $._expression)))),
        ')'
      ),

    match_recognize_clause: ($) => seq(keyword('MATCH_RECOGNIZE'), '(', $._match_recognize_body, ')'),

    _match_recognize_body: ($) =>
      seq(
        optional($._mr_header_clauses),
        keyword('PATTERN'),
        '(',
        $._row_pattern,
        ')',
        optional(seq(keyword('SUBSET'), commaSep1(seq($._name, '=', '(', commaSep1($._name), ')')))),
        keyword('DEFINE'),
        commaSep1(seq($._name, keyword('AS'), $._expression))
      ),

    _mr_header_clauses: ($) =>
      choice(seq($.partition_by_clause, optional($._mr_after_partition)), $._mr_after_partition),

    _mr_after_partition: ($) => choice(seq($.order_by_clause, optional($._mr_after_order)), $._mr_after_order),

    _mr_after_order: ($) =>
      choice(
        seq(
          keyword('MEASURES'),
          commaSep1(seq($._expression, optional(keyword('AS')), $._name)),
          optional($._mr_rows_or_skip)
        ),
        $._mr_rows_or_skip
      ),

    _mr_rows_or_skip: ($) =>
      choice(seq($._mr_rows_per_match, optional($._mr_after_match_skip)), $._mr_after_match_skip),

    _mr_rows_per_match: () =>
      choice(
        keywords('ONE ROW PER MATCH'),
        prec.right(
          seq(
            keywords('ALL ROWS PER MATCH'),
            optional(
              choice(keywords('SHOW EMPTY MATCHES'), keywords('OMIT EMPTY MATCHES'), keywords('WITH UNMATCHED ROWS'))
            )
          )
        )
      ),

    _mr_after_match_skip: ($) =>
      seq(
        keywords('AFTER MATCH SKIP'),
        choice(
          keywords('PAST LAST ROW'),
          keywords('TO NEXT ROW'),
          seq(keyword('TO'), optional(choice(keyword('FIRST'), keyword('LAST'))), $._name)
        )
      ),

    _row_pattern: ($) => seq($._row_pattern_term, repeat(seq('|', $._row_pattern_term))),

    _row_pattern_term: ($) => repeat1($._row_pattern_factor),

    _row_pattern_factor: ($) => choice('^', '$', seq($._row_pattern_primary, optional($._row_pattern_quantifier))),

    _row_pattern_primary: ($) =>
      choice(
        $._name,
        seq('(', optional($._row_pattern), ')'),
        seq('{-', $._row_pattern, '-}'),
        seq(keyword('PERMUTE'), '(', commaSep1($._row_pattern), ')')
      ),

    _row_pattern_quantifier: ($) =>
      seq(
        choice(
          '*',
          '+',
          '?',
          seq(
            '{',
            choice(
              seq(
                alias($._whole_number_literal, $.numeric_literal),
                optional(seq(',', optional(alias($._whole_number_literal, $.numeric_literal))))
              ),
              seq(',', alias($._whole_number_literal, $.numeric_literal))
            ),
            '}'
          )
        ),
        optional('?')
      ),

    join_clause: ($) =>
      prec.right(
        choice(
          seq(keywords('CROSS JOIN'), $._from_item),
          seq(choice(keywords('CROSS APPLY'), keywords('OUTER APPLY')), $._apply_from_item),
          seq(keyword('NATURAL'), optional($._join_type), keyword('JOIN'), $._from_item),
          seq($._join_head, $._from_item, $._join_condition_tail)
        )
      ),

    _join_head: ($) => seq(optional($.partition_by_clause), optional($._join_type), keyword('JOIN')),

    _join_condition_tail: ($) =>
      seq(
        optional($.partition_by_clause),
        choice(seq(keyword('ON'), field('condition', $._expression)), seq(keyword('USING'), $.column_list))
      ),

    _join_type: () =>
      choice(
        keyword('INNER'),
        seq(choice(keyword('LEFT'), keyword('RIGHT'), keyword('FULL')), optional(keyword('OUTER')))
      ),

    where_clause: ($) => seq(keyword('WHERE'), field('condition', $._expression)),

    _plsql_where_clause: ($) =>
      seq(
        keyword('WHERE'),
        choice(field('condition', $._expression), seq(keywords('CURRENT OF'), field('cursor', $._plsql_name)))
      ),

    hierarchical_query_clause: ($) =>
      prec.right(
        choice(seq($._start_with_step, $._connect_by_step), seq($._connect_by_step, optional($._start_with_step)))
      ),

    _start_with_step: ($) => seq(keywords('START WITH'), field('start_with', $._expression)),

    _connect_by_step: ($) =>
      seq(keywords('CONNECT BY'), optional(keyword('NOCYCLE')), field('connect_by', $._expression)),

    group_by_clause: ($) => seq(keywords('GROUP BY'), choice(keyword('ALL'), commaSep1($._grouping_element))),

    _grouping_element: ($) =>
      choice(
        $.rollup_clause,
        $.cube_clause,
        $.grouping_sets_clause,
        $.empty_grouping_set,
        $._expression,
        alias(choice(keyword('ROLLUP'), keyword('CUBE'), keyword('GROUPING')), $.identifier)
      ),

    empty_grouping_set: () => seq('(', ')'),

    rollup_clause: ($) => seq(keyword('ROLLUP'), '(', commaSep1($._expression), ')'),

    cube_clause: ($) => seq(keyword('CUBE'), '(', commaSep1($._expression), ')'),

    grouping_sets_clause: ($) => seq(keywords('GROUPING SETS'), '(', commaSep1($._grouping_element), ')'),

    having_clause: ($) => seq(keyword('HAVING'), field('condition', $._expression)),

    qualify_clause: ($) => seq(keyword('QUALIFY'), field('condition', $._expression)),

    window_clause: ($) => seq(keyword('WINDOW'), commaSep1($.named_window)),

    named_window: ($) => seq(field('name', $._name), keyword('AS'), '(', optional($.window_specification), ')'),

    model_clause: ($) =>
      seq(
        keyword('MODEL'),
        repeat($._model_cell_option),
        optional(seq(keywords('RETURN'), choice(keywords('UPDATED ROWS'), keywords('ALL ROWS')))),
        repeat($.reference_model),
        $.main_model
      ),

    _model_cell_option: () =>
      choice(
        seq(choice(keyword('IGNORE'), keyword('KEEP')), keyword('NAV')),
        seq(keyword('UNIQUE'), choice(keyword('DIMENSION'), keywords('SINGLE REFERENCE')))
      ),

    reference_model: ($) =>
      seq(
        keyword('REFERENCE'),
        $._name,
        keyword('ON'),
        '(',
        alias($._subquery_statement, $.select_statement),
        ')',
        $.model_column_clauses,
        repeat($._model_cell_option)
      ),

    main_model: ($) =>
      seq(
        optional(seq(keyword('MAIN'), $._name)),
        $.model_column_clauses,
        repeat($._model_cell_option),
        $.model_rules_clause
      ),

    model_column_clauses: ($) =>
      seq(
        optional(seq(keywords('PARTITION BY'), $._model_aliased_expr_list)),
        keywords('DIMENSION BY'),
        $._model_aliased_expr_list,
        keyword('MEASURES'),
        $._model_aliased_expr_list
      ),

    _model_aliased_expr_list: ($) => seq('(', commaSep1($._aliased_expr_item), ')'),

    model_rules_clause: ($) =>
      seq(
        optional(
          seq(
            keyword('RULES'),
            optional(choice(keyword('UPDATE'), seq(keyword('UPSERT'), optional(keyword('ALL'))))),
            optional(seq(choice(keyword('AUTOMATIC'), keyword('SEQUENTIAL')), keyword('ORDER'))),
            optional(
              seq(keyword('ITERATE'), '(', $._expression, ')', optional(seq(keyword('UNTIL'), '(', $._expression, ')')))
            )
          )
        ),
        '(',
        commaSep1($.model_rule),
        ')'
      ),

    model_rule: ($) =>
      seq(
        optional(choice(seq(keyword('UPSERT'), optional(keyword('ALL'))), keyword('UPDATE'))),
        $.model_cell_reference,
        optional(alias($._model_rule_order_by_clause, $.order_by_clause)),
        '=',
        $._expression
      ),

    _model_rule_order_by_clause: ($) =>
      seq(keyword('ORDER'), keyword('BY'), commaSep1(alias($._model_ordering_term, $.ordering_term))),

    _model_ordering_term: ($) => seq(field('value', $._scalar_expression), optional($._ordering_tail)),

    model_cell_reference: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field(
            'measure',
            choice(
              $._identifier,
              alias($._id_member, $.member_expression),
              alias($._field_member, $.member_expression),
              alias($._other_member, $.member_expression),
              $.dblink_expression,
              $.function_call
            )
          ),
          '[',
          $._model_subscript_list,
          ']'
        )
      ),

    json_array_access: ($) =>
      prec.left(
        PREC.POSTFIX,
        choice(
          seq(
            field('object', alias($._field_member, $.member_expression)),
            '[',
            choice(alias('*', $.all_columns), $._json_range_step_list),
            ']'
          ),
          seq(
            field('object', choice($.json_array_access, alias($._dotted_whole_subscript, $.json_array_access))),
            '[',
            choice(alias('*', $.all_columns), $._json_any_step_list),
            ']'
          )
        )
      ),

    _dotted_whole_subscript: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(field('object', alias($._field_member, $.member_expression)), '[', $._json_index_prefix, ']')
      ),

    _json_index_prefix: ($) => choice($._json_step_index, seq($._json_index_prefix, ',', $._json_step_index)),

    _json_any_step_list: ($) => commaSep1(choice($._json_step_index, $.json_array_range)),

    _json_range_step_list: ($) =>
      seq(optional(seq($._json_index_prefix, ',')), $.json_array_range, optional(seq(',', $._json_any_step_list))),

    _json_step_index: ($) => alias($._whole_number_literal, $.numeric_literal),

    json_array_range: ($) =>
      seq(
        field('start', alias($._whole_number_literal, $.numeric_literal)),
        keyword('TO'),
        field('end', alias($._whole_number_literal, $.numeric_literal))
      ),

    _model_subscript_list: ($) => commaSep1($._model_dimension_subscript),

    _model_dimension_subscript: ($) =>
      choice(
        $._expression,
        keyword('ANY'),
        seq($._expression, keyword('FOR'), $._name, keyword('IN'), '(', commaSep1($._expression), ')'),
        seq(
          keyword('FOR'),
          choice(
            seq(
              $._name,
              choice(
                seq(keyword('IN'), '(', $._model_single_for_in_list, ')'),
                seq(
                  optional(seq(keyword('LIKE'), $._expression)),
                  keyword('FROM'),
                  $._expression,
                  keyword('TO'),
                  $._expression,
                  choice(keyword('INCREMENT'), keyword('DECREMENT')),
                  $._expression
                )
              )
            ),
            seq($.column_list, keyword('IN'), '(', $._model_multi_for_in_list, ')')
          )
        )
      ),

    _model_single_for_in_list: ($) =>
      choice(alias($._subquery_statement, $.select_statement), commaSep1($._expression)),

    _model_multi_for_in_list: ($) =>
      choice(alias($._subquery_statement, $.select_statement), commaSep1(seq('(', commaSep1($._expression), ')'))),

    order_by_clause: ($) =>
      seq(keyword('ORDER'), optional(keyword('SIBLINGS')), keyword('BY'), commaSep1($.ordering_term)),

    ordering_term: ($) => seq(field('value', $._expression), optional($._ordering_tail)),

    _ordering_tail: () =>
      choice(
        seq(choice(keyword('ASC'), keyword('DESC')), optional(choice(keywords('NULLS FIRST'), keywords('NULLS LAST')))),
        choice(keywords('NULLS FIRST'), keywords('NULLS LAST'))
      ),

    row_limiting_clause: ($) => prec.right(choice(seq($.offset_clause, optional($.fetch_clause)), $.fetch_clause)),

    offset_clause: ($) =>
      seq(keyword('OFFSET'), field('offset', $._expression), choice(keyword('ROW'), keyword('ROWS'))),

    fetch_clause: ($) =>
      prec.right(
        seq(
          keyword('FETCH'),
          optional(choice(keyword('EXACT'), keyword('APPROX'), keyword('APPROXIMATE'))),
          choice(keyword('FIRST'), keyword('NEXT')),
          $._fetch_limit_head,
          choice(keyword('ONLY'), keywords('WITH TIES')),
          optional(
            seq(
              keywords('WITH TARGET ACCURACY'),
              choice(
                seq($._expression, optional(keyword('PERCENT'))),
                seq(keyword('PARAMETERS'), $._access_parameters_parens)
              )
            )
          )
        )
      ),

    _fetch_limit_head: ($) =>
      choice(
        seq(
          field('count', $._expression),
          optional(keyword('PERCENT')),
          choice(
            seq(
              choice(keyword('PARTITION'), keyword('PARTITIONS')),
              keyword('BY'),
              $._expression,
              ',',
              $._fetch_limit_head
            ),
            choice(keyword('ROW'), keyword('ROWS'))
          )
        ),
        choice(keyword('ROW'), keyword('ROWS'))
      ),

    for_update_clause: ($) => seq(keywords('FOR UPDATE'), optional($._for_update_tail)),

    _for_update_tail: ($) =>
      choice(seq(keyword('OF'), commaSep1($._for_update_column), optional($._for_update_wait)), $._for_update_wait),

    _for_update_column: ($) => choice($._expr_identifier, alias($._for_update_member_col, $.member_expression)),

    _for_update_member_col: ($) =>
      seq(
        field('object', choice($._expr_identifier, alias($._for_update_table_ref, $.member_expression))),
        '.',
        field('member', $._member_name)
      ),

    _for_update_table_ref: ($) => seq(field('object', $._expr_identifier), '.', field('member', $._member_name)),

    _for_update_wait: ($) => choice(keyword('NOWAIT'), seq(keyword('WAIT'), $._expression), keywords('SKIP LOCKED')),

    insert_statement: ($) => seq(keyword('INSERT'), choice($._single_table_insert, $._multi_table_insert)),

    _plsql_insert_statement: ($) => seq(keyword('INSERT'), choice($._plsql_single_table_insert, $._multi_table_insert)),

    _single_table_insert: ($) =>
      seq(
        $.insert_into_clause,
        choice(
          seq(
            optional(seq(keyword('BY'), choice(keyword('NAME'), keyword('POSITION')))),
            alias($._subquery_statement, $.select_statement)
          ),
          $.values_clause,
          $.insert_set_clause
        ),
        optional($._dml_returning_or_error_tail)
      ),

    _plsql_single_table_insert: ($) =>
      seq(
        $.insert_into_clause,
        choice(
          seq(
            optional(seq(keyword('BY'), choice(keyword('NAME'), keyword('POSITION')))),
            alias($._subquery_statement, $.select_statement)
          ),
          $.values_clause,
          alias($._plsql_insert_set_clause, $.insert_set_clause),
          seq(keyword('VALUES'), field('record', $._plsql_record_expression))
        ),
        optional($._dml_returning_or_error_tail)
      ),

    insert_set_clause: ($) =>
      seq(
        keyword('SET'),
        choice(commaSep1($.update_assignment), commaSep1(seq('(', commaSep1($.update_assignment), ')')))
      ),

    _plsql_insert_set_clause: ($) =>
      seq(
        keyword('SET'),
        choice(
          commaSep1(alias($._plsql_insert_set_item, $.update_assignment)),
          commaSep1(seq('(', commaSep1(alias($._plsql_insert_set_item, $.update_assignment)), ')'))
        )
      ),

    _plsql_insert_set_item: ($) =>
      seq(
        field('left', alias($._update_target_object_name, $.object_name)),
        '=',
        field('right', choice($._plsql_expression, keyword('DEFAULT')))
      ),

    _plsql_record_expression: ($) =>
      choice(
        $._plsql_expr_identifier,
        $.bind_variable,
        alias($._plsql_record_member, $.member_expression),
        alias($._plsql_record_dblink, $.dblink_expression),
        alias($._plsql_record_call, $.function_call)
      ),

    _plsql_record_member: ($) =>
      prec.left(PREC.POSTFIX, seq(field('object', $._plsql_record_expression), '.', field('member', $._plsql_name))),

    _plsql_record_dblink: ($) =>
      prec.left(PREC.POSTFIX, seq(field('object', $._plsql_record_expression), '@', field('dblink', $.dblink_name))),

    _plsql_record_call: ($) =>
      seq(
        field('name', $._plsql_record_expression),
        '(',
        optional(commaSep1(alias($._plsql_function_argument, $.function_argument))),
        ')'
      ),

    insert_into_clause: ($) =>
      seq(keyword('INTO'), field('table', $._dml_target), optional($._dml_alias), optional($.column_list)),

    _multi_table_insert: ($) =>
      seq(
        choice(
          seq(keyword('ALL'), repeat1($._multi_insert_branch)),
          seq(
            optional(choice(keyword('ALL'), keyword('FIRST'))),
            repeat1($._conditional_insert_when),
            optional($._multi_insert_else)
          )
        ),
        alias($._subquery_statement, $.select_statement)
      ),

    _multi_insert_branch: ($) =>
      prec.right(
        seq($.insert_into_clause, optional(seq(keyword('VALUES'), $.values_row)), optional($.error_logging_clause))
      ),

    _conditional_insert_when: ($) =>
      seq(keyword('WHEN'), field('condition', $._expression), keyword('THEN'), repeat1($._multi_insert_branch)),

    _multi_insert_else: ($) => seq(keyword('ELSE'), repeat1($._multi_insert_branch)),

    update_statement: ($) =>
      seq(
        keyword('UPDATE'),
        field('table', $._dml_target),
        optional($._dml_alias),
        $.set_clause,
        optional($._dml_from_where_tail)
      ),

    _plsql_update_statement: ($) =>
      seq(
        keyword('UPDATE'),
        field('table', $._dml_target),
        optional($._dml_alias),
        $.set_clause,
        optional($._plsql_dml_from_where_tail)
      ),

    _dml_from_where_tail: ($) => choice(seq($.from_clause, optional($._dml_where_tail)), $._dml_where_tail),

    _dml_where_tail: ($) =>
      choice(seq($.where_clause, optional($._dml_returning_or_error_tail)), $._dml_returning_or_error_tail),

    _plsql_dml_from_where_tail: ($) =>
      choice(seq($.from_clause, optional($._plsql_dml_where_tail)), $._plsql_dml_where_tail),

    _plsql_dml_where_tail: ($) =>
      choice(
        seq(alias($._plsql_where_clause, $.where_clause), optional($._dml_returning_or_error_tail)),
        $._dml_returning_or_error_tail
      ),

    _dml_returning_or_error_tail: ($) =>
      choice(seq($.returning_into_clause, optional($.error_logging_clause)), $.error_logging_clause),

    set_clause: ($) => seq(keyword('SET'), commaSep1($.update_assignment)),

    update_assignment: ($) =>
      seq(
        field(
          'left',
          choice(
            $.column_list,
            seq(keyword('VALUE'), '(', $._name, ')'),
            keyword('ROW'),
            alias($._update_target_object_name, $.object_name)
          )
        ),
        '=',
        field('right', choice($._expression, keyword('DEFAULT')))
      ),

    _update_target_object_name: ($) => qualifiedObjectName($, choice($._name, alias(keyword('VALUE'), $.identifier))),

    delete_statement: ($) =>
      seq(
        keyword('DELETE'),
        optional(keyword('FROM')),
        field('table', $._dml_target),
        optional($._dml_alias),
        optional($._dml_from_where_tail)
      ),

    _plsql_delete_statement: ($) =>
      seq(
        keyword('DELETE'),
        optional(keyword('FROM')),
        field('table', $._dml_target),
        optional($._dml_alias),
        optional($._plsql_dml_from_where_tail)
      ),

    merge_statement: ($) =>
      seq(
        keyword('MERGE'),
        keyword('INTO'),
        $._merge_target_clause,
        keyword('USING'),
        $._merge_source_clause,
        keyword('ON'),
        '(',
        field('condition', $._expression),
        ')',
        $._merge_clauses_tail
      ),

    _merge_target_clause: ($) => seq(field('target', $._dml_target), optional($._dml_alias)),

    _merge_source_clause: ($) =>
      choice(
        field('source', $.values_table_clause),
        field('source', $.table_reference),
        seq(field('source', $._non_table_ref_primary), optional($._dml_alias))
      ),

    _merge_clauses_tail: ($) =>
      seq(
        choice(
          seq($.merge_update_clause, optional($.merge_insert_clause)),
          seq($.merge_insert_clause, optional($.merge_update_clause))
        ),
        optional($.error_logging_clause),
        optional($.returning_into_clause)
      ),

    merge_update_clause: ($) =>
      seq(
        keywords('WHEN MATCHED THEN UPDATE'),
        $.set_clause,
        optional($.where_clause),
        optional(seq(keyword('DELETE'), $.where_clause))
      ),

    merge_insert_clause: ($) =>
      seq(
        keywords('WHEN NOT MATCHED THEN INSERT'),
        optional(seq('(', commaSep1(alias($._update_target_object_name, $.object_name)), ')')),
        keyword('VALUES'),
        $.values_row,
        optional($.where_clause)
      ),

    _dml_target: ($) =>
      choice(
        field('name', alias($._remote_table_object_name, $.object_name)),
        seq(
          field('name', alias($._local_table_object_name, $.object_name)),
          optional(prec.dynamic(1, $.partition_extension_clause))
        ),
        $.only_table_reference,
        $.subquery_table,
        $.table_collection_expression,
        $.containers_expression
      ),

    returning_into_clause: ($) =>
      seq(
        choice(keyword('RETURNING'), keyword('RETURN')),
        commaSep1($._expression),
        optional(keywords('BULK COLLECT')),
        keyword('INTO'),
        commaSep1($._returning_into_target)
      ),

    _ret_old_new_id: ($) => prec.dynamic(-1, seq(choice(keyword('OLD'), keyword('NEW')), $._expr_identifier)),

    _ret_old_new_literal: ($) => prec.dynamic(-1, seq(choice(keyword('OLD'), keyword('NEW')), $._literal)),

    _returning_into_target: ($) =>
      choice(
        $._plsql_expr_identifier,
        $.bind_variable,
        prec.right(seq($.bind_variable, optional(keyword('INDICATOR')), $.bind_variable)),
        alias($._returning_target_member, $.member_expression),
        alias($._returning_target_subscript, $.function_call)
      ),

    _returning_target_member: ($) =>
      prec.left(PREC.POSTFIX, seq(field('object', $._returning_into_target), '.', field('member', $._plsql_name))),

    _returning_target_subscript: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field(
            'name',
            choice(
              $._plsql_expr_identifier,
              alias($._returning_target_member, $.member_expression),
              alias($._returning_target_subscript, $.function_call)
            )
          ),
          '(',
          alias($._plsql_expression, $.function_argument),
          ')'
        )
      ),

    _cast_target: ($) =>
      seq(
        choice(
          seq(keyword('DOMAIN'), field('type', alias($._domain_object_name, $.type_name))),
          field('type', $._any_type_name)
        ),
        optional(choice(keyword('VALIDATE'), keyword('NOVALIDATE')))
      ),

    error_logging_clause: ($) => seq(keywords('LOG ERRORS'), optional($._error_logging_tail)),

    _error_logging_tail: ($) =>
      choice(
        seq(keyword('INTO'), $.object_name, optional($._error_logging_tag_or_limit)),
        $._error_logging_tag_or_limit
      ),

    _error_logging_tag_or_limit: ($) =>
      choice(seq('(', $._expression, ')', optional($._error_logging_limit)), $._error_logging_limit),

    _error_logging_limit: ($) => seq(keywords('REJECT LIMIT'), choice($.numeric_literal, keyword('UNLIMITED'))),

    create_table_statement: ($) =>
      choice(
        seq($._create_table_head, optionalIfNotExists($), field('name', $.object_name), $._create_table_after_name),
        seq($._create_json_collection_table_head, field('name', $.object_name), optional($._json_collection_after_name))
      ),

    _create_table_after_name: ($) => choice(seq($._table_sharing_clause, $._create_table_body), $._create_table_body),

    _create_table_body: ($) =>
      choice(
        seq('(', commaSep1($._table_element), ')', optional($._table_props_opt_as)),
        seq(keyword('OF'), field('object_type', $.type_name), optional($._object_table_after_type)),
        $._table_props_opt_as
      ),

    _object_table_after_type: ($) =>
      prec.right(
        choice(seq($._object_table_substitutable, optional($._object_table_after_subst)), $._object_table_after_subst)
      ),

    _object_table_substitutable: () => seq(optional(keyword('NOT')), keywords('SUBSTITUTABLE AT ALL LEVELS')),

    _object_table_after_subst: ($) =>
      prec.right(
        choice(
          seq($._oid_or_oid_index_clauses, optional($._object_table_elems_and_props)),
          seq('(', commaSep1($._object_table_element), ')', optional($._object_table_after_elems)),
          seq($._on_commit_table_clause, $._oid_or_oid_index_clauses, optional($._table_props_opt_as)),
          $._table_props_opt_as
        )
      ),

    _object_table_after_elems: ($) =>
      choice(
        seq($._on_commit_table_clause, $._oid_or_oid_index_clauses, optional($._table_props_opt_as)),
        seq($._oid_or_oid_index_clauses, optional($._table_props_opt_as)),
        $._table_props_opt_as
      ),

    _oid_or_oid_index_clauses: ($) =>
      prec.right(choice(seq($._oid_clause, optional($._oid_index_clause)), $._oid_index_clause)),

    _oid_clause: () =>
      seq(keywords('OBJECT IDENTIFIER IS'), choice(keywords('SYSTEM GENERATED'), keywords('PRIMARY KEY'))),

    _oid_index_clause: ($) =>
      seq(keyword('OIDINDEX'), optional($._name), '(', repeat1($._segment_or_storage_attr), ')'),

    _object_table_elems_and_props: ($) =>
      choice(seq('(', commaSep1($._object_table_element), ')', optional($._table_props_opt_as)), $._table_props_opt_as),

    _json_collection_after_name: ($) =>
      choice(
        seq($._table_sharing_clause, optional($._json_collection_after_sharing)),
        $._json_collection_after_sharing
      ),

    _json_collection_after_sharing: ($) =>
      choice(
        seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('ETAG'), optional($._json_collection_after_etag)),
        $._json_collection_after_etag
      ),

    _json_collection_after_etag: ($) =>
      choice(
        seq('(', commaSep1($._json_collection_element), ')', optional($._table_props_opt_as)),
        $._table_props_opt_as
      ),

    _create_json_collection_table_head: ($) =>
      seq(
        keyword('CREATE'),
        optional(seq(optional(choice(keyword('GLOBAL'), keyword('PRIVATE'))), keyword('TEMPORARY'))),
        keywords('JSON COLLECTION TABLE'),
        optionalIfNotExists($)
      ),

    _json_collection_element: ($) =>
      choice(alias($._json_collection_column_definition, $.column_definition), $.table_constraint),

    _json_collection_column_definition: ($) =>
      prec.right(
        seq(
          field('name', $._column_name),
          optional(field('type', $.type_name)),
          optional(seq(keyword('COLLATE'), $._name)),
          optional(choice(keyword('VISIBLE'), keyword('INVISIBLE'))),
          alias($._json_collection_expr_clause, $.virtual_column_clause),
          repeat(choice(keyword('VISIBLE'), keyword('INVISIBLE'), $.annotations_clause, $._column_constraint))
        )
      ),

    _json_collection_expr_clause: ($) =>
      seq(
        optional(keywords('GENERATED ALWAYS')),
        keyword('AS'),
        '(',
        field('expression', $._expression),
        ')',
        optional(choice(keyword('VIRTUAL'), keyword('MATERIALIZED')))
      ),

    _table_props_opt_as: ($) =>
      choice(
        seq(
          repeat1(choice($._table_property, seq(keywords('FOR EXCHANGE WITH TABLE'), $.object_name))),
          optional(seq(keyword('AS'), alias($._subquery_statement, $.select_statement)))
        ),
        seq(keyword('AS'), alias($._subquery_statement, $.select_statement))
      ),

    _create_table_head: () =>
      seq(
        keyword('CREATE'),
        optional(
          choice(
            seq(optional(choice(keyword('GLOBAL'), keyword('PRIVATE'))), keyword('TEMPORARY')),
            keyword('SHARDED'),
            keyword('DUPLICATED'),
            seq(keyword('IMMUTABLE'), optional(keyword('BLOCKCHAIN'))),
            keyword('BLOCKCHAIN')
          )
        ),
        keyword('TABLE')
      ),

    _table_sharing_clause: () =>
      seq(
        keyword('SHARING'),
        '=',
        choice(keyword('METADATA'), keyword('DATA'), keywords('EXTENDED DATA'), keyword('NONE'))
      ),

    _table_element: ($) => choice($._plain_table_element, alias($._fk_table_constraint, $.table_constraint)),

    _plain_table_element: ($) =>
      choice(
        $.column_definition,
        $.period_definition,
        alias($._non_fk_table_constraint, $.table_constraint),
        $.supplemental_log_clause,
        $.table_domain_clause
      ),

    table_domain_clause: ($) =>
      prec(1, seq(keyword('DOMAIN'), field('domain', alias($._domain_object_name, $.object_name)), $.column_list)),

    _domain_object_name: ($) => qualifiedObjectName($, $._domain_head_name),

    _domain_head_name: ($) =>
      choice(
        $._name,
        ...[
          'BFILE',
          'BINARY_DOUBLE',
          'BINARY_FLOAT',
          'BINARY_INTEGER',
          'BLOB',
          'BOOL',
          'BOOLEAN',
          'CHARACTER',
          'CLOB',
          'DEC',
          'JSON',
          'NATIONAL',
          'NCHAR',
          'NCLOB',
          'NUMERIC',
          'NVARCHAR2',
          'PLS_INTEGER',
          'REAL',
          'REF',
          'SIMPLE_INTEGER',
          'TIMESTAMP',
          'UROWID',
          'VECTOR',
          'XMLTYPE',
        ].map((word) => alias(keyword(word), $.identifier))
      ),

    _object_table_element: ($) =>
      choice(
        $.table_constraint,
        $.substitutable_column_clause,
        seq(field('name', $._name), repeat1(choice($.default_clause, $._column_constraint)))
      ),

    period_definition: ($) =>
      seq(keyword('PERIOD'), keyword('FOR'), $._name, optional(seq('(', $._name, ',', $._name, ')'))),

    supplemental_log_clause: ($) =>
      seq(
        keywords('SUPPLEMENTAL LOG'),
        choice(
          seq(
            keyword('DATA'),
            '(',
            commaSep1(
              choice(
                keyword('ALL'),
                keywords('PRIMARY KEY'),
                seq(keyword('UNIQUE'), optional(keyword('INDEX'))),
                keywords('FOREIGN KEY'),
                keyword('PROCEDURAL'),
                keywords('SUBSET DATABASE REPLICATION')
              )
            ),
            ')',
            keyword('COLUMNS')
          ),
          seq(
            keyword('GROUP'),
            $._name,
            '(',
            commaSep1(seq($._name, optional(keywords('NO LOG')))),
            ')',
            optional(keyword('ALWAYS'))
          )
        )
      ),

    column_definition: ($) =>
      prec.right(
        seq(
          field('name', $._column_name),
          optional(choice(seq(field('type', $.type_name), optional($.column_domain_clause)), $.column_domain_clause)),
          repeat($._column_attribute)
        )
      ),

    _modify_column_definition: ($) =>
      prec.right(
        seq(
          field('name', $._column_name),
          choice(
            seq(
              choice(seq(field('type', $.type_name), optional($.column_domain_clause)), $.column_domain_clause),
              repeat($._modify_column_attribute)
            ),
            repeat1($._modify_column_attribute)
          )
        )
      ),

    _column_name: ($) =>
      choice($._name, ...COLUMN_HEAD_CONTEXT_KEYWORDS.map((word) => alias(keyword(word), $.identifier))),

    column_domain_clause: ($) => seq(keyword('DOMAIN'), field('domain', $.object_name)),

    _column_attribute: ($) =>
      choice($._non_ref_column_attribute, $.virtual_column_clause, $._inline_references_constraint),

    _modify_column_attribute: ($) =>
      choice(
        $._base_non_ref_column_attribute,
        alias($._modify_identity_clause, $.identity_clause),
        $.virtual_column_clause,
        $._inline_references_constraint
      ),

    _non_ref_column_attribute: ($) => choice($._base_non_ref_column_attribute, $.identity_clause),

    _base_non_ref_column_attribute: ($) =>
      choice(
        seq(keyword('COLLATE'), $._name),
        seq(optional(keyword('NOT')), keyword('RESERVABLE')),
        keyword('SORT'),
        keyword('VISIBLE'),
        keyword('INVISIBLE'),
        $.default_clause,
        $.encrypt_clause,
        $.annotations_clause,
        $._non_ref_column_constraint
      ),

    annotations_clause: ($) =>
      seq(
        keyword('ANNOTATIONS'),
        '(',
        commaSep1(
          seq(
            optional(choice(keyword('ADD'), keyword('DROP'), keyword('REPLACE'))),
            $._name,
            optional($.string_literal)
          )
        ),
        ')'
      ),

    default_clause: ($) =>
      seq(
        keyword('DEFAULT'),
        optional(
          seq(
            keywords('ON NULL'),
            optional(seq(keywords('FOR INSERT'), optional(choice(keyword('ONLY'), keywords('AND UPDATE')))))
          )
        ),
        field('value', $._default_expression)
      ),

    // Unparenthesized conditions (`NOT`, `AND`, `OR`, `LIKE`, `IN`, `BETWEEN`, `IS NULL`) and PL/SQL `**` are excluded
    // so `NOT NULL` and other inline column constraints after `DEFAULT expr` resolve without ambiguity.
    _default_expression: ($) =>
      choice(
        $._primary_expression,
        $._literal,
        $.interval_expression,
        alias($._default_unary_expression, $.unary_expression),
        alias($._default_binary_expression, $.binary_expression),
        alias($._default_at_time_zone_expression, $.at_time_zone_expression)
      ),

    _default_unary_expression: ($) =>
      prec.right(PREC.UNARY, seq(field('operator', choice('+', '-')), field('operand', $._default_expression))),

    _default_binary_expression: ($) => binaryExpression($._default_expression, sqlArithmeticOperators()),

    _default_at_time_zone_expression: ($) =>
      prec.left(
        PREC.AT_TIME_ZONE,
        seq(
          field('value', $._default_expression),
          keyword('AT'),
          choice(keyword('LOCAL'), seq(keywords('TIME ZONE'), field('zone', $._default_expression)))
        )
      ),

    identity_clause: ($) =>
      prec.right(
        seq(
          keyword('GENERATED'),
          optional(choice(keyword('ALWAYS'), seq(keywords('BY DEFAULT'), optional(keywords('ON NULL'))))),
          keywords('AS IDENTITY'),
          optional(choice(seq('(', repeat(seq($.sequence_option, optional(','))), ')'), repeat1($.sequence_option)))
        )
      ),

    _modify_identity_clause: ($) =>
      prec.right(
        seq(
          keyword('GENERATED'),
          optional(choice(keyword('ALWAYS'), seq(keywords('BY DEFAULT'), optional(keywords('ON NULL'))))),
          keywords('AS IDENTITY'),
          optional(
            choice(
              seq('(', repeat(seq($._modify_identity_option, optional(','))), ')'),
              repeat1($._modify_identity_option)
            )
          )
        )
      ),

    _modify_identity_option: ($) => choice($.sequence_option, alias($._identity_start_with_limit, $.sequence_option)),

    _identity_start_with_limit: () => keywords('START WITH LIMIT VALUE'),

    virtual_column_clause: ($) =>
      seq(
        optional(keywords('GENERATED ALWAYS')),
        keyword('AS'),
        '(',
        field('expression', $._expression),
        ')',
        optional(keyword('VIRTUAL'))
      ),

    encrypt_clause: ($) => prec.right(seq(keyword('ENCRYPT'), optional($._encryption_spec))),

    _encryption_spec: ($) =>
      prec.right(
        repeat1(
          choice(
            seq(keyword('USING'), $.string_literal),
            seq(keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
            keyword('SALT'),
            keywords('NO SALT'),
            seq(keyword('INTEGRITY'), $.string_literal)
          )
        )
      ),

    _column_constraint: ($) => choice($._non_ref_column_constraint, $._inline_references_constraint),

    _non_ref_column_constraint: ($) =>
      seq(optional($.constraint_name), $._non_ref_col_constraint_kind, repeat($._constraint_state)),

    _non_ref_col_constraint_kind: ($) =>
      choice(keyword('NULL'), keywords('NOT NULL'), keywords('PRIMARY KEY'), keyword('UNIQUE'), $.check_constraint),

    _inline_references_constraint: ($) =>
      seq(optional($.constraint_name), $.references_clause, repeat($._constraint_state)),

    constraint_name: ($) => seq(keyword('CONSTRAINT'), field('name', $._name)),

    check_constraint: ($) => seq(keyword('CHECK'), '(', field('condition', $._expression), ')'),

    references_clause: ($) =>
      prec.right(
        seq(
          keyword('REFERENCES'),
          field('table', $.object_name),
          optional($.column_list),
          optional(seq(keywords('ON DELETE'), choice(keyword('CASCADE'), keywords('SET NULL'))))
        )
      ),

    table_constraint: ($) => choice($._non_fk_table_constraint, $._fk_table_constraint),

    _fk_table_constraint: ($) =>
      prec.right(
        seq(
          optional($.constraint_name),
          keywords('FOREIGN KEY'),
          $.column_list,
          $.references_clause,
          repeat($._constraint_state)
        )
      ),

    _non_fk_table_constraint: ($) =>
      prec.right(seq(optional($.constraint_name), $._non_fk_table_constraint_kind, repeat($._constraint_state))),

    _non_fk_table_constraint_kind: ($) =>
      choice(
        seq(keywords('PRIMARY KEY'), $.column_list),
        seq(keyword('UNIQUE'), $.column_list),
        $.check_constraint,
        seq(keywords('SCOPE FOR'), '(', $._name, ')', keyword('IS'), $.object_name),
        seq(keyword('WITH'), keyword('ROWID')),
        seq(keywords('REF'), '(', $._name, ')', keywords('WITH ROWID'))
      ),

    _constraint_state: ($) => choice(keywords('NOT DEFERRABLE'), prec(1, $._det_constraint_state)),

    _det_constraint_state: ($) =>
      choice(
        keyword('DEFERRABLE'),
        seq(keyword('INITIALLY'), choice(keyword('IMMEDIATE'), keyword('DEFERRED'))),
        keyword('RELY'),
        keyword('NORELY'),
        $.using_index_clause,
        keyword('ENABLE'),
        keyword('DISABLE'),
        keyword('VALIDATE'),
        keyword('NOVALIDATE'),
        seq(keywords('EXCEPTIONS INTO'), $.object_name)
      ),

    using_index_clause: ($) =>
      prec.right(
        seq(
          keywords('USING INDEX'),
          optional(choice(seq('(', $.create_index_statement, ')'), repeat1($._index_attribute), $.object_name))
        )
      ),

    _on_commit_table_clause: () =>
      seq(
        keywords('ON COMMIT'),
        choice(
          seq(choice(keyword('DELETE'), keyword('PRESERVE')), keyword('ROWS')),
          seq(choice(keyword('DROP'), keyword('PRESERVE')), keyword('DEFINITION'))
        )
      ),

    _table_property: ($) =>
      prec.right(
        choice(
          $._segment_or_storage_attr,
          seq(keyword('CLUSTER'), field('cluster', $.object_name), '(', commaSep1($._name), ')'),
          $._on_commit_table_clause,
          $.organization_clause,
          $.lob_storage_clause,
          seq(keywords('MODIFY LOB'), '(', $._name, ')', '(', repeat1($._lob_parameter), ')'),
          $.nested_table_storage_clause,
          $.varray_storage_clause,
          $.xmltype_storage_clause,
          $.table_partitioning_clause,
          $.attribute_clustering_clause,
          $.substitutable_column_clause,
          $.annotations_clause,
          keyword('CACHE'),
          keyword('NOCACHE'),
          $.parallel_clause,
          keyword('MONITORING'),
          keyword('NOMONITORING'),
          keyword('ROWDEPENDENCIES'),
          keyword('NOROWDEPENDENCIES'),
          seq(optional(keyword('NO')), keywords('ROW ARCHIVAL')),
          prec.right(seq(keyword('REKEY'), optional($._encryption_spec))),
          seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keyword('CLUSTERING')),
          seq(keyword('INDEXING'), choice(keyword('ON'), keyword('OFF'))),
          $._deallocate_unused_clause,
          $._allocate_extent_clause,
          seq(
            keywords('NO DROP'),
            optional(seq(keyword('UNTIL'), $.numeric_literal, keyword('DAYS'), keyword('IDLE')))
          ),
          seq(
            keywords('NO DELETE'),
            optional(
              choice(
                keyword('LOCKED'),
                seq(keyword('UNTIL'), $.numeric_literal, keyword('DAYS'), keywords('AFTER INSERT'))
              )
            )
          ),
          seq(keywords('HASHING USING'), $.string_literal, optional(seq(keyword('VERSION'), $.string_literal))),
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('ROW MOVEMENT')),
          seq(keywords('RESULT_CACHE'), '(', keyword('MODE'), choice(keyword('DEFAULT'), keyword('FORCE')), ')'),
          seq(optional(keyword('NO')), keywords('FLASHBACK ARCHIVE'), optional($._name)),
          $._inmemory_table_clause,
          seq(keywords('DEFAULT COLLATION'), $._name),
          seq(keyword('READ'), choice(keyword('ONLY'), keyword('WRITE')))
        )
      ),

    _inmemory_table_clause: ($) =>
      choice(
        seq(keyword('NO'), keyword('INMEMORY')),
        prec.right(
          seq(
            keyword('INMEMORY'),
            repeat(
              choice(
                seq(
                  keywords('MEMCOMPRESS FOR'),
                  choice(keyword('QUERY'), keyword('CAPACITY'), keyword('DML')),
                  optional(choice(keyword('LOW'), keyword('HIGH')))
                ),
                keywords('NO MEMCOMPRESS'),
                seq(keyword('PRIORITY'), $._name),
                seq(
                  keyword('DISTRIBUTE'),
                  optional(keyword('AUTO')),
                  optional(
                    seq(keywords('BY'), choice(keywords('ROWID RANGE'), keyword('PARTITION'), keywords('SUBPARTITION')))
                  )
                ),
                seq(optional(keyword('NO')), keyword('DUPLICATE'), optional(keyword('ALL')))
              )
            )
          )
        )
      ),

    _deallocate_unused_clause: ($) =>
      prec.right(seq(keywords('DEALLOCATE UNUSED'), optional(seq(keyword('KEEP'), $.size_spec)))),

    _allocate_extent_clause: ($) =>
      prec.right(
        seq(
          keywords('ALLOCATE EXTENT'),
          optional(
            seq(
              '(',
              repeat1(
                choice(
                  seq(keyword('SIZE'), $.size_spec),
                  seq(keyword('DATAFILE'), $.string_literal),
                  seq(keyword('INSTANCE'), $.numeric_literal)
                )
              ),
              ')'
            )
          )
        )
      ),

    attribute_clustering_clause: ($) =>
      prec.right(
        seq(
          keyword('CLUSTERING'),
          optional(
            seq($.object_name, repeat1(seq(keyword('JOIN'), $.object_name, keyword('ON'), '(', $._expression, ')')))
          ),
          keyword('BY'),
          optional(choice(keyword('LINEAR'), keyword('INTERLEAVED'))),
          keyword('ORDER'),
          repeat1(seq('(', commaSep1($._expression), ')')),
          optional($._clustering_when),
          optional($._zonemap_clause)
        )
      ),

    _clustering_when: () =>
      prec.right(
        repeat1(
          choice(
            seq(choice(keyword('YES'), keyword('NO')), keywords('ON LOAD')),
            seq(choice(keyword('YES'), keyword('NO')), keywords('ON DATA MOVEMENT'))
          )
        )
      ),

    _zonemap_clause: ($) =>
      choice(
        seq(keyword('WITH'), keywords('MATERIALIZED ZONEMAP'), optional(seq('(', $._name, ')'))),
        keywords('WITHOUT MATERIALIZED ZONEMAP')
      ),

    substitutable_column_clause: ($) =>
      prec.right(
        seq(
          keyword('COLUMN'),
          field('column', $._name),
          choice(
            seq(
              optional(keyword('ELEMENT')),
              keyword('IS'),
              keyword('OF'),
              optional(keyword('TYPE')),
              '(',
              keyword('ONLY'),
              $.type_name,
              ')'
            ),
            seq(optional(keyword('NOT')), keywords('SUBSTITUTABLE AT ALL LEVELS'), optional(keyword('FORCE')))
          )
        )
      ),

    _segment_or_storage_attr: ($) =>
      choice(
        seq(keywords('SEGMENT CREATION'), choice(keyword('IMMEDIATE'), keyword('DEFERRED'))),
        seq(keyword('PCTFREE'), $.numeric_literal),
        seq(keyword('PCTUSED'), $.numeric_literal),
        seq(keyword('INITRANS'), $.numeric_literal),
        seq(keyword('MAXTRANS'), $.numeric_literal),
        seq(keyword('TABLESPACE'), field('tablespace', $._name)),
        $.storage_clause,
        keyword('LOGGING'),
        keyword('NOLOGGING'),
        keyword('FILESYSTEM_LIKE_LOGGING'),
        $.compression_clause
      ),

    compression_clause: ($) =>
      prec.right(
        choice(
          keyword('NOCOMPRESS'),
          seq(
            optional(choice(keywords('ROW STORE'), keywords('COLUMN STORE'))),
            keyword('COMPRESS'),
            optional(
              choice(
                keyword('BASIC'),
                prec.right(seq(keyword('ADVANCED'), optional(choice(keyword('LOW'), keyword('HIGH'))))),
                seq(
                  keyword('FOR'),
                  choice(
                    keyword('OLTP'),
                    seq(choice(keyword('QUERY'), keyword('ARCHIVE')), choice(keyword('LOW'), keyword('HIGH'))),
                    seq(choice(keyword('ALL'), keyword('DIRECT_LOAD')), keyword('OPERATIONS'))
                  )
                ),
                $.numeric_literal
              )
            )
          )
        )
      ),

    storage_clause: ($) => seq(keyword('STORAGE'), '(', repeat1($._storage_param), ')'),

    _storage_param: ($) =>
      choice(
        seq(keyword('INITIAL'), $.size_spec),
        seq(keyword('NEXT'), $.size_spec),
        seq(keyword('MINEXTENTS'), $.numeric_literal),
        seq(keyword('MAXEXTENTS'), choice($.numeric_literal, keyword('UNLIMITED'))),
        seq(keyword('MAXSIZE'), choice($.size_spec, keyword('UNLIMITED'))),
        seq(keyword('PCTINCREASE'), $.numeric_literal),
        seq(keyword('FREELISTS'), $.numeric_literal),
        seq(keywords('FREELIST GROUPS'), $.numeric_literal),
        seq(keyword('OPTIMAL'), optional(choice($.size_spec, keyword('NULL')))),
        seq(keyword('BUFFER_POOL'), choice(keyword('KEEP'), keyword('RECYCLE'), keyword('DEFAULT'))),
        seq(keyword('FLASH_CACHE'), choice(keyword('KEEP'), keyword('NONE'), keyword('DEFAULT'))),
        seq(keyword('CELL_FLASH_CACHE'), choice(keyword('KEEP'), keyword('NONE'), keyword('DEFAULT'))),
        keyword('ENCRYPT')
      ),

    size_spec: ($) =>
      choice(
        $.size_literal,
        seq(
          $.numeric_literal,
          optional(choice(keyword('K'), keyword('M'), keyword('G'), keyword('T'), keyword('P'), keyword('E')))
        )
      ),

    parallel_clause: ($) =>
      prec.right(choice(keyword('NOPARALLEL'), seq(keyword('PARALLEL'), optional($.numeric_literal)))),

    organization_clause: ($) =>
      prec.right(
        seq(
          keyword('ORGANIZATION'),
          choice(
            keyword('HEAP'),
            seq(
              keyword('INDEX'),
              repeat(
                choice(
                  $._segment_or_storage_attr,
                  seq(keyword('PCTTHRESHOLD'), $.numeric_literal),
                  seq(keyword('INCLUDING'), $._name),
                  seq(optional(keyword('MAPPING')), keyword('TABLE')),
                  keyword('NOMAPPING'),
                  prec.right(seq(keyword('OVERFLOW'), repeat($._segment_or_storage_attr)))
                )
              )
            ),
            seq(
              keyword('EXTERNAL'),
              '(',
              optional($._external_table_options),
              ')',
              optional(seq(keywords('REJECT LIMIT'), choice($.numeric_literal, keyword('UNLIMITED'))))
            )
          )
        )
      ),

    _external_table_options: ($) =>
      choice(seq(keyword('TYPE'), $._name, optional($._external_table_dir_tail)), $._external_table_dir_tail),

    _external_table_dir_tail: ($) =>
      choice(
        seq(keywords('DEFAULT DIRECTORY'), $._name, optional($._external_table_access_tail)),
        $._external_table_access_tail
      ),

    _external_table_access_tail: ($) =>
      choice(
        seq(
          keywords('ACCESS PARAMETERS'),
          choice(
            $._access_parameters_parens,
            seq(keyword('USING'), keyword('CLOB'), alias($._subquery_statement, $.select_statement))
          ),
          optional($._external_table_location)
        ),
        $._external_table_location
      ),

    _external_table_location: ($) =>
      seq(keyword('LOCATION'), '(', commaSep1(seq(optional(seq($._name, ':')), $.string_literal)), ')'),

    // External-table access parameters are parsed by external drivers (`ORACLE_LOADER`, `ORACLE_DATAPUMP`, etc.), so any
    // balanced-parenthesis word (including SQL reserved words via `reserved('any_word', ...)`), literal, or punctuator is
    // admitted inside `ACCESS PARAMETERS (...)`.
    _access_parameters_parens: ($) => seq('(', repeat($._access_parameter_item), ')'),

    _access_parameter_item: ($) =>
      choice(
        $._access_parameters_parens,
        reserved('any_word', $.identifier),
        $.quoted_identifier,
        $.string_literal,
        $.numeric_literal,
        $.size_literal,
        $.bind_variable,
        ',',
        ':',
        ';',
        '=',
        '!=',
        '<>',
        '<',
        '<=',
        '>',
        '>=',
        '.',
        '+',
        '-',
        '*',
        '/',
        '[',
        ']',
        '{',
        '}',
        '|',
        '&',
        '!',
        '?',
        '@',
        '~',
        '^',
        '%'
      ),

    lob_storage_clause: ($) =>
      prec.right(
        seq(
          keyword('LOB'),
          $.column_list,
          keywords('STORE AS'),
          optional(choice(keyword('BASICFILE'), keyword('SECUREFILE'))),
          optional($._lob_seg_and_params)
        )
      ),

    _lob_seg_and_params: ($) => prec.right(choice(seq($._name, optional($._lob_params_parens)), $._lob_params_parens)),

    _lob_params_parens: ($) => seq('(', repeat1($._lob_parameter), ')'),

    _lob_parameter: ($) =>
      prec.right(
        choice(
          $._segment_or_storage_attr,
          seq(keyword('COMPRESS'), choice(keyword('HIGH'), keyword('MEDIUM'), keyword('LOW'))),
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('STORAGE IN ROW')),
          seq(keyword('CHUNK'), $.size_spec),
          seq(keyword('PCTVERSION'), $.numeric_literal),
          keyword('RETENTION'),
          keyword('FREEPOOLS'),
          keyword('CACHE'),
          seq(keyword('NOCACHE'), optional(choice(keyword('LOGGING'), keyword('NOLOGGING')))),
          seq(keyword('CACHE'), keywords('READS'), optional(choice(keyword('LOGGING'), keyword('NOLOGGING')))),
          keyword('DEDUPLICATE'),
          keyword('KEEP_DUPLICATES'),
          $.encrypt_clause,
          keyword('DECRYPT')
        )
      ),

    nested_table_storage_clause: ($) =>
      prec.right(
        seq(
          keywords('NESTED TABLE'),
          $._primary_expression,
          keywords('STORE AS'),
          field('storage_table', $._name),
          optional($._nested_table_store_tail)
        )
      ),

    _nested_table_store_tail: ($) =>
      prec.right(
        choice(
          seq(
            '(',
            repeat1(choice($._table_element, $._table_property)),
            ')',
            optional(seq(keywords('RETURN AS'), choice(keyword('LOCATOR'), keyword('VALUE'))))
          ),
          seq(keywords('RETURN AS'), choice(keyword('LOCATOR'), keyword('VALUE')))
        )
      ),

    varray_storage_clause: ($) =>
      prec.right(
        seq(
          keyword('VARRAY'),
          $._primary_expression,
          keywords('STORE AS'),
          optional(choice(keyword('BASICFILE'), keyword('SECUREFILE'))),
          keyword('LOB'),
          optional($._lob_seg_and_params)
        )
      ),

    xmltype_storage_clause: ($) =>
      prec.right(
        seq(
          keyword('XMLTYPE'),
          optional(keyword('COLUMN')),
          $._name,
          keywords('STORE AS'),
          optional(choice(keyword('BASICFILE'), keyword('SECUREFILE'))),
          choice(keywords('BINARY XML'), keyword('CLOB'), keywords('OBJECT RELATIONAL')),
          optional($._lob_seg_and_params)
        )
      ),

    table_partitioning_clause: ($) =>
      prec.right(
        seq(
          keywords('PARTITION BY'),
          choice(
            seq(
              keyword('RANGE'),
              $.column_list,
              optional(seq(keyword('INTERVAL'), '(', $._expression, ')', optional($._store_in_clause)))
            ),
            seq(keyword('LIST'), $.column_list, optional(seq(keyword('AUTOMATIC'), optional($._store_in_clause)))),
            seq(keyword('HASH'), $.column_list),
            keyword('SYSTEM'),
            seq(keyword('REFERENCE'), '(', $._name, ')')
          ),
          optional($._table_partitioning_tail)
        )
      ),

    _store_in_clause: ($) => seq(keywords('STORE IN'), $.column_list),

    _table_partitioning_tail: ($) =>
      choice(
        seq($.subpartition_by_clause, optional($._table_partitioning_template_or_defs)),
        $._table_partitioning_template_or_defs
      ),

    _table_partitioning_template_or_defs: ($) =>
      choice(
        seq(
          keywords('SUBPARTITION TEMPLATE'),
          '(',
          commaSep1($.subpartition_definition),
          ')',
          optional($._table_partitioning_defs)
        ),
        $._table_partitioning_defs
      ),

    _table_partitioning_defs: ($) =>
      choice(
        seq(keyword('PARTITIONS'), $.numeric_literal, optional($._store_in_clause)),
        seq('(', commaSep1($.partition_definition), ')')
      ),

    subpartition_by_clause: ($) =>
      seq(
        keywords('SUBPARTITION BY'),
        choice(
          seq(keyword('RANGE'), $.column_list),
          seq(keyword('LIST'), $.column_list),
          seq(keyword('HASH'), $.column_list, optional(seq(keyword('SUBPARTITIONS'), $.numeric_literal)))
        )
      ),

    partition_definition: ($) =>
      prec.right(seq(keyword('PARTITION'), optional(field('name', $._name)), optional($._partition_def_tail))),

    _partition_def_tail: ($) =>
      prec.right(
        choice(seq($.partition_values_clause, optional($._partition_def_attrs_tail)), $._partition_def_attrs_tail)
      ),

    _partition_def_attrs_tail: ($) =>
      prec.right(
        choice(
          seq(
            repeat1(
              choice($._segment_or_storage_attr, $.lob_storage_clause, keywords('READ ONLY'), keywords('READ WRITE'))
            ),
            optional($._partition_subparts_spec)
          ),
          $._partition_subparts_spec
        )
      ),

    _partition_subparts_spec: ($) =>
      choice(seq(keyword('SUBPARTITIONS'), $.numeric_literal), seq('(', commaSep1($.subpartition_definition), ')')),

    subpartition_definition: ($) =>
      prec.right(seq(keyword('SUBPARTITION'), optional(field('name', $._name)), optional($._subpartition_def_tail))),

    _subpartition_def_tail: ($) =>
      prec.right(
        choice(seq($.partition_values_clause, repeat($._segment_or_storage_attr)), repeat1($._segment_or_storage_attr))
      ),

    partition_values_clause: ($) =>
      choice(
        seq(keywords('VALUES LESS THAN'), '(', commaSep1(choice($._expression, keyword('MAXVALUE'))), ')'),
        seq(keyword('VALUES'), '(', commaSep1(choice($._expression, keyword('DEFAULT'))), ')')
      ),

    _any_type_name: ($) => choice($.type_name, alias($._unsized_varlen_type, $.type_name)),

    _unsized_varlen_type: ($) =>
      choice(
        $._varchar_type_head,
        $._nvarchar_type_head,
        keyword('RAW'),
        seq(choice(keyword('INTEGER'), keyword('INT'), keyword('SMALLINT')), '(', $._signed_integer, ')')
      ),

    type_name: ($) =>
      prec.right(
        choice(
          seq($._varchar_type_head, $._char_len_parens),
          seq($._nvarchar_type_head, '(', $.numeric_literal, ')'),
          seq(keyword('RAW'), '(', $.numeric_literal, ')'),
          seq(choice(keyword('CHAR'), keyword('CHARACTER')), optional($._char_len_parens)),
          seq(
            choice(keyword('NCHAR'), seq(keyword('NATIONAL'), choice(keyword('CHAR'), keyword('CHARACTER')))),
            optional(seq('(', $.numeric_literal, ')'))
          ),
          seq($._number_type_head, optional($._number_prec_parens)),
          keyword('INTEGER'),
          keyword('INT'),
          keyword('SMALLINT'),
          seq(keyword('FLOAT'), optional(seq('(', $.numeric_literal, ')'))),
          keywords('DOUBLE PRECISION'),
          keyword('REAL'),
          keyword('BINARY_FLOAT'),
          keyword('BINARY_DOUBLE'),
          keyword('BINARY_INTEGER'),
          keyword('PLS_INTEGER'),
          keyword('SIMPLE_INTEGER'),
          keyword('DATE'),
          seq(keyword('TIMESTAMP'), optional($._timestamp_type_tail)),
          seq(keywords('INTERVAL YEAR'), optional(seq('(', $.numeric_literal, ')')), keywords('TO MONTH')),
          seq(
            keywords('INTERVAL DAY'),
            optional(seq('(', $.numeric_literal, ')')),
            keywords('TO SECOND'),
            optional(seq('(', $.numeric_literal, ')'))
          ),
          seq(keyword('LONG'), optional(keyword('RAW'))),
          keyword('CLOB'),
          keyword('NCLOB'),
          keyword('BLOB'),
          keyword('BFILE'),
          keyword('ROWID'),
          seq(keyword('UROWID'), optional(seq('(', $.numeric_literal, ')'))),
          keyword('MLSLABEL'),
          seq(keyword('JSON'), optional(seq('(', choice(keyword('OBJECT'), keyword('ARRAY'), keyword('SCALAR')), ')'))),
          keyword('BOOLEAN'),
          keyword('BOOL'),
          seq(keyword('VECTOR'), optional($._vector_type_parens)),
          keyword('XMLTYPE'),
          seq(keyword('REF'), $.object_name),
          seq($.object_name, '%', choice(keyword('TYPE'), keyword('ROWTYPE'))),
          $.object_name
        )
      ),

    _varchar_type_head: () =>
      choice(
        seq(choice(keyword('VARCHAR2'), keyword('VARCHAR')), optional(keyword('VARYING'))),
        seq(choice(keyword('CHAR'), keyword('CHARACTER')), keyword('VARYING'))
      ),

    _char_len_parens: ($) => seq('(', $.numeric_literal, optional(choice(keyword('BYTE'), keyword('CHAR'))), ')'),

    _nvarchar_type_head: () =>
      choice(
        seq(keyword('NVARCHAR2'), optional(keyword('VARYING'))),
        seq(keyword('NCHAR'), keyword('VARYING')),
        seq(keyword('NATIONAL'), choice(keyword('CHAR'), keyword('CHARACTER')), keyword('VARYING'))
      ),

    _number_type_head: () => choice(keyword('NUMBER'), keyword('NUMERIC'), keyword('DECIMAL'), keyword('DEC')),

    _number_prec_parens: ($) => seq('(', choice('*', $._signed_integer), optional(seq(',', $._signed_integer)), ')'),

    _timestamp_type_tail: ($) =>
      prec.right(
        choice(
          seq(
            '(',
            $.numeric_literal,
            ')',
            optional(seq(keyword('WITH'), optional(keyword('LOCAL')), keywords('TIME ZONE')))
          ),
          seq(keyword('WITH'), optional(keyword('LOCAL')), keywords('TIME ZONE'))
        )
      ),

    _vector_type_parens: ($) =>
      seq(
        '(',
        choice('*', $.numeric_literal),
        optional(seq(',', choice('*', $._vector_format), optional(seq(',', $._vector_storage)))),
        ')'
      ),

    _plsql_type_name: ($) => choice($._any_type_name, alias($._type_cc_directive, $.conditional_compilation_directive)),

    _vector_format: ($) =>
      alias(
        token(
          choice(keywordPattern('INT8'), keywordPattern('FLOAT32'), keywordPattern('FLOAT64'), keywordPattern('BINARY'))
        ),
        $.identifier
      ),

    _vector_storage: () => choice('*', keyword('DENSE'), keyword('SPARSE')),

    _signed_integer: ($) => seq(optional(choice('+', '-')), alias($._whole_number_literal, $.numeric_literal)),

    alter_table_statement: ($) =>
      seq(
        keywords('ALTER TABLE'),
        optionalIfExists($),
        field('table', $.object_name),
        choice($._alter_table_standalone_action, repeat1($._alter_table_combinable_action))
      ),

    _alter_table_combinable_action: ($) =>
      prec.right(
        choice(
          seq(
            keyword('ADD'),
            choice(
              seq(
                '(',
                commaSep1(
                  choice(
                    $.column_definition,
                    $.table_constraint,
                    $.period_definition,
                    $.supplemental_log_clause,
                    $.table_domain_clause
                  )
                ),
                ')'
              ),
              $.table_constraint,
              $.supplemental_log_clause,
              $.table_domain_clause,
              $.attribute_clustering_clause,
              $.column_definition
            )
          ),
          seq(
            keyword('MODIFY'),
            choice(
              seq('(', commaSep1(alias($._modify_column_definition, $.column_definition)), ')'),
              seq(
                choice(
                  seq(keyword('CONSTRAINT'), $._name),
                  keywords('PRIMARY KEY'),
                  seq(keyword('UNIQUE'), $.column_list)
                ),
                repeat1($._constraint_state)
              ),
              seq(keyword('CLUSTERING'), repeat1(choice($._clustering_when, $._zonemap_clause))),
              alias($._modify_column_definition, $.column_definition)
            )
          ),
          seq(
            keyword('DROP'),
            choice(
              seq(keyword('COLUMN'), optionalIfExists($), $._name),
              keywords('UNUSED COLUMNS'),
              keyword('CLUSTERING'),
              $.supplemental_log_clause,
              seq(keywords('SUPPLEMENTAL LOG GROUP'), $._name),
              seq('(', commaSep1($._name), ')'),
              seq(
                choice(
                  keywords('PRIMARY KEY'),
                  seq(keyword('UNIQUE'), $.column_list),
                  seq(keyword('CONSTRAINT'), optionalIfExists($), $._name)
                ),
                repeat(
                  choice(
                    keyword('CASCADE'),
                    seq(choice(keyword('KEEP'), keyword('DROP')), keyword('INDEX')),
                    keyword('ONLINE')
                  )
                )
              )
            ),
            repeat(
              choice(
                keywords('CASCADE CONSTRAINTS'),
                keyword('INVALIDATE'),
                seq(keyword('CHECKPOINT'), $.numeric_literal)
              )
            )
          ),
          seq(
            keywords('SET UNUSED'),
            choice(seq(keyword('COLUMN'), $._name), $.column_list),
            repeat(choice(keywords('CASCADE CONSTRAINTS'), keyword('INVALIDATE'), keyword('ONLINE')))
          ),
          seq(
            choice(keyword('ENABLE'), keyword('DISABLE')),
            optional(choice(keyword('VALIDATE'), keyword('NOVALIDATE'))),
            choice(
              seq(keyword('CONSTRAINT'), $._name),
              keywords('PRIMARY KEY'),
              seq(keyword('UNIQUE'), $.column_list),
              keywords('ALL TRIGGERS'),
              keywords('TABLE LOCK')
            ),
            repeat(choice(keyword('CASCADE'), $.using_index_clause, seq(keywords('EXCEPTIONS INTO'), $.object_name)))
          ),
          seq(keywords('SHRINK SPACE'), optional(keyword('COMPACT')), optional(keyword('CASCADE'))),
          $._table_property
        )
      ),

    _alter_table_standalone_action: ($) =>
      prec.right(
        choice(
          seq(
            keyword('RENAME'),
            choice(
              seq(keyword('TO'), field('new_name', $._name)),
              seq(keyword('COLUMN'), field('old_name', $._name), keyword('TO'), field('new_name', $._name)),
              seq(keyword('CONSTRAINT'), field('old_name', $._name), keyword('TO'), field('new_name', $._name)),
              seq($._partition_or_subpartition, field('old_name', $._name), keyword('TO'), field('new_name', $._name))
            )
          ),
          seq(
            keyword('MODIFY'),
            $._partition_or_subpartition,
            choice($._name, seq(keyword('FOR'), '(', commaSep1($._expression), ')')),
            repeat1($._modify_partition_attribute),
            optional($._update_index_clauses)
          ),
          seq(
            keyword('MOVE'),
            optional(
              seq(
                $._partition_or_subpartition,
                choice($._name, seq(keyword('FOR'), '(', commaSep1($._expression), ')'))
              )
            ),
            repeat(choice($._move_table_option, keyword('ONLINE')))
          ),
          seq($._alter_table_part_maint_core, optional($._update_index_clauses))
        )
      ),

    _modify_partition_attribute: ($) =>
      choice(
        $._segment_or_storage_attr,
        $.lob_storage_clause,
        $.varray_storage_clause,
        $._inmemory_table_clause,
        $._deallocate_unused_clause,
        $._allocate_extent_clause,
        seq(keywords('SHRINK SPACE'), optional(keyword('COMPACT')), optional(keyword('CASCADE'))),
        seq(keyword('INDEXING'), choice(keyword('ON'), keyword('OFF'))),
        keyword('UNUSABLE'),
        seq(optional(keyword('REBUILD')), keywords('UNUSABLE LOCAL INDEXES')),
        seq(keyword('COALESCE'), keyword('SUBPARTITION'), optional($.parallel_clause)),
        seq(keyword('ADD'), $.subpartition_definition),
        seq(choice(keyword('ADD'), keyword('DROP')), keyword('VALUES'), '(', commaSep1($._expression), ')'),
        keywords('READ ONLY'),
        keywords('READ WRITE')
      ),

    _alter_table_part_maint_core: ($) =>
      choice(
        seq(keyword('ADD'), commaSep1($.partition_definition)),
        seq(keyword('DROP'), $._partition_or_subpartition, optionalIfExists($), $._name),
        seq(
          keyword('TRUNCATE'),
          $._partition_or_subpartition,
          $._name,
          optional(seq(choice(keyword('DROP'), keyword('REUSE')), keyword('STORAGE')))
        ),
        seq(
          keyword('SPLIT'),
          $._partition_or_subpartition,
          $._name,
          choice(seq(keyword('AT'), '(', commaSep1($._expression), ')'), $.partition_values_clause),
          optional(seq(keyword('INTO'), '(', commaSep1(choice($.partition_definition, $.subpartition_definition)), ')'))
        ),
        seq(
          keyword('MERGE'),
          choice(keyword('PARTITIONS'), keyword('SUBPARTITIONS')),
          $._name,
          choice(',', keyword('TO')),
          $._name,
          optional(seq(keyword('INTO'), choice($.partition_definition, $.subpartition_definition)))
        ),
        seq(keyword('COALESCE'), $._partition_or_subpartition, optional($._name)),
        seq(
          keyword('EXCHANGE'),
          $._partition_or_subpartition,
          $._name,
          keywords('WITH TABLE'),
          $.object_name,
          repeat(
            choice(
              seq(choice(keyword('INCLUDING'), keyword('EXCLUDING')), keyword('INDEXES')),
              seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('VALIDATION'))
            )
          )
        )
      ),

    _move_table_option: ($) =>
      choice($._table_property, $._update_index_clauses, seq(keywords('INCLUDING ROWS'), $.where_clause)),

    _update_index_clauses: ($) =>
      prec.right(
        choice(
          seq(choice(keyword('UPDATE'), keyword('INVALIDATE')), keywords('GLOBAL INDEXES')),
          seq(
            keywords('UPDATE INDEXES'),
            optional(
              seq(
                '(',
                commaSep1(
                  seq(
                    $.object_name,
                    optional(seq('(', commaSep1(choice($.partition_definition, $.subpartition_definition)), ')'))
                  )
                ),
                ')'
              )
            )
          )
        )
      ),

    create_index_statement: ($) =>
      seq(
        $._create_index_head,
        field('name', $.object_name),
        keyword('ON'),
        $._create_index_target,
        repeat($._index_attribute),
        optional($._create_index_final)
      ),

    _create_index_head: ($) =>
      seq(
        keyword('CREATE'),
        optional(choice(keyword('UNIQUE'), keyword('BITMAP'), keyword('MULTIVALUE'), keyword('VECTOR'))),
        keyword('INDEX'),
        optionalIfNotExists($)
      ),

    _create_index_target: ($) =>
      choice(
        seq(keyword('CLUSTER'), $.object_name),
        seq(
          field('table', $.object_name),
          optional($._name),
          '(',
          commaSep1($.indexed_column),
          ')',
          optional($._bitmap_join_index_clause)
        )
      ),

    _bitmap_join_index_clause: ($) =>
      seq(keyword('FROM'), commaSep1(seq($.object_name, optional($._dml_alias))), $.where_clause),

    _create_index_final: ($) =>
      choice(
        seq(choice(keyword('USABLE'), keyword('UNUSABLE')), optional($._index_invalidation_clause)),
        $._index_invalidation_clause
      ),

    _index_invalidation_clause: () => seq(choice(keyword('DEFERRED'), keyword('IMMEDIATE')), keyword('INVALIDATION')),

    indexed_column: ($) => seq(field('value', $._expression), optional(choice(keyword('ASC'), keyword('DESC')))),

    _odci_parameters_clause: ($) => seq(keyword('PARAMETERS'), $._access_parameters_parens),

    _index_attribute: ($) =>
      choice(
        $._segment_or_storage_attr,
        $.annotations_clause,
        keyword('ONLINE'),
        $.parallel_clause,
        keyword('NOSORT'),
        keyword('SORT'),
        keyword('REVERSE'),
        keyword('VISIBLE'),
        keyword('INVISIBLE'),
        keywords('COMPUTE STATISTICS'),
        seq(keyword('INDEXING'), choice(keyword('PARTIAL'), keyword('FULL'))),
        $._deallocate_unused_clause,
        $._allocate_extent_clause,
        prec.right(seq(keyword('LOCAL'), optional(seq('(', commaSep1($.partition_definition), ')')))),
        prec.right(seq(keyword('GLOBAL'), optional($.table_partitioning_clause))),
        seq(keywords('INDEXTYPE IS'), $.object_name),
        $._odci_parameters_clause,
        seq(keyword('ORGANIZATION'), choice(keywords('INMEMORY NEIGHBOR GRAPH'), keywords('NEIGHBOR PARTITIONS'))),
        seq(keyword('DISTANCE'), $._name),
        seq(keywords('WITH TARGET ACCURACY'), $.numeric_literal)
      ),

    alter_index_statement: ($) =>
      choice(
        $._alter_index_rebuild_statement,
        seq(
          keywords('ALTER INDEX'),
          optionalIfExists($),
          field('name', $.object_name),
          choice(
            seq(keywords('RENAME TO'), field('new_name', $._name)),
            seq(keyword('RENAME'), $._partition_or_subpartition, $._name, keyword('TO'), $._name),
            seq(keyword('DROP'), keyword('PARTITION'), optionalIfExists($), $._name),
            seq(
              keyword('SPLIT'),
              keyword('PARTITION'),
              $._name,
              keyword('AT'),
              '(',
              commaSep1($._expression),
              ')',
              optional(seq(keyword('INTO'), '(', commaSep1($.partition_definition), ')')),
              optional($.parallel_clause)
            ),
            seq(
              keyword('MODIFY'),
              $._partition_or_subpartition,
              $._name,
              repeat1(
                choice(
                  $._segment_or_storage_attr,
                  $._odci_parameters_clause,
                  $._deallocate_unused_clause,
                  $._allocate_extent_clause,
                  keyword('UNUSABLE'),
                  keywords('COALESCE')
                )
              )
            ),
            prec.right(
              seq(
                keyword('COALESCE'),
                optional(keyword('PARTITION')),
                optional(keyword('CLEANUP')),
                optional($.parallel_clause)
              )
            ),
            prec.right(seq(keyword('UNUSABLE'), optional(keyword('ONLINE')), optional($._index_invalidation_clause))),
            keyword('COMPILE'),
            seq(choice(keyword('MONITORING'), keyword('NOMONITORING')), keyword('USAGE')),
            seq(keywords('SHRINK SPACE'), optional(keyword('COMPACT')), optional(keyword('CASCADE'))),
            repeat1($._index_attribute)
          )
        )
      ),

    _alter_index_rebuild_statement: ($) =>
      prec.right(
        seq(
          keywords('ALTER INDEX'),
          optionalIfExists($),
          field('name', $.object_name),
          keyword('REBUILD'),
          optional(choice(seq($._partition_or_subpartition, $._name), keyword('NOREVERSE'))),
          repeat($._index_attribute)
        )
      ),

    create_duality_view_statement: ($) =>
      seq(
        createReplaceableHead(
          $,
          [optional(choice(keyword('FORCE'), keywords('NO FORCE'), keyword('NOFORCE'))), optional($._editionable)],
          seq(keyword('JSON'), optional(keyword('RELATIONAL')), keywords('DUALITY VIEW'))
        ),
        field('name', $.object_name),
        optional($.annotations_clause),
        keyword('AS'),
        choice(
          seq(
            alias($._subquery_statement, $.select_statement),
            optional(choice($.subquery_restriction_clause, $._duality_with_annotations))
          ),
          $._duality_graphql_table
        )
      ),

    _duality_with_annotations: ($) =>
      prec.right(
        seq(
          keyword('WITH'),
          repeat1(
            seq(
              choice(
                seq(optional(keyword('NO')), keyword('INSERT')),
                keyword('NOINSERT'),
                seq(
                  choice(seq(optional(keyword('NO')), keyword('UPDATE')), keyword('NOUPDATE')),
                  optional($.column_list)
                ),
                seq(optional(keyword('NO')), keyword('DELETE')),
                keyword('NODELETE'),
                seq(
                  choice(seq(optional(keyword('NO')), keyword('CHECK')), keyword('NOCHECK')),
                  optional(choice(keyword('ETAG'), seq('(', commaSep1(choice(keyword('ETAG'), $._name)), ')')))
                )
              ),
              optional(',')
            )
          )
        )
      ),

    _duality_column_tags: () =>
      prec.right(
        seq(
          keyword('WITH'),
          repeat1(
            seq(
              choice(
                keyword('UPDATE'),
                keyword('NOUPDATE'),
                seq(keyword('NO'), keyword('UPDATE')),
                seq(
                  choice(keyword('CHECK'), keyword('NOCHECK'), seq(keyword('NO'), keyword('CHECK'))),
                  optional(keyword('ETAG'))
                )
              ),
              optional(',')
            )
          )
        )
      ),

    _duality_graphql_table: ($) =>
      seq(
        alias($._local_table_object_name, $.object_name),
        repeat($._duality_graphql_directive),
        '{',
        repeat1(seq($._duality_graphql_field, optional(','))),
        '}'
      ),

    _duality_graphql_field: ($) =>
      choice(
        seq($._graphql_field_name, ':', '[', $._duality_graphql_table, ']'),
        prec.right(
          seq(
            optional(seq($._graphql_field_name, ':')),
            alias($._local_table_object_name, $.object_name),
            repeat($._duality_graphql_directive),
            optional(
              choice(
                seq('{', repeat1(seq($._duality_graphql_field, optional(','))), '}'),
                seq('[', '{', repeat1(seq($._duality_graphql_field, optional(','))), '}', ']')
              )
            )
          )
        )
      ),

    _graphql_field_name: ($) =>
      choice(
        $._name,
        alias(token(seq('_', /[0-9A-Za-z_$#]*/)), $.identifier),
        ...[
          'CHECK',
          'COMMENT',
          'DATE',
          'DEFAULT',
          'DELETE',
          'FROM',
          'INDEX',
          'INSERT',
          'LEVEL',
          'NUMBER',
          'ORDER',
          'SELECT',
          'TABLE',
          'UPDATE',
          'USER',
          'VIEW',
          'WHERE',
        ].map((word) => alias(keyword(word), $.identifier))
      ),

    _duality_graphql_directive: ($) =>
      seq(
        '@',
        choice(
          $._name,
          ...['INSERT', 'UPDATE', 'DELETE', 'CHECK', 'WHERE'].map((word) => alias(keyword(word), $.identifier))
        ),
        optional($._access_parameters_parens)
      ),

    create_view_statement: ($) =>
      seq(
        $._create_view_head,
        field('name', $.object_name),
        repeat(
          choice(
            seq('(', commaSep1(choice($.view_column, $.table_constraint)), ')'),
            prec.right(seq(keyword('OF'), $.type_name, optional($._view_of_type_tail))),
            seq(keyword('BEQUEATH'), choice(keyword('CURRENT_USER'), keyword('DEFINER'))),
            seq(keywords('DEFAULT COLLATION'), $._name),
            $.annotations_clause
          )
        ),
        keyword('AS'),
        alias($._subquery_statement, $.select_statement),
        optional($.subquery_restriction_clause)
      ),

    _create_view_head: ($) =>
      createReplaceableHead(
        $,
        [
          optional(choice(keyword('FORCE'), keywords('NO FORCE'), keyword('NOFORCE'))),
          optional($._editionable),
          optional(keyword('EDITIONING')),
          optional(keywords('JSON COLLECTION')),
        ],
        keyword('VIEW')
      ),

    _view_of_type_tail: ($) =>
      choice(
        seq(
          keywords('WITH OBJECT'),
          choice(keyword('IDENTIFIER'), keyword('ID'), keyword('OID')),
          choice(keyword('DEFAULT'), seq('(', $._expr_comma_list, ')'))
        ),
        seq(keyword('UNDER'), $.object_name)
      ),

    view_column: ($) =>
      seq(
        field('name', $._name),
        repeat(choice(keyword('VISIBLE'), keyword('INVISIBLE'), $.annotations_clause, $._column_constraint))
      ),

    alter_view_statement: ($) =>
      seq(
        keywords('ALTER VIEW'),
        optionalIfExists($),
        field('name', $.object_name),
        choice(
          keyword('COMPILE'),
          keywords('READ ONLY'),
          keywords('READ WRITE'),
          $._editionable,
          $.annotations_clause,
          seq(keyword('ADD'), $.table_constraint),
          seq(keyword('MODIFY'), keyword('CONSTRAINT'), $._name, repeat1($._constraint_state)),
          seq(
            keyword('DROP'),
            choice(seq(keyword('CONSTRAINT'), $._name), keywords('PRIMARY KEY'), seq(keyword('UNIQUE'), $.column_list))
          )
        )
      ),

    create_materialized_view_statement: ($) =>
      seq(
        keywords('CREATE MATERIALIZED VIEW'),
        optionalIfNotExists($),
        field('name', $.object_name),
        optional(seq('(', commaSep1($._name), ')')),
        repeat($._mview_property),
        keyword('AS'),
        alias($._subquery_statement, $.select_statement)
      ),

    _mview_property: ($) =>
      prec.right(
        choice(
          seq(
            keywords('ON PREBUILT TABLE'),
            optional(seq(choice(keyword('WITH'), keyword('WITHOUT')), keywords('REDUCED PRECISION')))
          ),
          $._table_property,
          seq(keyword('BUILD'), choice(keyword('IMMEDIATE'), keyword('DEFERRED'))),
          $._mview_refresh_clause,
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('QUERY REWRITE')),
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('ON QUERY COMPUTATION')),
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('CONCURRENT REFRESH')),
          seq(
            keywords('EVALUATE USING'),
            choice(keywords('CURRENT EDITION'), seq(keyword('EDITION'), $._name), keywords('NULL EDITION'))
          ),
          seq(
            keyword('USING'),
            choice(
              keywords('NO INDEX'),
              seq(keyword('INDEX'), repeat($._segment_or_storage_attr)),
              seq(choice(keyword('ENFORCED'), keyword('TRUSTED')), keyword('CONSTRAINTS'))
            )
          )
        )
      ),

    _mview_refresh_clause: ($) =>
      prec.right(
        choice(
          keywords('NEVER REFRESH'),
          seq(
            keyword('REFRESH'),
            repeat(
              choice(
                keyword('FAST'),
                keyword('COMPLETE'),
                keyword('FORCE'),
                keywords('ON DEMAND'),
                keywords('ON COMMIT'),
                keywords('ON STATEMENT'),
                keywords('OUT OF PLACE'),
                seq(keywords('START WITH'), $._expression),
                seq(keyword('NEXT'), $._expression),
                seq(keyword('WITH'), choice(keywords('PRIMARY KEY'), keyword('ROWID'), keywords('OBJECT ID'))),
                seq(
                  keyword('USING'),
                  choice(
                    seq(
                      keyword('DEFAULT'),
                      repeat(choice(keyword('MASTER'), keyword('LOCAL'))),
                      keywords('ROLLBACK SEGMENT')
                    ),
                    seq(optional(choice(keyword('MASTER'), keyword('LOCAL'))), keywords('ROLLBACK SEGMENT'), $._name),
                    seq(choice(keyword('ENFORCED'), keyword('TRUSTED')), keyword('CONSTRAINTS'))
                  )
                )
              )
            )
          )
        )
      ),

    alter_materialized_view_statement: ($) =>
      seq(
        keywords('ALTER MATERIALIZED VIEW'),
        optionalIfExists($),
        field('name', $.object_name),
        repeat1(choice(keyword('COMPILE'), $._mview_property))
      ),

    create_materialized_view_log_statement: ($) =>
      seq(
        keywords('CREATE MATERIALIZED VIEW LOG'),
        optionalIfNotExists($),
        keyword('ON'),
        field('table', $.object_name),
        repeat($._mview_log_option)
      ),

    alter_materialized_view_log_statement: ($) =>
      seq(
        keywords('ALTER MATERIALIZED VIEW LOG'),
        optionalIfExists($),
        keyword('ON'),
        field('table', $.object_name),
        repeat1(choice(seq(keyword('ADD'), $._mview_log_filter_spec), keyword('FORCE'), $._mview_log_option))
      ),

    _mview_log_filter_spec: ($) =>
      prec.right(
        choice(
          seq(
            commaSep1(
              choice(
                keywords('OBJECT ID'),
                keywords('PRIMARY KEY'),
                keyword('ROWID'),
                keyword('SEQUENCE'),
                keywords('COMMIT SCN')
              )
            ),
            optional($.column_list)
          ),
          $.column_list
        )
      ),

    _mview_log_option: ($) =>
      prec.right(
        choice(
          $._table_property,
          seq(keyword('WITH'), optional($._mview_log_filter_spec)),
          seq(choice(keyword('INCLUDING'), keyword('EXCLUDING')), keywords('NEW VALUES')),
          seq(keywords('FOR SYNCHRONOUS REFRESH USING'), $.object_name),
          seq(
            keyword('PURGE'),
            choice(
              seq(keyword('IMMEDIATE'), optional(choice(keyword('SYNCHRONOUS'), keyword('ASYNCHRONOUS')))),
              seq(keywords('START WITH'), $._expression, optional(seq(keyword('NEXT'), $._expression)))
            )
          )
        )
      ),

    create_cluster_statement: ($) =>
      seq(
        keywords('CREATE CLUSTER'),
        optionalIfNotExists($),
        field('name', $.object_name),
        '(',
        commaSep1(seq($._name, $.type_name, optional(keyword('SORT')))),
        ')',
        repeat($._cluster_option)
      ),

    alter_cluster_statement: ($) =>
      seq(
        keywords('ALTER CLUSTER'),
        optionalIfExists($),
        field('name', $.object_name),
        repeat1(
          choice(
            $._cluster_option,
            seq(
              keywords('ALLOCATE EXTENT'),
              optional(
                seq(
                  '(',
                  repeat1(
                    choice(
                      seq(keyword('SIZE'), $.size_spec),
                      seq(keyword('DATAFILE'), $.string_literal),
                      seq(keyword('INSTANCE'), $.numeric_literal)
                    )
                  ),
                  ')'
                )
              )
            ),
            seq(keywords('DEALLOCATE UNUSED'), optional(seq(keyword('KEEP'), $.size_spec)))
          )
        )
      ),

    _cluster_option: ($) =>
      choice(
        $._segment_or_storage_attr,
        seq(keyword('SIZE'), $.size_spec),
        keyword('INDEX'),
        prec.right(
          seq(
            optional(keywords('SINGLE TABLE')),
            keyword('HASHKEYS'),
            $.numeric_literal,
            optional(seq(keywords('HASH IS'), $._expression))
          )
        ),
        $.parallel_clause,
        keyword('CACHE'),
        keyword('NOCACHE'),
        keyword('ROWDEPENDENCIES'),
        keyword('NOROWDEPENDENCIES')
      ),

    create_sequence_statement: ($) =>
      seq(
        keywords('CREATE SEQUENCE'),
        optionalIfNotExists($),
        field('name', $.object_name),
        optional(seq(keyword('SHARING'), '=', choice(keyword('METADATA'), keyword('DATA'), keyword('NONE')))),
        repeat($.sequence_option)
      ),

    alter_sequence_statement: ($) =>
      seq(
        keywords('ALTER SEQUENCE'),
        optionalIfExists($),
        field('name', $.object_name),
        repeat1(
          choice(
            alias($._shared_sequence_option, $.sequence_option),
            alias($._alter_restart_sequence_option, $.sequence_option)
          )
        )
      ),

    sequence_option: ($) =>
      prec.right(choice(seq(keywords('START WITH'), $._signed_integer), $._shared_sequence_option)),

    _alter_restart_sequence_option: ($) =>
      prec.right(seq(keyword('RESTART'), optional(seq(keywords('START WITH'), $._signed_integer)))),

    _shared_sequence_option: ($) =>
      prec.right(
        choice(
          seq(keywords('INCREMENT BY'), $._signed_integer),
          seq(keyword('MAXVALUE'), $._signed_integer),
          keyword('NOMAXVALUE'),
          seq(keyword('MINVALUE'), $._signed_integer),
          keyword('NOMINVALUE'),
          keyword('CYCLE'),
          keyword('NOCYCLE'),
          seq(keyword('CACHE'), $.numeric_literal),
          keyword('NOCACHE'),
          keyword('ORDER'),
          keyword('NOORDER'),
          keyword('KEEP'),
          keyword('NOKEEP'),
          seq(keyword('SCALE'), optional(choice(keyword('EXTEND'), keyword('NOEXTEND')))),
          keyword('NOSCALE'),
          seq(keyword('SHARD'), optional(choice(keyword('EXTEND'), keyword('NOEXTEND')))),
          keyword('NOSHARD'),
          keyword('SESSION'),
          keyword('GLOBAL')
        )
      ),

    create_synonym_statement: ($) =>
      seq(
        $._create_synonym_head,
        field('name', $.object_name),
        optional(seq(keyword('SHARING'), '=', choice(keyword('METADATA'), keyword('NONE')))),
        keyword('FOR'),
        field('target', $.object_name)
      ),

    _create_synonym_head: ($) =>
      createReplaceableHead($, [optional($._editionable), optional(keyword('PUBLIC'))], keyword('SYNONYM')),

    alter_synonym_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(keyword('PUBLIC')),
        keyword('SYNONYM'),
        optionalIfExists($),
        field('name', $.object_name),
        choice($._editionable, keyword('COMPILE'))
      ),

    create_database_link_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('SHARED')),
        optional(keyword('PUBLIC')),
        keywords('DATABASE LINK'),
        optionalIfNotExists($),
        field('name', $.dblink_name),
        repeat(
          choice(
            seq(
              keywords('CONNECT TO'),
              choice(
                keyword('CURRENT_USER'),
                seq($._name, keywords('IDENTIFIED BY'), choice($._name, $.string_literal))
              )
            ),
            seq(keywords('AUTHENTICATED BY'), $._name, keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
            seq(keyword('USING'), $.string_literal)
          )
        )
      ),

    alter_database_link_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(keyword('SHARED')),
        optional(keyword('PUBLIC')),
        keywords('DATABASE LINK'),
        optionalIfExists($),
        field('name', $.dblink_name),
        repeat1(
          choice(
            seq(keywords('CONNECT TO'), $._name, keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
            seq(keywords('AUTHENTICATED BY'), $._name, keywords('IDENTIFIED BY'), choice($._name, $.string_literal))
          )
        )
      ),

    create_directory_statement: ($) =>
      seq(
        $._create_directory_head,
        field('name', $._name),
        optional(seq(keyword('SHARING'), '=', choice(keyword('METADATA'), keyword('NONE')))),
        keyword('AS'),
        field('path', $.string_literal)
      ),

    _create_directory_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('DIRECTORY')),

    create_context_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($._or_replace),
        keyword('CONTEXT'),
        field('name', $._name),
        keyword('USING'),
        field('package', $.object_name),
        optional(
          choice(
            seq(keyword('INITIALIZED'), choice(keyword('EXTERNALLY'), keyword('GLOBALLY'))),
            keywords('ACCESSED GLOBALLY')
          )
        )
      ),

    create_library_statement: ($) =>
      seq(
        $._create_library_head,
        field('name', $.object_name),
        optional(seq(keyword('SHARING'), '=', choice(keyword('METADATA'), keyword('NONE')))),
        choice(keyword('IS'), keyword('AS')),
        field('path', $.string_literal),
        repeat(
          choice(
            seq(keyword('IN'), $._name),
            seq(keyword('AGENT'), $.string_literal),
            seq(keyword('CREDENTIAL'), $.object_name)
          )
        )
      ),

    _create_library_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('LIBRARY')),

    create_domain_statement: ($) => seq($._create_domain_head, field('name', $.object_name), $._create_domain_body),

    _create_domain_head: ($) => createReplaceableHead($, [optional(keyword('USECASE'))], keyword('DOMAIN')),

    _create_domain_body: ($) =>
      choice(
        seq(
          keyword('AS'),
          keyword('ENUM'),
          '(',
          commaSep1(seq($._name, optional(seq('=', $._expression)))),
          ')',
          optional($.annotations_clause)
        ),
        seq(
          optional(keyword('AS')),
          keyword('FLEXIBLE'),
          $.column_list,
          keywords('CHOOSE DOMAIN USING'),
          $.column_list,
          keyword('FROM'),
          '(',
          $.case_expression,
          ')',
          optional($.annotations_clause)
        ),
        seq(
          optional(keyword('AS')),
          '(',
          commaSep1(
            seq(
              $._name,
              optional(keyword('AS')),
              $._any_type_name,
              optional(keyword('STRICT')),
              repeat($._domain_property)
            )
          ),
          ')',
          repeat($._domain_property)
        ),
        seq(optional(keyword('AS')), $._any_type_name, optional(keyword('STRICT')), repeat($._domain_property))
      ),

    _domain_property: ($) =>
      choice(
        $.default_clause,
        seq(keyword('COLLATE'), $._name),
        $._non_ref_column_constraint,
        seq(keyword('DISPLAY'), $._expression),
        seq(keyword('ORDER'), $._expression),
        $.annotations_clause
      ),

    alter_domain_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(keyword('USECASE')),
        keyword('DOMAIN'),
        optionalIfExists($),
        field('name', $.object_name),
        repeat1(
          choice(
            seq(
              keyword('MODIFY'),
              choice(seq(keyword('DISPLAY'), $._expression), seq(keyword('ORDER'), $._expression))
            ),
            seq(keyword('DROP'), choice(keyword('DISPLAY'), keyword('ORDER'), seq(keyword('CONSTRAINT'), $._name))),
            seq(keyword('ADD'), $._non_ref_column_constraint),
            seq(keyword('MODIFY'), keyword('CONSTRAINT'), $._name, repeat1($._constraint_state)),
            $.annotations_clause
          )
        )
      ),

    create_property_graph_statement: ($) =>
      seq(
        $._create_property_graph_head,
        field('name', $.object_name),
        keywords('VERTEX TABLES'),
        '(',
        commaSep1($._graph_element_table),
        ')',
        optional(seq(keywords('EDGE TABLES'), '(', commaSep1($._graph_element_table), ')')),
        optional(seq(keyword('OPTIONS'), '(', $._graph_options, ')'))
      ),

    _graph_options: ($) =>
      choice(
        seq($._graph_mode_option, optional(seq(',', $._graph_mixed_types_option))),
        seq($._graph_mixed_types_option, optional(seq(',', $._graph_mode_option)))
      ),

    _graph_mode_option: () => seq(choice(keyword('ENFORCED'), keyword('TRUSTED')), keyword('MODE')),

    _graph_mixed_types_option: () =>
      seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keywords('MIXED PROPERTY TYPES')),

    _create_property_graph_head: ($) => createReplaceableHead($, [], keywords('PROPERTY GRAPH')),

    _graph_element_table: ($) =>
      seq(
        $.object_name,
        optional(seq(keyword('AS'), $._name)),
        repeat(
          choice(
            seq(keyword('KEY'), $.column_list),
            seq(
              choice(keyword('SOURCE'), keyword('DESTINATION')),
              keyword('KEY'),
              $.column_list,
              keyword('REFERENCES'),
              $._name,
              optional($.column_list)
            ),
            seq(keyword('LABEL'), $._name),
            keywords('DEFAULT LABEL'),
            seq(
              keyword('PROPERTIES'),
              optional(keyword('ARE')),
              choice(
                seq(keywords('ALL COLUMNS'), optional(seq(keyword('EXCEPT'), $.column_list))),
                seq('(', commaSep1(seq($._expression, optional($._column_alias))), ')')
              )
            ),
            keywords('NO PROPERTIES')
          )
        )
      ),

    create_schema_statement: ($) =>
      seq(
        keywords('CREATE SCHEMA AUTHORIZATION'),
        field('schema', $._name),
        repeat1(choice($.create_table_statement, $.create_view_statement, $.grant_statement))
      ),

    create_restore_point_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('CLEAN')),
        keywords('RESTORE POINT'),
        field('name', $._name),
        repeat(
          choice(
            seq(keywords('AS OF'), choice(keyword('SCN'), keyword('TIMESTAMP')), $._expression),
            keywords('FOR FLASHBACK DATABASE'),
            keyword('PRESERVE')
          )
        )
      ),

    create_rollback_segment_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('PUBLIC')),
        keywords('ROLLBACK SEGMENT'),
        field('name', $._name),
        repeat(choice(seq(keyword('TABLESPACE'), $._name), $.storage_clause))
      ),

    alter_rollback_segment_statement: ($) =>
      seq(
        keywords('ALTER ROLLBACK SEGMENT'),
        field('name', $._name),
        choice(
          keyword('ONLINE'),
          keyword('OFFLINE'),
          $.storage_clause,
          prec.right(seq(keyword('SHRINK'), optional(seq(keyword('TO'), $.size_spec))))
        )
      ),

    create_flashback_archive_statement: ($) =>
      seq(
        keyword('CREATE'),
        keywords('FLASHBACK ARCHIVE'),
        optional(keyword('DEFAULT')),
        field('name', $._name),
        keyword('TABLESPACE'),
        $._name,
        repeat(
          choice(
            seq(keyword('QUOTA'), $.size_spec),
            seq(optional(keyword('NO')), keywords('OPTIMIZE DATA')),
            seq(
              keyword('RETENTION'),
              $.numeric_literal,
              choice(
                keyword('YEAR'),
                keyword('YEARS'),
                keyword('MONTH'),
                keyword('MONTHS'),
                keyword('DAY'),
                keyword('DAYS')
              )
            )
          )
        )
      ),

    alter_flashback_archive_statement: ($) =>
      seq(
        keywords('ALTER FLASHBACK ARCHIVE'),
        field('name', $._name),
        choice(
          keywords('SET DEFAULT'),
          seq(
            choice(keyword('ADD'), keyword('MODIFY')),
            keyword('TABLESPACE'),
            $._name,
            optional(seq(keyword('QUOTA'), $.size_spec))
          ),
          seq(keywords('REMOVE TABLESPACE'), $._name),
          seq(optional(keyword('NO')), keywords('OPTIMIZE DATA')),
          seq(
            keywords('MODIFY RETENTION'),
            $.numeric_literal,
            choice(
              keyword('YEAR'),
              keyword('YEARS'),
              keyword('MONTH'),
              keyword('MONTHS'),
              keyword('DAY'),
              keyword('DAYS')
            )
          ),
          keywords('PURGE ALL'),
          seq(keywords('PURGE BEFORE'), choice(keyword('SCN'), keyword('TIMESTAMP')), $._expression)
        )
      ),

    create_audit_policy_statement: ($) =>
      seq(
        keywords('CREATE AUDIT POLICY'),
        optionalIfNotExists($),
        field('name', $._name),
        repeat1($._audit_policy_clause)
      ),

    alter_audit_policy_statement: ($) =>
      seq(
        keywords('ALTER AUDIT POLICY'),
        optionalIfExists($),
        field('name', $._name),
        repeat1(
          choice(
            seq(choice(keyword('ADD'), keyword('DROP')), repeat1($._audit_policy_clause)),
            seq(
              keyword('CONDITION'),
              choice(
                keyword('DROP'),
                seq(
                  $.string_literal,
                  keywords('EVALUATE PER'),
                  choice(keyword('STATEMENT'), keyword('SESSION'), keyword('INSTANCE'))
                )
              )
            )
          )
        )
      ),

    _audit_policy_clause: ($) =>
      choice(
        seq(keywords('PRIVILEGES'), commaSep1($._system_privilege_or_role)),
        seq(keyword('ACTIONS'), optional(seq(keyword('COMPONENT'), '=', $._name)), commaSep1($._audit_action_item)),
        seq(keywords('ROLES'), commaSep1($._name)),
        seq(
          keyword('WHEN'),
          $.string_literal,
          keywords('EVALUATE PER'),
          choice(keyword('STATEMENT'), keyword('SESSION'), keyword('INSTANCE'))
        ),
        keywords('ONLY TOPLEVEL'),
        seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL')))
      ),

    _audit_action_item: ($) =>
      prec.right(
        choice(
          keyword('ALL'),
          seq(
            $._audit_action_head,
            repeat($._audit_action_word),
            optional(seq(keyword('ON'), choice(keyword('DIRECTORY'), keyword('MINING'), $.object_name)))
          )
        )
      ),

    _audit_action_head: ($) =>
      choice(
        $._identifier,
        keyword('ALTER'),
        keyword('AUDIT'),
        keyword('CLUSTER'),
        keyword('COMMENT'),
        keyword('CONNECT'),
        keyword('CREATE'),
        keyword('DELETE'),
        keyword('DROP'),
        keyword('GRANT'),
        keyword('INDEX'),
        keyword('INSERT'),
        keyword('LOCK'),
        keyword('NOAUDIT'),
        keyword('RENAME'),
        keyword('REVOKE'),
        keyword('SELECT'),
        keyword('SET'),
        keyword('SYNONYM'),
        keyword('TABLE'),
        keyword('TRIGGER'),
        keyword('UPDATE'),
        keyword('USER'),
        keyword('VALIDATE'),
        keyword('VIEW')
      ),

    _audit_action_word: ($) =>
      choice(
        $._identifier,
        keyword('CLUSTER'),
        keyword('DATABASE'),
        keyword('INDEX'),
        keyword('OUTLINE'),
        keyword('PACKAGE'),
        keyword('PROCEDURE'),
        keyword('PROFILE'),
        keyword('PUBLIC'),
        keyword('ROLE'),
        keyword('SEQUENCE'),
        keyword('SESSION'),
        keyword('SYNONYM'),
        keyword('SYSTEM'),
        keyword('TABLE'),
        keyword('TABLESPACE'),
        keyword('TRIGGER'),
        keyword('TYPE'),
        keyword('USER'),
        keyword('VIEW')
      ),

    create_user_statement: ($) =>
      seq(
        keywords('CREATE USER'),
        optionalIfNotExists($),
        field('name', $._name),
        choice(
          seq(
            keywords('IDENTIFIED'),
            choice(
              seq(keyword('BY'), choice($._name, $.string_literal)),
              seq(keyword('EXTERNALLY'), optional(seq(keyword('AS'), $.string_literal))),
              seq(keyword('GLOBALLY'), optional(seq(keyword('AS'), $.string_literal)))
            )
          ),
          keywords('NO AUTHENTICATION')
        ),
        repeat($._user_option)
      ),

    alter_user_statement: ($) =>
      seq(
        keywords('ALTER USER'),
        optionalIfExists($),
        field('name', $._name),
        repeat1(
          choice(
            seq(
              keywords('IDENTIFIED BY'),
              choice($._name, $.string_literal),
              optional(seq(keyword('REPLACE'), choice($._name, $.string_literal)))
            ),
            $._user_option
          )
        )
      ),

    _user_option: ($) =>
      choice(
        seq(keywords('DEFAULT TABLESPACE'), $._name),
        seq(optional(keyword('LOCAL')), keywords('TEMPORARY TABLESPACE'), $._name),
        seq(keyword('QUOTA'), choice($.size_spec, keyword('UNLIMITED')), keyword('ON'), $._name),
        seq(keyword('PROFILE'), $._profile_name),
        keywords('PASSWORD EXPIRE'),
        seq(keyword('ACCOUNT'), choice(keyword('LOCK'), keyword('UNLOCK'))),
        seq(keywords('DEFAULT COLLATION'), $._name),
        seq(
          keywords('DEFAULT ROLE'),
          choice(
            seq(keyword('ALL'), optional(seq(keyword('EXCEPT'), commaSep1($._name)))),
            keyword('NONE'),
            commaSep1($._name)
          )
        ),
        keywords('ENABLE EDITIONS'),
        seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL'))),
        prec.right(
          seq(
            choice(keyword('GRANT'), keyword('REVOKE')),
            keywords('CONNECT THROUGH'),
            choice(
              keywords('ENTERPRISE USERS'),
              seq(
                $._name,
                optional(
                  seq(
                    keyword('WITH'),
                    choice(
                      keywords('NO ROLES'),
                      seq(keyword('ROLE'), optional(seq(keyword('ALL'), keyword('EXCEPT'))), commaSep1($._name))
                    )
                  )
                ),
                optional(
                  choice(
                    keywords('AUTHENTICATION REQUIRED'),
                    seq(
                      keywords('AUTHENTICATED USING'),
                      choice(keyword('PASSWORD'), keywords('DISTINGUISHED NAME'), keyword('CERTIFICATE'))
                    )
                  )
                )
              )
            )
          )
        )
      ),

    _profile_name: ($) => choice($._name, keyword('DEFAULT')),

    create_role_statement: ($) =>
      seq(
        keywords('CREATE ROLE'),
        optionalIfNotExists($),
        field('name', $._name),
        optional(
          choice(
            keywords('NOT IDENTIFIED'),
            seq(keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
            seq(keywords('IDENTIFIED USING'), $.object_name),
            keywords('IDENTIFIED EXTERNALLY'),
            keywords('IDENTIFIED GLOBALLY')
          )
        )
      ),

    alter_role_statement: ($) =>
      seq(
        keywords('ALTER ROLE'),
        optionalIfExists($),
        field('name', $._name),
        choice(
          keywords('NOT IDENTIFIED'),
          seq(keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
          seq(keywords('IDENTIFIED USING'), $.object_name),
          keywords('IDENTIFIED EXTERNALLY'),
          keywords('IDENTIFIED GLOBALLY')
        )
      ),

    create_profile_statement: ($) =>
      seq(
        keywords('CREATE PROFILE'),
        optionalIfNotExists($),
        field('name', $._name),
        keyword('LIMIT'),
        repeat1($._profile_limit)
      ),

    alter_profile_statement: ($) =>
      seq(
        keywords('ALTER PROFILE'),
        optionalIfExists($),
        field('name', $._profile_name),
        keyword('LIMIT'),
        repeat1($._profile_limit)
      ),

    _profile_limit: ($) =>
      seq(
        $._identifier,
        choice($.size_spec, keyword('UNLIMITED'), keyword('DEFAULT'), $._identifier, $.string_literal)
      ),

    create_tablespace_statement: ($) =>
      seq($._create_tablespace_head, optionalIfNotExists($), field('name', $._name), repeat($._tablespace_option)),

    _create_tablespace_head: () =>
      seq(
        keyword('CREATE'),
        optional(choice(keyword('BIGFILE'), keyword('SMALLFILE'))),
        optional(choice(keyword('PERMANENT'), keyword('TEMPORARY'), keyword('UNDO'))),
        keyword('TABLESPACE')
      ),

    alter_tablespace_statement: ($) =>
      seq(
        keywords('ALTER TABLESPACE'),
        optionalIfExists($),
        field('name', $._name),
        repeat1(
          choice(
            seq(keyword('ADD'), choice(keyword('DATAFILE'), keyword('TEMPFILE')), commaSep1($.datafile_spec)),
            seq(keywords('RENAME TO'), $._name),
            keywords('READ ONLY'),
            keywords('READ WRITE'),
            keyword('COALESCE'),
            seq(keyword('RESIZE'), $.size_spec),
            $._tablespace_option
          )
        )
      ),

    _tablespace_option: ($) =>
      choice(
        seq(choice(keyword('DATAFILE'), keyword('TEMPFILE')), commaSep1($.datafile_spec)),
        seq(
          keywords('EXTENT MANAGEMENT'),
          choice(
            seq(
              keyword('LOCAL'),
              optional(
                choice(keyword('AUTOALLOCATE'), seq(keywords('UNIFORM'), optional(seq(keyword('SIZE'), $.size_spec))))
              )
            ),
            keyword('DICTIONARY')
          )
        ),
        seq(keywords('SEGMENT SPACE MANAGEMENT'), choice(keyword('AUTO'), keyword('MANUAL'))),
        seq(keyword('BLOCKSIZE'), $.size_spec),
        keyword('LOGGING'),
        keyword('NOLOGGING'),
        keyword('ONLINE'),
        prec.right(
          seq(keyword('OFFLINE'), optional(choice(keyword('NORMAL'), keyword('TEMPORARY'), keyword('IMMEDIATE'))))
        ),
        keywords('FORCE LOGGING'),
        prec.right(seq(keyword('DEFAULT'), repeat1($._segment_or_storage_attr))),
        $._autoextend_clause
      ),

    datafile_spec: ($) =>
      prec.right(
        choice(
          seq(
            $.string_literal,
            optional(seq(keyword('SIZE'), $.size_spec)),
            optional(keyword('REUSE')),
            optional($._autoextend_clause)
          ),
          seq(keyword('SIZE'), $.size_spec, optional(keyword('REUSE')), optional($._autoextend_clause)),
          $._autoextend_clause
        )
      ),

    _autoextend_clause: ($) =>
      choice(
        keywords('AUTOEXTEND OFF'),
        seq(
          keywords('AUTOEXTEND ON'),
          optional(seq(keyword('NEXT'), $.size_spec)),
          optional(seq(keyword('MAXSIZE'), choice($.size_spec, keyword('UNLIMITED'))))
        )
      ),

    create_dimension_statement: ($) =>
      seq(
        keywords('CREATE DIMENSION'),
        optionalIfNotExists($),
        field('name', $.object_name),
        repeat1($._dimension_clause)
      ),

    alter_dimension_statement: ($) =>
      seq(
        keywords('ALTER DIMENSION'),
        optionalIfExists($),
        field('name', $.object_name),
        repeat1(
          choice(
            keyword('COMPILE'),
            seq(keyword('ADD'), $._dimension_clause),
            seq(
              keyword('DROP'),
              choice(
                seq(keyword('ALL'), keyword('TRIGGERS')),
                seq(keyword('LEVEL'), $._name, optional(choice(keyword('RESTRICT'), keyword('CASCADE')))),
                seq(keyword('HIERARCHY'), $._name),
                seq(keyword('ATTRIBUTE'), $._name, optional(seq(keyword('LEVEL'), $._name)))
              )
            )
          )
        )
      ),

    _dimension_clause: ($) =>
      choice(
        seq(
          keyword('LEVEL'),
          $._name,
          keyword('IS'),
          choice($.object_name, seq('(', commaSep1($.object_name), ')')),
          optional(keywords('SKIP WHEN NULL'))
        ),
        seq(
          keyword('HIERARCHY'),
          $._name,
          '(',
          $._name,
          repeat1(seq(keywords('CHILD OF'), $._name)),
          repeat(
            seq(
              keywords('JOIN KEY'),
              choice($.object_name, seq('(', commaSep1($.object_name), ')')),
              keyword('REFERENCES'),
              $._name
            )
          ),
          ')'
        ),
        seq(
          optional(keyword('EXTENDED')),
          keyword('ATTRIBUTE'),
          $._name,
          optional(seq(keyword('LEVEL'), $._name)),
          keyword('DETERMINES'),
          choice($.object_name, seq('(', commaSep1($.object_name), ')'))
        )
      ),

    create_type_statement: ($) => seq($._create_type_head, field('name', $.object_name), optional($._create_type_tail)),

    _create_type_tail: ($) =>
      choice(
        seq(
          repeat1(choice(seq(keyword('OID'), $.string_literal), keyword('FORCE'), $._invoker_or_sharing_clause)),
          optional($._create_type_body_spec)
        ),
        $._create_type_body_spec
      ),

    _create_type_body_spec: ($) =>
      seq(
        choice(
          seq(choice(keyword('IS'), keyword('AS')), keyword('OBJECT'), '(', commaSep1($._type_element), ')'),
          seq(keyword('UNDER'), $.object_name, '(', commaSep1($._type_element), ')'),
          seq(
            choice(keyword('IS'), keyword('AS')),
            choice(keyword('VARRAY'), keywords('VARYING ARRAY')),
            '(',
            $.numeric_literal,
            ')',
            keyword('OF'),
            $._any_type_name,
            optional(keywords('NOT NULL'))
          ),
          seq(
            choice(keyword('IS'), keyword('AS')),
            keywords('TABLE OF'),
            $._any_type_name,
            optional(keywords('NOT NULL'))
          )
        ),
        repeat(seq(optional(keyword('NOT')), choice(keyword('FINAL'), keyword('INSTANTIABLE'), keyword('PERSISTABLE'))))
      ),

    _create_type_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('TYPE')),

    _type_element: ($) =>
      prec.right(
        seq(
          choice(
            seq(
              repeat(
                choice(
                  seq(
                    optional(keyword('NOT')),
                    choice(keyword('INSTANTIABLE'), keyword('FINAL'), keyword('OVERRIDING'))
                  ),
                  keyword('MEMBER'),
                  keyword('STATIC'),
                  keyword('CONSTRUCTOR'),
                  keyword('MAP'),
                  keyword('ORDER')
                )
              ),
              choice(
                seq(
                  keyword('FUNCTION'),
                  field('name', $._plsql_name),
                  optional($.plsql_parameter_list),
                  keyword('RETURN'),
                  choice(keywords('SELF AS RESULT'), $._function_return_type),
                  repeat($._function_property)
                ),
                seq(keyword('PROCEDURE'), field('name', $._plsql_name), optional($.plsql_parameter_list))
              ),
              optional(seq(choice(keyword('IS'), keyword('AS')), $._plsql_call_spec))
            ),
            seq(field('name', $._name), field('type', $._any_type_name)),
            alias($._type_elem_cc_directive, $.conditional_compilation_directive),
            $.conditional_error_directive
          ),
          repeat(alias($._type_elem_tail_cc_directive, $.conditional_compilation_directive))
        )
      ),

    create_type_body_statement: ($) =>
      seq(
        $._create_type_body_head,
        field('name', alias($._plsql_unit_object_name, $.object_name)),
        choice(keyword('IS'), keyword('AS')),
        repeat1(
          choice(
            $.type_body_member,
            alias($._type_body_cc_directive, $.conditional_compilation_directive),
            $.conditional_error_directive
          )
        ),
        keyword('END'),
        optional($._plsql_name),
        ';'
      ),

    _create_type_body_head: ($) => createReplaceableHead($, [optional($._editionable)], keywords('TYPE BODY')),

    type_body_member: ($) =>
      seq(
        repeat(
          choice(
            seq(optional(keyword('NOT')), choice(keyword('INSTANTIABLE'), keyword('FINAL'), keyword('OVERRIDING'))),
            keyword('MEMBER'),
            keyword('STATIC'),
            keyword('CONSTRUCTOR'),
            keyword('MAP'),
            keyword('ORDER')
          )
        ),
        choice($.plsql_function_definition, $.plsql_procedure_definition)
      ),

    create_procedure_statement: ($) =>
      seq(
        $._create_procedure_head,
        field('name', alias($._plsql_unit_object_name, $.object_name)),
        optional($.plsql_parameter_list),
        repeat($._invoker_or_sharing_clause),
        choice(keyword('IS'), keyword('AS')),
        $._plsql_subprogram_body
      ),

    _create_procedure_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('PROCEDURE')),

    create_function_statement: ($) =>
      seq(
        $._create_function_head,
        field('name', alias($._plsql_unit_object_name, $.object_name)),
        optional($.plsql_parameter_list),
        keyword('RETURN'),
        field('return_type', $._function_return_type),
        repeat(choice($._invoker_or_sharing_clause, $._non_impl_function_property)),
        choice(
          seq(choice(keyword('IS'), keyword('AS')), $._plsql_subprogram_body),
          seq(
            $._external_impl_function_clause,
            repeat(choice($._invoker_or_sharing_clause, $._non_impl_function_property)),
            choice(';', seq(choice(keyword('IS'), keyword('AS')), $._plsql_subprogram_body))
          )
        )
      ),

    _function_return_type: ($) => choice($._any_type_name, alias(keyword('TABLE'), $.type_name)),

    _external_impl_function_clause: ($) =>
      choice(
        seq(keyword('AGGREGATE'), keyword('USING'), $.object_name),
        seq(
          keyword('PIPELINED'),
          choice(
            seq(keyword('USING'), $.object_name),
            seq(
              optional(choice(keyword('ROW'), keyword('TABLE'))),
              keyword('POLYMORPHIC'),
              optional(seq(keyword('USING'), $.object_name))
            )
          )
        )
      ),

    _create_function_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('FUNCTION')),

    _plsql_unit_object_name: ($) =>
      prec.right(seq(field('name', $._name), repeat(seq('.', field('member', $._member_name))))),

    _plsql_pkg_object_name: ($) =>
      prec.right(seq($._pkg_spec_head, field('name', $._name), repeat(seq('.', field('member', $._member_name))))),

    _invoker_or_sharing_clause: ($) =>
      choice(
        seq(keyword('AUTHID'), choice(keyword('CURRENT_USER'), keyword('DEFINER'))),
        seq(keyword('SHARING'), '=', choice(keyword('METADATA'), keyword('NONE'))),
        seq(keywords('DEFAULT COLLATION'), $._name),
        seq(
          keywords('ACCESSIBLE BY'),
          '(',
          commaSep1(
            seq(
              optional(
                choice(
                  keyword('FUNCTION'),
                  keyword('PROCEDURE'),
                  keyword('PACKAGE'),
                  keyword('TRIGGER'),
                  keyword('TYPE')
                )
              ),
              $.object_name
            )
          ),
          ')'
        )
      ),

    _function_property: ($) => choice($._non_impl_function_property, $._external_impl_function_clause),

    _non_impl_function_property: ($) =>
      choice(
        keyword('DETERMINISTIC'),
        keyword('PIPELINED'),
        seq(
          keyword('PARALLEL_ENABLE'),
          optional(
            seq(
              '(',
              repeat(
                choice($._identifier, $.column_list, keyword('BY'), keyword('ANY'), keyword('HASH'), keyword('RANGE'))
              ),
              ')'
            )
          )
        ),
        seq(keyword('RESULT_CACHE'), optional(seq(keywords('RELIES_ON'), '(', commaSep($._name), ')'))),
        seq(keyword('SQL_MACRO'), optional(seq('(', choice(keyword('SCALAR'), keyword('TABLE')), ')')))
      ),

    plsql_parameter_list: ($) => seq('(', commaSep1($._plsql_parameter_item), ')'),

    _plsql_parameter_item: ($) =>
      prec.right(
        seq(
          choice(
            $.plsql_parameter,
            alias($._param_cc_directive, $.conditional_compilation_directive),
            $.conditional_error_directive
          ),
          repeat(alias($._param_tail_cc_directive, $.conditional_compilation_directive))
        )
      ),

    plsql_parameter: ($) =>
      seq(
        field('name', $._plsql_name),
        optional($._param_mode_nocopy),
        field('type', choice($._plsql_type_name, alias(keyword('TABLE'), $.type_name))),
        optional(seq(choice(':=', keyword('DEFAULT')), field('default', $._plsql_expression)))
      ),

    _param_mode_nocopy: () =>
      choice(
        seq(choice(keywords('IN OUT'), keyword('IN'), keyword('OUT')), optional(keyword('NOCOPY'))),
        keyword('NOCOPY')
      ),

    _plsql_subprogram_body: ($) =>
      choice(
        seq(
          repeat($._plsql_declaration),
          keyword('BEGIN'),
          repeat1($._plsql_inner_statement),
          optional($.exception_section),
          keyword('END'),
          optional($._plsql_name),
          ';'
        ),
        seq($._plsql_call_spec, ';')
      ),

    _plsql_call_spec: ($) =>
      choice(
        seq(keywords('LANGUAGE JAVA NAME'), $.string_literal),
        seq(
          keyword('MLE'),
          choice(
            seq(
              keyword('MODULE'),
              $.object_name,
              optional(seq(keyword('ENV'), $.object_name)),
              keyword('SIGNATURE'),
              $.string_literal
            ),
            seq(keyword('LANGUAGE'), $._name, optional(keyword('PURE')), $.string_literal)
          )
        ),
        seq(
          choice(keywords('LANGUAGE C'), keyword('EXTERNAL')),
          choice(
            seq(
              keyword('LIBRARY'),
              $.object_name,
              optional(seq(keyword('NAME'), choice($.string_literal, $._plsql_name)))
            ),
            seq(keyword('NAME'), choice($.string_literal, $._plsql_name), keyword('LIBRARY'), $.object_name)
          ),
          optional(seq(keywords('AGENT IN'), '(', commaSep1($._plsql_name), ')')),
          optional(keywords('WITH CONTEXT')),
          optional(seq(keyword('PARAMETERS'), '(', commaSep1($._c_external_parameter), ')'))
        )
      ),

    _c_external_parameter: ($) =>
      choice(
        keyword('CONTEXT'),
        seq(keyword('SELF'), optional(choice(keyword('TDO'), $._c_param_property))),
        seq(
          choice(keyword('RETURN'), $._plsql_name),
          optional($._c_param_property),
          optional(keywords('BY REFERENCE')),
          optional($._c_external_type)
        )
      ),

    _c_param_property: () =>
      choice(
        seq(keyword('INDICATOR'), optional(choice(keyword('STRUCT'), keyword('TDO')))),
        keyword('LENGTH'),
        keyword('DURATION'),
        keyword('MAXLEN'),
        keyword('CHARSETID'),
        keyword('CHARSETFORM')
      ),

    _c_external_type: () =>
      choice(
        seq(keyword('UNSIGNED'), choice(keyword('CHAR'), keyword('SHORT'), keyword('INT'), keyword('LONG'))),
        keyword('CHAR'),
        keyword('SHORT'),
        keyword('INT'),
        keyword('LONG'),
        keyword('FLOAT'),
        keyword('DOUBLE'),
        keyword('RAW'),
        keyword('STRING'),
        token(
          choice(
            ...[
              'SB1',
              'UB1',
              'SB2',
              'UB2',
              'SB4',
              'UB4',
              'SIZE_T',
              'OCISTRING',
              'OCIRAW',
              'OCIDATE',
              'OCIDATETIME',
              'OCIINTERVAL',
              'OCINUMBER',
              'OCILOBLOCATOR',
              'OCIBFILELOCATOR',
              'OCICOLL',
              'OCITABLE',
              'OCIARRAY',
              'OCIREF',
              'OCITYPE',
            ].map(keywordPattern)
          )
        )
      ),

    plsql_procedure_definition: ($) =>
      seq(
        keyword('PROCEDURE'),
        field('name', $._plsql_name),
        optional($.plsql_parameter_list),
        repeat($._invoker_or_sharing_clause),
        choice(';', seq(choice(keyword('IS'), keyword('AS')), $._plsql_subprogram_body))
      ),

    plsql_function_definition: ($) =>
      seq(
        keyword('FUNCTION'),
        field('name', $._plsql_name),
        optional($.plsql_parameter_list),
        keyword('RETURN'),
        choice(keywords('SELF AS RESULT'), $._function_return_type),
        repeat(choice($._invoker_or_sharing_clause, $._function_property)),
        choice(';', seq(choice(keyword('IS'), keyword('AS')), $._plsql_subprogram_body))
      ),

    create_package_statement: ($) =>
      seq(
        $._create_package_head,
        field('name', alias($._plsql_pkg_object_name, $.object_name)),
        repeat($._invoker_or_sharing_clause),
        choice(keyword('IS'), keyword('AS')),
        repeat($._plsql_declaration),
        keyword('END'),
        optional($._plsql_name),
        ';'
      ),

    _create_package_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('PACKAGE')),

    create_package_body_statement: ($) =>
      seq(
        $._create_package_body_head,
        field('name', alias($._plsql_unit_object_name, $.object_name)),
        choice(keyword('IS'), keyword('AS')),
        repeat($._plsql_declaration),
        optional(seq(keyword('BEGIN'), repeat1($._plsql_inner_statement), optional($.exception_section))),
        keyword('END'),
        optional($._plsql_name),
        ';'
      ),

    _create_package_body_head: ($) => createReplaceableHead($, [optional($._editionable)], keywords('PACKAGE BODY')),

    create_trigger_statement: ($) =>
      seq(
        $._create_trigger_head,
        field('name', alias($._plsql_unit_object_name, $.object_name)),
        choice(
          seq(
            $._non_compound_trigger_spec,
            repeat($._trigger_option),
            choice(seq(keyword('CALL'), $._plsql_primary_expression, ';'), $.anonymous_block)
          ),
          seq(
            keyword('FOR'),
            $._dml_trigger_event_list,
            keyword('ON'),
            $._dml_trigger_target,
            repeat($._trigger_option),
            keywords('COMPOUND TRIGGER'),
            repeat($._plsql_declaration),
            repeat1($.compound_trigger_timing_point),
            keyword('END'),
            optional($._plsql_name),
            ';'
          )
        )
      ),

    _create_trigger_head: ($) => createReplaceableHead($, [optional($._editionable)], keyword('TRIGGER')),

    _non_compound_trigger_spec: ($) =>
      choice(
        seq(
          choice(keyword('BEFORE'), keyword('AFTER')),
          choice(
            seq($._dml_trigger_event_list, keyword('ON'), $._dml_trigger_target),
            seq($._system_trigger_event_list, keyword('ON'), $._system_trigger_target)
          )
        ),
        seq(
          keywords('INSTEAD OF'),
          choice(
            seq($._instead_of_dml_event_list, keyword('ON'), $._dml_trigger_target),
            seq(
              keyword('CREATE'),
              repeat(seq(keyword('OR'), keyword('CREATE'))),
              keyword('ON'),
              $._system_trigger_target
            )
          )
        )
      ),

    _dml_trigger_target: ($) =>
      choice(seq(keywords('NESTED TABLE'), $._name, keyword('OF'), $.object_name), $.object_name),

    _system_trigger_target: ($) =>
      choice(
        seq(optional(keyword('PLUGGABLE')), keyword('DATABASE')),
        seq(optional(seq($._name, '.')), keyword('SCHEMA'))
      ),

    _dml_trigger_event_list: ($) => seq($._dml_trigger_event, repeat(seq(keyword('OR'), $._dml_trigger_event))),

    _dml_trigger_event: ($) =>
      choice(
        keyword('INSERT'),
        keyword('DELETE'),
        seq(keyword('UPDATE'), optional(seq(keyword('OF'), commaSep1($._name))))
      ),

    _instead_of_dml_event_list: ($) =>
      seq($._instead_of_dml_event, repeat(seq(keyword('OR'), $._instead_of_dml_event))),

    _instead_of_dml_event: () => choice(keyword('INSERT'), keyword('DELETE'), keyword('UPDATE')),

    _system_trigger_event_list: ($) =>
      seq($._system_trigger_event, repeat(seq(keyword('OR'), $._system_trigger_event))),

    _system_trigger_event: () =>
      choice(
        keyword('ALTER'),
        keyword('ANALYZE'),
        keywords('ASSOCIATE STATISTICS'),
        keyword('AUDIT'),
        keyword('CLONE'),
        keyword('COMMENT'),
        keyword('CREATE'),
        keyword('DB_ROLE_CHANGE'),
        keyword('DDL'),
        keywords('DISASSOCIATE STATISTICS'),
        keyword('DROP'),
        keyword('GRANT'),
        keyword('LOGOFF'),
        keyword('LOGON'),
        keyword('NOAUDIT'),
        keyword('RENAME'),
        keyword('REVOKE'),
        keyword('SERVERERROR'),
        keywords('SET CONTAINER'),
        keyword('SHUTDOWN'),
        keyword('STARTUP'),
        keyword('SUSPEND'),
        keyword('TRUNCATE'),
        keyword('UNPLUG')
      ),

    _trigger_option: ($) =>
      choice(
        seq(
          keyword('REFERENCING'),
          repeat1(
            seq(choice(keyword('OLD'), keyword('NEW'), keyword('PARENT')), optional(keyword('AS')), $._plsql_name)
          )
        ),
        keywords('FOR EACH ROW'),
        seq(choice(keyword('FOLLOWS'), keyword('PRECEDES')), commaSep1($.object_name)),
        keyword('ENABLE'),
        keyword('DISABLE'),
        seq(keyword('WHEN'), '(', $._expression, ')')
      ),

    compound_trigger_timing_point: ($) =>
      seq(
        $._compound_timing_point_spec,
        keyword('IS'),
        repeat($._plsql_declaration),
        keyword('BEGIN'),
        repeat1($._plsql_inner_statement),
        optional($.exception_section),
        keyword('END'),
        $._compound_timing_point_spec,
        ';'
      ),

    _compound_timing_point_spec: () =>
      choice(
        keywords('BEFORE STATEMENT'),
        keywords('BEFORE EACH ROW'),
        keywords('AFTER STATEMENT'),
        keywords('AFTER EACH ROW'),
        keywords('INSTEAD OF EACH ROW')
      ),

    anonymous_block: ($) => seq(repeat($.plsql_label), $._anonymous_block_body),

    _anonymous_block_body: ($) =>
      seq(
        optional(seq(keyword('DECLARE'), repeat($._plsql_declaration))),
        keyword('BEGIN'),
        repeat1($._plsql_inner_statement),
        optional($.exception_section),
        keyword('END'),
        optional($._plsql_name),
        ';'
      ),

    plsql_label: ($) => seq('<<', field('name', $._plsql_name), '>>'),

    _plsql_declaration: ($) =>
      choice(
        $.pragma_declaration,
        $.plsql_type_declaration,
        $.plsql_subtype_declaration,
        $.cursor_declaration,
        $.exception_declaration,
        $.plsql_procedure_definition,
        $.plsql_function_definition,
        $.variable_declaration,
        alias($._decl_cc_directive, $.conditional_compilation_directive),
        $.conditional_error_directive
      ),

    pragma_declaration: ($) =>
      seq(
        keyword('PRAGMA'),
        field('name', $._plsql_name),
        optional(seq('(', commaSep(choice($._plsql_expression, keyword('NONE'))), ')')),
        ';'
      ),

    plsql_type_declaration: ($) =>
      seq(
        keyword('TYPE'),
        field('name', $._plsql_name),
        keyword('IS'),
        choice(
          seq(keyword('RECORD'), '(', commaSep1($.record_field_definition), ')'),
          seq(
            keywords('TABLE OF'),
            $._any_type_name,
            optional(keywords('NOT NULL')),
            optional(seq(keywords('INDEX BY'), $._any_type_name))
          ),
          seq(
            choice(keyword('VARRAY'), keywords('VARYING ARRAY')),
            '(',
            $.numeric_literal,
            ')',
            keyword('OF'),
            $._any_type_name,
            optional(keywords('NOT NULL'))
          ),
          seq(keywords('REF CURSOR'), optional(seq(keyword('RETURN'), $._any_type_name)))
        ),
        ';'
      ),

    record_field_definition: ($) =>
      seq(
        field('name', $._plsql_name),
        field('type', $._plsql_type_name),
        optional(keywords('NOT NULL')),
        optional(seq(choice(':=', keyword('DEFAULT')), $._plsql_expression))
      ),

    plsql_subtype_declaration: ($) =>
      seq(
        keyword('SUBTYPE'),
        field('name', $._plsql_name),
        keyword('IS'),
        $._any_type_name,
        optional(
          choice(
            seq(keyword('RANGE'), $._plsql_scalar_expression, '..', $._plsql_scalar_expression),
            seq(keywords('CHARACTER SET'), $._name)
          )
        ),
        optional(keywords('NOT NULL')),
        ';'
      ),

    cursor_declaration: ($) =>
      seq(
        keyword('CURSOR'),
        field('name', $._plsql_name),
        optional($.plsql_parameter_list),
        optional(seq(keyword('RETURN'), $._any_type_name)),
        optional(seq(keyword('IS'), $.select_statement)),
        ';'
      ),

    exception_declaration: ($) => seq(field('name', $._plsql_name), keyword('EXCEPTION'), ';'),

    variable_declaration: ($) =>
      seq(
        field('name', $._plsql_name),
        optional(keyword('CONSTANT')),
        field('type', $._plsql_type_name),
        optional(keywords('NOT NULL')),
        optional(seq(choice(':=', keyword('DEFAULT')), field('value', $._plsql_expression))),
        ';'
      ),

    exception_section: ($) => seq(keyword('EXCEPTION'), repeat1($.exception_handler)),

    exception_handler: ($) =>
      seq(
        keyword('WHEN'),
        choice(
          keyword('OTHERS'),
          seq($._plsql_primary_expression, repeat(seq(keyword('OR'), $._plsql_primary_expression)))
        ),
        keyword('THEN'),
        repeat1($._plsql_inner_statement)
      ),

    _plsql_inner_statement: ($) =>
      seq(
        repeat($.plsql_label),
        choice(
          alias($._anonymous_block_body, $.anonymous_block),
          $.if_statement,
          $.plsql_case_statement,
          $.loop_statement,
          $.while_statement,
          $.for_statement,
          $.forall_statement,
          $.exit_statement,
          $.continue_statement,
          $.goto_statement,
          $.return_statement,
          $.raise_statement,
          $.null_statement,
          $.execute_immediate_statement,
          $.open_statement,
          $.fetch_statement,
          $.close_statement,
          $.pipe_row_statement,
          $.pragma_declaration,
          alias($._stmt_cc_directive, $.conditional_compilation_directive),
          $.conditional_error_directive,
          seq($._plsql_embedded_sql, ';'),
          $.assignment_statement,
          $.procedure_call_statement
        )
      ),

    _plsql_embedded_sql: ($) =>
      choice(
        alias($._plsql_select_statement, $.select_statement),
        alias($._plsql_insert_statement, $.insert_statement),
        alias($._plsql_update_statement, $.update_statement),
        alias($._plsql_delete_statement, $.delete_statement),
        $.merge_statement,
        $.commit_statement,
        $.rollback_statement,
        $.savepoint_statement,
        $.set_transaction_statement,
        $.set_constraints_statement,
        $.lock_table_statement
      ),

    conditional_error_directive: ($) => seq($._cc_error, field('message', $._plsql_expression), $._cc_end),

    _decl_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        repeat($._plsql_declaration),
        repeat(seq($._cc_elsif_head, repeat($._plsql_declaration))),
        optional(seq($._cc_else, repeat($._plsql_declaration))),
        $._cc_end
      ),

    _stmt_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        repeat($._plsql_inner_statement),
        repeat(seq($._cc_elsif_head, repeat($._plsql_inner_statement))),
        optional(seq($._cc_else, repeat($._plsql_inner_statement))),
        $._cc_end
      ),

    _expr_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        $._plsql_expression,
        repeat(seq($._cc_elsif_head, $._plsql_expression)),
        optional(seq($._cc_else, $._plsql_expression)),
        $._cc_end
      ),

    _type_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        $._any_type_name,
        repeat(seq($._cc_elsif_head, $._any_type_name)),
        optional(seq($._cc_else, $._any_type_name)),
        $._cc_end
      ),

    _param_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        commaSep($.plsql_parameter),
        repeat(seq($._cc_elsif_head, commaSep($.plsql_parameter))),
        optional(seq($._cc_else, commaSep($.plsql_parameter))),
        $._cc_end
      ),

    _param_tail_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        repeat(seq(',', $.plsql_parameter)),
        repeat(seq($._cc_elsif_head, repeat(seq(',', $.plsql_parameter)))),
        optional(seq($._cc_else, repeat(seq(',', $.plsql_parameter)))),
        $._cc_end
      ),

    _type_elem_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        commaSep($._type_element),
        repeat(seq($._cc_elsif_head, commaSep($._type_element))),
        optional(seq($._cc_else, commaSep($._type_element))),
        $._cc_end
      ),

    _type_elem_tail_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        repeat(seq(',', $._type_element)),
        repeat(seq($._cc_elsif_head, repeat(seq(',', $._type_element)))),
        optional(seq($._cc_else, repeat(seq(',', $._type_element)))),
        $._cc_end
      ),

    _type_body_cc_directive: ($) =>
      seq(
        $._cc_if_head,
        repeat($.type_body_member),
        repeat(seq($._cc_elsif_head, repeat($.type_body_member))),
        optional(seq($._cc_else, repeat($.type_body_member))),
        $._cc_end
      ),

    _cc_if_head: ($) => seq($._cc_if, field('condition', $._plsql_expression), $._cc_then),
    _cc_elsif_head: ($) => seq($._cc_elsif, field('condition', $._plsql_expression), $._cc_then),

    _cc_if: () => token(seq('$', keywordPattern('IF'))),
    _cc_then: () => token(seq('$', keywordPattern('THEN'))),
    _cc_elsif: () => token(seq('$', keywordPattern('ELSIF'))),
    _cc_else: () => token(seq('$', keywordPattern('ELSE'))),
    _cc_end: () => token(seq('$', keywordPattern('END'))),
    _cc_error: () => token(seq('$', keywordPattern('ERROR'))),

    inquiry_directive: () => new RegExp(String.raw`\$\$[${IDENTIFIER_START}][${IDENTIFIER_PART}]*`, 'u'),

    assignment_statement: ($) =>
      seq(
        field(
          'target',
          choice($._plsql_stmt_target, $._plsql_bare_stmt_id, alias(keyword('RETURN'), $.identifier), $.bind_variable)
        ),
        ':=',
        field('value', $._plsql_expression),
        ';'
      ),

    procedure_call_statement: ($) => seq(field('callee', $._plsql_stmt_target), ';'),

    _plsql_stmt_target: ($) => choice($._non_sql_stmt_target, $._plsql_sql_id),

    _non_sql_stmt_target: ($) =>
      choice(
        $._plsql_expr_identifier,
        $._plsql_stmt_head_id,
        alias($._plsql_target_member, $.member_expression),
        alias($._plsql_target_dblink, $.dblink_expression),
        alias($._plsql_target_call, $.function_call)
      ),

    _plsql_stmt_head_id: ($) => choice(...PLSQL_STMT_HEAD_KEYWORDS.map((word) => alias(keyword(word), $.identifier))),

    _plsql_bare_stmt_id: ($) => choice(...PLSQL_BARE_STMT_KEYWORDS.map((word) => alias(keyword(word), $.identifier))),

    _plsql_target_member: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(
          field(
            'object',
            choice(
              $._plsql_stmt_target,
              $._plsql_bare_stmt_id,
              alias(keyword('RETURN'), $.identifier),
              $.bind_variable,
              alias($._plsql_treat_expression, $.treat_expression),
              seq('(', $._plsql_expression, keyword('AS'), $.object_name, ')')
            )
          ),
          '.',
          field('member', $._plsql_name)
        )
      ),

    _plsql_target_dblink: ($) =>
      prec.left(
        PREC.POSTFIX,
        seq(field('object', choice($._plsql_stmt_target, $._plsql_bare_stmt_id)), '@', field('dblink', $.dblink_name))
      ),

    _plsql_target_call: ($) =>
      seq(
        field('name', choice($._plsql_stmt_target, $._plsql_bare_stmt_id)),
        '(',
        commaSep(alias($._plsql_function_argument, $.function_argument)),
        ')'
      ),

    if_statement: ($) =>
      seq(
        keyword('IF'),
        field('condition', $._plsql_expression),
        keyword('THEN'),
        repeat1($._plsql_inner_statement),
        repeat($.elsif_clause),
        optional(seq(keyword('ELSE'), repeat1($._plsql_inner_statement))),
        keywords('END IF'),
        ';'
      ),

    elsif_clause: ($) =>
      seq(
        keyword('ELSIF'),
        field('condition', $._plsql_expression),
        keyword('THEN'),
        repeat1($._plsql_inner_statement)
      ),

    plsql_case_statement: ($) =>
      seq(
        keyword('CASE'),
        choice(
          seq(
            field('operand', $._plsql_expression),
            repeat1(alias($._plsql_stmt_simple_when_clause, $.plsql_when_clause))
          ),
          repeat1($.plsql_when_clause)
        ),
        optional(seq(keyword('ELSE'), repeat1($._plsql_inner_statement))),
        keywords('END CASE'),
        optional($._plsql_name),
        ';'
      ),

    plsql_when_clause: ($) =>
      seq(keyword('WHEN'), field('condition', $._plsql_expression), keyword('THEN'), repeat1($._plsql_inner_statement)),

    _plsql_stmt_simple_when_clause: ($) =>
      seq(
        keyword('WHEN'),
        commaSep1(choice($._plsql_expression, $._plsql_dangling_predicate)),
        keyword('THEN'),
        repeat1($._plsql_inner_statement)
      ),

    loop_statement: ($) =>
      seq(keyword('LOOP'), repeat1($._plsql_inner_statement), keywords('END LOOP'), optional($._plsql_name), ';'),

    while_statement: ($) =>
      seq(
        keyword('WHILE'),
        field('condition', $._plsql_expression),
        keyword('LOOP'),
        repeat1($._plsql_inner_statement),
        keywords('END LOOP'),
        optional($._plsql_name),
        ';'
      ),

    for_statement: ($) =>
      seq(
        keyword('FOR'),
        $._for_iterand_decl,
        optional(seq(',', $._for_iterand_decl)),
        keyword('IN'),
        commaSep1($._qual_iteration_ctl),
        keyword('LOOP'),
        repeat1($._plsql_inner_statement),
        keywords('END LOOP'),
        optional($._plsql_name),
        ';'
      ),

    _for_iterand_decl: ($) =>
      seq(
        field('iterator', $._plsql_name),
        optional(choice(keyword('MUTABLE'), keyword('IMMUTABLE'))),
        optional($._any_type_name)
      ),

    _qual_iteration_ctl: ($) =>
      prec.right(
        seq(
          optional(keyword('REVERSE')),
          $._iteration_control,
          repeat(choice(seq(keyword('WHILE'), $._plsql_expression), seq(keyword('WHEN'), $._plsql_expression)))
        )
      ),

    _iteration_control: ($) =>
      choice(
        seq($._plsql_expression, '..', $._plsql_expression, optional(seq(keyword('BY'), $._plsql_expression))),
        seq(optional(keyword('REPEAT')), $._plsql_expression),
        seq('(', alias($._for_cursor_for_update_query, $.select_statement), ')'),
        seq('(', keywords('EXECUTE IMMEDIATE'), $._plsql_expression, optional($._using_clause), ')'),
        seq(
          choice(keywords('INDICES OF'), keywords('VALUES OF'), keywords('PAIRS OF')),
          $._plsql_expression,
          optional(seq(keyword('BETWEEN'), $._plsql_expression, keyword('AND'), $._plsql_expression))
        )
      ),

    _for_cursor_for_update_query: ($) =>
      seq(optional($.with_clause), $._query_expression, optional($.order_by_clause), $.for_update_clause),

    forall_statement: ($) =>
      seq(
        keyword('FORALL'),
        field('iterator', $._plsql_name),
        keyword('IN'),
        $._forall_bounds_clause,
        optional(keywords('SAVE EXCEPTIONS')),
        choice(
          seq(
            choice(
              alias($._plsql_insert_statement, $.insert_statement),
              $.update_statement,
              $.delete_statement,
              $.merge_statement
            ),
            ';'
          ),
          $.execute_immediate_statement
        )
      ),

    _forall_bounds_clause: ($) =>
      choice(
        seq($._plsql_scalar_expression, '..', $._plsql_scalar_expression),
        seq(
          keywords('INDICES OF'),
          $._plsql_primary_expression,
          optional(seq(keyword('BETWEEN'), $._plsql_scalar_expression, keyword('AND'), $._plsql_scalar_expression))
        ),
        seq(keywords('VALUES OF'), $._plsql_primary_expression)
      ),

    exit_statement: ($) =>
      seq(keyword('EXIT'), optional($._plsql_name), optional(seq(keyword('WHEN'), $._plsql_expression)), ';'),

    continue_statement: ($) =>
      seq(keyword('CONTINUE'), optional($._plsql_name), optional(seq(keyword('WHEN'), $._plsql_expression)), ';'),

    goto_statement: ($) => seq(keyword('GOTO'), field('label', $._plsql_name), ';'),

    return_statement: ($) => seq(keyword('RETURN'), optional($._plsql_expression), ';'),

    raise_statement: ($) => seq(keyword('RAISE'), optional($._plsql_remote_qualified_name), ';'),

    null_statement: () => seq(keyword('NULL'), ';'),

    execute_immediate_statement: ($) =>
      seq(
        keywords('EXECUTE IMMEDIATE'),
        field('sql', $._plsql_expression),
        choice(
          seq($.into_clause, optional($._using_clause)),
          seq(optional($._using_clause), optional($.dynamic_returning_clause))
        ),
        ';'
      ),

    _using_clause: ($) =>
      seq(
        keyword('USING'),
        commaSep1(seq(optional(choice(keywords('IN OUT'), keyword('IN'), keyword('OUT'))), $._plsql_expression))
      ),

    dynamic_returning_clause: ($) => seq(choice(keyword('RETURNING'), keyword('RETURN')), $.into_clause),

    open_statement: ($) =>
      seq(
        keyword('OPEN'),
        choice(
          seq(field('cursor', $._plsql_qualified_name), choice(optional($._open_cursor_args), $._open_for_tail)),
          seq(field('cursor', alias($._plsql_qualified_dblink, $.dblink_expression)), optional($._open_cursor_args)),
          seq(field('cursor', $.bind_variable), $._open_for_tail)
        ),
        ';'
      ),

    fetch_statement: ($) =>
      seq(
        keyword('FETCH'),
        field('cursor', $._plsql_cursor_ref),
        choice(
          alias($._scalar_into_clause, $.into_clause),
          seq(alias($._bulk_into_clause, $.into_clause), optional(seq(keyword('LIMIT'), $._plsql_expression)))
        ),
        ';'
      ),

    close_statement: ($) => seq(keyword('CLOSE'), field('cursor', $._plsql_cursor_ref), ';'),

    _open_cursor_args: ($) => seq('(', optional($._plsql_func_args), ')'),

    _open_for_tail: ($) =>
      seq(
        keyword('FOR'),
        choice(
          $.select_statement,
          seq($._plsql_expression, optional(seq(keyword('USING'), commaSep1($._plsql_expression))))
        )
      ),

    _scalar_into_clause: ($) => seq(keyword('INTO'), commaSep1($._returning_into_target)),

    _bulk_into_clause: ($) => seq(keywords('BULK COLLECT'), keyword('INTO'), commaSep1($._returning_into_target)),

    _plsql_cursor_ref: ($) => choice($._plsql_remote_qualified_name, $.bind_variable),

    _plsql_remote_qualified_name: ($) =>
      choice($._plsql_qualified_name, alias($._plsql_qualified_dblink, $.dblink_expression)),

    _plsql_qualified_dblink: ($) => seq(field('object', $._plsql_qualified_name), '@', field('dblink', $.dblink_name)),

    _plsql_qualified_name: ($) =>
      choice($._plsql_expr_identifier, alias($._plsql_qualified_member, $.member_expression)),

    _plsql_qualified_member: ($) =>
      prec.left(PREC.POSTFIX, seq(field('object', $._plsql_qualified_name), '.', field('member', $._plsql_name))),

    pipe_row_statement: ($) => seq(keywords('PIPE ROW'), '(', $._plsql_expression, ')', ';'),

    alter_plsql_unit_statement: ($) =>
      seq(
        keyword('ALTER'),
        $._alter_plsql_unit_kind,
        optionalIfExists($),
        field('name', $.object_name),
        choice(
          seq(
            keyword('COMPILE'),
            repeat(
              choice(
                keyword('DEBUG'),
                keyword('PACKAGE'),
                keyword('SPECIFICATION'),
                keyword('BODY'),
                keywords('REUSE SETTINGS'),
                seq($._identifier, '=', choice($._identifier, $.string_literal, $.numeric_literal))
              )
            )
          ),
          keyword('ENABLE'),
          keyword('DISABLE'),
          seq(keywords('RENAME TO'), $._name),
          $._editionable,
          seq(
            choice(
              seq(
                choice(keyword('ADD'), keyword('MODIFY')),
                keyword('ATTRIBUTE'),
                choice(seq('(', commaSep1(seq($._name, $._any_type_name)), ')'), seq($._name, $._any_type_name))
              ),
              seq(keyword('DROP'), keyword('ATTRIBUTE'), choice(seq('(', commaSep1($._name), ')'), $._name)),
              seq(keyword('MODIFY'), keyword('LIMIT'), $.numeric_literal),
              seq(keyword('MODIFY'), keywords('ELEMENT TYPE'), $._any_type_name),
              seq(choice(keyword('ADD'), keyword('DROP')), $._type_element),
              seq(optional(keyword('NOT')), choice(keyword('FINAL'), keyword('INSTANTIABLE')))
            ),
            optional($.dependent_handling_clause)
          )
        )
      ),

    dependent_handling_clause: () =>
      prec.right(
        choice(
          keyword('INVALIDATE'),
          seq(
            keyword('CASCADE'),
            optional(
              choice(
                seq(optional(keyword('NOT')), keywords('INCLUDING TABLE DATA')),
                keywords('CONVERT TO SUBSTITUTABLE')
              )
            ),
            optional(keyword('FORCE'))
          )
        )
      ),

    _alter_plsql_unit_kind: () =>
      choice(
        keyword('PROCEDURE'),
        keyword('FUNCTION'),
        keyword('PACKAGE'),
        keyword('TRIGGER'),
        keyword('TYPE'),
        keyword('LIBRARY')
      ),

    alter_database_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(keyword('PLUGGABLE')),
        keyword('DATABASE'),
        optional(
          choice(seq(keyword('ALL'), optional(seq(keyword('EXCEPT'), commaSep1($._name)))), field('name', $._name))
        ),
        repeat1($._alter_database_clause)
      ),

    _alter_database_clause: ($) =>
      prec.right(
        choice(
          seq(
            keyword('OPEN'),
            repeat(
              choice(
                keywords('READ WRITE'),
                keywords('READ ONLY'),
                keyword('RESETLOGS'),
                keyword('NORESETLOGS'),
                keyword('UPGRADE'),
                keyword('DOWNGRADE'),
                keyword('RESTRICTED'),
                keyword('FORCE'),
                seq(keyword('INSTANCES'), '=', choice(keyword('ALL'), $.numeric_literal))
              )
            )
          ),
          seq(keyword('MOUNT'), optional(choice(keywords('STANDBY DATABASE'), keywords('CLONE DATABASE')))),
          seq(
            keyword('CLOSE'),
            repeat(
              choice(
                keyword('NORMAL'),
                keyword('IMMEDIATE'),
                keyword('ABORT'),
                seq(keyword('INSTANCES'), '=', choice(keyword('ALL'), $.numeric_literal))
              )
            )
          ),
          seq(choice(keyword('SAVE'), keyword('DISCARD')), keyword('STATE')),
          keyword('ARCHIVELOG'),
          keyword('NOARCHIVELOG'),
          seq(optional(keyword('NO')), keywords('FORCE LOGGING')),
          seq(keyword('FLASHBACK'), choice(keyword('ON'), keyword('OFF'))),
          seq(choice(keyword('BEGIN'), keyword('END')), keyword('BACKUP')),
          seq(
            keyword('ADD'),
            choice(
              alias($._db_supplemental_log_clause, $.supplemental_log_clause),
              seq(
                optional(keyword('STANDBY')),
                keyword('LOGFILE'),
                optional(seq(keyword('THREAD'), $.numeric_literal)),
                optional(seq(keyword('GROUP'), $.numeric_literal)),
                choice($.string_literal, seq('(', commaSep1($.string_literal), ')')),
                optional(seq(keyword('SIZE'), $.size_spec)),
                optional(keyword('REUSE'))
              )
            )
          ),
          seq(
            keyword('DROP'),
            choice(
              alias($._db_supplemental_log_clause, $.supplemental_log_clause),
              seq(
                optional(keyword('STANDBY')),
                keyword('LOGFILE'),
                choice(
                  seq(keyword('GROUP'), $.numeric_literal),
                  $.string_literal,
                  seq('(', commaSep1($.string_literal), ')')
                )
              )
            )
          ),
          seq(keywords('RENAME FILE'), commaSep1($.string_literal), keyword('TO'), commaSep1($.string_literal)),
          seq(keywords('RENAME GLOBAL_NAME TO'), $.dblink_name),
          seq(keywords('SET TIME_ZONE'), '=', $.string_literal),
          seq(optional(keyword('NATIONAL')), keywords('CHARACTER SET'), $._name),
          seq(
            keyword('DEFAULT'),
            optional(choice(keyword('LOCAL'), keyword('TEMPORARY'))),
            keyword('TABLESPACE'),
            $._name
          ),
          seq(
            choice(keyword('DATAFILE'), keyword('TEMPFILE')),
            commaSep1(choice($.string_literal, $.numeric_literal)),
            choice(
              seq(keyword('RESIZE'), $.size_spec),
              $._autoextend_clause,
              keyword('ONLINE'),
              seq(keyword('OFFLINE'), optional(choice(keyword('DROP'), keyword('FOR'), keyword('NORMAL'))))
            )
          )
        )
      ),

    _db_supplemental_log_clause: () =>
      prec.right(
        seq(
          keywords('SUPPLEMENTAL LOG DATA'),
          optional(
            choice(
              seq(
                '(',
                commaSep1(
                  choice(
                    keyword('ALL'),
                    keywords('PRIMARY KEY'),
                    seq(keyword('UNIQUE'), optional(keyword('INDEX'))),
                    keywords('FOREIGN KEY')
                  )
                ),
                ')',
                keyword('COLUMNS')
              ),
              keywords('FOR PROCEDURAL REPLICATION'),
              keywords('SUBSET DATABASE REPLICATION')
            )
          )
        )
      ),

    drop_statement: ($) =>
      seq(
        keyword('DROP'),
        choice(
          seq(
            keyword('TABLE'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(keywords('CASCADE CONSTRAINTS')),
            optional(keyword('PURGE'))
          ),
          seq(
            optional(seq(keyword('JSON'), optional(keyword('RELATIONAL')), keyword('DUALITY'))),
            keyword('VIEW'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(keywords('CASCADE CONSTRAINTS'))
          ),
          seq(keywords('MATERIALIZED VIEW LOG'), optionalIfExists($), keyword('ON'), field('name', $.object_name)),
          seq(
            keywords('MATERIALIZED VIEW'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(seq(choice(keyword('PRESERVE'), keyword('PURGE')), keyword('TABLE')))
          ),
          seq(
            keyword('CLUSTER'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(seq(keywords('INCLUDING TABLES'), optional(keywords('CASCADE CONSTRAINTS'))))
          ),
          seq(
            keyword('INDEX'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(keyword('ONLINE')),
            optional(keyword('FORCE')),
            optional($._index_invalidation_clause)
          ),
          seq(
            choice(
              keyword('SEQUENCE'),
              keyword('DIMENSION'),
              keyword('LIBRARY'),
              keywords('PROPERTY GRAPH'),
              keywords('ANALYTIC VIEW'),
              keywords('ATTRIBUTE DIMENSION'),
              keyword('HIERARCHY'),
              keywords('INMEMORY JOIN GROUP'),
              keywords('MLE MODULE'),
              keywords('MLE ENV'),
              keywords('SQL TRANSLATION PROFILE')
            ),
            optionalIfExists($),
            field('name', $.object_name)
          ),
          seq(
            choice(keyword('OPERATOR'), keyword('INDEXTYPE')),
            optionalIfExists($),
            field('name', $.object_name),
            optional(keyword('FORCE'))
          ),
          seq(
            keyword('JAVA'),
            choice(keyword('SOURCE'), keyword('RESOURCE'), keyword('CLASS')),
            optionalIfExists($),
            field('name', $.object_name)
          ),
          seq(
            keywords('PLUGGABLE DATABASE'),
            optionalIfExists($),
            field('name', $._name),
            optional(seq(choice(keyword('INCLUDING'), keyword('KEEP')), keyword('DATAFILES')))
          ),
          seq(keyword('DATABASE'), optional(keywords('INCLUDING BACKUPS')), optional(keyword('NOPROMPT'))),
          seq(optional(choice(keyword('PUBLIC'), keyword('PRIVATE'))), keyword('OUTLINE'), field('name', $._name)),
          seq(
            optional(keyword('PUBLIC')),
            choice(
              seq(keyword('SYNONYM'), optionalIfExists($), field('name', $.object_name), optional(keyword('FORCE'))),
              seq(keywords('DATABASE LINK'), optionalIfExists($), field('name', $.dblink_name))
            )
          ),
          seq(
            choice(keyword('DIRECTORY'), keywords('AUDIT POLICY'), keyword('ROLE'), keywords('LOCKDOWN PROFILE')),
            optionalIfExists($),
            field('name', $._name)
          ),
          seq(keyword('EDITION'), optionalIfExists($), field('name', $._name), optional(keyword('CASCADE'))),
          seq(
            keyword('DISKGROUP'),
            optionalIfExists($),
            field('name', $._name),
            optional(seq(optional(keyword('FORCE')), keywords('INCLUDING CONTENTS')))
          ),
          seq(
            keywords('PMEM FILESTORE'),
            optionalIfExists($),
            field('name', $._name),
            optional(keywords('INCLUDING CONTENTS'))
          ),
          seq(
            choice(
              keyword('CONTEXT'),
              keywords('RESTORE POINT'),
              keywords('ROLLBACK SEGMENT'),
              keywords('FLASHBACK ARCHIVE')
            ),
            field('name', $._name)
          ),
          seq(
            optional(keyword('USECASE')),
            keyword('DOMAIN'),
            optionalIfExists($),
            field('name', $.object_name),
            optional(choice(keyword('FORCE'), keyword('PRESERVE')))
          ),
          seq(
            choice(keyword('USER'), keyword('PROFILE')),
            optionalIfExists($),
            field('name', $._name),
            optional(keyword('CASCADE'))
          ),
          seq(
            keyword('TABLESPACE'),
            optionalIfExists($),
            field('name', $._name),
            optional(
              seq(
                keywords('INCLUDING CONTENTS'),
                optional(seq(choice(keyword('AND'), keyword('KEEP')), keyword('DATAFILES'))),
                optional(keywords('CASCADE CONSTRAINTS'))
              )
            )
          ),
          seq(
            $._drop_plsql_unit_kind,
            optionalIfExists($),
            field('name', $.object_name),
            optional(choice(keyword('FORCE'), keyword('VALIDATE')))
          )
        )
      ),

    create_java_statement: ($) =>
      seq(
        $._create_java_head,
        keyword('SOURCE'),
        keyword('NAMED'),
        field('name', $.object_name),
        repeat($._java_header_option),
        keyword('AS'),
        choice(alias($._java_source_body, $.java_source), $._illegal)
      ),

    _create_java_using_statement: ($) =>
      seq(
        $._create_java_head,
        choice(
          seq(keyword('SOURCE'), keyword('NAMED'), field('name', $.object_name)),
          seq(
            choice(keyword('RESOURCE'), keyword('CLASS')),
            optional(seq(keyword('NAMED'), field('name', $.object_name)))
          )
        ),
        repeat($._java_header_option),
        $._java_using_clause
      ),

    _create_java_head: ($) =>
      seq(
        keyword('CREATE'),
        optional($._or_replace),
        optional(seq(keyword('AND'), choice(keyword('RESOLVE'), keyword('COMPILE')))),
        optional(keyword('NOFORCE')),
        keyword('JAVA')
      ),

    _java_header_option: ($) =>
      choice(
        seq(keyword('AUTHID'), choice(keyword('CURRENT_USER'), keyword('DEFINER'))),
        seq(keyword('SCHEMA'), $._name),
        seq(keyword('RESOLVER'), $._access_parameters_parens)
      ),

    _java_using_clause: ($) =>
      seq(
        keyword('USING'),
        choice(
          seq(keyword('BFILE'), '(', $._name, ',', $.string_literal, ')'),
          seq(
            choice(keyword('CLOB'), keyword('BLOB'), keyword('BFILE')),
            alias($._subquery_statement, $.select_statement)
          ),
          $.string_literal
        )
      ),

    alter_java_statement: ($) =>
      seq(
        keyword('ALTER'),
        keyword('JAVA'),
        choice(keyword('SOURCE'), keyword('CLASS')),
        field('name', $.object_name),
        repeat($._java_header_option),
        optional(choice(keyword('RESOLVE'), keyword('COMPILE')))
      ),

    create_operator_statement: ($) =>
      seq(
        createReplaceableHead($, [], keyword('OPERATOR')),
        field('name', $.object_name),
        keyword('BINDING'),
        commaSep1($._operator_binding_clause)
      ),

    _operator_binding_clause: ($) =>
      seq(
        '(',
        commaSep($._any_type_name),
        ')',
        keyword('RETURN'),
        $._any_type_name,
        repeat(
          choice(
            seq(keywords('ANCILLARY TO'), commaSep1(seq($.object_name, '(', commaSep($._any_type_name), ')'))),
            keywords('WITH INDEX CONTEXT, SCAN CONTEXT'),
            seq(keywords('WITH INDEX CONTEXT'), optional(seq(',', keywords('SCAN CONTEXT'), $.object_name))),
            keywords('COMPUTE ANCILLARY DATA'),
            keywords('WITH COLUMN CONTEXT')
          )
        ),
        keyword('USING'),
        $.object_name
      ),

    alter_operator_statement: ($) =>
      seq(
        keywords('ALTER OPERATOR'),
        field('name', $.object_name),
        choice(
          keyword('COMPILE'),
          seq(keyword('ADD'), keyword('BINDING'), $._operator_binding_clause),
          seq(keyword('DROP'), keyword('BINDING'), '(', commaSep($._any_type_name), ')', optional(keyword('FORCE')))
        )
      ),

    create_indextype_statement: ($) =>
      seq(
        createReplaceableHead($, [], keyword('INDEXTYPE')),
        field('name', $.object_name),
        keyword('FOR'),
        commaSep1(seq(optional(keyword('PRIMARY')), $.object_name, '(', commaSep($._any_type_name), ')')),
        keyword('USING'),
        $.object_name,
        optional($._open_ddl_clause_tail)
      ),

    alter_indextype_statement: ($) =>
      seq(keywords('ALTER INDEXTYPE'), field('name', $.object_name), $._open_ddl_clause_tail),

    create_pluggable_database_statement: ($) =>
      seq(
        keywords('CREATE PLUGGABLE DATABASE'),
        optionalIfNotExists($),
        field('name', $._name),
        $._open_ddl_clause_tail
      ),

    create_analytic_view_statement: ($) =>
      seq(
        createReplaceableHead(
          $,
          [optional(choice(keyword('FORCE'), keywords('NO FORCE'), keyword('NOFORCE')))],
          keywords('ANALYTIC VIEW')
        ),
        field('name', $.object_name),
        $._open_ddl_clause_tail
      ),

    alter_analytic_view_statement: ($) =>
      seq(keywords('ALTER ANALYTIC VIEW'), optionalIfExists($), field('name', $.object_name), $._open_ddl_clause_tail),

    create_attribute_dimension_statement: ($) =>
      seq(
        createReplaceableHead(
          $,
          [optional(choice(keyword('FORCE'), keywords('NO FORCE'), keyword('NOFORCE')))],
          keywords('ATTRIBUTE DIMENSION')
        ),
        field('name', $.object_name),
        $._open_ddl_clause_tail
      ),

    alter_attribute_dimension_statement: ($) =>
      seq(
        keywords('ALTER ATTRIBUTE DIMENSION'),
        optionalIfExists($),
        field('name', $.object_name),
        $._open_ddl_clause_tail
      ),

    create_hierarchy_statement: ($) =>
      seq(
        createReplaceableHead(
          $,
          [optional(choice(keyword('FORCE'), keywords('NO FORCE'), keyword('NOFORCE')))],
          keyword('HIERARCHY')
        ),
        field('name', $.object_name),
        $._open_ddl_clause_tail
      ),

    alter_hierarchy_statement: ($) =>
      seq(keywords('ALTER HIERARCHY'), optionalIfExists($), field('name', $.object_name), $._open_ddl_clause_tail),

    create_inmemory_join_group_statement: ($) =>
      seq(
        keywords('CREATE INMEMORY JOIN GROUP'),
        optionalIfNotExists($),
        field('name', $.object_name),
        '(',
        commaSep1(seq($.object_name, $.column_list)),
        ')'
      ),

    alter_inmemory_join_group_statement: ($) =>
      seq(
        keywords('ALTER INMEMORY JOIN GROUP'),
        field('name', $.object_name),
        choice(keyword('ADD'), keyword('REMOVE')),
        '(',
        $.object_name,
        $.column_list,
        ')'
      ),

    create_mle_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($._or_replace),
        keyword('MLE'),
        choice(
          seq(
            keyword('MODULE'),
            optionalIfNotExists($),
            field('name', $.object_name),
            keyword('LANGUAGE'),
            $._name,
            optional(seq(keyword('VERSION'), $.string_literal)),
            choice($._mle_using_clause, seq(keyword('AS'), choice(alias($._mle_source_body, $.mle_source), $._illegal)))
          ),
          seq(keyword('ENV'), optionalIfNotExists($), field('name', $.object_name), optional($._open_ddl_clause_tail))
        )
      ),

    _mle_using_clause: ($) =>
      seq(
        keyword('USING'),
        choice(
          seq(keyword('BFILE'), '(', $._name, ',', $.string_literal, ')'),
          seq(
            choice(keyword('CLOB'), keyword('BLOB'), keyword('BFILE')),
            alias($._subquery_statement, $.select_statement)
          )
        )
      ),

    alter_mle_statement: ($) =>
      seq(
        keywords('ALTER MLE'),
        choice(
          seq(
            keyword('MODULE'),
            optionalIfExists($),
            field('name', $.object_name),
            keywords('SET METADATA USING CLOB'),
            alias($._subquery_statement, $.select_statement)
          ),
          seq(keyword('ENV'), optionalIfExists($), field('name', $.object_name), $._open_ddl_clause_tail)
        )
      ),

    create_edition_statement: ($) =>
      seq(
        keywords('CREATE EDITION'),
        optionalIfNotExists($),
        field('name', $._name),
        optional(seq(keywords('AS CHILD OF'), $._name))
      ),

    create_outline_statement: ($) =>
      seq(
        $._create_outline_head,
        optional(field('name', $._name)),
        repeat(
          choice(
            seq(keyword('FROM'), optional(choice(keyword('PUBLIC'), keyword('PRIVATE'))), $._name),
            seq(keywords('FOR CATEGORY'), $._name)
          )
        ),
        keyword('ON'),
        choice($.select_statement, $.insert_statement, $.update_statement, $.delete_statement, $.merge_statement)
      ),

    _create_outline_head: ($) =>
      seq(
        keyword('CREATE'),
        optional($._or_replace),
        optional(choice(keyword('PUBLIC'), keyword('PRIVATE'))),
        keyword('OUTLINE')
      ),

    alter_outline_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional(choice(keyword('PUBLIC'), keyword('PRIVATE'))),
        keyword('OUTLINE'),
        field('name', $._name),
        repeat1(
          choice(
            keyword('REBUILD'),
            seq(keywords('RENAME TO'), $._name),
            seq(keywords('CHANGE CATEGORY TO'), $._name),
            keyword('ENABLE'),
            keyword('DISABLE')
          )
        )
      ),

    create_lockdown_profile_statement: ($) =>
      seq(
        keywords('CREATE LOCKDOWN PROFILE'),
        optionalIfNotExists($),
        field('name', $._name),
        optional($._open_ddl_clause_tail)
      ),

    alter_lockdown_profile_statement: ($) =>
      seq(keywords('ALTER LOCKDOWN PROFILE'), optionalIfExists($), field('name', $._name), $._open_ddl_clause_tail),

    create_diskgroup_statement: ($) =>
      seq(keywords('CREATE DISKGROUP'), optionalIfNotExists($), field('name', $._name), $._open_ddl_clause_tail),

    alter_diskgroup_statement: ($) =>
      seq(keywords('ALTER DISKGROUP'), choice(keyword('ALL'), field('name', $._name)), $._open_ddl_clause_tail),

    create_admin_storage_statement: ($) =>
      seq(
        keyword('CREATE'),
        choice(
          seq(optional(keyword('REUSE')), keyword('CONTROLFILE'), $._open_ddl_clause_tail),
          seq(
            choice(keyword('PFILE'), keyword('SPFILE')),
            optional(seq('=', $.string_literal)),
            keyword('FROM'),
            choice(
              seq(choice(keyword('SPFILE'), keyword('PFILE')), optional(seq('=', $.string_literal))),
              keyword('MEMORY')
            )
          ),
          seq(keywords('PMEM FILESTORE'), field('name', $._name), $._open_ddl_clause_tail),
          seq(optional($._or_replace), keywords('SQL TRANSLATION PROFILE'), field('name', $.object_name))
        )
      ),

    alter_property_graph_statement: ($) =>
      seq(keywords('ALTER PROPERTY GRAPH'), optionalIfExists($), field('name', $.object_name), $._open_ddl_clause_tail),

    _open_ddl_clause_tail: ($) => repeat1($._open_ddl_clause_item),

    _open_ddl_clause_item: ($) =>
      choice(
        $._access_parameters_parens,
        $.identifier,
        ...SQL_RESERVED.map((word) => alias(keyword(word), $.identifier)),
        $.quoted_identifier,
        $.string_literal,
        $.numeric_literal,
        $.size_literal,
        $.bind_variable,
        ',',
        ':',
        '=',
        '!=',
        '<>',
        '<',
        '<=',
        '>',
        '>=',
        '.',
        '+',
        '-',
        '*',
        '/'
      ),

    _drop_plsql_unit_kind: () =>
      choice(
        keyword('PROCEDURE'),
        keyword('FUNCTION'),
        seq(keyword('PACKAGE'), optional(keyword('BODY'))),
        keyword('TRIGGER'),
        seq(keyword('TYPE'), optional(keyword('BODY')))
      ),

    truncate_statement: ($) =>
      seq(
        keyword('TRUNCATE'),
        choice(
          seq(
            keyword('TABLE'),
            field('name', $.object_name),
            optional(seq(choice(keyword('PRESERVE'), keyword('PURGE')), keywords('MATERIALIZED VIEW LOG'))),
            optional(seq(choice(seq(keyword('DROP'), optional(keyword('ALL'))), keyword('REUSE')), keyword('STORAGE'))),
            optional(keyword('CASCADE'))
          ),
          seq(
            keyword('CLUSTER'),
            field('name', $.object_name),
            optional(seq(choice(keyword('DROP'), keyword('REUSE')), keyword('STORAGE')))
          )
        )
      ),

    rename_statement: ($) =>
      seq(keyword('RENAME'), field('old_name', $._name), keyword('TO'), field('new_name', $._name)),

    comment_statement: ($) =>
      seq(
        keywords('COMMENT ON'),
        choice(
          seq(
            choice(
              keyword('TABLE'),
              keyword('COLUMN'),
              keywords('MATERIALIZED VIEW'),
              keyword('INDEXTYPE'),
              keyword('OPERATOR'),
              keyword('DOMAIN'),
              keywords('PROPERTY GRAPH'),
              keywords('MINING MODEL')
            ),
            field('target', $.object_name)
          ),
          seq(choice(keywords('AUDIT POLICY'), keyword('EDITION')), field('target', $._name))
        ),
        keyword('IS'),
        field('comment', $.string_literal)
      ),

    grant_statement: ($) =>
      seq(
        keyword('GRANT'),
        $._grant_privilege_target,
        keyword('TO'),
        commaSep1($._grantee),
        optional($._grant_options_tail)
      ),

    _grant_privilege_target: ($) =>
      choice(
        seq(commaSep1($._object_privilege), $._grant_object_clause),
        seq(commaSep1($._system_privilege_or_role), optional(seq(keywords('ON SCHEMA'), $._name)))
      ),

    _grant_options_tail: ($) =>
      repeat1(
        choice(
          seq(keywords('IDENTIFIED BY'), choice($._name, $.string_literal)),
          seq(
            keyword('WITH'),
            choice(keyword('ADMIN'), keyword('GRANT'), keyword('HIERARCHY'), keyword('DELEGATE')),
            keyword('OPTION')
          ),
          seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL')))
        )
      ),

    revoke_statement: ($) =>
      seq(
        keyword('REVOKE'),
        $._grant_privilege_target,
        keyword('FROM'),
        commaSep1($._grantee),
        optional($._revoke_options_tail)
      ),

    _revoke_options_tail: () =>
      choice(
        seq(
          choice(keywords('CASCADE CONSTRAINTS'), keyword('FORCE')),
          optional(seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL'))))
        ),
        seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL')))
      ),

    // Object privileges (`GRANT <priv>, ... ON <object>`) are modeled as complete phrases so an omitted comma such as
    // `GRANT SELECT UPDATE ON employees TO u` fails instead of merging two privileges into one item.
    _object_privilege: ($) =>
      choice(
        seq(keyword('ALL'), optional(keyword('PRIVILEGES')), optional($.column_list)),
        seq(choice(keyword('INSERT'), keyword('UPDATE'), keyword('REFERENCES')), optional($.column_list)),
        keyword('SELECT'),
        keyword('READ'),
        keyword('DELETE'),
        keyword('ALTER'),
        prec(1, keyword('INDEX')),
        keyword('EXECUTE'),
        keyword('DEBUG'),
        keyword('FLASHBACK'),
        keyword('WRITE'),
        keyword('USE'),
        keyword('UNDER'),
        keyword('DEQUEUE'),
        keyword('ENQUEUE'),
        keywords('ON COMMIT REFRESH'),
        keywords('QUERY REWRITE'),
        keywords('MERGE VIEW'),
        keywords('INHERIT PRIVILEGES'),
        keywords('INHERIT REMOTE PRIVILEGES'),
        keywords('TRANSLATE SQL'),
        prec.dynamic(-1, seq(repeat1($._name), optional($.column_list)))
      ),

    _system_privilege_or_role: ($) =>
      choice(
        keywords('ALL PRIVILEGES'),
        keywords('SET CONTAINER'),
        keywords('BECOME USER'),
        keywords('ON COMMIT REFRESH'),
        seq(optional(keyword('GLOBAL')), keywords('QUERY REWRITE')),
        seq(keyword('FORCE'), optional(keyword('ANY')), keyword('TRANSACTION')),
        keywords('PURGE DBA_RECYCLEBIN'),
        seq(keywords('INHERIT ANY'), choice(keyword('PRIVILEGES'), keywords('REMOTE PRIVILEGES'))),
        keywords('TRANSLATE ANY SQL'),
        seq(keywords('ANALYZE ANY'), optional(keyword('DICTIONARY'))),
        seq(keyword('AUDIT'), choice(keyword('ANY'), keyword('SYSTEM'))),
        seq(keyword('EXEMPT'), choice(keyword('ACCESS'), keyword('IDENTITY'), keyword('REDACTION')), keyword('POLICY')),
        seq(
          keywords('GRANT ANY'),
          choice(
            keyword('PRIVILEGE'),
            keywords('OBJECT PRIVILEGE'),
            keyword('ROLE'),
            keywords('SCHEMA PRIVILEGE'),
            keywords('DATA ROLE')
          )
        ),
        seq(keyword('KEEP'), choice(keywords('DATE TIME'), keyword('SYSGUID'))),
        keywords('CHANGE NOTIFICATION'),
        seq(keyword('DEBUG'), choice(keywords('CONNECT SESSION'), keywords('CONNECT ANY'), keywords('ANY PROCEDURE'))),
        keywords('EM EXPRESS CONNECT'),
        keywords('ENABLE DIAGNOSTICS'),
        prec(1, keywords('EXECUTE ASSEMBLY')),
        keywords('EXECUTE DYNAMIC MLE'),
        keywords('FLASHBACK ARCHIVE ADMINISTER'),
        keywords('TEXT DATASTORE ACCESS'),
        keywords('TABLE RETENTION'),
        keywords('SET USE DATA GRANTS ONLY'),
        keywords('RESTRICTED SESSION'),
        keywords('UNLIMITED TABLESPACE'),
        seq(choice(keyword('EXPORT'), keyword('IMPORT')), keywords('FULL DATABASE')),
        token(
          choice(
            ...[
              'ADVISOR',
              'LOGMINING',
              'RESUMABLE',
              'SYSDBA',
              'SYSOPER',
              'SYSASM',
              'SYSBACKUP',
              'SYSDG',
              'SYSKM',
              'SYSRAC',
              'SYSPRELIM',
            ].map(keywordPattern)
          )
        ),
        keyword('CONNECT'),
        keyword('RESOURCE'),
        seq(keyword('ADMINISTER'), $._administer_privilege_target),
        $._exact_object_system_privilege,
        prec.dynamic(-1, repeat1($._name))
      ),

    _administer_privilege_target: () =>
      choice(
        seq(optional(keyword('ANY')), keywords('SQL TUNING SET')),
        keywords('ANY DATA GRANT'),
        keywords('DATABASE TRIGGER'),
        keywords('FINE GRAINED AUDIT POLICY'),
        keywords('KEY MANAGEMENT'),
        keywords('REDACTION POLICY'),
        keywords('RESOURCE MANAGER'),
        keywords('ROW LEVEL SECURITY POLICY'),
        keywords('SQL FIREWALL'),
        keywords('SQL MANAGEMENT OBJECT')
      ),

    _exact_object_system_privilege: ($) =>
      choice(
        seq(
          choice(keyword('CREATE'), keyword('ALTER'), keyword('DROP'), keyword('MANAGE')),
          optional(choice(keyword('ANY'), keyword('PUBLIC'))),
          $._sys_priv_target_phrase
        ),
        seq(
          choice(
            keyword('EXECUTE'),
            keyword('SELECT'),
            keyword('INSERT'),
            keyword('DELETE'),
            keyword('UPDATE'),
            keyword('READ'),
            keyword('WRITE'),
            keyword('COMMENT'),
            keyword('UNDER'),
            keyword('BACKUP'),
            keyword('FLASHBACK'),
            keyword('LOCK'),
            keyword('REDEFINE'),
            keyword('MERGE'),
            keyword('DEQUEUE'),
            keyword('ENQUEUE'),
            keyword('USE')
          ),
          keyword('ANY'),
          $._sys_priv_target_phrase
        )
      ),

    _sys_priv_target_phrase: () =>
      prec.right(
        choice(
          seq(keywords('ANALYTIC VIEW'), optional(keyword('CACHE'))),
          keywords('APPLICATION IDENTITY'),
          keywords('ATTRIBUTE DIMENSION'),
          seq(keyword('CUBE'), optional(choice(keyword('DIMENSION'), keywords('BUILD PROCESS')))),
          keywords('DATA GRANT'),
          keywords('DATA ROLE'),
          keywords('DATABASE LINK'),
          seq(keywords('END USER'), optional(keyword('CONTEXT'))),
          keywords('EVALUATION CONTEXT'),
          keywords('EXTERNAL JOB'),
          keywords('FILE GROUP'),
          seq(keyword('JOB'), optional(keyword('RESOURCE'))),
          keywords('LOCKDOWN PROFILE'),
          keywords('LOGICAL PARTITION TRACKING'),
          keywords('MATERIALIZED VIEW'),
          keywords('MEASURE FOLDER'),
          keywords('MINING MODEL'),
          keywords('NOTIFICATION DIRECTIVE'),
          keywords('PLUGGABLE DATABASE'),
          keywords('PROPERTY GRAPH'),
          keywords('RESOURCE COST'),
          keywords('ROLLBACK SEGMENT'),
          seq(keyword('RULE'), optional(keyword('SET'))),
          keywords('SQL PROFILE'),
          keywords('SQL TRANSLATION PROFILE'),
          keywords('VALIDATION DIRECTIVE'),
          ...[
            'ASSEMBLY',
            'ASSERTION',
            'CLASS',
            'CLUSTER',
            'CONTEXT',
            'CREDENTIAL',
            'DATABASE',
            'DICTIONARY',
            'DIMENSION',
            'DIRECTORY',
            'DOMAIN',
            'EDITION',
            'HIERARCHY',
            'INDEX',
            'INDEXTYPE',
            'LIBRARY',
            'MLE',
            'OPERATOR',
            'OUTLINE',
            'PROCEDURE',
            'PROFILE',
            'PROGRAM',
            'QUEUE',
            'ROLE',
            'SCHEDULER',
            'SEQUENCE',
            'SESSION',
            'SYNONYM',
            'SYSTEM',
            'TABLE',
            'TABLESPACE',
            'TRANSACTION',
            'TRIGGER',
            'TYPE',
            'USER',
            'VIEW',
          ].map(keyword)
        )
      ),

    _traditional_audit_object: () =>
      choice(
        seq(optional(keyword('EXTERNAL')), choice(keyword('TABLE'), keyword('JOB'))),
        seq(optional(choice(keyword('EDITIONING'), keyword('MATERIALIZED'), keyword('ANALYTIC'))), keyword('VIEW')),
        seq(optional(keyword('VECTOR')), keyword('INDEX')),
        keyword('INDEXTYPE'),
        keyword('SEQUENCE'),
        seq(optional(keyword('SCHEMA')), keyword('SYNONYM')),
        keywords('DATABASE LINK'),
        keyword('PROCEDURE'),
        keyword('CLUSTER'),
        keyword('TYPE'),
        keyword('TRIGGER'),
        keyword('OPERATOR'),
        keyword('DIMENSION'),
        keyword('LIBRARY'),
        keyword('DIRECTORY'),
        keyword('CONTEXT'),
        keyword('EDITION'),
        keyword('ASSEMBLY'),
        seq(optional(choice(keyword('LOCKDOWN'), keyword('SQL'), keywords('SQL TRANSLATION'))), keyword('PROFILE')),
        keyword('ROLE'),
        keyword('USER'),
        keyword('TABLESPACE'),
        keywords('ROLLBACK SEGMENT'),
        keyword('OUTLINE'),
        keyword('DICTIONARY'),
        keyword('TRANSACTION'),
        seq(optional(keyword('USECASE')), keyword('DOMAIN')),
        keywords('PROPERTY GRAPH'),
        keywords('MINING MODEL'),
        keywords('ATTRIBUTE DIMENSION'),
        keyword('HIERARCHY'),
        keywords('AUDIT POLICY'),
        keywords('PLUGGABLE DATABASE'),
        keywords('TRUE CACHE'),
        keywords('FILE GROUP'),
        keyword('QUEUE'),
        keywords('JOB RESOURCE'),
        keyword('CLASS'),
        keyword('PROGRAM'),
        keyword('CREDENTIAL'),
        seq(keyword('RULE'), optional(keyword('SET'))),
        keywords('EVALUATION CONTEXT'),
        seq(keyword('CUBE'), optional(choice(keyword('DIMENSION'), keywords('BUILD PROCESS')))),
        keywords('MEASURE FOLDER'),
        keyword('MLE'),
        keyword('SESSION')
      ),

    _grant_object_clause: ($) =>
      seq(
        keyword('ON'),
        optional(
          choice(
            keyword('DIRECTORY'),
            keyword('EDITION'),
            keyword('USER'),
            keywords('MINING MODEL'),
            keywords('PROPERTY GRAPH'),
            keywords('SQL TRANSLATION PROFILE'),
            seq(keyword('JAVA'), choice(keyword('SOURCE'), keyword('CLASS'), keyword('RESOURCE')))
          )
        ),
        $.object_name
      ),

    _grantee: ($) => choice(keyword('PUBLIC'), $._name),

    flashback_table_statement: ($) =>
      seq(
        keywords('FLASHBACK TABLE'),
        commaSep1($.object_name),
        keyword('TO'),
        choice(
          seq(
            optional(keyword('BEFORE')),
            choice(keyword('SCN'), keyword('TIMESTAMP'), keywords('RESTORE POINT')),
            $._expression,
            optional(seq(choice(keyword('ENABLE'), keyword('DISABLE')), keyword('TRIGGERS')))
          ),
          seq(keywords('BEFORE DROP'), optional(seq(keywords('RENAME TO'), $._name)))
        )
      ),

    flashback_database_statement: ($) =>
      seq(
        keyword('FLASHBACK'),
        optional(choice(keyword('STANDBY'), keyword('PLUGGABLE'))),
        keyword('DATABASE'),
        optional(field('name', $._name)),
        keyword('TO'),
        choice(
          keywords('BEFORE RESETLOGS'),
          seq(
            optional(keyword('BEFORE')),
            choice(keyword('SCN'), keyword('TIMESTAMP'), keywords('RESTORE POINT')),
            $._expression
          )
        )
      ),

    purge_statement: ($) =>
      seq(
        keyword('PURGE'),
        choice(
          seq(keyword('TABLE'), $.object_name),
          seq(keyword('INDEX'), $.object_name),
          keyword('RECYCLEBIN'),
          keyword('DBA_RECYCLEBIN'),
          seq(keyword('TABLESPACE'), $._name, optional(seq(keyword('USER'), $._name)))
        )
      ),

    lock_table_statement: ($) =>
      seq(
        keywords('LOCK TABLE'),
        commaSep1(seq($.object_name, optional($.partition_extension_clause))),
        keyword('IN'),
        choice(
          keywords('ROW SHARE'),
          keywords('ROW EXCLUSIVE'),
          keywords('SHARE UPDATE'),
          keywords('SHARE ROW EXCLUSIVE'),
          keyword('SHARE'),
          keyword('EXCLUSIVE')
        ),
        keyword('MODE'),
        optional(choice(keyword('NOWAIT'), seq(keyword('WAIT'), $.numeric_literal)))
      ),

    commit_statement: ($) =>
      prec.right(
        seq(
          keyword('COMMIT'),
          optional(keyword('WORK')),
          optional(
            choice(
              seq(keyword('COMMENT'), $.string_literal),
              prec.right(
                seq(
                  keyword('WRITE'),
                  optional(
                    choice(
                      seq($._commit_wait_policy, optional($._commit_batch_policy)),
                      seq($._commit_batch_policy, optional($._commit_wait_policy))
                    )
                  )
                )
              ),
              seq(keyword('FORCE'), $.string_literal, optional(seq(',', $.numeric_literal)))
            )
          )
        )
      ),

    _commit_wait_policy: () => choice(keyword('WAIT'), keyword('NOWAIT')),

    _commit_batch_policy: () => choice(keyword('IMMEDIATE'), keyword('BATCH')),

    rollback_statement: ($) =>
      prec.right(
        seq(
          keyword('ROLLBACK'),
          optional(keyword('WORK')),
          optional(
            choice(
              seq(keyword('TO'), optional(keyword('SAVEPOINT')), field('savepoint', $._name)),
              seq(keyword('FORCE'), $.string_literal)
            )
          )
        )
      ),

    savepoint_statement: ($) => seq(keyword('SAVEPOINT'), field('name', $._name)),

    set_transaction_statement: ($) =>
      seq(
        keywords('SET TRANSACTION'),
        choice(
          keywords('READ ONLY'),
          keywords('READ WRITE'),
          seq(keywords('ISOLATION LEVEL'), choice(keyword('SERIALIZABLE'), keywords('READ COMMITTED'))),
          seq(keywords('USE ROLLBACK SEGMENT'), $._name)
        ),
        optional(seq(keyword('NAME'), $.string_literal))
      ),

    set_constraints_statement: ($) =>
      seq(
        keyword('SET'),
        choice(keyword('CONSTRAINT'), keyword('CONSTRAINTS')),
        choice(keyword('ALL'), commaSep1($.object_name)),
        choice(keyword('IMMEDIATE'), keyword('DEFERRED'))
      ),

    set_role_statement: ($) =>
      seq(
        keywords('SET ROLE'),
        choice(
          seq(keyword('ALL'), optional(seq(keyword('EXCEPT'), commaSep1($._name)))),
          keyword('NONE'),
          commaSep1(seq($._name, optional(seq(keywords('IDENTIFIED BY'), choice($._name, $.string_literal)))))
        )
      ),

    alter_session_statement: ($) =>
      seq(
        keywords('ALTER SESSION'),
        choice(
          seq(
            keyword('SET'),
            repeat1($.session_parameter_assignment),
            optional(seq(keyword('COMMENT'), '=', $.string_literal))
          ),
          seq(
            choice(keyword('ENABLE'), keyword('DISABLE'), keyword('FORCE')),
            keyword('PARALLEL'),
            choice(keyword('DML'), keyword('DDL'), keyword('QUERY')),
            optional(seq(keyword('PARALLEL'), $.numeric_literal))
          ),
          seq(keyword('ADVISE'), choice(keyword('COMMIT'), keyword('ROLLBACK'), keyword('NOTHING'))),
          seq(keywords('CLOSE DATABASE LINK'), $.dblink_name)
        )
      ),

    alter_system_statement: ($) =>
      seq(
        keywords('ALTER SYSTEM'),
        choice(
          seq(keyword('FLUSH'), choice(keyword('SHARED_POOL'), keyword('BUFFER_CACHE'), keywords('GLOBAL CONTEXT'))),
          seq(keyword('CHECKPOINT'), optional(choice(keyword('GLOBAL'), keyword('LOCAL')))),
          keywords('SWITCH LOGFILE'),
          seq(keywords('KILL SESSION'), $.string_literal, optional(choice(keyword('IMMEDIATE'), keyword('NOREPLY')))),
          seq(
            keywords('DISCONNECT SESSION'),
            $.string_literal,
            optional(choice(keyword('POST_TRANSACTION'), keyword('IMMEDIATE')))
          ),
          seq(
            keyword('SET'),
            repeat1($.session_parameter_assignment),
            repeat(
              choice(
                seq(keyword('COMMENT'), '=', $.string_literal),
                keyword('DEFERRED'),
                seq(keyword('SCOPE'), '=', choice(keyword('MEMORY'), keyword('SPFILE'), keyword('BOTH'))),
                seq(keyword('SID'), '=', $.string_literal),
                seq(keyword('CONTAINER'), '=', choice(keyword('CURRENT'), keyword('ALL')))
              )
            )
          ),
          seq(
            keyword('RESET'),
            $._name,
            repeat(
              choice(
                seq(keyword('SCOPE'), '=', choice(keyword('MEMORY'), keyword('SPFILE'), keyword('BOTH'))),
                seq(keyword('SID'), '=', $.string_literal)
              )
            )
          )
        )
      ),

    session_parameter_assignment: ($) =>
      seq(
        field('parameter', $._name),
        '=',
        commaSep1(choice($._expression, keyword('DEFAULT'), keyword('ALL'), keyword('NONE')))
      ),

    administer_key_management_statement: ($) =>
      seq(
        keywords('ADMINISTER KEY MANAGEMENT'),
        repeat1(
          choice(
            reserved('any_word', $.identifier),
            $.quoted_identifier,
            $.string_literal,
            $.numeric_literal,
            '=',
            ',',
            seq(
              '(',
              repeat(choice(reserved('any_word', $.identifier), $.string_literal, $.numeric_literal, ',', '=')),
              ')'
            )
          )
        )
      ),

    explain_plan_statement: ($) =>
      seq(
        keywords('EXPLAIN PLAN'),
        optional(seq(keywords('SET STATEMENT_ID'), '=', $.string_literal)),
        optional(seq(keyword('INTO'), $.object_name)),
        keyword('FOR'),
        choice(
          $.select_statement,
          $.insert_statement,
          $.update_statement,
          $.delete_statement,
          $.merge_statement,
          $.create_table_statement,
          $.create_index_statement,
          alias($._alter_index_rebuild_statement, $.alter_index_statement)
        )
      ),

    analyze_statement: ($) =>
      seq(
        keyword('ANALYZE'),
        choice(
          seq(keyword('TABLE'), $.object_name, optional($.partition_extension_clause)),
          seq(keyword('INDEX'), $.object_name, optional($.partition_extension_clause)),
          seq(keyword('CLUSTER'), $.object_name)
        ),
        choice(
          seq(
            choice(keyword('COMPUTE'), keyword('ESTIMATE')),
            optional(keyword('SYSTEM')),
            keyword('STATISTICS'),
            repeat(
              choice(
                keywords('FOR TABLE'),
                keywords('FOR ALL COLUMNS'),
                keywords('FOR ALL INDEXED COLUMNS'),
                prec.right(
                  seq(keywords('FOR COLUMNS'), repeat1(choice($._name, seq(keyword('SIZE'), $.numeric_literal))))
                ),
                keywords('FOR ALL INDEXES'),
                keywords('FOR ALL LOCAL INDEXES'),
                seq(keyword('SIZE'), $.numeric_literal),
                seq(keyword('SAMPLE'), $.numeric_literal, choice(keyword('ROWS'), keyword('PERCENT')))
              )
            )
          ),
          seq(keyword('DELETE'), optional(keyword('SYSTEM')), keyword('STATISTICS')),
          seq(
            keyword('VALIDATE'),
            choice(
              keywords('REF UPDATE'),
              seq(keyword('STRUCTURE'), optional(keyword('CASCADE')), optional(keyword('ONLINE')))
            )
          ),
          seq(keywords('LIST CHAINED ROWS'), optional(seq(keyword('INTO'), $.object_name)))
        )
      ),

    associate_statistics_statement: ($) =>
      seq(
        keywords('ASSOCIATE STATISTICS WITH'),
        choice(
          seq(keyword('COLUMNS'), commaSep1($.object_name)),
          seq(
            choice(
              keyword('FUNCTIONS'),
              keyword('PACKAGES'),
              keyword('TYPES'),
              keyword('INDEXES'),
              keyword('INDEXTYPES')
            ),
            commaSep1($.object_name)
          )
        ),
        repeat1(
          choice(
            seq(keyword('USING'), choice($.object_name, keyword('NULL'))),
            seq(keywords('DEFAULT COST'), '(', $.numeric_literal, ',', $.numeric_literal, ',', $.numeric_literal, ')'),
            seq(keywords('DEFAULT SELECTIVITY'), $.numeric_literal)
          )
        )
      ),

    disassociate_statistics_statement: ($) =>
      seq(
        keywords('DISASSOCIATE STATISTICS FROM'),
        choice(
          keyword('COLUMNS'),
          keyword('FUNCTIONS'),
          keyword('PACKAGES'),
          keyword('TYPES'),
          keyword('INDEXES'),
          keyword('INDEXTYPES')
        ),
        commaSep1($.object_name),
        optional(keyword('FORCE'))
      ),

    audit_statement: ($) =>
      seq(
        keyword('AUDIT'),
        choice(
          seq(
            keyword('POLICY'),
            $._name,
            optional(seq(choice(keyword('BY'), keyword('EXCEPT')), commaSep1($._name))),
            optional($._audit_whenever_clause)
          ),
          seq(commaSep1($._audit_privilege_or_option), optional($._audit_stmt_tail))
        )
      ),

    noaudit_statement: ($) =>
      seq(
        keyword('NOAUDIT'),
        choice(
          seq(
            keyword('POLICY'),
            $._name,
            optional(seq(keyword('BY'), commaSep1($._name))),
            optional($._audit_whenever_clause)
          ),
          seq(commaSep1($._audit_privilege_or_option), optional($._audit_stmt_tail))
        )
      ),

    _audit_stmt_tail: ($) =>
      choice(
        seq(keyword('ON'), choice(keyword('DEFAULT'), keyword('SCHEMA'), $.object_name), optional($._audit_by_tail)),
        $._audit_by_tail
      ),

    _audit_by_tail: ($) =>
      choice(
        seq(
          keyword('BY'),
          choice(keyword('ACCESS'), keyword('SESSION'), commaSep1($._name)),
          optional($._audit_whenever_clause)
        ),
        $._audit_whenever_clause
      ),

    _audit_whenever_clause: () => seq(keyword('WHENEVER'), optional(keyword('NOT')), keyword('SUCCESSFUL')),

    _audit_privilege_or_option: ($) =>
      choice(
        prec(2, $._object_privilege),
        keyword('COMMENT'),
        keyword('LOCK'),
        keyword('AUDIT'),
        keyword('RENAME'),
        prec(1, $._system_privilege_or_role),
        prec(-1, $._traditional_audit_object),
        seq(keyword('PUBLIC'), choice(keyword('SYNONYM'), keywords('DATABASE LINK'))),
        keywords('ALL STATEMENTS'),
        keywords('NOT EXISTS'),
        keywords('SYSTEM GRANT'),
        keywords('SYSTEM AUDIT'),
        keywords('DIRECT_PATH LOAD'),
        keyword('NETWORK'),
        prec(-1, seq($._audit_stmt_verb, $._traditional_audit_object))
      ),

    _audit_stmt_verb: () =>
      choice(
        keyword('SELECT'),
        keyword('INSERT'),
        keyword('UPDATE'),
        keyword('DELETE'),
        keyword('AUDIT'),
        keyword('COMMENT'),
        keyword('GRANT'),
        keyword('INDEX'),
        keyword('LOCK'),
        keyword('RENAME'),
        keyword('EXECUTE')
      ),

    call_statement: ($) =>
      seq(keyword('CALL'), field('routine', $._primary_expression), optional(seq(keyword('INTO'), $.bind_variable))),

    ...buildExpressionFamily(''),
    ...buildExpressionFamily('_plsql'),

    _dangling_cmp_op: () => field('operator', COMPARISON_OPERATOR()),

    _any_some_all: () => choice(keyword('ANY'), keyword('SOME'), keyword('ALL')),

    _json_behavior_static_val: () =>
      choice(
        keyword('ERROR'),
        keyword('NULL'),
        keyword('TRUE'),
        keyword('FALSE'),
        seq(keyword('EMPTY'), optional(choice(keyword('ARRAY'), keyword('OBJECT'))))
      ),

    _json_behavior_event: () => choice(keyword('ERROR'), keyword('EMPTY'), keyword('MISMATCH')),

    _special_expr_id: ($) =>
      choice(
        alias($._conversion_function_name, $.identifier),
        alias($._approx_function_name, $.identifier),
        alias($._mining_function_name, $.identifier),
        ...SPECIAL_EXPR_KEYWORDS.filter((word) => word !== 'CURSOR').map((word) => alias(keyword(word), $.identifier))
      ),

    _extract_field: ($) =>
      choice(
        $._interval_unit,
        token(choice(...['TIMEZONE_HOUR', 'TIMEZONE_MINUTE', 'TIMEZONE_REGION', 'TIMEZONE_ABBR'].map(keywordPattern)))
      ),

    _interval_qualifier: ($) =>
      prec.right(
        choice(
          seq(
            keyword('DAY'),
            optional(seq('(', $.numeric_literal, ')')),
            keywords('TO SECOND'),
            optional(seq('(', $.numeric_literal, ')'))
          ),
          seq(keyword('YEAR'), optional(seq('(', $.numeric_literal, ')')), keywords('TO MONTH'))
        )
      ),

    _is_predicate_tail: ($) => seq(keyword('IS'), optional(keyword('NOT')), $._is_predicate_rhs),

    _multiset_operator_head: () =>
      seq(
        field('operator', choice(keyword('UNION'), keyword('INTERSECT'), keyword('EXCEPT'))),
        optional(choice(keyword('ALL'), keyword('DISTINCT')))
      ),

    _json_transform_assign_verb: () =>
      choice(
        keyword('SET'),
        keyword('INSERT'),
        keyword('APPEND'),
        keyword('PREPEND'),
        keyword('REPLACE'),
        keyword('MERGE'),
        keyword('MINUS'),
        keyword('INTERSECT'),
        keyword('UNION'),
        keyword('ADD_SET'),
        keyword('REMOVE_SET')
      ),

    _json_transform_handler_action: () =>
      choice(
        keyword('IGNORE'),
        keyword('ERROR'),
        keyword('REPLACE'),
        keyword('INSERT'),
        keyword('APPEND'),
        keyword('PREPEND'),
        keyword('REMOVE'),
        keyword('CREATE'),
        seq(keyword('NULL'), optional(keyword('VALUE')))
      ),

    _json_transform_handler_event: () =>
      choice(
        keyword('EXISTING'),
        keyword('MISSING'),
        keyword('NULL'),
        keyword('EMPTY'),
        keyword('ERROR'),
        keyword('MISMATCH')
      ),

    _literal: ($) =>
      choice(
        $.null,
        $.boolean_literal,
        $.numeric_literal,
        $.string_literal,
        $.date_literal,
        $.timestamp_literal,
        $.interval_literal,
        $._illegal
      ),

    _illegal: ($) => seq($._illegal_token, $._unreachable),

    null: () => keyword('NULL'),

    boolean_literal: () => choice(keyword('TRUE'), keyword('FALSE')),

    date_literal: ($) => seq(keyword('DATE'), $.string_literal),

    timestamp_literal: ($) => seq(keyword('TIMESTAMP'), $.string_literal),

    interval_literal: ($) =>
      prec.right(seq(keyword('INTERVAL'), $.string_literal, $._interval_unit, optional($._interval_literal_tail))),

    _interval_literal_tail: ($) =>
      prec.right(choice(seq('(', $._interval_prec_args, ')', optional($._interval_to_clause)), $._interval_to_clause)),

    _interval_prec_args: ($) => seq($.numeric_literal, optional(seq(',', $.numeric_literal))),

    _interval_to_clause: ($) =>
      prec.right(seq(keyword('TO'), $._interval_unit, optional(seq('(', $.numeric_literal, ')')))),

    _interval_unit: () =>
      choice(keyword('YEAR'), keyword('MONTH'), keyword('DAY'), keyword('HOUR'), keyword('MINUTE'), keyword('SECOND')),

    _callable_pseudocolumn: () =>
      token(choice(...['ORA_ROWSCN', 'COLUMN_VALUE', 'OBJECT_ID', 'OBJECT_VALUE'].map(keywordPattern))),

    pseudocolumn: ($) =>
      choice($._const_pseudocolumn, keyword('ROWID'), keyword('ROWNUM'), keyword('LEVEL'), $._callable_pseudocolumn),

    _const_pseudocolumn: ($) =>
      prec.right(
        choice(
          keyword('SYSDATE'),
          keyword('UID'),
          keyword('USER'),
          token(choice(...['SYSTIMESTAMP', 'CURRENT_DATE', 'SESSIONTIMEZONE', 'DBTIMEZONE'].map(keywordPattern))),
          seq(
            choice(keyword('CURRENT_TIMESTAMP'), keyword('LOCALTIMESTAMP')),
            optional(seq('(', $.numeric_literal, ')'))
          )
        )
      ),

    subquery: ($) =>
      prec(1, seq('(', alias($._subquery_statement, $.select_statement), optional($._duality_with_annotations), ')')),

    outer_join_indicator: () => seq('(', '+', ')'),

    _analytic_tail: ($) =>
      prec.right(
        choice(
          seq(
            keyword('FROM'),
            choice(keyword('FIRST'), keyword('LAST')),
            optional(seq(choice(keyword('RESPECT'), keyword('IGNORE')), keyword('NULLS'))),
            $.over_clause
          ),
          seq(choice(keyword('RESPECT'), keyword('IGNORE')), keyword('NULLS'), optional($._analytic_group_tail)),
          $._analytic_group_tail
        )
      ),

    _analytic_group_tail: ($) =>
      prec.right(
        choice(
          seq(choice($.keep_clause, $.within_group_clause), optional($._analytic_filter_tail)),
          $._analytic_filter_tail
        )
      ),

    _analytic_filter_tail: ($) => prec.right(choice(seq($.filter_clause, optional($.over_clause)), $.over_clause)),

    _xml_attributes_flags: () =>
      choice(
        seq(
          choice(keyword('ENTITYESCAPING'), keyword('NOENTITYESCAPING')),
          optional(choice(keyword('SCHEMACHECK'), keyword('NOSCHEMACHECK')))
        ),
        choice(keyword('SCHEMACHECK'), keyword('NOSCHEMACHECK'))
      ),

    _is_predicate_rhs: ($) =>
      prec.right(
        choice(
          keyword('NULL'),
          keyword('NAN'),
          keyword('INFINITE'),
          keywords('A SET'),
          keyword('EMPTY'),
          keyword('TRUE'),
          keyword('FALSE'),
          keyword('UNKNOWN'),
          seq(keyword('JSON'), optional($._is_json_tail)),
          seq(keyword('OF'), optional(keyword('TYPE')), '(', $._is_of_type_list, ')')
        )
      ),

    _is_json_tail: ($) =>
      prec.right(choice(seq(keywords('FORMAT JSON'), optional($._is_json_modifiers)), $._is_json_modifiers)),

    _is_json_modifiers: ($) =>
      prec.right(choice(repeat1($._json_condition_modifier), seq('(', repeat1($._json_condition_modifier), ')'))),

    _is_of_type_list: ($) => commaSep1(seq(optional(keyword('ONLY')), $.type_name)),

    _json_condition_modifier: () =>
      choice(
        keyword('STRICT'),
        keyword('LAX'),
        keyword('SCALAR'),
        keyword('OBJECT'),
        keyword('ARRAY'),
        keyword('VALUE'),
        seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keyword('SCALARS')),
        seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('UNIQUE'), optional(keyword('KEYS')))
      ),

    keep_clause: ($) => seq(keyword('KEEP'), '(', $._keep_body, ')'),

    _keep_body: ($) => seq(keywords('DENSE_RANK'), choice(keyword('FIRST'), keyword('LAST')), $.order_by_clause),

    within_group_clause: ($) => seq(keywords('WITHIN GROUP'), '(', $.order_by_clause, ')'),

    filter_clause: ($) => seq(keyword('FILTER'), '(', $.where_clause, ')'),

    over_clause: ($) =>
      seq(keyword('OVER'), choice(field('window', $._name), seq('(', optional($.window_specification), ')'))),

    window_specification: ($) =>
      choice(seq(field('base', $._name), optional($._window_spec_after_base)), $._window_spec_after_base),

    _window_spec_after_base: ($) =>
      choice(seq($.partition_by_clause, optional($._window_spec_after_partition)), $._window_spec_after_partition),

    _window_spec_after_partition: ($) =>
      choice(seq($.order_by_clause, optional($.windowing_clause)), $.windowing_clause),

    partition_by_clause: ($) => seq(keywords('PARTITION BY'), commaSep1($._expression)),

    _sql_function_in_parens_tail: () => seq(choice(keyword('RESPECT'), keyword('IGNORE')), keyword('NULLS')),

    _json_arrayagg_tail: ($) =>
      choice(seq(keywords('FORMAT JSON'), optional($._json_arrayagg_order_and_opts)), $._json_arrayagg_order_and_opts),

    _json_arrayagg_order_and_opts: ($) =>
      choice(seq($.order_by_clause, repeat($._json_agg_option)), repeat1($._json_agg_option)),

    _json_object_wildcard: ($) =>
      seq(field('object', choice($._identifier, alias($._json_wildcard_rel_member, $.member_expression))), '.', '*'),

    _json_wildcard_rel_member: ($) => seq(field('object', $._identifier), '.', field('member', $._member_name)),

    _json_ctor_obj_option: ($) =>
      choice(
        $._json_null_clause,
        seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('UNIQUE'), optional(keyword('KEYS'))),
        keyword('STRICT')
      ),

    _json_ctor_ctor_paren_opt: () =>
      choice(
        seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keyword('SCALARS')),
        seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('UNIQUE'), optional(keyword('KEYS')))
      ),

    _json_agg_option: ($) => choice($._json_ctor_obj_option, $._json_returning_clause),

    windowing_clause: ($) => seq($._window_frame_unit, $._window_frame_extent, optional($._window_exclude_clause)),

    _window_frame_unit: () => choice(keyword('ROWS'), keyword('RANGE'), keyword('GROUPS')),

    _window_frame_extent: ($) =>
      choice(
        $.frame_bound,
        seq(
          keyword('BETWEEN'),
          choice(
            seq(
              alias($._preceding_frame_bound, $.frame_bound),
              keyword('AND'),
              alias($._end_after_preceding_bound, $.frame_bound)
            ),
            seq(
              alias($._current_row_frame_bound, $.frame_bound),
              keyword('AND'),
              alias($._end_after_current_row_bound, $.frame_bound)
            ),
            seq(
              alias($._expr_following_frame_bound, $.frame_bound),
              keyword('AND'),
              alias($._end_after_following_bound, $.frame_bound)
            )
          )
        )
      ),

    _window_exclude_clause: () =>
      seq(
        keyword('EXCLUDE'),
        choice(keywords('CURRENT ROW'), keyword('GROUP'), keyword('TIES'), keywords('NO OTHERS'))
      ),

    frame_bound: ($) => choice($._preceding_frame_bound, $._current_row_frame_bound),

    _preceding_frame_bound: ($) => choice(keywords('UNBOUNDED PRECEDING'), seq($._expression, keyword('PRECEDING'))),

    _current_row_frame_bound: () => keywords('CURRENT ROW'),

    _expr_following_frame_bound: ($) => seq($._expression, keyword('FOLLOWING')),

    _end_after_preceding_bound: ($) =>
      choice(
        seq($._expression, keyword('PRECEDING')),
        $._current_row_frame_bound,
        $._expr_following_frame_bound,
        keywords('UNBOUNDED FOLLOWING')
      ),

    _end_after_current_row_bound: ($) =>
      choice($._current_row_frame_bound, $._expr_following_frame_bound, keywords('UNBOUNDED FOLLOWING')),

    _end_after_following_bound: ($) => choice($._expr_following_frame_bound, keywords('UNBOUNDED FOLLOWING')),

    cursor_expression: ($) => seq(keyword('CURSOR'), '(', alias($._subquery_statement, $.select_statement), ')'),

    multiset_expression: ($) => seq(keyword('MULTISET'), '(', alias($._subquery_statement, $.select_statement), ')'),

    _conversion_function_name: () => CONVERSION_FUNCTION_TOKEN(),

    _approx_function_name: () => APPROX_FUNCTION_TOKEN(),

    _mining_function_name: () => MINING_FUNCTION_TOKEN(),

    _listagg_post_tail: ($) =>
      prec.right(choice(seq($.within_group_clause, optional($._analytic_filter_tail)), $._analytic_filter_tail)),

    _xml_entity_escaping: () => choice(keyword('ENTITYESCAPING'), keyword('NOENTITYESCAPING')),

    _xmlroot_standalone_tail: () =>
      seq(',', keyword('STANDALONE'), choice(keyword('YES'), keyword('NO'), keywords('NO VALUE'))),

    _json_transform_static_opt: ($) => choice($._json_returning_clause, keyword('PRETTY'), keyword('ascii')),

    _json_remove_or_keep_head: ($) =>
      choice(seq(keyword('REMOVE'), $.string_literal), seq(keyword('KEEP'), commaSep1($.string_literal))),

    _json_sort_static_opt: ($) =>
      choice(keyword('REVERSE'), keyword('UNIQUE'), seq(keywords('ORDER BY'), commaSep1($.ordering_term))),

    _xmlserialize_options_tail: ($) =>
      choice(
        seq(keyword('VERSION'), $.string_literal, optional($._xmlserialize_indent_or_defaults)),
        $._xmlserialize_indent_or_defaults
      ),

    _xmlserialize_indent_or_defaults: ($) =>
      choice(
        seq(
          choice(
            keywords('NO INDENT'),
            prec.right(
              seq(
                keyword('INDENT'),
                optional(seq(keyword('SIZE'), '=', alias($._whole_number_literal, $.numeric_literal)))
              )
            )
          ),
          optional($._xmlserialize_tail_defaults)
        ),
        $._xmlserialize_tail_defaults
      ),

    _xmlserialize_tail_defaults: () => seq(choice(keyword('HIDE'), keyword('SHOW')), keyword('DEFAULTS')),

    _json_value_returning_clause: ($) =>
      choice(
        seq(
          $._json_returning_clause,
          optional(keyword('TRUNCATE')),
          optional(
            choice(
              seq(
                choice(keyword('ALLOW'), keyword('DISALLOW')),
                optional(keyword('BOOLEAN')),
                keywords('TO NUMBER'),
                optional(keyword('CONVERSION'))
              ),
              seq(choice(keyword('TRUNCATE'), keyword('PRESERVE')), keyword('TIME')),
              keywords('USING CASE_SENSITIVE MAPPING')
            )
          ),
          optional(keyword('ascii'))
        ),
        keyword('ascii')
      ),

    _json_type_mode_clause: () => seq(keyword('TYPE'), '(', choice(keyword('STRICT'), keyword('LAX')), ')'),

    _json_query_tail: ($) =>
      repeat1(
        choice(
          $._json_returning_clause,
          seq(choice(keyword('ALLOW'), keyword('DISALLOW')), keyword('SCALARS')),
          keyword('PRETTY'),
          keyword('ascii'),
          $._json_wrapper_clause,
          $._json_quotes_clause,
          jsonQryOnError(),
          jsonQryOnEmpty(),
          jsonQryOnMismatch(),
          $._json_type_mode_clause
        )
      ),

    _json_quotes_clause: () =>
      seq(choice(keyword('KEEP'), keyword('OMIT')), keyword('QUOTES'), optional(keywords('ON SCALAR STRING'))),

    _json_exists_tail: ($) =>
      repeat1(choice($._json_exists_on_error, $._json_exists_on_empty, $._json_type_mode_clause)),

    _json_exists_on_error: () => seq(choice(keyword('ERROR'), keyword('TRUE'), keyword('FALSE')), keywords('ON ERROR')),
    _json_exists_on_empty: () => seq(choice(keyword('ERROR'), keyword('TRUE'), keyword('FALSE')), keywords('ON EMPTY')),

    _json_serialize_tail: ($) =>
      repeat1(
        choice(
          $._json_serialize_returning,
          keyword('PRETTY'),
          keyword('ascii'),
          keyword('ORDERED'),
          keyword('TRUNCATE'),
          $._json_serialize_on_error
        )
      ),

    listagg_overflow_clause: ($) =>
      seq(
        keywords('ON OVERFLOW'),
        choice(
          keyword('ERROR'),
          seq(
            keyword('TRUNCATE'),
            optional($.string_literal),
            optional(seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('COUNT')))
          )
        )
      ),

    _json_null_clause: () => seq(choice(keyword('NULL'), keyword('ABSENT')), keywords('ON NULL')),

    _json_returning_clause: ($) => seq(keyword('RETURNING'), $._any_type_name),

    _xmlserialize_return_type: ($) =>
      prec.right(
        choice(
          seq(choice(keyword('VARCHAR2'), keyword('VARCHAR')), optional($._char_len_parens)),
          keyword('CLOB'),
          keyword('BLOB')
        )
      ),

    _json_serialize_returning: ($) => seq(keyword('RETURNING'), alias($._json_serialize_return_type, $.type_name)),

    _json_serialize_return_type: ($) =>
      prec.right(
        choice(
          seq(choice(keyword('VARCHAR2'), keyword('VARCHAR')), optional($._char_len_parens)),
          seq(keyword('RAW'), optional(seq('(', $.numeric_literal, ')'))),
          keyword('CLOB'),
          keyword('BLOB'),
          keyword('JSON'),
          keyword('BOOLEAN')
        )
      ),

    _json_serialize_on_error: () =>
      seq(
        choice(keyword('ERROR'), keyword('NULL'), seq(keyword('EMPTY'), choice(keyword('ARRAY'), keyword('OBJECT')))),
        keywords('ON ERROR')
      ),

    _json_wrapper_clause: ($) => seq($._json_wrapper_head, keyword('WRAPPER')),

    _json_wrapper_head: () =>
      seq(
        choice(keyword('WITHOUT'), keyword('WITH')),
        optional(choice(keyword('UNCONDITIONAL'), keyword('CONDITIONAL'))),
        optional(keyword('ARRAY'))
      ),

    exists_expression: ($) => seq(keyword('EXISTS'), '(', alias($._subquery_statement, $.select_statement), ')'),

    column_list: ($) => seq('(', commaSep1($._name), ')'),

    object_name: ($) => qualifiedObjectName($, $._name),

    dblink_name: ($) => prec.right(seq($._name, optional($._dblink_tail))),

    _dblink_tail: ($) =>
      prec.right(
        choice(seq(repeat1(seq('.', $._member_name)), optional(seq('@', $._member_name))), seq('@', $._member_name))
      ),

    _name: ($) => choice($._identifier, prec(1, $._illegal)),

    _plsql_name: ($) => choice($._plsql_identifier, prec(1, $._illegal)),

    _member_name: ($) => choice(reserved('member', $.identifier), $.quoted_identifier, prec(1, $._illegal)),

    _plsql_identifier: ($) => choice(reserved('plsql', $.identifier), $.quoted_identifier),

    _identifier: ($) => choice($.identifier, $.quoted_identifier),

    numeric_literal: ($) => choice($._numeric_literal, $._whole_number_literal),

    identifier: () => new RegExp(`[${IDENTIFIER_START}][${IDENTIFIER_PART}]*`, 'u'),
  },
});
