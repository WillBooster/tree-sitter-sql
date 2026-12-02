// @ts-check

/** @import {GrammarSymbols, RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// MySQL 8.4 SQL grammar in its default SQL mode, written from the MySQL 8.4 Reference Manual.

import { commaSep, commaSep1, keyword, keywordPattern, keywords } from '../common/common.mjs';

// The CLI injects the DSL before loading this grammar.
const { grammar, alias, choice, field, optional, prec, repeat, repeat1, reserved, seq, token } =
  /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (globalThis);

const PREC = {
  ASSIGN: 1,
  OR: 2,
  XOR: 3,
  AND: 4,
  NOT: 5,
  IS_BOOL: 6,
  COMPARE: 7,
  PREDICATE: 8,
  BIT_OR: 9,
  BIT_AND: 10,
  BIT_SHIFT: 11,
  ADD: 12,
  MUL: 13,
  BIT_XOR: 14,
  UNARY: 15,
  BANG: 16,
  BINARY: 17,
  COLLATE: 18,
  JSON: 19,
  INTERVAL: 20,
};

// Reserved words in MySQL 8.4 (Section "Keywords and Reserved Words in MySQL 8.4").
const RESERVED = [
  'ACCESSIBLE',
  'ADD',
  'ALL',
  'ALTER',
  'ANALYZE',
  'AND',
  'AS',
  'ASC',
  'ASENSITIVE',
  'BEFORE',
  'BETWEEN',
  'BIGINT',
  'BINARY',
  'BLOB',
  'BOTH',
  'BY',
  'CALL',
  'CASCADE',
  'CASE',
  'CHANGE',
  'CHAR',
  'CHARACTER',
  'CHECK',
  'COLLATE',
  'COLUMN',
  'CONDITION',
  'CONSTRAINT',
  'CONTINUE',
  'CONVERT',
  'CREATE',
  'CROSS',
  'CUBE',
  'CUME_DIST',
  'CURRENT_DATE',
  'CURRENT_TIME',
  'CURRENT_TIMESTAMP',
  'CURRENT_USER',
  'CURSOR',
  'DATABASE',
  'DATABASES',
  'DAY_HOUR',
  'DAY_MICROSECOND',
  'DAY_MINUTE',
  'DAY_SECOND',
  'DEC',
  'DECIMAL',
  'DECLARE',
  'DEFAULT',
  'DELAYED',
  'DELETE',
  'DENSE_RANK',
  'DESC',
  'DESCRIBE',
  'DETERMINISTIC',
  'DISTINCT',
  'DISTINCTROW',
  'DIV',
  'DOUBLE',
  'DROP',
  'DUAL',
  'EACH',
  'ELSE',
  'ELSEIF',
  'EMPTY',
  'ENCLOSED',
  'ESCAPED',
  'EXCEPT',
  'EXISTS',
  'EXIT',
  'EXPLAIN',
  'FALSE',
  'FETCH',
  'FIRST_VALUE',
  'FLOAT',
  'FLOAT4',
  'FLOAT8',
  'FOR',
  'FORCE',
  'FOREIGN',
  'FROM',
  'FULLTEXT',
  'FUNCTION',
  'GENERATED',
  'GET',
  'GRANT',
  'GROUP',
  'GROUPING',
  'GROUPS',
  'HAVING',
  'HIGH_PRIORITY',
  'HOUR_MICROSECOND',
  'HOUR_MINUTE',
  'HOUR_SECOND',
  'IF',
  'IGNORE',
  'IN',
  'INDEX',
  'INFILE',
  'INNER',
  'INOUT',
  'INSENSITIVE',
  'INSERT',
  'INT',
  'INT1',
  'INT2',
  'INT3',
  'INT4',
  'INT8',
  'INTEGER',
  'INTERSECT',
  'INTERVAL',
  'INTO',
  'IO_AFTER_GTIDS',
  'IO_BEFORE_GTIDS',
  'IS',
  'ITERATE',
  'JOIN',
  'JSON_TABLE',
  'KEY',
  'KEYS',
  'KILL',
  'LAG',
  'LAST_VALUE',
  'LATERAL',
  'LEAD',
  'LEADING',
  'LEAVE',
  'LEFT',
  'LIKE',
  'LIMIT',
  'LINEAR',
  'LINES',
  'LOAD',
  'LOCALTIME',
  'LOCALTIMESTAMP',
  'LOCK',
  'LONG',
  'LONGBLOB',
  'LONGTEXT',
  'LOOP',
  'LOW_PRIORITY',
  'MANUAL',
  'MATCH',
  'MAXVALUE',
  'MEDIUMBLOB',
  'MEDIUMINT',
  'MEDIUMTEXT',
  'MIDDLEINT',
  'MINUTE_MICROSECOND',
  'MINUTE_SECOND',
  'MOD',
  'MODIFIES',
  'NATURAL',
  'NOT',
  'NO_WRITE_TO_BINLOG',
  'NTH_VALUE',
  'NTILE',
  'NULL',
  'NUMERIC',
  'OF',
  'ON',
  'OPTIMIZE',
  'OPTIMIZER_COSTS',
  'OPTION',
  'OPTIONALLY',
  'OR',
  'ORDER',
  'OUT',
  'OUTER',
  'OUTFILE',
  'OVER',
  'PARALLEL',
  'PARTITION',
  'PERCENT_RANK',
  'PRECISION',
  'PRIMARY',
  'PROCEDURE',
  'PURGE',
  'QUALIFY',
  'RANGE',
  'RANK',
  'READ',
  'READS',
  'READ_WRITE',
  'REAL',
  'RECURSIVE',
  'REFERENCES',
  'REGEXP',
  'RELEASE',
  'RENAME',
  'REPEAT',
  'REPLACE',
  'REQUIRE',
  'RESIGNAL',
  'RESTRICT',
  'RETURN',
  'REVOKE',
  'RIGHT',
  'RLIKE',
  'ROW',
  'ROWS',
  'ROW_NUMBER',
  'SCHEMA',
  'SCHEMAS',
  'SECOND_MICROSECOND',
  'SELECT',
  'SENSITIVE',
  'SEPARATOR',
  'SET',
  'SHOW',
  'SIGNAL',
  'SMALLINT',
  'SPATIAL',
  'SPECIFIC',
  'SQL',
  'SQLEXCEPTION',
  'SQLSTATE',
  'SQLWARNING',
  'SQL_BIG_RESULT',
  'SQL_CALC_FOUND_ROWS',
  'SQL_SMALL_RESULT',
  'SSL',
  'STARTING',
  'STORED',
  'STRAIGHT_JOIN',
  'SYSTEM',
  'TABLE',
  'TABLESAMPLE',
  'TERMINATED',
  'THEN',
  'TINYBLOB',
  'TINYINT',
  'TINYTEXT',
  'TO',
  'TRAILING',
  'TRIGGER',
  'TRUE',
  'UNDO',
  'UNION',
  'UNIQUE',
  'UNLOCK',
  'UNSIGNED',
  'UPDATE',
  'USAGE',
  'USE',
  'USING',
  'UTC_DATE',
  'UTC_TIME',
  'UTC_TIMESTAMP',
  'VALUES',
  'VARBINARY',
  'VARCHAR',
  'VARCHARACTER',
  'VARYING',
  'VIRTUAL',
  'WHEN',
  'WHERE',
  'WHILE',
  'WINDOW',
  'WITH',
  'WRITE',
  'XOR',
  'YEAR_MONTH',
  'ZEROFILL',
];

const RESERVED_FUNCTION_NAMES = [
  'DATABASE',
  'DEFAULT',
  'GROUPING',
  'IF',
  'INSERT',
  'LEFT',
  'MOD',
  'REPEAT',
  'REPLACE',
  'RIGHT',
  'SCHEMA',
  'VALUES',
];

const CONST_RESERVED_FUNCTION_NAMES = [
  'DATABASE',
  'IF',
  'INSERT',
  'LEFT',
  'MOD',
  'REPEAT',
  'REPLACE',
  'RIGHT',
  'SCHEMA',
];

const NONCONSTANT_FUNCTION_NAMES = ['BENCHMARK', 'RAND', 'RANDOM_BYTES', 'SLEEP', 'UUID', 'UUID_SHORT'];
const NONCONSTANT_FUNCTION_PATTERN = () => keywordPattern(NONCONSTANT_FUNCTION_NAMES.join('|'));

const ZERO_ARG_WINDOW_NAMES = ['CUME_DIST', 'DENSE_RANK', 'PERCENT_RANK', 'RANK', 'ROW_NUMBER'];

const SPECIAL_FUNCTION_NAMES = ['AVG', 'GET_FORMAT', 'JSON_VALUE', 'TIMESTAMPADD', 'TIMESTAMPDIFF', 'WEIGHT_STRING'];

const SIGNAL_CONDITION_ITEMS = [
  'CLASS_ORIGIN',
  'SUBCLASS_ORIGIN',
  'CONSTRAINT_CATALOG',
  'CONSTRAINT_SCHEMA',
  'CONSTRAINT_NAME',
  'CATALOG_NAME',
  'SCHEMA_NAME',
  'TABLE_NAME',
  'COLUMN_NAME',
  'CURSOR_NAME',
  'MESSAGE_TEXT',
  'MYSQL_ERRNO',
];

const NON_RESERVED_INTERVAL_UNITS = [
  'MICROSECOND',
  'SECOND',
  'MINUTE',
  'HOUR',
  'DAY',
  'WEEK',
  'MONTH',
  'QUARTER',
  'YEAR',
];

const RESERVED_INTERVAL_UNITS = [
  'SECOND_MICROSECOND',
  'MINUTE_MICROSECOND',
  'MINUTE_SECOND',
  'HOUR_MICROSECOND',
  'HOUR_SECOND',
  'HOUR_MINUTE',
  'DAY_MICROSECOND',
  'DAY_SECOND',
  'DAY_MINUTE',
  'DAY_HOUR',
  'YEAR_MONTH',
];

const NON_INTERVAL_RESERVED = RESERVED.filter((word) => !RESERVED_INTERVAL_UNITS.includes(word));
const RESERVED_INTERVAL_PATTERN = () => keywordPattern(RESERVED_INTERVAL_UNITS.join('|'));
/** @param {string[]} [extra] */
const reservedPatterns = (extra = []) => [
  ...[...NON_INTERVAL_RESERVED, ...extra].map(keywordPattern),
  RESERVED_INTERVAL_PATTERN(),
];

const TEMPORAL_LITERAL_KEYWORDS = ['DATE', 'TIME', 'TIMESTAMP'];

const AMBIGUOUS_ROLES_AND_LABELS = ['EXECUTE', 'RESTART', 'SHUTDOWN'];

const RESTRICTED_ROLE_KEYWORDS = [
  ...AMBIGUOUS_ROLES_AND_LABELS,
  'EVENT',
  'FILE',
  'NONE',
  'PROCESS',
  'PROXY',
  'RELOAD',
  'REPLICATION',
  'RESOURCE',
  'SUPER',
];

const RESTRICTED_LABEL_KEYWORDS = [
  ...AMBIGUOUS_ROLES_AND_LABELS,
  'ascii',
  'BEGIN',
  'BYTE',
  'CACHE',
  'CHARSET',
  'CHECKSUM',
  'CLONE',
  'COMMENT',
  'COMMIT',
  'CONTAINS',
  'DEALLOCATE',
  'DO',
  'END',
  'FLUSH',
  'FOLLOWS',
  'HANDLER',
  'HELP',
  'IMPORT',
  'INSTALL',
  'LANGUAGE',
  'NO',
  'PRECEDES',
  'PREPARE',
  'REPAIR',
  'RESET',
  'ROLLBACK',
  'SAVEPOINT',
  'SIGNED',
  'SLAVE',
  'START',
  'STOP',
  'TRUNCATE',
  'UNICODE',
  'UNINSTALL',
  'XA',
];

const RESTRICTED_LVALUE_KEYWORDS = ['GLOBAL', 'LOCAL', 'PERSIST', 'PERSIST_ONLY', 'SESSION'];

const UNUSED_RESERVED_WORDS = [
  'ACCESSIBLE',
  'ASENSITIVE',
  'GROUPS',
  'INSENSITIVE',
  'IO_AFTER_GTIDS',
  'IO_BEFORE_GTIDS',
  'PARALLEL',
  'READ_WRITE',
  'SENSITIVE',
  'SPECIFIC',
];

// Unquoted identifiers in MySQL 8.4 span ASCII and BMP code points up to U+FFFF and may begin with digits unless purely numeric.
const IDENTIFIER_NON_DIGIT = String.raw`A-Za-z_$\u0080-\uFEFE\uFF00-\uFFFF`;
const IDENTIFIER_CHAR = String.raw`0-9A-Za-z_$\u0080-\uFEFE\uFF00-\uFFFF`;

/** @param {RuleOrLiteral} value */
const optionalEq = (value) => seq(optional('='), value);

// Shared `sql/lex.h` keyword synonym groups (`SYM(...)` entries sharing one bison token).
const charSym = () => choice(keyword('CHAR'), keyword('CHARACTER'));
const varcharSym = () => choice(keyword('VARCHAR'), keyword('VARCHARACTER'));
const columnsSym = () => choice(keyword('COLUMNS'), keyword('FIELDS'));
const databaseSym = () => choice(keyword('DATABASE'), keyword('SCHEMA'));
const databasesSym = () => choice(keyword('DATABASES'), keyword('SCHEMAS'));
const decimalSym = () => choice(keyword('DECIMAL'), keyword('DEC'));
const doubleSym = () => choice(keyword('DOUBLE'), keyword('FLOAT8'));
const floatSym = () => choice(keyword('FLOAT'), keyword('FLOAT4'));
const intSym = () => choice(keyword('INT'), keyword('INTEGER'), keyword('INT4'));

/**
 * @param {number} precedence
 * @param {RuleOrLiteral} operand
 * @param {RuleOrLiteral} operator
 */
const leftBinaryOp = (precedence, operand, operator) =>
  prec.left(precedence, seq(field('left', operand), field('operator', operator), field('right', operand)));

/**
 * @param {GrammarSymbols<string>} $
 * @param {boolean} [sp]
 */
const commonStatements = ($, sp = false) => [
  $.select_statement,
  $.insert_statement,
  $.replace_statement,
  $.update_statement,
  $.delete_statement,
  $.load_statement,
  $.import_table_statement,
  $.create_database_statement,
  $.alter_database_statement,
  $.drop_database_statement,
  ...(sp ? [] : [$.use_statement]),
  $.create_table_statement,
  $.alter_table_statement,
  $.drop_table_statement,
  $.rename_table_statement,
  $.truncate_statement,
  $.create_index_statement,
  $.drop_index_statement,
  $.create_view_statement,
  $.drop_view_statement,
  ...(sp ? [] : [$.alter_view_statement, $.create_trigger_statement]),
  $.drop_trigger_statement,
  ...(sp
    ? [
        alias($._create_udf_statement, $.create_function_statement),
        alias($._sp_alter_event_statement, $.alter_event_statement),
      ]
    : [
        $.create_procedure_statement,
        $.create_function_statement,
        $.alter_routine_statement,
        $.drop_routine_statement,
        $.create_event_statement,
        $.alter_event_statement,
      ]),
  $.drop_event_statement,
  $.create_tablespace_statement,
  $.alter_tablespace_statement,
  $.drop_tablespace_statement,
  $.create_logfile_group_statement,
  $.alter_logfile_group_statement,
  $.drop_logfile_group_statement,
  $.create_server_statement,
  $.alter_server_statement,
  $.drop_server_statement,
  $.create_srs_statement,
  $.drop_srs_statement,
  $.create_resource_group_statement,
  $.alter_resource_group_statement,
  $.drop_resource_group_statement,
  $.set_resource_group_statement,
  $.alter_instance_statement,
  $.set_statement,
  $.start_transaction_statement,
  $.commit_statement,
  $.rollback_statement,
  $.savepoint_statement,
  $.release_savepoint_statement,
  $.xa_statement,
  ...(sp ? [] : [$.lock_tables_statement, $.unlock_tables_statement]),
  $.lock_instance_statement,
  $.unlock_instance_statement,
  $.change_replication_source_statement,
  $.change_replication_filter_statement,
  $.start_replica_statement,
  $.stop_replica_statement,
  $.group_replication_statement,
  $.install_statement,
  $.uninstall_statement,
  $.clone_statement,
  $.cache_index_statement,
  $.load_index_statement,
  $.show_statement,
  $.describe_statement,
  sp ? alias($._sp_explain_statement, $.explain_statement) : $.explain_statement,
  $.grant_statement,
  $.revoke_statement,
  $.create_user_statement,
  $.alter_user_statement,
  $.drop_user_statement,
  $.rename_user_statement,
  $.create_role_statement,
  $.drop_role_statement,
  $.set_role_statement,
  $.set_default_role_statement,
  $.set_password_statement,
  $.table_maintenance_statement,
  $.flush_statement,
  $.reset_statement,
  $.purge_statement,
  $.kill_statement,
  $.shutdown_statement,
  $.restart_statement,
  $.binlog_statement,
  ...(sp ? [] : [$.help_statement]),
  $.prepare_statement,
  $.execute_statement,
  $.deallocate_statement,
  $.call_statement,
  $.do_statement,
  $.handler_statement,
];

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedRules(sp) {
  return {
    ...buildScopedSelectRules(sp),
    ...buildScopedCompoundQueryRules(sp),
    ...buildScopedFromRules(sp),
    ...buildScopedDmlRules(sp),
    ...buildScopedUtilityRules(sp),
    ...buildScopedClauseRules(sp),
    ...buildScopedExpressionRules(sp),
    ...buildConstFrameExpressionRules(sp),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedSelectRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('select_statement')]: ($) => choice(scopedHid($, sp, '_select_no_into'), scopedHid($, sp, '_select_with_into')),
    [k('_select_no_into')]: ($) =>
      seq(
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_query_body_no_into'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional(scopedVis($, sp, 'limit_clause')),
        optional($._locking_clauses)
      ),
    [k('_select_with_into')]: ($) =>
      choice(
        seq(
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_query_body_with_into'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(scopedVis($, sp, 'limit_clause')),
          optional($._locking_clauses)
        ),
        scopedHid($, sp, '_select_trailing_into')
      ),
    [k('_select_trailing_into')]: ($) =>
      choice(
        seq(
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_query_body_no_into'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(scopedVis($, sp, 'limit_clause')),
          choice(seq($.into_clause, optional($._locking_clauses)), seq($._locking_clauses, $.into_clause))
        ),
        alias(scopedHid($, sp, '_parenthesized_select_trailing_into'), $.parenthesized_query)
      ),
    [k('_parenthesized_select_trailing_into')]: ($) => seq('(', scopedHid($, sp, '_select_trailing_into'), ')'),
    [k('_no_limit_select_no_into')]: ($) =>
      seq(
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_no_limit_query_body'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional($._locking_clauses)
      ),
    [k('_has_limit_select_no_into')]: ($) =>
      choice(
        seq(
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_no_limit_query_body'),
          optional(scopedVis($, sp, 'order_by_clause')),
          scopedVis($, sp, 'limit_clause'),
          optional($._locking_clauses)
        ),
        seq(
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_has_limit_query_body'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(scopedVis($, sp, 'limit_clause')),
          optional($._locking_clauses)
        )
      ),
    [k('_inner_select_no_into')]: ($) =>
      choice(scopedHid($, sp, '_no_limit_select_no_into'), scopedHid($, sp, '_has_limit_select_no_into')),
    [k('_subquery_select')]: ($) => scopedHid($, sp, '_inner_select_no_into'),
    [k('with_clause')]: ($) =>
      seq(keyword('WITH'), optional(keyword('RECURSIVE')), commaSep1(scopedVis($, sp, 'common_table_expression'))),
    [k('common_table_expression')]: ($) =>
      seq(
        field('name', $._identifier),
        optional($.column_list),
        keyword('AS'),
        '(',
        alias(scopedHid($, sp, '_subquery_select'), $.select_statement),
        ')'
      ),
    [k('limit_clause')]: ($) => {
      const val = scopedHid($, sp, '_limit_value');
      return seq(
        keyword('LIMIT'),
        choice(
          seq(field('limit', val), optional(seq(keyword('OFFSET'), field('offset', val)))),
          seq(field('offset', val), ',', field('limit', val))
        )
      );
    },
    [k('_simple_limit_clause')]: ($) => seq(keyword('LIMIT'), field('limit', scopedHid($, sp, '_limit_value'))),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedCompoundQueryRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('_query_body_no_into')]: ($) =>
      choice(scopedHid($, sp, '_query_term_no_into'), scopedVis($, sp, 'compound_query')),
    [k('_query_body_with_into')]: ($) =>
      choice(
        scopedHid($, sp, '_query_term_with_into'),
        alias(scopedHid($, sp, '_compound_query_with_into'), $.compound_query)
      ),
    [k('compound_query')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_query_body_no_into')),
          field('operator', alias($._union_or_except_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_term_no_into'))
        )
      ),
    [k('_compound_query_with_into')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_query_body_no_into')),
          field('operator', alias($._union_or_except_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_term_with_into'))
        )
      ),
    [k('_query_term_no_into')]: ($) =>
      choice(
        scopedHid($, sp, '_query_primary_no_into'),
        alias(scopedHid($, sp, '_intersect_query_no_into'), $.compound_query)
      ),
    [k('_query_term_with_into')]: ($) =>
      choice(
        scopedHid($, sp, '_query_primary_with_into'),
        alias(scopedHid($, sp, '_intersect_query_with_into'), $.compound_query)
      ),
    [k('_intersect_query_no_into')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_query_term_no_into')),
          field('operator', alias($._intersect_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_primary_no_into'))
        )
      ),
    [k('_intersect_query_with_into')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_query_term_no_into')),
          field('operator', alias($._intersect_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_primary_with_into'))
        )
      ),
    [k('_query_primary_no_into')]: ($) =>
      choice(
        scopedVis($, sp, 'select_core'),
        scopedVis($, sp, 'values_statement'),
        $.table_value_statement,
        scopedVis($, sp, 'parenthesized_query')
      ),
    [k('_query_primary_with_into')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_select_core_with_into'), $.select_core),
        alias(scopedHid($, sp, '_parenthesized_query_with_into'), $.parenthesized_query)
      ),
    [k('_parenthesized_query_with_into')]: ($) =>
      seq(
        '(',
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_query_body_with_into'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional(scopedVis($, sp, 'limit_clause')),
        optional($._locking_clauses),
        ')'
      ),
    [k('parenthesized_query')]: ($) =>
      seq(
        '(',
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_query_body_no_into'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional(scopedVis($, sp, 'limit_clause')),
        optional($._locking_clauses),
        ')'
      ),
    [k('_inner_query_body_no_into')]: ($) =>
      choice(scopedHid($, sp, '_no_limit_query_body'), scopedHid($, sp, '_has_limit_query_body')),
    [k('_no_limit_query_body')]: ($) =>
      choice(
        scopedHid($, sp, '_no_limit_query_term'),
        alias(scopedHid($, sp, '_no_limit_compound_query'), $.compound_query)
      ),
    [k('_has_limit_query_body')]: ($) =>
      choice(
        scopedHid($, sp, '_has_limit_query_term'),
        alias(scopedHid($, sp, '_has_limit_compound_query'), $.compound_query)
      ),
    [k('_inner_query_body_with_into')]: ($) =>
      choice(
        scopedHid($, sp, '_inner_query_term_with_into'),
        alias(scopedHid($, sp, '_inner_compound_query_with_into'), $.compound_query)
      ),
    [k('_no_limit_compound_query')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_no_limit_query_body')),
          field('operator', alias($._union_or_except_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_no_limit_query_term'))
        )
      ),
    [k('_has_limit_compound_query')]: ($) =>
      prec.left(
        choice(
          seq(
            field('left', scopedHid($, sp, '_no_limit_query_body')),
            field('operator', alias($._union_or_except_operator, $.compound_operator)),
            field('right', scopedHid($, sp, '_has_limit_query_term'))
          ),
          seq(
            field('left', scopedHid($, sp, '_has_limit_query_body')),
            field('operator', alias($._union_or_except_operator, $.compound_operator)),
            field('right', scopedHid($, sp, '_inner_query_term_no_into'))
          )
        )
      ),
    [k('_inner_compound_query_with_into')]: ($) =>
      prec.left(
        seq(
          field('left', choice(scopedHid($, sp, '_no_limit_query_body'), scopedHid($, sp, '_has_limit_query_body'))),
          field('operator', alias($._union_or_except_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_term_with_into'))
        )
      ),
    [k('_inner_query_term_no_into')]: ($) =>
      choice(scopedHid($, sp, '_no_limit_query_term'), scopedHid($, sp, '_has_limit_query_term')),
    [k('_no_limit_query_term')]: ($) =>
      choice(
        scopedHid($, sp, '_no_limit_query_primary'),
        alias(scopedHid($, sp, '_no_limit_intersect_query'), $.compound_query)
      ),
    [k('_has_limit_query_term')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_has_limit_parenthesized_query'), $.parenthesized_query),
        alias(scopedHid($, sp, '_has_limit_intersect_query'), $.compound_query)
      ),
    [k('_inner_query_term_with_into')]: ($) =>
      choice(
        scopedHid($, sp, '_inner_query_primary_with_into'),
        alias(scopedHid($, sp, '_inner_intersect_query_with_into'), $.compound_query)
      ),
    [k('_no_limit_intersect_query')]: ($) =>
      prec.left(
        seq(
          field('left', scopedHid($, sp, '_no_limit_query_term')),
          field('operator', alias($._intersect_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_no_limit_query_primary'))
        )
      ),
    [k('_has_limit_intersect_query')]: ($) =>
      prec.left(
        choice(
          seq(
            field('left', scopedHid($, sp, '_no_limit_query_term')),
            field('operator', alias($._intersect_operator, $.compound_operator)),
            field('right', alias(scopedHid($, sp, '_has_limit_parenthesized_query'), $.parenthesized_query))
          ),
          seq(
            field('left', scopedHid($, sp, '_has_limit_query_term')),
            field('operator', alias($._intersect_operator, $.compound_operator)),
            field('right', scopedHid($, sp, '_inner_query_primary_no_into'))
          )
        )
      ),
    [k('_inner_intersect_query_with_into')]: ($) =>
      prec.left(
        seq(
          field('left', choice(scopedHid($, sp, '_no_limit_query_term'), scopedHid($, sp, '_has_limit_query_term'))),
          field('operator', alias($._intersect_operator, $.compound_operator)),
          field('right', scopedHid($, sp, '_inner_query_primary_with_into'))
        )
      ),
    [k('_inner_query_primary_no_into')]: ($) =>
      choice(
        scopedHid($, sp, '_no_limit_query_primary'),
        alias(scopedHid($, sp, '_has_limit_parenthesized_query'), $.parenthesized_query)
      ),
    [k('_no_limit_query_primary')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_inner_select_core'), $.select_core),
        scopedVis($, sp, 'values_statement'),
        $.table_value_statement,
        alias(scopedHid($, sp, '_no_limit_parenthesized_query'), $.parenthesized_query)
      ),
    [k('_inner_query_primary_with_into')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_inner_select_core_with_into'), $.select_core),
        alias(scopedHid($, sp, '_inner_parenthesized_query_with_into'), $.parenthesized_query)
      ),
    [k('_inner_parenthesized_query_with_into')]: ($) =>
      seq(
        '(',
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_inner_query_body_with_into'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional(scopedVis($, sp, 'limit_clause')),
        optional($._locking_clauses),
        ')'
      ),
    [k('_no_limit_parenthesized_query')]: ($) =>
      seq(
        '(',
        optional(scopedVis($, sp, 'with_clause')),
        scopedHid($, sp, '_no_limit_query_body'),
        optional(scopedVis($, sp, 'order_by_clause')),
        optional($._locking_clauses),
        ')'
      ),
    [k('_has_limit_parenthesized_query')]: ($) =>
      choice(
        seq(
          '(',
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_no_limit_query_body'),
          optional(scopedVis($, sp, 'order_by_clause')),
          scopedVis($, sp, 'limit_clause'),
          optional($._locking_clauses),
          ')'
        ),
        seq(
          '(',
          optional(scopedVis($, sp, 'with_clause')),
          scopedHid($, sp, '_has_limit_query_body'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(scopedVis($, sp, 'limit_clause')),
          optional($._locking_clauses),
          ')'
        )
      ),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedFromRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('select_core')]: ($) =>
      prec.right(
        seq(
          keyword('SELECT'),
          optional($._outer_select_modifiers),
          scopedHid($, sp, '_select_items'),
          optional(scopedHid($, sp, '_select_tail'))
        )
      ),
    [k('_inner_select_core')]: ($) =>
      prec.right(
        seq(
          keyword('SELECT'),
          optional($._inner_select_modifiers),
          scopedHid($, sp, '_select_items'),
          optional(scopedHid($, sp, '_select_tail'))
        )
      ),
    [k('_select_core_with_into')]: ($) =>
      prec.right(
        1,
        seq(
          keyword('SELECT'),
          optional($._outer_select_modifiers),
          scopedHid($, sp, '_select_items'),
          $.into_clause,
          optional(scopedHid($, sp, '_select_tail'))
        )
      ),
    [k('_inner_select_core_with_into')]: ($) =>
      prec.right(
        1,
        seq(
          keyword('SELECT'),
          optional($._inner_select_modifiers),
          scopedHid($, sp, '_select_items'),
          $.into_clause,
          optional(scopedHid($, sp, '_select_tail'))
        )
      ),
    [k('_select_items')]: ($) =>
      commaSep1(choice(scopedVis($, sp, 'result_column'), alias('*', $.all_columns), $.table_columns)),
    [k('_select_tail')]: ($) =>
      choice(
        seq(scopedHid($, sp, '_select_filter_tail'), optional(scopedHid($, sp, '_select_post_tail'))),
        scopedHid($, sp, '_select_post_tail')
      ),
    [k('_select_filter_tail')]: ($) =>
      choice(
        seq(
          scopedVis($, sp, 'from_clause'),
          optional(scopedVis($, sp, 'where_clause')),
          optional(scopedVis($, sp, 'group_by_clause')),
          optional(scopedVis($, sp, 'having_clause'))
        ),
        seq(
          scopedVis($, sp, 'where_clause'),
          optional(scopedVis($, sp, 'group_by_clause')),
          optional(scopedVis($, sp, 'having_clause'))
        ),
        seq(scopedVis($, sp, 'group_by_clause'), optional(scopedVis($, sp, 'having_clause'))),
        scopedVis($, sp, 'having_clause')
      ),
    [k('_select_post_tail')]: ($) =>
      choice(
        seq(scopedVis($, sp, 'window_clause'), optional(scopedVis($, sp, 'qualify_clause'))),
        scopedVis($, sp, 'qualify_clause')
      ),
    [k('from_clause')]: ($) => seq(keyword('FROM'), choice(keyword('DUAL'), scopedHid($, sp, '_table_references'))),
    [k('_table_references')]: ($) => commaSep1(scopedHid($, sp, '_table_reference')),
    [k('_table_reference')]: ($) =>
      choice(
        scopedHid($, sp, '_table_factor'),
        scopedHid($, sp, '_joined_table'),
        seq('{', keyword('OJ'), scopedHid($, sp, '_table_reference'), '}')
      ),
    [k('_table_factor')]: ($) =>
      choice(
        $.table,
        scopedVis($, sp, 'subquery_table'),
        scopedVis($, sp, 'json_table'),
        scopedVis($, sp, 'join_table')
      ),
    [k('subquery_table')]: ($) =>
      seq(
        optional(keyword('LATERAL')),
        '(',
        alias(scopedHid($, sp, '_subquery_select'), $.select_statement),
        ')',
        $._table_alias,
        optional($.column_list)
      ),
    [k('join_table')]: ($) => choice($._single_table_parens, scopedHid($, sp, '_multi_table_parens')),
    [k('_joined_table')]: ($) =>
      choice(
        prec.right(
          1,
          seq(
            scopedHid($, sp, '_table_reference'),
            choice(
              seq(optional(choice(keyword('INNER'), keyword('CROSS'))), keyword('JOIN')),
              keyword('STRAIGHT_JOIN')
            ),
            scopedHid($, sp, '_table_reference'),
            optional(scopedVis($, sp, 'join_constraint'))
          )
        ),
        prec.left(
          2,
          seq(
            scopedHid($, sp, '_table_reference'),
            $._outer_join_operator,
            scopedHid($, sp, '_table_reference'),
            scopedVis($, sp, 'join_constraint')
          )
        ),
        prec.left(
          2,
          seq(scopedHid($, sp, '_table_reference'), $._natural_join_operator, scopedHid($, sp, '_table_factor'))
        )
      ),
    [k('_multi_table_parens')]: ($) => seq('(', scopedHid($, sp, '_multi_table_references'), ')'),
    [k('_multi_table_references')]: ($) =>
      choice(
        seq(scopedHid($, sp, '_table_reference'), ',', commaSep1(scopedHid($, sp, '_table_reference'))),
        scopedHid($, sp, '_joined_table'),
        seq('{', keyword('OJ'), scopedHid($, sp, '_table_reference'), '}'),
        scopedVis($, sp, 'subquery_table'),
        scopedVis($, sp, 'json_table'),
        alias(scopedHid($, sp, '_multi_table_parens'), $.join_table)
      ),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedDmlRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('insert_statement')]: ($) =>
      seq(
        $._insert_head,
        choice(
          seq(
            optional($._insert_column_list),
            choice(
              seq(scopedHid($, sp, '_values_rows'), optional($._insert_row_alias)),
              alias(scopedHid($, sp, '_select_no_into'), $.select_statement)
            )
          ),
          seq(scopedVis($, sp, 'set_clause'), optional($._insert_row_alias))
        ),
        optional(scopedVis($, sp, 'on_duplicate_key_update_clause'))
      ),
    [k('replace_statement')]: ($) =>
      seq(
        $._replace_head,
        choice(
          seq(
            optional($._insert_column_list),
            choice(scopedHid($, sp, '_values_rows'), alias(scopedHid($, sp, '_select_no_into'), $.select_statement))
          ),
          scopedVis($, sp, 'set_clause')
        )
      ),
    [k('_values_rows')]: ($) =>
      seq(choice(keyword('VALUES'), keyword('VALUE')), commaSep1(scopedVis($, sp, 'insert_values_row'))),
    [k('update_statement')]: ($) =>
      seq(
        optional(scopedVis($, sp, 'with_clause')),
        $._update_head,
        choice(
          seq(
            choice($.table, alias($._single_table_parens, $.join_table)),
            scopedVis($, sp, 'set_clause'),
            optional(scopedHid($, sp, '_dml_where_order_limit'))
          ),
          seq(
            scopedHid($, sp, '_multi_table_references'),
            scopedVis($, sp, 'set_clause'),
            optional(scopedVis($, sp, 'where_clause'))
          )
        )
      ),
    [k('delete_statement')]: ($) =>
      seq(
        optional(scopedVis($, sp, 'with_clause')),
        $._delete_head,
        choice(
          seq(
            keyword('FROM'),
            choice(
              seq($._single_delete_target, optional(scopedHid($, sp, '_dml_where_order_limit'))),
              seq(
                $._delete_targets,
                keyword('USING'),
                scopedHid($, sp, '_table_references'),
                optional(scopedVis($, sp, 'where_clause'))
              )
            )
          ),
          seq(
            $._delete_targets,
            keyword('FROM'),
            scopedHid($, sp, '_table_references'),
            optional(scopedVis($, sp, 'where_clause'))
          )
        )
      ),
    [k('_dml_where_order_limit')]: ($) =>
      choice(
        seq(
          scopedVis($, sp, 'where_clause'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(alias(scopedHid($, sp, '_simple_limit_clause'), $.limit_clause))
        ),
        seq(
          scopedVis($, sp, 'order_by_clause'),
          optional(alias(scopedHid($, sp, '_simple_limit_clause'), $.limit_clause))
        ),
        alias(scopedHid($, sp, '_simple_limit_clause'), $.limit_clause)
      ),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedUtilityRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('create_table_statement')]: ($) =>
      seq(
        $._create_table_head,
        choice(
          $._create_table_like_body,
          seq($._create_table_defs_head, optional(scopedHid($, sp, '_create_table_query_tail'))),
          seq(
            optional($._table_options),
            optional($.partition_by_clause_ddl),
            scopedHid($, sp, '_create_table_query_tail')
          )
        )
      ),
    [k('_create_table_query_tail')]: ($) =>
      seq(
        optional(choice(keyword('IGNORE'), keyword('REPLACE'))),
        optional(keyword('AS')),
        alias(scopedHid($, sp, '_select_no_into'), $.select_statement)
      ),
    [k('show_statement')]: ($) =>
      seq(
        keyword('SHOW'),
        choice(
          scopedHid($, sp, '_show_non_limit_body'),
          seq(choice(keyword('WARNINGS'), keyword('ERRORS')), optional(scopedVis($, sp, 'limit_clause'))),
          seq($._show_profile_head, optional(scopedVis($, sp, 'limit_clause'))),
          seq(keyword('BINLOG'), $._show_log_events_tail, optional(scopedVis($, sp, 'limit_clause'))),
          seq(
            keyword('RELAYLOG'),
            $._show_log_events_tail,
            optional(scopedVis($, sp, 'limit_clause')),
            optional(seq(keywords('FOR CHANNEL'), $.string_literal))
          )
        )
      ),
    [k('_sp_explain_statement')]: ($) =>
      seq(
        $._explain_cmd,
        optional(choice($._explain_query_only_option, $._explain_format)),
        optional($._explain_for_schema),
        scopedHid($, sp, '_explainable_dml')
      ),
    [k('explain_statement')]: ($) =>
      seq(
        $._explain_cmd,
        choice(
          seq(
            optional(choice($._explain_query_only_option, $._explain_format)),
            optional($._explain_for_schema),
            scopedHid($, sp, '_explainable_dml')
          ),
          seq(optional($._explain_format), $._explain_for_connection)
        )
      ),
    [k('_explainable_dml')]: ($) =>
      choice(
        scopedVis($, sp, 'select_statement'),
        scopedVis($, sp, 'insert_statement'),
        scopedVis($, sp, 'replace_statement'),
        scopedVis($, sp, 'update_statement'),
        scopedVis($, sp, 'delete_statement')
      ),
    [k('handler_statement')]: ($) =>
      seq(
        keyword('HANDLER'),
        choice(
          $._handler_open_or_close,
          seq(
            field('table', $._identifier),
            scopedHid($, sp, '_handler_read_head'),
            optional(scopedVis($, sp, 'limit_clause'))
          )
        )
      ),
    [k('load_statement')]: ($) => seq($._load_statement_head, optional(scopedVis($, sp, 'set_clause'))),
    [k('set_statement')]: ($) =>
      seq(keyword('SET'), choice($._set_transaction_body, commaSep1(scopedHid($, sp, '_set_item')))),
    [k('_set_item')]: ($) => choice($._charset_clause, $._set_names_item, scopedVis($, sp, 'variable_assignment')),
    [k('variable_assignment')]: ($) =>
      choice(
        seq(field('variable', $.user_variable), choice('=', ':='), field('value', scopedHid($, sp, '_expression'))),
        seq($._sysvar_assignment_lhs, field('value', scopedHid($, sp, '_set_value')))
      ),
    [k('_set_value')]: ($) =>
      choice(
        scopedHid($, sp, '_expression'),
        keyword('DEFAULT'),
        keyword('ON'),
        keyword('ALL'),
        keyword('BINARY'),
        keyword('ROW'),
        keyword('SYSTEM')
      ),
    [k('_show_non_limit_body')]: ($) =>
      choice(
        seq($._show_like_or_where_head, optional(scopedHid($, sp, '_like_or_where'))),
        seq($._show_index_head, optional(scopedVis($, sp, 'where_clause'))),
        $._static_show_body
      ),
    [k('_like_or_where')]: ($) => choice(seq(keyword('LIKE'), $.string_literal), scopedVis($, sp, 'where_clause')),
    [k('purge_statement')]: ($) =>
      seq(
        keywords('PURGE BINARY LOGS'),
        choice(seq(keyword('TO'), $.string_literal), seq(keyword('BEFORE'), scopedHid($, sp, '_expression')))
      ),
    [k('kill_statement')]: ($) =>
      seq(keyword('KILL'), optional(choice(keyword('CONNECTION'), keyword('QUERY'))), scopedHid($, sp, '_expression')),
    [k('call_statement')]: ($) =>
      seq(
        keyword('CALL'),
        field('procedure', $.qualified_name),
        optional(seq('(', commaSep(scopedHid($, sp, '_expression')), ')'))
      ),
    [k('do_statement')]: ($) => seq(keyword('DO'), commaSep1(scopedHid($, sp, '_expression'))),
    [k('_handler_read_head')]: ($) =>
      seq(
        keyword('READ'),
        choice(
          keyword('FIRST'),
          keyword('NEXT'),
          seq(
            field('index', $._identifier),
            choice(
              keyword('FIRST'),
              keyword('NEXT'),
              keyword('PREV'),
              keyword('LAST'),
              seq(choice('=', '<=', '>=', '<', '>'), '(', commaSep1(scopedHid($, sp, '_expression')), ')')
            )
          )
        ),
        optional(scopedVis($, sp, 'where_clause'))
      ),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedClauseRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  return {
    [k('values_statement')]: ($) =>
      seq(keyword('VALUES'), commaSep1(alias(scopedHid($, sp, '_values_row_constructor'), $.row_constructor))),
    [k('_values_row_constructor')]: ($) =>
      seq(keyword('ROW'), '(', commaSep(choice(scopedHid($, sp, '_expression'), keyword('DEFAULT'))), ')'),
    [k('result_column')]: ($) => seq(field('value', scopedHid($, sp, '_expression')), optional($._column_alias)),
    [k('json_table')]: ($) =>
      seq(
        keyword('JSON_TABLE'),
        '(',
        field('source', scopedHid($, sp, '_expression')),
        ',',
        $._json_table_tail,
        ')',
        $._table_alias
      ),
    [k('join_constraint')]: ($) =>
      choice(
        seq(keyword('ON'), field('condition', scopedHid($, sp, '_expression'))),
        seq(keyword('USING'), $.column_list)
      ),
    [k('where_clause')]: ($) => seq(keyword('WHERE'), field('condition', scopedHid($, sp, '_expression'))),
    [k('group_by_clause')]: ($) =>
      seq(
        keywords('GROUP BY'),
        choice(
          seq(commaSep1(scopedHid($, sp, '_expression')), optional(keywords('WITH ROLLUP'))),
          seq(choice(keyword('CUBE'), $._rollup_func_head), '(', commaSep1(scopedHid($, sp, '_expression')), ')')
        )
      ),
    [k('having_clause')]: ($) => seq(keyword('HAVING'), field('condition', scopedHid($, sp, '_expression'))),
    [k('window_clause')]: ($) => seq(keyword('WINDOW'), commaSep1(scopedVis($, sp, 'named_window'))),
    [k('qualify_clause')]: ($) => seq(keyword('QUALIFY'), field('condition', scopedHid($, sp, '_expression'))),
    [k('named_window')]: ($) =>
      seq(field('name', $._identifier), keyword('AS'), '(', optional(scopedVis($, sp, 'window_definition')), ')'),
    [k('window_definition')]: ($) =>
      choice(
        seq(field('base', $._identifier), optional(scopedHid($, sp, '_window_specification'))),
        scopedHid($, sp, '_window_specification')
      ),
    [k('_window_specification')]: ($) =>
      choice(
        seq(
          scopedVis($, sp, 'partition_by_clause'),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(scopedVis($, sp, 'frame_clause'))
        ),
        seq(scopedVis($, sp, 'order_by_clause'), optional(scopedVis($, sp, 'frame_clause'))),
        scopedVis($, sp, 'frame_clause')
      ),
    [k('partition_by_clause')]: ($) => seq(keywords('PARTITION BY'), commaSep1(scopedHid($, sp, '_expression'))),
    [k('frame_clause')]: ($) => {
      const unboundedPre = alias($._frame_unbounded_preceding, $.frame_bound);
      const unboundedFol = alias($._frame_unbounded_following, $.frame_bound);
      const currentRow = alias($._frame_current_row, $.frame_bound);
      const extent = (/** @type {RuleOrLiteral} */ pre, /** @type {RuleOrLiteral} */ fol) =>
        choice(
          unboundedPre,
          currentRow,
          pre,
          seq(
            keyword('BETWEEN'),
            choice(
              seq(choice(unboundedPre, pre), keyword('AND'), choice(pre, currentRow, fol, unboundedFol)),
              seq(currentRow, keyword('AND'), choice(currentRow, fol, unboundedFol)),
              seq(fol, keyword('AND'), choice(fol, unboundedFol))
            )
          )
        );
      return choice(
        seq(
          keyword('ROWS'),
          extent(alias($._rows_frame_preceding, $.frame_bound), alias($._rows_frame_following, $.frame_bound))
        ),
        seq(
          keyword('RANGE'),
          extent(
            alias(scopedHid($, sp, '_range_frame_preceding'), $.frame_bound),
            alias(scopedHid($, sp, '_range_frame_following'), $.frame_bound)
          )
        )
      );
    },
    [k('_range_frame_offset')]: ($) =>
      choice(
        $.numeric_literal,
        $.placeholder,
        alias(scopedHid($, sp, '_frame_interval_expression'), $.interval_expression),
        seq($._overflow_int_literal, $._unreachable)
      ),
    [k('_range_frame_preceding')]: ($) => seq(scopedHid($, sp, '_range_frame_offset'), keyword('PRECEDING')),
    [k('_range_frame_following')]: ($) => seq(scopedHid($, sp, '_range_frame_offset'), keyword('FOLLOWING')),
    [k('order_by_clause')]: ($) => seq(keywords('ORDER BY'), commaSep1(scopedVis($, sp, 'ordering_term'))),
    [k('ordering_term')]: ($) =>
      seq(field('value', scopedHid($, sp, '_expression')), optional(choice(keyword('ASC'), keyword('DESC')))),
    [k('insert_values_row')]: ($) =>
      seq('(', commaSep(choice(scopedHid($, sp, '_expression'), keyword('DEFAULT'))), ')'),
    [k('on_duplicate_key_update_clause')]: ($) =>
      seq(keywords('ON DUPLICATE KEY UPDATE'), commaSep1(scopedVis($, sp, 'assignment'))),
    [k('set_clause')]: ($) => seq(keyword('SET'), commaSep1(scopedVis($, sp, 'assignment'))),
    [k('assignment')]: ($) =>
      seq(
        field('left', $.column_reference),
        choice('=', ':='),
        field('right', choice(scopedHid($, sp, '_expression'), keyword('DEFAULT')))
      ),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildScopedExpressionRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  const boolPri = (/** @type {GrammarSymbols<string>} */ $) =>
    choice(scopedHid($, sp, '_non_subquery_bool_pri'), scopedHid($, sp, '_wrapped_subquery_expression'));
  const predicate = (/** @type {GrammarSymbols<string>} */ $) =>
    choice(scopedHid($, sp, '_non_subquery_predicate'), scopedHid($, sp, '_wrapped_subquery_expression'));
  const bitExpr = (/** @type {GrammarSymbols<string>} */ $) =>
    choice(scopedHid($, sp, '_non_subquery_bit_expr'), scopedHid($, sp, '_wrapped_subquery_expression'));
  const simpleExpr = (/** @type {GrammarSymbols<string>} */ $) =>
    choice(scopedHid($, sp, '_non_subquery_simple_expr'), scopedHid($, sp, '_wrapped_subquery_expression'));
  return {
    [k('row_constructor')]: ($) =>
      seq(keyword('ROW'), '(', scopedHid($, sp, '_expression'), ',', commaSep1(scopedHid($, sp, '_expression')), ')'),
    [k('_expression')]: ($) =>
      choice(scopedHid($, sp, '_non_subquery_expression'), scopedHid($, sp, '_wrapped_subquery_expression')),
    [k('_wrapped_subquery_expression')]: ($) =>
      choice(scopedHid($, sp, '_no_limit_wrapped_subquery'), scopedHid($, sp, '_has_limit_wrapped_subquery')),
    [k('_no_limit_wrapped_subquery')]: ($) =>
      choice(scopedHid($, sp, '_no_limit_subquery_or_parens'), scopedHid($, sp, '_no_limit_plus_or_odbc_subquery')),
    [k('_no_limit_subquery_or_parens')]: ($) =>
      choice(
        scopedVis($, sp, 'subquery'),
        alias(scopedHid($, sp, '_no_limit_subquery_parens'), $.parenthesized_expression)
      ),
    [k('_no_limit_subquery_parens')]: ($) => seq('(', scopedHid($, sp, '_no_limit_subquery_or_parens'), ')'),
    [k('_no_limit_plus_or_odbc_subquery')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_no_limit_unary_plus_subquery'), $.unary_expression),
        alias(scopedHid($, sp, '_no_limit_odbc_subquery'), $.odbc_escape_expression),
        alias(scopedHid($, sp, '_no_limit_plus_or_odbc_parens'), $.parenthesized_expression)
      ),
    [k('_no_limit_unary_plus_subquery')]: ($) =>
      prec.right(
        PREC.UNARY,
        seq(field('operator', '+'), field('operand', scopedHid($, sp, '_no_limit_wrapped_subquery')))
      ),
    [k('_no_limit_odbc_subquery')]: ($) =>
      seq('{', field('type', $._identifier), field('value', scopedHid($, sp, '_no_limit_wrapped_subquery')), '}'),
    [k('_no_limit_plus_or_odbc_parens')]: ($) => seq('(', scopedHid($, sp, '_no_limit_plus_or_odbc_subquery'), ')'),
    [k('_has_limit_wrapped_subquery')]: ($) =>
      choice(
        alias(scopedHid($, sp, '_has_limit_subquery'), $.subquery),
        alias(scopedHid($, sp, '_has_limit_subquery_parens'), $.parenthesized_expression),
        alias(scopedHid($, sp, '_has_limit_unary_plus_subquery'), $.unary_expression),
        alias(scopedHid($, sp, '_has_limit_odbc_subquery'), $.odbc_escape_expression)
      ),
    [k('_has_limit_subquery_parens')]: ($) => seq('(', scopedHid($, sp, '_has_limit_wrapped_subquery'), ')'),
    [k('_has_limit_unary_plus_subquery')]: ($) =>
      prec.right(
        PREC.UNARY,
        seq(field('operator', '+'), field('operand', scopedHid($, sp, '_has_limit_wrapped_subquery')))
      ),
    [k('_has_limit_odbc_subquery')]: ($) =>
      seq('{', field('type', $._identifier), field('value', scopedHid($, sp, '_has_limit_wrapped_subquery')), '}'),
    [k('_non_subquery_expression')]: ($) =>
      choice(
        scopedHid($, sp, '_non_subquery_bool_pri'),
        scopedVis($, sp, 'is_expression'),
        alias(scopedHid($, sp, '_not_expression'), $.unary_expression),
        scopedVis($, sp, 'binary_expression')
      ),
    [k('_not_expression')]: ($) =>
      prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', scopedHid($, sp, '_expression')))),
    [k('binary_expression')]: ($) => logicalBinaryRule(scopedHid($, sp, '_expression')),
    [k('is_expression')]: ($) => isBoolRule($, boolPri($)),
    [k('_non_subquery_bool_pri')]: ($) =>
      choice(
        scopedHid($, sp, '_non_subquery_predicate'),
        alias(scopedHid($, sp, '_is_null_expression'), $.is_expression),
        alias(scopedHid($, sp, '_compare_binary_expression'), $.binary_expression),
        scopedVis($, sp, 'quantified_comparison_expression')
      ),
    [k('_is_null_expression')]: ($) => isNullRule($, boolPri($)),
    [k('_compare_binary_expression')]: ($) => compareBinaryRule(boolPri($), predicate($)),
    [k('quantified_comparison_expression')]: ($) =>
      prec.left(
        PREC.COMPARE,
        seq(
          field('left', boolPri($)),
          field('operator', choice('=', '>=', '>', '<=', '<', '<>', '!=')),
          field('quantifier', choice(keyword('ANY'), keyword('SOME'), keyword('ALL'))),
          '(',
          alias(scopedHid($, sp, '_no_limit_select_no_into'), $.select_statement),
          ')'
        )
      ),
    [k('_non_subquery_predicate')]: ($) =>
      choice(
        scopedHid($, sp, '_non_subquery_bit_expr'),
        scopedVis($, sp, 'in_expression'),
        scopedVis($, sp, 'member_of_expression'),
        scopedVis($, sp, 'between_expression'),
        scopedVis($, sp, 'like_expression'),
        alias(scopedHid($, sp, '_predicate_binary_expression'), $.binary_expression)
      ),
    [k('_predicate_binary_expression')]: ($) => predicateBinaryRule(bitExpr($)),
    [k('like_expression')]: ($) => likeRule(bitExpr($), simpleExpr($)),
    [k('between_expression')]: ($) => betweenRule(bitExpr($), predicate($)),
    [k('in_expression')]: ($) =>
      prec.left(
        PREC.PREDICATE,
        seq(
          field('value', bitExpr($)),
          optional(keyword('NOT')),
          keyword('IN'),
          '(',
          choice(
            alias(scopedHid($, sp, '_no_limit_select_no_into'), $.select_statement),
            scopedHid($, sp, '_no_limit_plus_or_odbc_subquery'),
            scopedHid($, sp, '_non_subquery_expression'),
            seq(scopedHid($, sp, '_expression'), ',', commaSep1(scopedHid($, sp, '_expression')))
          ),
          ')'
        )
      ),
    [k('member_of_expression')]: ($) => memberOfRule(bitExpr($), simpleExpr($)),
    [k('_non_subquery_bit_expr')]: ($) =>
      choice(
        scopedHid($, sp, '_non_subquery_simple_expr'),
        alias(scopedHid($, sp, '_bit_binary_expression'), $.binary_expression)
      ),
    [k('_bit_binary_expression')]: ($) => bitBinaryRule(bitExpr($), scopedVis($, sp, 'interval_expression')),
    [k('_non_subquery_parens')]: ($) => seq('(', scopedHid($, sp, '_non_subquery_expression'), ')'),
    [k('_non_subquery_simple_expr')]: ($) =>
      choice(
        $._literal,
        $.column_reference,
        $.user_variable,
        $.system_variable,
        $.placeholder,
        $.current_time_expression,
        alias(scopedHid($, sp, '_non_subquery_parens'), $.parenthesized_expression),
        scopedVis($, sp, 'row_value'),
        scopedVis($, sp, 'row_constructor'),
        scopedVis($, sp, 'exists_expression'),
        scopedVis($, sp, 'function_call'),
        scopedVis($, sp, 'cast_expression'),
        scopedVis($, sp, 'convert_expression'),
        scopedVis($, sp, 'match_expression'),
        scopedVis($, sp, 'case_expression'),
        scopedVis($, sp, 'odbc_escape_expression'),
        scopedVis($, sp, 'assignment_expression'),
        scopedVis($, sp, 'unary_expression'),
        scopedVis($, sp, 'collate_expression'),
        alias(scopedHid($, sp, '_interval_plus_expression'), $.binary_expression),
        alias($._json_binary_expression, $.binary_expression)
      ),
    [k('_interval_plus_expression')]: ($) =>
      intervalPlusRule(scopedVis($, sp, 'interval_expression'), scopedHid($, sp, '_expression')),
    [k('assignment_expression')]: ($) =>
      prec.right(
        PREC.ASSIGN,
        seq(field('left', $.user_variable), ':=', field('right', scopedHid($, sp, '_expression')))
      ),
    [k('unary_expression')]: ($) =>
      choice(
        prec.right(PREC.UNARY, seq(field('operator', choice('-', '~')), field('operand', simpleExpr($)))),
        prec.right(
          PREC.UNARY,
          seq(field('operator', '+'), field('operand', scopedHid($, sp, '_non_subquery_simple_expr')))
        ),
        prec.right(PREC.BANG, seq(field('operator', '!'), field('operand', simpleExpr($)))),
        prec.right(PREC.BINARY, seq(field('operator', keyword('BINARY')), field('operand', simpleExpr($))))
      ),
    [k('collate_expression')]: ($) =>
      prec.left(
        PREC.COLLATE,
        seq(field('value', simpleExpr($)), keyword('COLLATE'), field('collation', $._identifier_or_string))
      ),
    [k('interval_expression')]: ($) =>
      seq(
        keyword('INTERVAL'),
        field('value', prec(PREC.INTERVAL, scopedHid($, sp, '_expression'))),
        field('unit', $.interval_unit)
      ),
    [k('row_value')]: ($) =>
      prec(-1, seq('(', scopedHid($, sp, '_expression'), ',', commaSep1(scopedHid($, sp, '_expression')), ')')),
    [k('subquery')]: ($) => seq('(', alias(scopedHid($, sp, '_no_limit_select_no_into'), $.select_statement), ')'),
    [k('_has_limit_subquery')]: ($) =>
      seq('(', alias(scopedHid($, sp, '_has_limit_select_no_into'), $.select_statement), ')'),
    [k('exists_expression')]: ($) =>
      seq(keyword('EXISTS'), '(', alias(scopedHid($, sp, '_subquery_select'), $.select_statement), ')'),
    [k('function_call')]: ($) =>
      choice(
        scopedHid($, sp, '_scalar_function_call'),
        scopedHid($, sp, '_non_window_distinct_aggregate_call'),
        seq(scopedHid($, sp, '_aggregate_function_call'), optional(scopedVis($, sp, 'over_clause'))),
        scopedHid($, sp, '_window_function_call')
      ),
    [k('_scalar_function_call')]: ($) =>
      choice(
        ...pureScalarFunctionAlternatives($, $._function_name, scopedHid($, sp, '_expression'), bitExpr($)),
        ...dateIntervalFunctionAlternatives(
          $,
          scopedHid($, sp, '_expression'),
          scopedVis($, sp, 'interval_expression')
        ),
        seq(field('name', alias($._sysdate_func_name, $.identifier)), '(', optional($._fsp_literal), ')'),
        seq(
          field('name', alias($._group_concat_func_name, $.identifier)),
          '(',
          optional($._distinct_keyword),
          commaSep1(scopedHid($, sp, '_expression')),
          optional(scopedVis($, sp, 'order_by_clause')),
          optional(seq(keyword('SEPARATOR'), $._text_string)),
          ')'
        )
      ),
    [k('_non_window_distinct_aggregate_call')]: ($) =>
      choice(
        seq(
          field('name', alias($._count_func_name, $.identifier)),
          '(',
          $._distinct_keyword,
          commaSep1(scopedHid($, sp, '_expression')),
          ')'
        ),
        seq(
          field('name', choice(alias(keyword('AVG'), $.identifier), alias($._sum_func_name, $.identifier))),
          '(',
          $._distinct_keyword,
          scopedHid($, sp, '_expression'),
          ')'
        )
      ),
    [k('_aggregate_function_call')]: ($) =>
      choice(
        seq(
          field('name', alias($._count_func_name, $.identifier)),
          '(',
          choice(
            seq(optional(keyword('ALL')), alias('*', $.all_columns)),
            seq(optional(keyword('ALL')), scopedHid($, sp, '_expression'))
          ),
          ')'
        ),
        seq(
          field('name', alias($._window_distinct_agg_func_name, $.identifier)),
          '(',
          optional(choice($._distinct_keyword, keyword('ALL'))),
          scopedHid($, sp, '_expression'),
          ')'
        ),
        seq(
          field(
            'name',
            choice(
              alias(keyword('AVG'), $.identifier),
              alias($._sum_func_name, $.identifier),
              alias($._all_only_agg_func_name, $.identifier)
            )
          ),
          '(',
          optional(keyword('ALL')),
          scopedHid($, sp, '_expression'),
          ')'
        ),
        seq(
          field('name', alias($._json_objectagg_func_name, $.identifier)),
          '(',
          optional(keyword('ALL')),
          scopedHid($, sp, '_expression'),
          ',',
          optional(keyword('ALL')),
          scopedHid($, sp, '_expression'),
          ')'
        )
      ),
    [k('_window_function_call')]: ($) =>
      choice(
        seq(
          field('name', choice(...ZERO_ARG_WINDOW_NAMES.map((word) => alias(keyword(word), $.identifier)))),
          '(',
          ')',
          scopedVis($, sp, 'over_clause')
        ),
        seq(
          field('name', alias(keyword('NTILE'), $.identifier)),
          '(',
          scopedHid($, sp, '_positive_stable_integer'),
          ')',
          scopedVis($, sp, 'over_clause')
        ),
        seq(
          field('name', choice(alias(keyword('LEAD'), $.identifier), alias(keyword('LAG'), $.identifier))),
          '(',
          scopedHid($, sp, '_expression'),
          optional(seq(',', scopedHid($, sp, '_stable_integer'), optional(seq(',', scopedHid($, sp, '_expression'))))),
          ')',
          optional($._null_treatment),
          scopedVis($, sp, 'over_clause')
        ),
        seq(
          field(
            'name',
            choice(alias(keyword('FIRST_VALUE'), $.identifier), alias(keyword('LAST_VALUE'), $.identifier))
          ),
          '(',
          scopedHid($, sp, '_expression'),
          ')',
          optional($._null_treatment),
          scopedVis($, sp, 'over_clause')
        ),
        seq(
          field('name', alias(keyword('NTH_VALUE'), $.identifier)),
          '(',
          scopedHid($, sp, '_expression'),
          ',',
          scopedHid($, sp, '_positive_stable_integer'),
          ')',
          optional(keywords('FROM FIRST')),
          optional($._null_treatment),
          scopedVis($, sp, 'over_clause')
        )
      ),
    [k('_stable_integer')]: ($) =>
      choice(
        alias($._uint64_literal, $.numeric_literal),
        $.placeholder,
        $.user_variable,
        alias($._sp_declared_ident_ref, $.column_reference),
        seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),
    [k('_positive_stable_integer')]: ($) =>
      choice(
        alias($._nonzero_uint64_literal, $.numeric_literal),
        $.placeholder,
        $.user_variable,
        alias($._sp_declared_ident_ref, $.column_reference),
        seq(choice($._zero_int_literal, $._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),
    [k('over_clause')]: ($) =>
      seq(
        keyword('OVER'),
        choice(seq('(', optional(scopedVis($, sp, 'window_definition')), ')'), field('window', $._identifier))
      ),
    [k('cast_expression')]: ($) => castExpressionRule($, scopedHid($, sp, '_expression')),
    [k('convert_expression')]: ($) => convertExpressionRule($, scopedHid($, sp, '_expression')),
    [k('match_expression')]: ($) =>
      seq(
        keyword('MATCH'),
        choice(seq('(', commaSep1($.column_reference), ')'), commaSep1($.column_reference)),
        keyword('AGAINST'),
        '(',
        field('pattern', bitExpr($)),
        optional(
          choice(
            seq(keywords('IN NATURAL LANGUAGE MODE'), optional(keywords('WITH QUERY EXPANSION'))),
            keywords('IN BOOLEAN MODE'),
            keywords('WITH QUERY EXPANSION')
          )
        ),
        ')'
      ),
    [k('odbc_escape_expression')]: ($) =>
      seq('{', field('type', $._identifier), field('value', scopedHid($, sp, '_non_subquery_expression')), '}'),
    [k('case_expression')]: ($) => caseExpressionRule(scopedHid($, sp, '_expression'), scopedVis($, sp, 'when_clause')),
    [k('when_clause')]: ($) => whenClauseRule(scopedHid($, sp, '_expression')),
  };
}

/**
 * @param {boolean} sp
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildConstFrameExpressionRules(sp) {
  const k = (/** @type {string} */ n) => scopedKey(sp, n);
  const expr = (/** @type {GrammarSymbols<string>} */ $) => scopedHid($, sp, '_const_expr');
  const boolPri = (/** @type {GrammarSymbols<string>} */ $) => scopedHid($, sp, '_const_bool_pri');
  const predicate = (/** @type {GrammarSymbols<string>} */ $) => scopedHid($, sp, '_const_predicate');
  const bitExpr = (/** @type {GrammarSymbols<string>} */ $) => scopedHid($, sp, '_const_bit_expr');
  const simpleExpr = (/** @type {GrammarSymbols<string>} */ $) => scopedHid($, sp, '_const_simple_expr');
  const interval = (/** @type {GrammarSymbols<string>} */ $) =>
    alias(scopedHid($, sp, '_frame_interval_expression'), $.interval_expression);
  return {
    [k('_frame_interval_expression')]: ($) =>
      seq(keyword('INTERVAL'), field('value', prec(PREC.INTERVAL, expr($))), field('unit', $.interval_unit)),
    [k('_const_expr')]: ($) =>
      choice(
        boolPri($),
        alias(scopedHid($, sp, '_const_is_bool'), $.is_expression),
        alias(scopedHid($, sp, '_const_not'), $.unary_expression),
        alias(scopedHid($, sp, '_const_logic_bin'), $.binary_expression)
      ),
    [k('_const_not')]: ($) => prec.right(PREC.NOT, seq(field('operator', keyword('NOT')), field('operand', expr($)))),
    [k('_const_logic_bin')]: ($) => logicalBinaryRule(expr($)),
    [k('_const_is_bool')]: ($) => isBoolRule($, boolPri($)),
    [k('_const_bool_pri')]: ($) =>
      choice(
        predicate($),
        alias(scopedHid($, sp, '_const_is_null'), $.is_expression),
        alias(scopedHid($, sp, '_const_cmp_bin'), $.binary_expression)
      ),
    [k('_const_is_null')]: ($) => isNullRule($, boolPri($)),
    [k('_const_cmp_bin')]: ($) => compareBinaryRule(boolPri($), predicate($)),
    [k('_const_predicate')]: ($) =>
      choice(
        bitExpr($),
        alias(scopedHid($, sp, '_const_in'), $.in_expression),
        alias(scopedHid($, sp, '_const_member_of'), $.member_of_expression),
        alias(scopedHid($, sp, '_const_between'), $.between_expression),
        alias(scopedHid($, sp, '_const_like'), $.like_expression),
        alias(scopedHid($, sp, '_const_pred_bin'), $.binary_expression)
      ),
    [k('_const_pred_bin')]: ($) => predicateBinaryRule(bitExpr($)),
    [k('_const_in')]: ($) =>
      prec.left(
        PREC.PREDICATE,
        seq(field('value', bitExpr($)), optional(keyword('NOT')), keyword('IN'), '(', commaSep1(expr($)), ')')
      ),
    [k('_const_member_of')]: ($) => memberOfRule(bitExpr($), simpleExpr($)),
    [k('_const_between')]: ($) => betweenRule(bitExpr($), predicate($)),
    [k('_const_like')]: ($) => likeRule(bitExpr($), simpleExpr($)),
    [k('_const_bit_expr')]: ($) =>
      choice(simpleExpr($), alias(scopedHid($, sp, '_const_bit_bin'), $.binary_expression)),
    [k('_const_bit_bin')]: ($) => bitBinaryRule(bitExpr($), interval($)),
    [k('_const_simple_expr')]: ($) =>
      choice(
        $._literal,
        alias($._sp_declared_ident_ref, $.column_reference),
        $.user_variable,
        $.system_variable,
        $.placeholder,
        $.current_time_expression,
        alias(scopedHid($, sp, '_const_parens'), $.parenthesized_expression),
        alias(scopedHid($, sp, '_const_row_value'), $.row_value),
        alias(scopedHid($, sp, '_const_row_constructor'), $.row_constructor),
        alias(scopedHid($, sp, '_const_func_call'), $.function_call),
        alias(scopedHid($, sp, '_const_cast'), $.cast_expression),
        alias(scopedHid($, sp, '_const_convert'), $.convert_expression),
        alias(scopedHid($, sp, '_const_case'), $.case_expression),
        alias(scopedHid($, sp, '_const_odbc'), $.odbc_escape_expression),
        alias(scopedHid($, sp, '_const_unary'), $.unary_expression),
        alias(scopedHid($, sp, '_const_collate'), $.collate_expression),
        alias(scopedHid($, sp, '_const_interval_plus'), $.binary_expression)
      ),
    [k('_const_interval_plus')]: ($) => intervalPlusRule(interval($), expr($)),
    [k('_const_parens')]: ($) => seq('(', expr($), ')'),
    [k('_const_row_value')]: ($) => prec(-1, seq('(', expr($), ',', commaSep1(expr($)), ')')),
    [k('_const_row_constructor')]: ($) => seq(keyword('ROW'), '(', expr($), ',', commaSep1(expr($)), ')'),
    [k('_const_func_call')]: ($) =>
      choice(
        ...pureScalarFunctionAlternatives($, $._const_function_name, expr($), bitExpr($)),
        ...dateIntervalFunctionAlternatives($, expr($), interval($))
      ),
    [k('_const_cast')]: ($) => castExpressionRule($, expr($)),
    [k('_const_convert')]: ($) => convertExpressionRule($, expr($)),
    [k('_const_case')]: ($) => caseExpressionRule(expr($), alias(scopedHid($, sp, '_const_when'), $.when_clause)),
    [k('_const_when')]: ($) => whenClauseRule(expr($)),
    [k('_const_odbc')]: ($) => seq('{', field('type', $._identifier), field('value', expr($)), '}'),
    [k('_const_unary')]: ($) =>
      choice(
        prec.right(PREC.UNARY, seq(field('operator', choice('-', '+', '~')), field('operand', simpleExpr($)))),
        prec.right(PREC.BANG, seq(field('operator', '!'), field('operand', simpleExpr($)))),
        prec.right(PREC.BINARY, seq(field('operator', keyword('BINARY')), field('operand', simpleExpr($))))
      ),
    [k('_const_collate')]: ($) =>
      prec.left(
        PREC.COLLATE,
        seq(field('value', simpleExpr($)), keyword('COLLATE'), field('collation', $._identifier_or_string))
      ),
  };
}

/**
 * @param {RuleOrLiteral} expr
 */
function logicalBinaryRule(expr) {
  return choice(
    leftBinaryOp(PREC.OR, expr, choice(keyword('OR'), '||')),
    leftBinaryOp(PREC.XOR, expr, keyword('XOR')),
    leftBinaryOp(PREC.AND, expr, choice(keyword('AND'), '&&'))
  );
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} boolPri
 */
function isBoolRule($, boolPri) {
  return prec.left(
    PREC.IS_BOOL,
    seq(
      field('left', boolPri),
      keyword('IS'),
      optional(keyword('NOT')),
      field('right', choice($.boolean_literal, keyword('UNKNOWN')))
    )
  );
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} boolPri
 */
function isNullRule($, boolPri) {
  return prec.left(
    PREC.COMPARE,
    seq(field('left', boolPri), keyword('IS'), optional(keyword('NOT')), field('right', $.null))
  );
}

/**
 * @param {RuleOrLiteral} boolPri
 * @param {RuleOrLiteral} predicate
 */
function compareBinaryRule(boolPri, predicate) {
  return prec.left(
    PREC.COMPARE,
    seq(
      field('left', boolPri),
      field('operator', choice('=', '<=>', '>=', '>', '<=', '<', '<>', '!=')),
      field('right', predicate)
    )
  );
}

/**
 * @param {RuleOrLiteral} bitExpr
 */
function predicateBinaryRule(bitExpr) {
  return prec.left(
    PREC.PREDICATE,
    choice(
      seq(
        field('left', bitExpr),
        field('operator', seq(optional(keyword('NOT')), choice(keyword('REGEXP'), keyword('RLIKE')))),
        field('right', bitExpr)
      ),
      seq(field('left', bitExpr), field('operator', keywords('SOUNDS LIKE')), field('right', bitExpr))
    )
  );
}

/**
 * @param {RuleOrLiteral} bitExpr
 * @param {RuleOrLiteral} simpleExpr
 */
function memberOfRule(bitExpr, simpleExpr) {
  return prec.left(
    PREC.PREDICATE,
    seq(field('value', bitExpr), keyword('MEMBER'), optional(keyword('OF')), '(', field('array', simpleExpr), ')')
  );
}

/**
 * @param {RuleOrLiteral} bitExpr
 * @param {RuleOrLiteral} predicate
 */
function betweenRule(bitExpr, predicate) {
  return prec.right(
    PREC.PREDICATE,
    seq(
      field('value', bitExpr),
      optional(keyword('NOT')),
      keyword('BETWEEN'),
      field('low', bitExpr),
      keyword('AND'),
      field('high', predicate)
    )
  );
}

/**
 * @param {RuleOrLiteral} bitExpr
 * @param {RuleOrLiteral} simpleExpr
 */
function likeRule(bitExpr, simpleExpr) {
  return prec.right(
    PREC.PREDICATE,
    seq(
      field('left', bitExpr),
      optional(keyword('NOT')),
      keyword('LIKE'),
      field('right', simpleExpr),
      optional(seq(keyword('ESCAPE'), field('escape', simpleExpr)))
    )
  );
}

/**
 * @param {RuleOrLiteral} intervalExpr
 * @param {RuleOrLiteral} expr
 */
function intervalPlusRule(intervalExpr, expr) {
  return prec.left(PREC.INTERVAL, seq(field('left', intervalExpr), field('operator', '+'), field('right', expr)));
}

/**
 * @param {RuleOrLiteral} bitExpr
 * @param {RuleOrLiteral} intervalExpr
 */
function bitBinaryRule(bitExpr, intervalExpr) {
  return choice(
    leftBinaryOp(PREC.BIT_OR, bitExpr, '|'),
    leftBinaryOp(PREC.BIT_AND, bitExpr, '&'),
    leftBinaryOp(PREC.BIT_SHIFT, bitExpr, choice('<<', '>>')),
    prec.left(
      PREC.ADD,
      seq(field('left', bitExpr), field('operator', choice('+', '-')), field('right', choice(bitExpr, intervalExpr)))
    ),
    leftBinaryOp(PREC.MUL, bitExpr, choice('*', '/', keyword('DIV'), '%', keyword('MOD'))),
    leftBinaryOp(PREC.BIT_XOR, bitExpr, '^')
  );
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} expr
 * @param {RuleOrLiteral} intervalExpr
 * @returns {RuleOrLiteral[]}
 */
function dateIntervalFunctionAlternatives($, expr, intervalExpr) {
  return [
    seq(field('name', alias($._date_add_sub_func_name, $.identifier)), '(', expr, ',', intervalExpr, ')'),
    seq(
      field('name', alias($._adddate_subdate_func_name, $.identifier)),
      '(',
      expr,
      ',',
      choice(expr, intervalExpr),
      ')'
    ),
  ];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} funcName
 * @param {RuleOrLiteral} expr
 * @param {RuleOrLiteral} bitExpr
 * @returns {RuleOrLiteral[]}
 */
function pureScalarFunctionAlternatives($, funcName, expr, bitExpr) {
  return [
    seq(field('name', funcName), '(', commaSep(expr), ')'),
    seq(field('name', alias($._zero_arg_func_name, $.identifier)), '(', ')'),
    seq(
      field('name', choice(alias($._now_func_name, $.identifier), alias($._curtime_func_name, $.identifier))),
      '(',
      optional($._fsp_literal),
      ')'
    ),
    seq(field('name', alias(keyword('INTERVAL'), $.identifier)), '(', expr, ',', commaSep1(expr), ')'),
    seq(
      field('name', alias($._char_sym, $.identifier)),
      '(',
      commaSep1(expr),
      optional(seq(keyword('USING'), $._charset_name)),
      ')'
    ),
    seq(
      field('name', alias(keyword('JSON_VALUE'), $.identifier)),
      '(',
      expr,
      ',',
      $.string_literal,
      optional(seq(keyword('RETURNING'), $.cast_type)),
      optional($._json_on_empty),
      optional($._json_on_error),
      ')'
    ),
    seq(
      field('name', alias($._trim_func_name, $.identifier)),
      '(',
      choice(
        seq(choice(keyword('BOTH'), keyword('LEADING'), keyword('TRAILING')), optional(expr), keyword('FROM'), expr),
        seq(expr, optional(seq(keyword('FROM'), expr)))
      ),
      ')'
    ),
    seq(
      field('name', alias($._substring_func_name, $.identifier)),
      '(',
      expr,
      choice(seq(',', expr, optional(seq(',', expr))), seq(keyword('FROM'), expr, optional(seq(keyword('FOR'), expr)))),
      ')'
    ),
    seq(field('name', alias($._extract_func_name, $.identifier)), '(', $.interval_unit, keyword('FROM'), expr, ')'),
    seq(
      field(
        'name',
        choice(alias(keyword('TIMESTAMPADD'), $.identifier), alias(keyword('TIMESTAMPDIFF'), $.identifier))
      ),
      '(',
      alias($._timestamp_unit, $.interval_unit),
      ',',
      expr,
      ',',
      expr,
      ')'
    ),
    seq(
      field('name', alias(keyword('GET_FORMAT'), $.identifier)),
      '(',
      alias($._date_time_type, $.identifier),
      ',',
      expr,
      ')'
    ),
    seq(field('name', alias($._position_func_name, $.identifier)), '(', bitExpr, keyword('IN'), expr, ')'),
    seq(
      field('name', alias(keyword('WEIGHT_STRING'), $.identifier)),
      '(',
      expr,
      optional(
        choice(
          seq(keyword('AS'), choice(charSym(), keyword('BINARY')), '(', $._positive_real_ulong_num, ')'),
          seq(',', $._ulong_num, ',', $._ulong_num, ',', $._ulong_num)
        )
      ),
      ')'
    ),
  ];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} expr
 */
function castExpressionRule($, expr) {
  return seq(
    $._cast_func_name,
    '(',
    field('value', expr),
    choice(
      seq(keyword('AS'), field('type', $.cast_type), optional(keyword('ARRAY'))),
      seq(
        keywords('AT TIME ZONE'),
        optional(keyword('INTERVAL')),
        field('timezone', $.string_literal),
        keyword('AS'),
        field('type', alias($._datetime_cast_type, $.cast_type))
      )
    ),
    ')'
  );
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {RuleOrLiteral} expr
 */
function convertExpressionRule($, expr) {
  return seq(
    keyword('CONVERT'),
    '(',
    field('value', expr),
    choice(seq(',', field('type', $.cast_type)), seq(keyword('USING'), field('charset', $._charset_name))),
    ')'
  );
}

/**
 * @param {RuleOrLiteral} expr
 * @param {RuleOrLiteral} whenRule
 */
function caseExpressionRule(expr, whenRule) {
  return seq(
    keyword('CASE'),
    optional(field('operand', expr)),
    repeat1(whenRule),
    optional(seq(keyword('ELSE'), field('else', expr))),
    keyword('END')
  );
}

/** @param {RuleOrLiteral} expr */
function whenClauseRule(expr) {
  return seq(keyword('WHEN'), field('condition', expr), keyword('THEN'), field('result', expr));
}

/**
 * @param {boolean} sp
 * @param {string} name
 */
function scopedKey(sp, name) {
  return sp ? (name.startsWith('_') ? `_sp${name}` : `_sp_${name}`) : name;
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {boolean} sp
 * @param {string} name
 */
function scopedVis($, sp, name) {
  return sp ? alias($[`_sp_${name}`], $[name]) : $[name];
}

/**
 * @param {GrammarSymbols<string>} $
 * @param {boolean} sp
 * @param {string} name
 */
function scopedHid($, sp, name) {
  return $[sp ? `_sp${name}` : name];
}

/** @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>} */
function buildTlsOptionRules() {
  const attrs = ['CIPHER', 'ISSUER', 'SUBJECT'];
  /** @type {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>} */
  const out = {};
  for (let mask = 1; mask < 1 << attrs.length; mask++) {
    out[`_tls_opts_${mask}`] = ($) => {
      /** @type {RuleOrLiteral[]} */
      const alts = [];
      for (let i = 0; i < attrs.length; i++) {
        if (!(mask & (1 << i))) continue;
        const head = seq(keyword(attrs[i]), alias($._string_segment, $.string_literal));
        const rem = mask & ~(1 << i);
        alts.push(rem ? choice(head, seq(head, optional(keyword('AND')), $[`_tls_opts_${rem}`])) : head);
      }
      return alts.length === 1 ? alts[0] : choice(...alts);
    };
  }
  return out;
}

/**
 * @param {boolean} allowReturn
 * @returns {Record<string, ($: GrammarSymbols<string>) => RuleOrLiteral>}
 */
function buildRoutineBodyRules(allowReturn) {
  const p = allowReturn ? '_fn' : '';
  const k = (/** @type {string} */ n) => (allowReturn ? (n.startsWith('_') ? `_fn${n}` : `_fn_${n}`) : n);
  const vis = (/** @type {GrammarSymbols<string>} */ $, /** @type {string} */ n) =>
    allowReturn ? alias($[`_fn_${n}`], $[n]) : $[n];
  const hid = (/** @type {GrammarSymbols<string>} */ $, /** @type {string} */ n) => $[`${p}${n}`];
  return {
    [k('_routine_statement')]: ($) =>
      choice(
        vis($, 'compound_statement'),
        vis($, 'if_statement'),
        vis($, 'case_statement'),
        vis($, 'while_statement'),
        vis($, 'repeat_statement'),
        vis($, 'loop_statement'),
        ...(allowReturn ? [$.return_statement] : []),
        $._sp_leaf_statement
      ),
    [k('compound_statement')]: ($) =>
      seq(
        $._compound_head,
        optional(hid($, '_sp_decl_phase1')),
        optional(hid($, '_routine_statement_list')),
        $._compound_tail
      ),
    [k('_sp_decl_phase1')]: ($) =>
      choice(
        seq($._sp_var_or_cond_decl, optional(hid($, '_sp_decl_phase1'))),
        seq($._sp_cursor_decl, optional(hid($, '_sp_decl_phase2'))),
        hid($, '_sp_decl_phase3')
      ),
    [k('_sp_decl_phase2')]: ($) =>
      choice(seq($._sp_cursor_decl, optional(hid($, '_sp_decl_phase2'))), hid($, '_sp_decl_phase3')),
    [k('_sp_decl_phase3')]: ($) => repeat1(hid($, '_sp_handler_decl')),
    [k('_sp_handler_decl')]: ($) =>
      seq(alias(hid($, '_declare_handler_statement'), $.declare_statement), ';', $._sp_handler_barrier_pop),
    [k('_declare_handler_statement')]: ($) => seq($._declare_handler_head, hid($, '_routine_statement')),
    [k('_routine_statement_list')]: ($) => repeat1(seq(hid($, '_routine_statement'), ';')),
    [k('if_statement')]: ($) =>
      seq(
        $._if_head,
        hid($, '_routine_statement_list'),
        repeat(seq($._elseif_head, hid($, '_routine_statement_list'))),
        optional(seq(keyword('ELSE'), hid($, '_routine_statement_list'))),
        keywords('END IF')
      ),
    [k('case_statement')]: ($) =>
      seq(
        $._case_head,
        repeat1(seq($._case_when_head, hid($, '_routine_statement_list'))),
        optional(seq(keyword('ELSE'), hid($, '_routine_statement_list'))),
        keywords('END CASE')
      ),
    [k('while_statement')]: ($) => seq($._while_head, hid($, '_routine_statement_list'), $._while_tail),
    [k('repeat_statement')]: ($) => seq($._repeat_head, hid($, '_routine_statement_list'), $._repeat_tail),
    [k('loop_statement')]: ($) => seq($._loop_head, hid($, '_routine_statement_list'), $._loop_tail),
  };
}

/** @param {GrammarSymbols<string>} $ */
function lblHead($) {
  return seq($._sp_capture_label, field('label', $._label_identifier), ':');
}

/** @param {GrammarSymbols<string>} $ */
function endLbl($) {
  return choice(
    seq($._sp_match_end_label, field('end_label', $._label_identifier), $._sp_label_pop),
    $._sp_label_pop_no_end
  );
}

export default grammar({
  name: 'mysql',

  extras: ($) => [/[\t\n\v\f\r ]+/, /\uFEFF/, $.comment, $._version_comment_start, $._version_comment_end, $._illegal],

  externals: ($) => [
    $.comment,
    $._recovery_comment,
    $._version_comment_start,
    $._version_comment_end,
    $._string_segment,
    $._national_string_segment,
    $.charset_introducer,
    $._binary_charset_introducer,
    $._quoted_hex_literal,
    $._nonzero_quoted_hex_literal,
    $._quoted_bit_literal,
    $.user_variable,
    $._sys_var_read_scope,
    $._sys_var_persist_scope,
    $._sys_var_rvalue_head,
    $._sys_var_lvalue_head,
    $._sys_var_prefix_segment,
    $._sys_var_rvalue_segment,
    $._sys_var_ident_segment,
    $._sys_var_lvalue_segment,
    $._sys_var_dot_prefix,
    $._sys_var_dot_seg,
    $._bit_width_literal,
    $._year_width_literal,
    $._fsp_int_literal,
    $._zero_only_tok,
    $._one_only_tok,
    $._real_zero_or_one_tok,
    $._key_algo_tok,
    $._binlog_ext_tok,
    $._uint16_tok,
    $._nonzero_uint16_tok,
    $._uint32_tok,
    $._now_func_name,
    $._curtime_func_name,
    $._sysdate_func_name,
    $._zero_arg_func_name,
    $._date_add_sub_func_name,
    $._adddate_subdate_func_name,
    $._cast_func_name,
    $._count_func_name,
    $._group_concat_func_name,
    $._json_objectagg_func_name,
    $._window_distinct_agg_func_name,
    $._sum_func_name,
    $._all_only_agg_func_name,
    $._trim_func_name,
    $._substring_func_name,
    $._extract_func_name,
    $._position_func_name,
    $._rollup_func_head,
    $._explain_format_json,
    $._explain_format_other,
    $.quoted_identifier,
    $._const_quoted_identifier,
    $._digit_identifier,
    $._host_name,
    $._statement_terminator,
    $._end_of_input,
    $._sqlstate_literal,
    $._source_password_literal,
    $._uuid_string_literal,
    $._signal_first_item_name,
    $._signal_next_item_name,
    $._sp_routine_reset,
    $._sp_scope_push,
    $._sp_scope_pop,
    $._sp_capture_first_ident,
    $._sp_capture_next_ident,
    $._sp_commit_vars,
    $._sp_capture_label,
    $._sp_activate_block_label,
    $._sp_activate_loop_label,
    $._sp_match_end_label,
    $._sp_label_pop,
    $._sp_label_pop_no_end,
    $._sp_handler_barrier_push,
    $._sp_handler_barrier_pop,
    $._sp_check_leave_label,
    $._sp_check_iterate_label,
    $._sp_local_ident,
    $._sp_local_quoted_ident,
    $._illegal_token,
    '.',
    $._dot_context,
    $._unreachable,
  ],

  word: ($) => $.identifier,

  reserved: {
    global: () => reservedPatterns(),
    function_name: () => [
      ...reservedPatterns([...SPECIAL_FUNCTION_NAMES, ...TEMPORAL_LITERAL_KEYWORDS]),
      NONCONSTANT_FUNCTION_PATTERN(),
    ],
    role: () => reservedPatterns(RESTRICTED_ROLE_KEYWORDS),
    label: () => reservedPatterns(RESTRICTED_LABEL_KEYWORDS),
    lvalue: () => reservedPatterns(RESTRICTED_LVALUE_KEYWORDS),
  },

  supertypes: ($) => [$._statement],

  conflicts: ($) => [
    [$._revoke_all_privilege, $._static_non_column_privilege],
    [$._column_capable_privilege, $._role_name],
    [$._non_modifier_alter_action],
    [$.references_clause],
    [$.partition_by_clause_ddl],
    [$.group_by_clause],
    [$.check_constraint_body],
    [$._no_limit_select_no_into, $._no_limit_parenthesized_query],
    [$._has_limit_select_no_into, $._has_limit_parenthesized_query],
  ],

  rules: {
    source_file: ($) =>
      seq(
        optional(choice($._statement, $._reserved_only)),
        repeat(seq(alias($._statement_terminator, ';'), optional(choice($._statement, $._reserved_only)))),
        $._end_of_input
      ),

    // Defined before `identifier` so these reserved words take lexical priority over `word` (`identifier`).
    _reserved_only: ($) =>
      seq(choice(...UNUSED_RESERVED_WORDS.map(keyword)), $._unreachable, optional($._recovery_comment)),

    _illegal: ($) => seq($._illegal_token, $._unreachable),

    _statement: ($) =>
      choice(
        ...commonStatements($),
        $.begin_statement,
        $.get_diagnostics_statement,
        $.signal_statement,
        $.resignal_statement
      ),

    // =========================================================================
    // Queries & SELECT
    // =========================================================================

    ...buildScopedRules(false),

    _union_or_except_operator: ($) =>
      seq(choice(keyword('UNION'), keyword('EXCEPT')), optional(choice(keyword('ALL'), $._distinct_keyword))),

    _intersect_operator: ($) => seq(keyword('INTERSECT'), optional(choice(keyword('ALL'), $._distinct_keyword))),

    table_value_statement: ($) => seq(keyword('TABLE'), field('table', $.qualified_name)),

    _inner_select_option: () =>
      choice(keyword('STRAIGHT_JOIN'), keyword('SQL_SMALL_RESULT'), keyword('SQL_BIG_RESULT'), keyword('SQL_NO_CACHE')),

    _outer_only_select_option: () =>
      choice(keyword('HIGH_PRIORITY'), keyword('SQL_BUFFER_RESULT'), keyword('SQL_CALC_FOUND_ROWS')),

    _outer_select_option: ($) => choice($._inner_select_option, $._outer_only_select_option),

    _inner_base_opts: ($) => choice($._inner_select_option, seq($._inner_base_opts, $._inner_select_option)),

    _inner_all_modifiers: ($) =>
      choice(
        seq(optional($._inner_base_opts), keyword('ALL')),
        seq($._inner_all_modifiers, choice($._inner_select_option, keyword('ALL')))
      ),

    _inner_distinct_modifiers: ($) =>
      choice(
        seq(optional($._inner_base_opts), $._distinct_keyword),
        seq($._inner_distinct_modifiers, choice($._inner_select_option, $._distinct_keyword))
      ),

    _inner_select_modifiers: ($) => choice($._inner_base_opts, $._inner_all_modifiers, $._inner_distinct_modifiers),

    _outer_base_opts: ($) => choice($._outer_select_option, seq($._outer_base_opts, $._outer_select_option)),

    _outer_all_modifiers: ($) =>
      choice(
        seq(optional($._outer_base_opts), keyword('ALL')),
        seq($._outer_all_modifiers, choice($._outer_select_option, keyword('ALL')))
      ),

    _outer_distinct_modifiers: ($) =>
      choice(
        seq(optional($._outer_base_opts), $._distinct_keyword),
        seq($._outer_distinct_modifiers, choice($._outer_select_option, $._distinct_keyword))
      ),

    _outer_select_modifiers: ($) => choice($._outer_base_opts, $._outer_all_modifiers, $._outer_distinct_modifiers),

    table_columns: ($) =>
      seq(
        choice(
          field('table', $._identifier),
          seq(field('schema', $._identifier), '.', field('table', $._dot_identifier))
        ),
        '.',
        '*'
      ),

    _column_alias: ($) => choice(seq(keyword('AS'), field('alias', $._alias_name)), field('alias', $._alias_name)),

    _alias_name: ($) => choice($._identifier, alias($._string_segment, $.string_literal)),

    _table_alias: ($) => seq(optional(keyword('AS')), field('alias', $._identifier)),

    into_clause: ($) =>
      seq(
        keyword('INTO'),
        choice(
          seq(
            keyword('OUTFILE'),
            field('file', $.string_literal),
            optional($._charset_clause),
            optional($._load_field_or_line_options)
          ),
          seq(keyword('DUMPFILE'), field('file', $.string_literal)),
          commaSep1(choice($.user_variable, $._identifier))
        )
      ),

    table: ($) =>
      seq(
        field('name', $.qualified_name),
        optional($.partition_names_clause),
        optional($._table_alias),
        repeat(alias($._ignore_index_hint, $.index_hint)),
        optional(
          choice(
            seq(
              alias($._use_index_hint, $.index_hint),
              repeat(choice(alias($._ignore_index_hint, $.index_hint), alias($._use_index_hint, $.index_hint)))
            ),
            seq(
              alias($._force_index_hint, $.index_hint),
              repeat(choice(alias($._ignore_index_hint, $.index_hint), alias($._force_index_hint, $.index_hint)))
            )
          )
        ),
        optional($.tablesample_clause)
      ),

    tablesample_clause: ($) =>
      seq(
        keyword('TABLESAMPLE'),
        choice(keyword('SYSTEM'), keyword('BERNOULLI')),
        '(',
        choice($.numeric_literal, $.user_variable, $.placeholder),
        ')'
      ),

    partition_names_clause: ($) => seq(keyword('PARTITION'), '(', commaSep1($._identifier), ')'),

    _index_hint_head: () =>
      seq(
        choice(keyword('INDEX'), keyword('KEY')),
        optional(seq(keyword('FOR'), choice(keyword('JOIN'), keywords('ORDER BY'), keywords('GROUP BY'))))
      ),

    _use_index_hint: ($) =>
      seq(keyword('USE'), $._index_hint_head, '(', commaSep(choice($._identifier, keyword('PRIMARY'))), ')'),

    _ignore_index_hint: ($) =>
      seq(keyword('IGNORE'), $._index_hint_head, '(', commaSep1(choice($._identifier, keyword('PRIMARY'))), ')'),

    _force_index_hint: ($) =>
      seq(keyword('FORCE'), $._index_hint_head, '(', commaSep1(choice($._identifier, keyword('PRIMARY'))), ')'),

    _json_table_tail: ($) =>
      seq(field('path', $.string_literal), columnsSym(), '(', commaSep1($.json_table_column), ')'),

    json_table_column: ($) =>
      choice(
        seq(field('name', $._identifier), keywords('FOR ORDINALITY')),
        seq(
          field('name', $._identifier),
          $.data_type,
          optional(keyword('EXISTS')),
          keyword('PATH'),
          field('path', $.string_literal),
          optional($._json_table_on_empty_or_error)
        ),
        seq(keyword('NESTED'), optional(keyword('PATH')), $._json_table_tail)
      ),

    _outer_join_operator: () =>
      seq(choice(keyword('LEFT'), keyword('RIGHT')), optional(keyword('OUTER')), keyword('JOIN')),

    _natural_join_operator: () =>
      seq(
        keyword('NATURAL'),
        optional(choice(keyword('INNER'), seq(choice(keyword('LEFT'), keyword('RIGHT')), optional(keyword('OUTER'))))),
        keyword('JOIN')
      ),

    _update_head: () => seq(keyword('UPDATE'), optional(keyword('LOW_PRIORITY')), optional(keyword('IGNORE'))),

    _delete_head: () =>
      seq(keyword('DELETE'), repeat(choice(keyword('LOW_PRIORITY'), keyword('QUICK'), keyword('IGNORE')))),

    _delete_targets: ($) => commaSep1($.delete_target),

    _single_delete_target: ($) =>
      seq(field('table', $.qualified_name), optional($._table_alias), optional($.partition_names_clause)),

    _sysvar_assignment_lhs: ($) =>
      seq(
        choice(
          seq(
            optional(
              choice(
                keyword('GLOBAL'),
                keyword('SESSION'),
                keyword('LOCAL'),
                keyword('PERSIST'),
                keyword('PERSIST_ONLY')
              )
            ),
            field('variable', alias($._lvalue_sysvar_name, $.column_reference))
          ),
          field('variable', alias($._set_system_variable, $.system_variable))
        ),
        choice('=', ':=')
      ),

    system_variable: ($) =>
      choice(
        seq($._sys_var_read_scope, choice($._sys_var_rvalue_tail, seq($._sys_var_prefix_tail, $._sys_var_ident_tail))),
        seq($._sys_var_persist_scope, $._sys_var_rvalue_tail),
        seq($._sys_var_rvalue_head, optional($._sys_var_ident_tail))
      ),

    _set_system_variable: ($) =>
      choice(
        seq(
          choice($._sys_var_read_scope, $._sys_var_persist_scope),
          choice($._sys_var_lvalue_tail, seq($._sys_var_prefix_tail, $._sys_var_lvalue_tail))
        ),
        seq($._sys_var_lvalue_head, optional($._sys_var_lvalue_tail))
      ),

    _sys_var_prefix_tail: ($) => choice($._sys_var_dot_prefix, seq('.', $._sys_var_prefix_segment)),

    _sys_var_rvalue_tail: ($) => choice($._sys_var_dot_seg, seq('.', $._sys_var_rvalue_segment)),

    _sys_var_ident_tail: ($) => choice($._sys_var_dot_seg, seq('.', $._sys_var_ident_segment)),

    _sys_var_lvalue_tail: ($) => choice($._sys_var_dot_seg, seq('.', $._sys_var_lvalue_segment)),

    _json_table_on_empty_or_error: ($) =>
      choice(
        seq($._json_table_on_empty, optional($._json_table_on_error)),
        seq($._json_table_on_error, optional($._json_table_on_empty))
      ),

    _json_table_on_empty: ($) => seq($._json_table_on_response, keywords('ON EMPTY')),

    _json_table_on_error: ($) => seq($._json_table_on_response, keywords('ON ERROR')),

    _json_table_on_response: ($) =>
      choice(
        keyword('NULL'),
        keyword('ERROR'),
        seq(
          keyword('DEFAULT'),
          choice(
            alias($._text_string_literal, $.string_literal),
            alias($._introduced_hex_literal, $.hex_literal),
            alias($._introduced_bit_literal, $.bit_literal)
          )
        )
      ),

    _json_on_empty: ($) => seq($._json_on_response, keywords('ON EMPTY')),

    _json_on_error: ($) => seq($._json_on_response, keywords('ON ERROR')),

    _json_on_response: ($) => choice(keyword('NULL'), keyword('ERROR'), seq(keyword('DEFAULT'), $._signed_literal)),

    _signed_literal: ($) => choice($._non_null_literal, alias($._signed_num_literal, $.unary_expression)),

    _signed_num_literal: ($) => seq(field('operator', choice('+', '-')), field('operand', $.numeric_literal)),

    _limit_value: ($) =>
      choice(
        alias($._uint64_literal, $.numeric_literal),
        $.placeholder,
        $._sp_declared_ident,
        seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),

    locking_clause: ($) =>
      choice(
        seq(
          keyword('FOR'),
          choice(keyword('UPDATE'), keyword('SHARE')),
          optional(seq(keyword('OF'), commaSep1($.qualified_name))),
          optional(choice(keyword('NOWAIT'), keywords('SKIP LOCKED')))
        ),
        keywords('LOCK IN SHARE MODE')
      ),

    // =========================================================================
    // Data Manipulation (INSERT, REPLACE, UPDATE, DELETE, LOAD)
    // =========================================================================

    _insert_column_list: ($) => seq('(', commaSep($.column_reference), ')'),

    _insert_row_alias: ($) => seq(keyword('AS'), field('alias', $._identifier), optional($.column_list)),

    delete_target: ($) =>
      choice(
        seq(field('table', $._identifier), optional(seq('.', '*'))),
        seq(field('schema', $._identifier), '.', field('table', $._dot_identifier), optional(seq('.', '*')))
      ),

    _load_field_or_line_options: ($) => choice(seq($._fields_clause, optional($._lines_clause)), $._lines_clause),

    _fields_clause: ($) =>
      seq(
        choice(keyword('FIELDS'), keyword('COLUMNS')),
        repeat1(
          choice(
            seq(keywords('TERMINATED BY'), $.string_literal),
            seq(optional(keyword('OPTIONALLY')), keywords('ENCLOSED BY'), $.string_literal),
            seq(keywords('ESCAPED BY'), $.string_literal)
          )
        )
      ),

    _lines_clause: ($) =>
      seq(
        keyword('LINES'),
        repeat1(
          choice(seq(keywords('STARTING BY'), $.string_literal), seq(keywords('TERMINATED BY'), $.string_literal))
        )
      ),

    import_table_statement: ($) => seq(keywords('IMPORT TABLE FROM'), commaSep1($.string_literal)),

    // =========================================================================
    // DDL: Databases, Tables, Indexes, Views
    // =========================================================================

    create_database_statement: ($) =>
      seq(
        keyword('CREATE'),
        choice(keyword('DATABASE'), keyword('SCHEMA')),
        optional($.if_not_exists),
        field('name', $._identifier),
        repeat($.database_option)
      ),

    alter_database_statement: ($) =>
      seq(
        keyword('ALTER'),
        choice(keyword('DATABASE'), keyword('SCHEMA')),
        optional(field('name', $._identifier)),
        choice(
          seq(repeat1($.database_option), optional(choice($._db_read_only_on_tail, $._db_read_only_off_tail))),
          $._db_read_only_on_tail,
          $._db_read_only_off_tail
        )
      ),

    _db_read_only_on_tail: ($) =>
      seq(
        alias($._db_read_only_on, $.database_option),
        repeat(choice($.database_option, alias($._db_read_only_on, $.database_option)))
      ),

    _db_read_only_off_tail: ($) =>
      seq(
        alias($._db_read_only_off, $.database_option),
        repeat(choice($.database_option, alias($._db_read_only_off, $.database_option)))
      ),

    _db_read_only_on: ($) => seq(keywords('READ ONLY'), optionalEq(alias($._one_only_tok, $.numeric_literal))),

    _db_read_only_off: ($) =>
      seq(keywords('READ ONLY'), optionalEq(choice(keyword('DEFAULT'), alias($._zero_only_tok, $.numeric_literal)))),

    drop_database_statement: ($) =>
      seq(
        keyword('DROP'),
        choice(keyword('DATABASE'), keyword('SCHEMA')),
        optional($.if_exists),
        field('name', $._identifier)
      ),

    database_option: ($) =>
      choice(
        seq(optional(keyword('DEFAULT')), $._charset_clause),
        seq(optional(keyword('DEFAULT')), keyword('COLLATE'), optionalEq($._collation_name)),
        seq(optional(keyword('DEFAULT')), keyword('ENCRYPTION'), optionalEq($.string_literal))
      ),

    use_statement: ($) => seq(keyword('USE'), field('database', $._identifier)),

    if_not_exists: () => keywords('IF NOT EXISTS'),

    if_exists: () => keywords('IF EXISTS'),

    _create_definition: ($) => choice($.column_definition, $.table_constraint),

    column_definition: ($) => seq(field('name', $._identifier), $.data_type, repeat($._column_attribute)),

    _column_attribute: ($) =>
      choice(
        keyword('NULL'),
        seq(keyword('NOT'), choice(keyword('NULL'), keyword('SECONDARY'))),
        $.default_clause,
        keyword('VISIBLE'),
        keyword('INVISIBLE'),
        keyword('AUTO_INCREMENT'),
        keywords('SERIAL DEFAULT VALUE'),
        prec.right(seq(keyword('UNIQUE'), optional(keyword('KEY')))),
        seq(optional(keyword('PRIMARY')), keyword('KEY')),
        seq(keyword('COMMENT'), $.string_literal),
        seq(keyword('COLLATE'), $._collation_name),
        seq(keyword('COLUMN_FORMAT'), choice(keyword('FIXED'), keyword('DYNAMIC'), keyword('DEFAULT'))),
        seq(keyword('ENGINE_ATTRIBUTE'), optionalEq($.string_literal)),
        seq(keyword('SECONDARY_ENGINE_ATTRIBUTE'), optionalEq($.string_literal)),
        seq(keyword('STORAGE'), choice(keyword('DISK'), keyword('MEMORY'), keyword('DEFAULT'))),
        seq(keyword('SRID'), $.numeric_literal),
        seq(keywords('ON UPDATE'), $._current_timestamp_value),
        $.generated_column_clause,
        $.references_clause,
        seq(optional($.constraint_name), $.check_constraint_body)
      ),

    default_clause: ($) =>
      seq(
        keyword('DEFAULT'),
        field(
          'value',
          choice(
            $._literal,
            $._current_timestamp_value,
            seq(choice('+', '-'), $.numeric_literal),
            seq('(', $._expression, ')')
          )
        )
      ),

    _current_timestamp_value: ($) =>
      choice(
        seq(
          choice(keyword('CURRENT_TIMESTAMP'), keyword('LOCALTIME'), keyword('LOCALTIMESTAMP')),
          optional(seq('(', optional($._fsp_literal), ')'))
        ),
        seq($._now_func_name, '(', optional($._fsp_literal), ')')
      ),

    generated_column_clause: ($) =>
      seq(
        optional(keywords('GENERATED ALWAYS')),
        keyword('AS'),
        '(',
        $._expression,
        ')',
        optional(choice(keyword('VIRTUAL'), keyword('STORED')))
      ),

    constraint_name: ($) => seq(keyword('CONSTRAINT'), optional(field('name', $._identifier))),

    table_constraint: ($) =>
      choice(
        seq(
          optional($.constraint_name),
          choice(keywords('PRIMARY KEY'), seq(keyword('UNIQUE'), optional(choice(keyword('INDEX'), keyword('KEY'))))),
          optional($._opt_index_name_and_type),
          $._key_parts,
          repeat($.index_option)
        ),
        seq(
          choice(keyword('INDEX'), keyword('KEY')),
          optional($._opt_index_name_and_type),
          $._key_parts,
          repeat($.index_option)
        ),
        seq(
          keyword('FULLTEXT'),
          optional(choice(keyword('INDEX'), keyword('KEY'))),
          optional(field('name', $._identifier)),
          $._key_parts,
          repeat(alias($._fulltext_index_option, $.index_option))
        ),
        seq(
          keyword('SPATIAL'),
          optional(choice(keyword('INDEX'), keyword('KEY'))),
          optional(field('name', $._identifier)),
          $._key_parts,
          repeat(alias($._common_index_option, $.index_option))
        ),
        seq(
          optional($.constraint_name),
          keywords('FOREIGN KEY'),
          optional(field('index', $._identifier)),
          $.column_list,
          $.references_clause
        ),
        seq(optional($.constraint_name), $.check_constraint_body)
      ),

    check_constraint_body: ($) =>
      seq(keyword('CHECK'), '(', $._expression, ')', optional(seq(optional(keyword('NOT')), keyword('ENFORCED')))),

    references_clause: ($) =>
      seq(
        keyword('REFERENCES'),
        field('table', $.qualified_name),
        optional($.column_list),
        optional($._fk_match),
        optional(
          choice(seq($._fk_on_delete, optional($._fk_on_update)), seq($._fk_on_update, optional($._fk_on_delete)))
        )
      ),

    _fk_match: () => seq(keyword('MATCH'), choice(keyword('FULL'), keyword('PARTIAL'), keyword('SIMPLE'))),

    _fk_on_delete: ($) => seq(keywords('ON DELETE'), $._fk_action),

    _fk_on_update: ($) => seq(keywords('ON UPDATE'), $._fk_action),

    _fk_action: () =>
      choice(
        keyword('RESTRICT'),
        keyword('CASCADE'),
        keywords('SET NULL'),
        keywords('NO ACTION'),
        keywords('SET DEFAULT')
      ),

    _key_parts: ($) => seq('(', commaSep1($.key_part), ')'),

    key_part: ($) =>
      seq(
        choice(
          seq(field('column', $._identifier), optional(seq('(', $.numeric_literal, ')'))),
          seq('(', $._expression, ')')
        ),
        optional(choice(keyword('ASC'), keyword('DESC')))
      ),

    _opt_index_name_and_type: ($) =>
      choice(seq(field('name', $._identifier), optional($.index_type)), alias($._using_index_type, $.index_type)),

    index_type: ($) => seq(choice(keyword('USING'), keyword('TYPE')), $._index_method),

    _using_index_type: ($) => seq(keyword('USING'), $._index_method),

    _index_method: () => choice(keyword('BTREE'), keyword('RTREE'), keyword('HASH')),

    index_option: ($) => choice($._common_index_option, $.index_type),

    _fulltext_index_option: ($) => choice($._common_index_option, seq(keywords('WITH PARSER'), $._identifier)),

    _common_index_option: ($) =>
      choice(
        seq(keyword('KEY_BLOCK_SIZE'), optionalEq($._ulong_num)),
        seq(keyword('COMMENT'), $.string_literal),
        keyword('VISIBLE'),
        keyword('INVISIBLE'),
        seq(keyword('ENGINE_ATTRIBUTE'), optionalEq($.string_literal)),
        seq(keyword('SECONDARY_ENGINE_ATTRIBUTE'), optionalEq($.string_literal))
      ),

    _table_options: ($) => seq($.table_option, repeat(seq(optional(','), $.table_option))),

    table_option: ($) =>
      choice(
        seq(keyword('ENGINE'), optionalEq($._identifier_or_string)),
        seq(keyword('SECONDARY_ENGINE'), optionalEq(choice(keyword('NULL'), $._identifier_or_string))),
        seq(keyword('AUTO_INCREMENT'), optionalEq($.numeric_literal)),
        seq(keyword('AUTOEXTEND_SIZE'), optionalEq($._identifier_or_number)),
        seq(keyword('AVG_ROW_LENGTH'), optionalEq(alias($._uint32_tok, $.numeric_literal))),
        seq(optional(keyword('DEFAULT')), $._charset_clause),
        seq(choice(keyword('CHECKSUM'), keyword('TABLE_CHECKSUM')), optionalEq($._ulong_num)),
        seq(optional(keyword('DEFAULT')), keyword('COLLATE'), optionalEq($._collation_name)),
        seq(keyword('COMMENT'), optionalEq($.string_literal)),
        seq(keyword('COMPRESSION'), optionalEq($.string_literal)),
        seq(keyword('CONNECTION'), optionalEq($.string_literal)),
        seq(choice(keyword('DATA'), keyword('INDEX')), keyword('DIRECTORY'), optionalEq($.string_literal)),
        seq(keyword('DELAY_KEY_WRITE'), optionalEq($._ulong_num)),
        seq(keyword('ENCRYPTION'), optionalEq($.string_literal)),
        seq(keyword('ENGINE_ATTRIBUTE'), optionalEq($.string_literal)),
        seq(keyword('SECONDARY_ENGINE_ATTRIBUTE'), optionalEq($.string_literal)),
        seq(keyword('INSERT_METHOD'), optionalEq(choice(keyword('NO'), keyword('FIRST'), keyword('LAST')))),
        seq(keyword('KEY_BLOCK_SIZE'), optionalEq(alias($._uint16_tok, $.numeric_literal))),
        seq(keyword('MAX_ROWS'), optionalEq($.numeric_literal)),
        seq(keyword('MIN_ROWS'), optionalEq($.numeric_literal)),
        seq(
          choice(keyword('PACK_KEYS'), keyword('STATS_AUTO_RECALC'), keyword('STATS_PERSISTENT')),
          optionalEq($._ternary_option)
        ),
        seq(keyword('PASSWORD'), optionalEq($.string_literal)),
        seq(
          keyword('ROW_FORMAT'),
          optionalEq(
            choice(
              keyword('DEFAULT'),
              keyword('DYNAMIC'),
              keyword('FIXED'),
              keyword('COMPRESSED'),
              keyword('REDUNDANT'),
              keyword('COMPACT')
            )
          )
        ),
        seq(
          keyword('STATS_SAMPLE_PAGES'),
          optionalEq(choice(keyword('DEFAULT'), alias($._nonzero_uint16_tok, $.numeric_literal)))
        ),
        seq(keyword('TABLESPACE'), optionalEq($._identifier)),
        seq(keyword('STORAGE'), choice(keyword('DISK'), keyword('MEMORY'))),
        seq(keyword('UNION'), optionalEq(seq('(', commaSep($.qualified_name), ')'))),
        keywords('START TRANSACTION')
      ),

    _ternary_option: ($) => choice(keyword('DEFAULT'), $._zero_or_one_literal),

    _char_sym: () => charSym(),

    _character_set_kw: ($) => choice(seq($._char_sym, keyword('SET')), keyword('CHARSET')),

    _charset_clause: ($) => seq($._character_set_kw, optionalEq(choice($._charset_name, keyword('DEFAULT')))),

    _identifier_or_string: ($) => choice($._identifier, $.string_literal),

    _collation_name: ($) => choice($._identifier_or_string, keyword('BINARY')),

    _identifier_or_number: ($) => choice($._identifier, $.numeric_literal),

    partition_by_clause_ddl: ($) =>
      seq(
        keywords('PARTITION BY'),
        choice(
          seq(optional(keyword('LINEAR')), keyword('HASH'), '(', $._expression, ')'),
          $._key_partition_spec,
          seq(
            choice(keyword('RANGE'), keyword('LIST')),
            choice(seq('(', $._expression, ')'), seq(columnsSym(), '(', commaSep1($._identifier), ')'))
          )
        ),
        optional(seq(keyword('PARTITIONS'), $._positive_real_ulong_num)),
        optional(
          seq(
            keywords('SUBPARTITION BY'),
            choice(seq(optional(keyword('LINEAR')), keyword('HASH'), '(', $._expression, ')'), $._key_partition_spec),
            optional(seq(keyword('SUBPARTITIONS'), $._positive_real_ulong_num))
          )
        ),
        optional(seq('(', commaSep1($.partition_definition), ')'))
      ),

    _key_partition_spec: ($) =>
      seq(
        optional(keyword('LINEAR')),
        keyword('KEY'),
        optional(seq(keyword('ALGORITHM'), '=', alias($._key_algo_tok, $.numeric_literal))),
        '(',
        commaSep($._identifier),
        ')'
      ),

    partition_definition: ($) =>
      seq(
        keyword('PARTITION'),
        field('name', $._identifier),
        optional(
          seq(
            keyword('VALUES'),
            choice(
              seq(
                keywords('LESS THAN'),
                choice(keyword('MAXVALUE'), seq('(', commaSep1(choice($._expression, keyword('MAXVALUE'))), ')'))
              ),
              seq(keyword('IN'), '(', commaSep1($._expression), ')')
            )
          )
        ),
        repeat(alias($._partition_option, $.table_option)),
        optional(seq('(', commaSep1($.subpartition_definition), ')'))
      ),

    subpartition_definition: ($) =>
      seq(keyword('SUBPARTITION'), field('name', $._alias_name), repeat(alias($._partition_option, $.table_option))),

    _partition_option: ($) =>
      choice(
        seq(keyword('TABLESPACE'), optionalEq($._identifier)),
        seq(optional(keyword('STORAGE')), keyword('ENGINE'), optionalEq($._alias_name)),
        seq(keyword('NODEGROUP'), optionalEq($._real_ulong_num)),
        seq(choice(keyword('MAX_ROWS'), keyword('MIN_ROWS')), optionalEq($._real_ulong_num)),
        seq(
          choice(keyword('DATA'), keyword('INDEX')),
          keyword('DIRECTORY'),
          optionalEq(alias($._string_segment, $.string_literal))
        ),
        seq(keyword('COMMENT'), optionalEq(alias($._string_segment, $.string_literal)))
      ),

    _real_ulong_num: ($) =>
      choice(
        alias($._uint64_literal, $.numeric_literal),
        alias($._bare_hex_literal, $.hex_literal),
        seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),

    // =========================================================================
    // Data Types
    // =========================================================================

    data_type: ($) =>
      prec.right(
        choice(
          // Numeric & bit types
          seq(keyword('BIT'), optional($._bit_field_length)),
          seq(
            choice(
              keyword('TINYINT'),
              keyword('SMALLINT'),
              keyword('MEDIUMINT'),
              keyword('MIDDLEINT'),
              keyword('INT'),
              keyword('INTEGER'),
              keyword('INT1'),
              keyword('INT2'),
              keyword('INT3'),
              keyword('INT4'),
              keyword('INT8'),
              keyword('BIGINT')
            ),
            optional($._field_length),
            optional($._field_options)
          ),
          keyword('BOOL'),
          keyword('BOOLEAN'),
          keyword('SERIAL'),
          seq(
            choice(decimalSym(), keyword('NUMERIC'), keyword('FIXED'), floatSym()),
            optional($._float_options),
            optional($._field_options)
          ),
          seq(
            choice(seq(doubleSym(), optional(keyword('PRECISION'))), keyword('REAL')),
            optional($._real_precision),
            optional($._field_options)
          ),
          // Temporal types
          keyword('DATE'),
          seq(
            choice(keyword('TIME'), keyword('DATETIME'), keyword('TIMESTAMP')),
            optional(seq('(', $._fsp_literal, ')'))
          ),
          seq(keyword('YEAR'), optional($._year_field_length), optional($._field_options)),
          // String & binary types
          seq(
            choice(
              seq(optional(keyword('NATIONAL')), charSym(), keyword('VARYING')),
              seq(optional(keyword('NATIONAL')), varcharSym()),
              seq(keyword('NCHAR'), choice(keyword('VARYING'), varcharSym())),
              keyword('NVARCHAR')
            ),
            $._field_length,
            repeat($._string_type_modifier)
          ),
          seq(
            choice(seq(optional(keyword('NATIONAL')), charSym()), keyword('NCHAR'), keyword('TEXT')),
            optional($._field_length),
            repeat($._string_type_modifier)
          ),
          seq(
            choice(
              keyword('TINYTEXT'),
              keyword('MEDIUMTEXT'),
              keyword('LONGTEXT'),
              seq(keyword('LONG'), optional(choice(varcharSym(), seq(charSym(), keyword('VARYING')))))
            ),
            repeat($._string_type_modifier)
          ),
          seq(keyword('VARBINARY'), $._field_length),
          seq(choice(keyword('BINARY'), keyword('BLOB')), optional($._field_length)),
          keyword('TINYBLOB'),
          keyword('MEDIUMBLOB'),
          keyword('LONGBLOB'),
          keywords('LONG VARBINARY'),
          seq(
            choice(keyword('ENUM'), keyword('SET')),
            '(',
            commaSep1($._text_string),
            ')',
            repeat($._string_type_modifier)
          ),
          // JSON & spatial types
          keyword('JSON'),
          keyword('GEOMETRY'),
          keyword('POINT'),
          keyword('LINESTRING'),
          keyword('POLYGON'),
          keyword('MULTIPOINT'),
          keyword('MULTILINESTRING'),
          keyword('MULTIPOLYGON'),
          keyword('GEOMETRYCOLLECTION'),
          keyword('GEOMCOLLECTION')
        )
      ),

    _field_options: () => repeat1(choice(keyword('SIGNED'), keyword('UNSIGNED'), keyword('ZEROFILL'))),

    _field_length: ($) =>
      seq(
        '(',
        choice(
          alias(choice($._uint64_literal, $._overflow_int_literal, $._decimal_literal), $.numeric_literal),
          seq($._float_literal, $._unreachable)
        ),
        ')'
      ),

    _bit_field_length: ($) => seq('(', alias($._bit_width_literal, $.numeric_literal), ')'),

    _year_field_length: ($) => seq('(', alias($._year_width_literal, $.numeric_literal), ')'),

    _fsp_literal: ($) => alias($._fsp_int_literal, $.numeric_literal),

    _uint_length_literal: ($) =>
      choice(
        alias($._uint64_literal, $.numeric_literal),
        seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),

    _real_precision: ($) => seq('(', $._uint_length_literal, ',', $._uint_length_literal, ')'),

    _float_options: ($) => choice($._field_length, $._real_precision),

    _string_type_modifier: ($) =>
      choice(
        keyword('BINARY'),
        keyword('ascii'),
        keyword('UNICODE'),
        keyword('BYTE'),
        $._charset_clause,
        seq(keyword('COLLATE'), $._collation_name)
      ),

    // =========================================================================
    // ALTER TABLE, DROP, RENAME, TRUNCATE, INDEX, VIEW
    // =========================================================================

    alter_table_statement: ($) =>
      seq(
        keywords('ALTER TABLE'),
        field('table', $.qualified_name),
        choice(
          alias($._standalone_alter_action, $.alter_table_action),
          seq(
            commaSep1(alias($._alter_commands_modifier, $.alter_table_action)),
            choice(
              seq(',', alias($._standalone_alter_action, $.alter_table_action)),
              seq(
                optional(
                  seq(
                    ',',
                    alias($._non_modifier_alter_action, $.alter_table_action),
                    repeat(seq(',', $.alter_table_action))
                  )
                ),
                optional($._alter_partition_options)
              )
            )
          ),
          seq(
            optional(
              seq(alias($._non_modifier_alter_action, $.alter_table_action), repeat(seq(',', $.alter_table_action)))
            ),
            optional($._alter_partition_options)
          )
        )
      ),

    _alter_partition_options: ($) => choice($.partition_by_clause_ddl, keywords('REMOVE PARTITIONING')),

    _alter_commands_modifier: ($) =>
      choice($._algorithm_or_lock_option, seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('VALIDATION'))),

    _standalone_alter_action: ($) =>
      choice(
        seq(
          choice(keyword('DISCARD'), keyword('IMPORT')),
          optional(seq(keyword('PARTITION'), choice(keyword('ALL'), commaSep1($._identifier)))),
          keyword('TABLESPACE')
        ),
        seq(
          keywords('ADD PARTITION'),
          optional($._binlog_modifier),
          optional(
            choice(
              seq('(', commaSep1($.partition_definition), ')'),
              seq(keyword('PARTITIONS'), $._positive_real_ulong_num)
            )
          )
        ),
        seq(keywords('DROP PARTITION'), commaSep1($._identifier)),
        seq(keywords('TRUNCATE PARTITION'), choice(keyword('ALL'), commaSep1($._identifier))),
        seq(
          choice(keyword('ANALYZE'), keyword('OPTIMIZE'), keyword('REBUILD')),
          keyword('PARTITION'),
          optional($._binlog_modifier),
          choice(keyword('ALL'), commaSep1($._identifier))
        ),
        seq(keywords('CHECK PARTITION'), choice(keyword('ALL'), commaSep1($._identifier)), repeat($._check_option)),
        seq(
          keywords('REPAIR PARTITION'),
          optional($._binlog_modifier),
          choice(keyword('ALL'), commaSep1($._identifier)),
          repeat($._repair_option)
        ),
        seq(keywords('COALESCE PARTITION'), optional($._binlog_modifier), $._real_ulong_num),
        seq(
          keywords('REORGANIZE PARTITION'),
          optional($._binlog_modifier),
          optional(seq(commaSep1($._identifier), keyword('INTO'), '(', commaSep1($.partition_definition), ')'))
        ),
        seq(
          keywords('EXCHANGE PARTITION'),
          $._identifier,
          keywords('WITH TABLE'),
          $.qualified_name,
          optional(seq(choice(keyword('WITH'), keyword('WITHOUT')), keyword('VALIDATION')))
        ),
        seq(choice(keyword('SECONDARY_LOAD'), keyword('SECONDARY_UNLOAD')), optional($.partition_names_clause))
      ),

    alter_table_action: ($) => choice($._non_modifier_alter_action, $._alter_commands_modifier),

    _non_modifier_alter_action: ($) =>
      choice(
        repeat1($.table_option),
        seq(
          keyword('ADD'),
          choice(
            seq(optional(keyword('COLUMN')), $.column_definition, optional($._column_position)),
            seq(optional(keyword('COLUMN')), '(', commaSep1($._create_definition), ')'),
            $.table_constraint
          )
        ),
        seq(keyword('MODIFY'), optional(keyword('COLUMN')), $.column_definition, optional($._column_position)),
        seq(
          keyword('CHANGE'),
          optional(keyword('COLUMN')),
          field('old_name', $._identifier),
          $.column_definition,
          optional($._column_position)
        ),
        seq(
          keyword('RENAME'),
          choice(
            seq(keyword('COLUMN'), field('old_name', $._identifier), keyword('TO'), field('new_name', $._identifier)),
            seq(
              choice(keyword('INDEX'), keyword('KEY')),
              field('old_name', $._identifier),
              keyword('TO'),
              field('new_name', $._identifier)
            ),
            seq(optional(choice(keyword('TO'), keyword('AS'))), field('new_table', $.qualified_name))
          )
        ),
        seq(
          keyword('ALTER'),
          choice(
            seq(
              optional(keyword('COLUMN')),
              field('column', $._identifier),
              choice(
                seq(keyword('SET'), $.default_clause),
                keywords('DROP DEFAULT'),
                seq(keyword('SET'), choice(keyword('VISIBLE'), keyword('INVISIBLE')))
              )
            ),
            seq(
              choice(keyword('INDEX'), keyword('KEY')),
              field('index', $._identifier),
              choice(keyword('VISIBLE'), keyword('INVISIBLE'))
            ),
            seq(
              choice(keyword('CHECK'), keyword('CONSTRAINT')),
              field('constraint', $._identifier),
              optional(keyword('NOT')),
              keyword('ENFORCED')
            )
          )
        ),
        seq(
          keyword('DROP'),
          choice(
            keywords('PRIMARY KEY'),
            seq(choice(keyword('INDEX'), keyword('KEY')), field('index', $._identifier)),
            seq(keywords('FOREIGN KEY'), field('constraint', $._identifier)),
            seq(choice(keyword('CHECK'), keyword('CONSTRAINT')), field('constraint', $._identifier)),
            seq(
              optional(keyword('COLUMN')),
              field('column', $._identifier),
              optional(choice(keyword('RESTRICT'), keyword('CASCADE')))
            )
          )
        ),
        seq(keywords('CONVERT TO'), $._charset_clause, optional(seq(keyword('COLLATE'), $._collation_name))),
        keyword('FORCE'),
        seq(choice(keyword('DISABLE'), keyword('ENABLE')), keyword('KEYS')),
        seq(keywords('ORDER BY'), commaSep1(alias($._alter_ordering_term, $.ordering_term)))
      ),

    _binlog_modifier: () => choice(keyword('NO_WRITE_TO_BINLOG'), keyword('LOCAL')),

    _check_option: () =>
      choice(
        keywords('FOR UPGRADE'),
        keyword('QUICK'),
        keyword('FAST'),
        keyword('MEDIUM'),
        keyword('EXTENDED'),
        keyword('CHANGED')
      ),

    _repair_option: () => choice(keyword('QUICK'), keyword('EXTENDED'), keyword('USE_FRM')),

    _alter_ordering_term: ($) =>
      seq(field('value', $.column_reference), optional(choice(keyword('ASC'), keyword('DESC')))),

    _column_position: ($) => choice(keyword('FIRST'), seq(keyword('AFTER'), field('after', $._identifier))),

    _algorithm_or_lock_option: () =>
      choice(
        seq(
          keyword('ALGORITHM'),
          optionalEq(choice(keyword('DEFAULT'), keyword('INSTANT'), keyword('INPLACE'), keyword('COPY')))
        ),
        seq(
          keyword('LOCK'),
          optionalEq(choice(keyword('DEFAULT'), keyword('NONE'), keyword('SHARED'), keyword('EXCLUSIVE')))
        )
      ),

    _table_or_tables: () => choice(keyword('TABLE'), keyword('TABLES')),

    drop_table_statement: ($) =>
      seq(
        keyword('DROP'),
        optional(keyword('TEMPORARY')),
        $._table_or_tables,
        optional($.if_exists),
        commaSep1($.qualified_name),
        optional(choice(keyword('RESTRICT'), keyword('CASCADE')))
      ),

    rename_table_statement: ($) =>
      seq(
        keyword('RENAME'),
        $._table_or_tables,
        commaSep1(seq(field('from', $.qualified_name), keyword('TO'), field('to', $.qualified_name)))
      ),

    truncate_statement: ($) => seq(keyword('TRUNCATE'), optional(keyword('TABLE')), field('table', $.qualified_name)),

    create_index_statement: ($) =>
      seq(
        keyword('CREATE'),
        choice(
          seq(
            optional(keyword('UNIQUE')),
            keyword('INDEX'),
            field('name', $._identifier),
            optional($.index_type),
            $._index_on_target,
            repeat(choice($.index_option, $._algorithm_or_lock_option))
          ),
          seq(
            keyword('FULLTEXT'),
            keyword('INDEX'),
            field('name', $._identifier),
            $._index_on_target,
            repeat(choice(alias($._fulltext_index_option, $.index_option), $._algorithm_or_lock_option))
          ),
          seq(
            keyword('SPATIAL'),
            keyword('INDEX'),
            field('name', $._identifier),
            $._index_on_target,
            repeat(choice(alias($._common_index_option, $.index_option), $._algorithm_or_lock_option))
          )
        )
      ),

    _index_on_target: ($) => seq(keyword('ON'), field('table', $.qualified_name), $._key_parts),

    drop_index_statement: ($) =>
      seq(
        keywords('DROP INDEX'),
        field('name', $._identifier),
        keyword('ON'),
        field('table', $.qualified_name),
        repeat($._algorithm_or_lock_option)
      ),

    create_view_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(keywords('OR REPLACE')),
        optional($._view_algorithm),
        optional($.definer_clause),
        optional($._sql_security_clause),
        keyword('VIEW'),
        field('name', $.qualified_name),
        optional($.column_list),
        keyword('AS'),
        alias($._select_no_into, $.select_statement),
        optional($._view_check_option)
      ),

    alter_view_statement: ($) =>
      seq(
        keyword('ALTER'),
        optional($._view_algorithm),
        optional($.definer_clause),
        optional($._sql_security_clause),
        keyword('VIEW'),
        field('name', $.qualified_name),
        optional($.column_list),
        keyword('AS'),
        alias($._select_no_into, $.select_statement),
        optional($._view_check_option)
      ),

    _view_algorithm: () =>
      seq(keyword('ALGORITHM'), '=', choice(keyword('UNDEFINED'), keyword('MERGE'), keyword('TEMPTABLE'))),

    definer_clause: ($) => seq(keyword('DEFINER'), '=', $.account_name),

    _sql_security_clause: () => seq(keywords('SQL SECURITY'), choice(keyword('DEFINER'), keyword('INVOKER'))),

    _view_check_option: () =>
      seq(keyword('WITH'), optional(choice(keyword('CASCADED'), keyword('LOCAL'))), keywords('CHECK OPTION')),

    drop_view_statement: ($) =>
      seq(
        keywords('DROP VIEW'),
        optional($.if_exists),
        commaSep1($.qualified_name),
        optional(choice(keyword('RESTRICT'), keyword('CASCADE')))
      ),

    column_list: ($) => seq('(', commaSep1($._identifier), ')'),

    // =========================================================================
    // Stored Programs & Compound Statements
    // =========================================================================

    create_trigger_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($.definer_clause),
        keyword('TRIGGER'),
        $._sp_routine_reset,
        optional($.if_not_exists),
        field('name', $.qualified_name),
        choice(keyword('BEFORE'), keyword('AFTER')),
        choice(keyword('INSERT'), keyword('UPDATE'), keyword('DELETE')),
        keyword('ON'),
        field('table', $.qualified_name),
        keywords('FOR EACH ROW'),
        optional(seq(choice(keyword('FOLLOWS'), keyword('PRECEDES')), $.qualified_name)),
        $._routine_statement
      ),

    drop_trigger_statement: ($) =>
      seq(keywords('DROP TRIGGER'), optional($.if_exists), field('name', $.qualified_name)),

    create_procedure_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($.definer_clause),
        keyword('PROCEDURE'),
        optional($.if_not_exists),
        field('name', $.qualified_name),
        '(',
        $._sp_routine_reset,
        commaSep($.procedure_parameter),
        ')',
        repeat($.routine_characteristic),
        $._routine_statement
      ),

    procedure_parameter: ($) =>
      seq(
        optional(choice(keyword('IN'), keyword('OUT'), keyword('INOUT'))),
        $._sp_capture_first_ident,
        field('name', $._identifier),
        $._sp_commit_vars,
        $.data_type
      ),

    create_function_statement: ($) =>
      choice(
        seq(
          keyword('CREATE'),
          optional($.definer_clause),
          keyword('FUNCTION'),
          optional($.if_not_exists),
          field('name', $.qualified_name),
          '(',
          $._sp_routine_reset,
          commaSep($.function_parameter),
          ')',
          keyword('RETURNS'),
          $.data_type,
          repeat($.routine_characteristic),
          $._fn_routine_statement
        ),
        $._create_udf_statement
      ),

    _create_udf_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('AGGREGATE')),
        keyword('FUNCTION'),
        optional($.if_not_exists),
        field('name', $._identifier),
        keyword('RETURNS'),
        choice(keyword('STRING'), intSym(), keyword('REAL'), decimalSym()),
        keyword('SONAME'),
        field('soname', $.string_literal)
      ),

    function_parameter: ($) =>
      seq($._sp_capture_first_ident, field('name', $._identifier), $._sp_commit_vars, $.data_type),

    routine_characteristic: ($) =>
      choice(
        seq(keyword('COMMENT'), $.string_literal),
        keywords('LANGUAGE SQL'),
        seq(optional(keyword('NOT')), keyword('DETERMINISTIC')),
        keywords('CONTAINS SQL'),
        keywords('NO SQL'),
        keywords('READS SQL DATA'),
        keywords('MODIFIES SQL DATA'),
        $._sql_security_clause
      ),

    alter_routine_statement: ($) =>
      seq(
        keyword('ALTER'),
        choice(keyword('PROCEDURE'), keyword('FUNCTION')),
        field('name', $.qualified_name),
        repeat($.routine_characteristic)
      ),

    drop_routine_statement: ($) =>
      seq(
        keyword('DROP'),
        choice(keyword('PROCEDURE'), keyword('FUNCTION')),
        optional($.if_exists),
        field('name', $.qualified_name)
      ),

    create_event_statement: ($) =>
      seq(
        keyword('CREATE'),
        optional($.definer_clause),
        keyword('EVENT'),
        optional($.if_not_exists),
        field('name', $.qualified_name),
        $.event_schedule,
        optional(seq(keywords('ON COMPLETION'), optional(keyword('NOT')), keyword('PRESERVE'))),
        optional($._event_status),
        optional(seq(keyword('COMMENT'), $.string_literal)),
        keyword('DO'),
        $._sp_routine_reset,
        $._routine_statement
      ),

    alter_event_statement: ($) =>
      seq(
        $._alter_event_head,
        choice(
          seq($._alter_event_options_no_do, optional(seq(keyword('DO'), $._sp_routine_reset, $._routine_statement))),
          seq(keyword('DO'), $._sp_routine_reset, $._routine_statement)
        )
      ),

    _sp_alter_event_statement: ($) => seq($._alter_event_head, $._alter_event_options_no_do),

    _alter_event_head: ($) =>
      seq(keyword('ALTER'), optional($.definer_clause), keyword('EVENT'), field('name', $.qualified_name)),

    _alter_event_options_no_do: ($) =>
      choice(
        seq(
          $.event_schedule,
          optional($._event_on_completion),
          optional(seq(keywords('RENAME TO'), $.qualified_name)),
          optional($._event_status),
          optional(seq(keyword('COMMENT'), $.string_literal))
        ),
        seq(
          $._event_on_completion,
          optional(seq(keywords('RENAME TO'), $.qualified_name)),
          optional($._event_status),
          optional(seq(keyword('COMMENT'), $.string_literal))
        ),
        seq(
          keywords('RENAME TO'),
          $.qualified_name,
          optional($._event_status),
          optional(seq(keyword('COMMENT'), $.string_literal))
        ),
        seq($._event_status, optional(seq(keyword('COMMENT'), $.string_literal))),
        seq(keyword('COMMENT'), $.string_literal)
      ),

    _event_on_completion: () => seq(keywords('ON COMPLETION'), optional(keyword('NOT')), keyword('PRESERVE')),

    event_schedule: ($) =>
      seq(
        keywords('ON SCHEDULE'),
        choice(
          seq(keyword('AT'), $._expression),
          seq(
            keyword('EVERY'),
            $._expression,
            $.interval_unit,
            optional(seq(keyword('STARTS'), $._expression)),
            optional(seq(keyword('ENDS'), $._expression))
          )
        )
      ),

    _event_status: () =>
      choice(
        keyword('ENABLE'),
        seq(keyword('DISABLE'), optional(seq(keyword('ON'), choice(keyword('REPLICA'), keyword('SLAVE')))))
      ),

    drop_event_statement: ($) => seq(keywords('DROP EVENT'), optional($.if_exists), field('name', $.qualified_name)),

    create_tablespace_statement: ($) =>
      seq(
        keyword('CREATE'),
        choice(
          seq(
            keyword('TABLESPACE'),
            field('name', $._identifier),
            optional(seq(keywords('ADD DATAFILE'), $.string_literal)),
            optional(seq(keywords('USE LOGFILE GROUP'), $._identifier)),
            optional($._create_tablespace_option_list)
          ),
          seq(
            keywords('UNDO TABLESPACE'),
            field('name', $._identifier),
            keywords('ADD DATAFILE'),
            $.string_literal,
            optional($._undo_tablespace_option_list)
          )
        )
      ),

    alter_tablespace_statement: ($) =>
      seq(
        keyword('ALTER'),
        choice(
          seq(
            keyword('TABLESPACE'),
            field('name', $._identifier),
            choice(
              seq(
                choice(keyword('ADD'), keyword('DROP')),
                keyword('DATAFILE'),
                $.string_literal,
                optional($._alter_tablespace_option_list)
              ),
              seq(keywords('RENAME TO'), $._identifier),
              $._alter_tablespace_option_list
            )
          ),
          seq(
            keywords('UNDO TABLESPACE'),
            field('name', $._identifier),
            keyword('SET'),
            choice(keyword('ACTIVE'), keyword('INACTIVE')),
            optional($._undo_tablespace_option_list)
          )
        )
      ),

    _create_tablespace_option_list: ($) =>
      seq($._create_tablespace_option, repeat(seq(optional(','), $._create_tablespace_option))),

    _create_tablespace_option: ($) =>
      choice(
        $._alter_tablespace_option,
        seq(
          choice(keyword('EXTENT_SIZE'), keyword('FILE_BLOCK_SIZE'), keyword('NODEGROUP')),
          optionalEq($._identifier_or_number)
        ),
        seq(keyword('COMMENT'), optionalEq($.string_literal))
      ),

    _alter_tablespace_option_list: ($) =>
      seq($._alter_tablespace_option, repeat(seq(optional(','), $._alter_tablespace_option))),

    _alter_tablespace_option: ($) =>
      choice(
        seq(
          choice(keyword('INITIAL_SIZE'), keyword('AUTOEXTEND_SIZE'), keyword('MAX_SIZE')),
          optionalEq($._identifier_or_number)
        ),
        $._undo_tablespace_option,
        choice(keyword('WAIT'), keyword('NO_WAIT')),
        seq(keyword('ENCRYPTION'), optionalEq($.string_literal)),
        seq(keyword('ENGINE_ATTRIBUTE'), optionalEq($.string_literal))
      ),

    _undo_tablespace_option_list: ($) =>
      seq($._undo_tablespace_option, repeat(seq(optional(','), $._undo_tablespace_option))),

    _undo_tablespace_option: ($) =>
      seq(optional(keyword('STORAGE')), keyword('ENGINE'), optionalEq($._identifier_or_string)),

    drop_tablespace_statement: ($) =>
      seq(
        keyword('DROP'),
        optional(keyword('UNDO')),
        keyword('TABLESPACE'),
        field('name', $._identifier),
        optional(seq(keyword('ENGINE'), optionalEq($._identifier_or_string)))
      ),

    create_logfile_group_statement: ($) =>
      seq(
        keywords('CREATE LOGFILE GROUP'),
        field('name', $._identifier),
        keywords('ADD UNDOFILE'),
        $.string_literal,
        repeat($._logfile_group_option)
      ),

    alter_logfile_group_statement: ($) =>
      seq(
        keywords('ALTER LOGFILE GROUP'),
        field('name', $._identifier),
        keywords('ADD UNDOFILE'),
        $.string_literal,
        repeat($._logfile_group_option)
      ),

    _logfile_group_option: ($) =>
      choice(
        seq(
          choice(
            keyword('INITIAL_SIZE'),
            keyword('UNDO_BUFFER_SIZE'),
            keyword('REDO_BUFFER_SIZE'),
            keyword('NODEGROUP')
          ),
          optionalEq($._identifier_or_number)
        ),
        keyword('WAIT'),
        seq(keyword('COMMENT'), optionalEq($.string_literal)),
        seq(keyword('ENGINE'), optionalEq($._identifier_or_string))
      ),

    drop_logfile_group_statement: ($) =>
      seq(
        keywords('DROP LOGFILE GROUP'),
        field('name', $._identifier),
        optional(seq(keyword('ENGINE'), optionalEq($._identifier_or_string)))
      ),

    create_server_statement: ($) =>
      seq(
        keywords('CREATE SERVER'),
        field('name', $._identifier_or_string),
        keywords('FOREIGN DATA WRAPPER'),
        field('wrapper', $._identifier_or_string),
        $._server_options
      ),

    alter_server_statement: ($) =>
      seq(keywords('ALTER SERVER'), field('name', $._identifier_or_string), $._server_options),

    _server_options: ($) => seq(keyword('OPTIONS'), '(', commaSep1($._server_option), ')'),

    _server_option: ($) =>
      choice(
        seq(
          choice(
            keyword('HOST'),
            databaseSym(),
            keyword('USER'),
            keyword('PASSWORD'),
            keyword('SOCKET'),
            keyword('OWNER')
          ),
          $.string_literal
        ),
        seq(keyword('PORT'), $._ulong_num)
      ),

    drop_server_statement: ($) =>
      seq(keywords('DROP SERVER'), optional($.if_exists), field('name', $._identifier_or_string)),

    create_srs_statement: ($) =>
      seq(
        keyword('CREATE'),
        choice(
          seq(keywords('OR REPLACE'), keywords('SPATIAL REFERENCE SYSTEM')),
          seq(keywords('SPATIAL REFERENCE SYSTEM'), optional($.if_not_exists))
        ),
        field('srid', $.numeric_literal),
        repeat1($._srs_attribute)
      ),

    _srs_attribute: ($) =>
      choice(
        seq(keyword('NAME'), $.string_literal),
        seq(keyword('DEFINITION'), $.string_literal),
        seq(keyword('ORGANIZATION'), $.string_literal, keywords('IDENTIFIED BY'), $.numeric_literal),
        seq(keyword('DESCRIPTION'), $.string_literal)
      ),

    drop_srs_statement: ($) =>
      seq(keywords('DROP SPATIAL REFERENCE SYSTEM'), optional($.if_exists), field('srid', $.numeric_literal)),

    create_resource_group_statement: ($) =>
      seq(
        keywords('CREATE RESOURCE GROUP'),
        field('name', $._identifier),
        keyword('TYPE'),
        '=',
        choice(keyword('SYSTEM'), keyword('USER')),
        repeat($._resource_group_option)
      ),

    alter_resource_group_statement: ($) =>
      seq(
        keywords('ALTER RESOURCE GROUP'),
        field('name', $._identifier),
        repeat($._resource_group_option),
        optional(keyword('FORCE'))
      ),

    _resource_group_option: ($) =>
      choice(
        seq(keyword('VCPU'), optionalEq(commaSep1(seq($.numeric_literal, optional(seq('-', $.numeric_literal)))))),
        seq(keyword('THREAD_PRIORITY'), optionalEq(seq(optional(choice('+', '-')), $.numeric_literal))),
        keyword('ENABLE'),
        keyword('DISABLE')
      ),

    drop_resource_group_statement: ($) =>
      seq(keywords('DROP RESOURCE GROUP'), field('name', $._identifier), optional(keyword('FORCE'))),

    set_resource_group_statement: ($) =>
      seq(
        keywords('SET RESOURCE GROUP'),
        field('name', $._identifier),
        optional(seq(keyword('FOR'), commaSep1($.numeric_literal)))
      ),

    alter_instance_statement: ($) =>
      seq(
        keywords('ALTER INSTANCE'),
        choice(
          seq(choice(keyword('ENABLE'), keyword('DISABLE')), keywords('INNODB REDO_LOG')),
          seq(keyword('ROTATE'), choice(keyword('INNODB'), keyword('BINLOG')), keywords('MASTER KEY')),
          seq(
            keywords('RELOAD TLS'),
            optional(seq(keywords('FOR CHANNEL'), $._identifier)),
            optional(keywords('NO ROLLBACK ON ERROR'))
          ),
          keywords('RELOAD KEYRING')
        )
      ),

    ...buildRoutineBodyRules(false),
    ...buildRoutineBodyRules(true),

    _compound_head: ($) => seq(optional(lblHead($)), keyword('BEGIN'), $._sp_activate_block_label, $._sp_scope_push),

    _compound_tail: ($) => seq(keyword('END'), $._sp_scope_pop, endLbl($)),

    _declare_handler_head: ($) =>
      seq(
        keyword('DECLARE'),
        choice(keyword('CONTINUE'), keyword('EXIT')),
        keywords('HANDLER FOR'),
        commaSep1($._handler_condition_value),
        $._sp_handler_barrier_push
      ),

    _if_head: ($) => seq(keyword('IF'), field('condition', $._expression), keyword('THEN')),

    _elseif_head: ($) => seq(keyword('ELSEIF'), $._expression, keyword('THEN')),

    _case_head: ($) => seq(keyword('CASE'), optional(field('operand', $._expression))),

    _case_when_head: ($) => seq(keyword('WHEN'), $._expression, keyword('THEN')),

    _while_head: ($) =>
      seq(
        optional(lblHead($)),
        keyword('WHILE'),
        $._sp_activate_loop_label,
        field('condition', $._expression),
        keyword('DO')
      ),

    _while_tail: ($) => seq(keywords('END WHILE'), endLbl($)),

    _repeat_head: ($) => seq(optional(lblHead($)), keyword('REPEAT'), $._sp_activate_loop_label),

    _repeat_tail: ($) => seq(keyword('UNTIL'), field('condition', $._expression), keywords('END REPEAT'), endLbl($)),

    _loop_head: ($) => seq(optional(lblHead($)), keyword('LOOP'), $._sp_activate_loop_label),

    _loop_tail: ($) => seq(keywords('END LOOP'), endLbl($)),

    _sp_leaf_statement: ($) =>
      choice(
        $.leave_statement,
        $.iterate_statement,
        $.open_statement,
        $.fetch_statement,
        $.close_statement,
        $.get_diagnostics_statement,
        alias($._sp_signal_statement, $.signal_statement),
        alias($._sp_resignal_statement, $.resignal_statement),
        ...commonStatements($, true)
      ),

    _sp_var_or_cond_decl: ($) =>
      choice(
        seq(alias($._declare_var_statement, $.declare_statement), ';', $._sp_commit_vars),
        seq(alias($._declare_condition_statement, $.declare_statement), ';')
      ),

    _sp_cursor_decl: ($) => seq(alias($._declare_cursor_statement, $.declare_statement), ';'),

    _declare_condition_statement: ($) =>
      seq(
        keyword('DECLARE'),
        $._sp_capture_first_ident,
        field('condition', $._identifier),
        keywords('CONDITION FOR'),
        choice($._sqlstate_clause, $._sp_condition_number)
      ),

    _declare_cursor_statement: ($) =>
      seq(
        keyword('DECLARE'),
        $._sp_capture_first_ident,
        field('cursor', $._identifier),
        keywords('CURSOR FOR'),
        alias($._select_no_into, $.select_statement)
      ),

    _declare_var_statement: ($) =>
      seq(
        keyword('DECLARE'),
        $._sp_capture_first_ident,
        $._identifier,
        repeat(seq(',', $._sp_capture_next_ident, $._identifier)),
        $.data_type,
        optional(seq(keyword('DEFAULT'), field('value', $._expression)))
      ),

    _handler_condition_value: ($) =>
      choice(
        $._sqlstate_clause,
        keyword('SQLEXCEPTION'),
        keyword('SQLWARNING'),
        keywords('NOT FOUND'),
        $._sp_condition_number,
        $._identifier
      ),

    _sp_condition_number: ($) =>
      choice(
        alias($._nonzero_uint64_literal, $.numeric_literal),
        seq(choice($._zero_int_literal, $._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),

    leave_statement: ($) => seq(keyword('LEAVE'), $._sp_check_leave_label, field('label', $._label_identifier)),

    iterate_statement: ($) => seq(keyword('ITERATE'), $._sp_check_iterate_label, field('label', $._label_identifier)),

    return_statement: ($) => seq(keyword('RETURN'), field('value', $._expression)),

    open_statement: ($) => seq(keyword('OPEN'), field('cursor', $._identifier)),

    fetch_statement: ($) =>
      seq(
        keyword('FETCH'),
        optional(seq(optional(keyword('NEXT')), keyword('FROM'))),
        field('cursor', $._identifier),
        keyword('INTO'),
        commaSep1($._sp_declared_ident)
      ),

    close_statement: ($) => seq(keyword('CLOSE'), field('cursor', $._identifier)),

    signal_statement: ($) => seq(keyword('SIGNAL'), $._sqlstate_clause, optional($._signal_set_clause)),

    resignal_statement: ($) => seq(keyword('RESIGNAL'), optional($._sqlstate_clause), optional($._signal_set_clause)),

    _sp_signal_statement: ($) =>
      seq(keyword('SIGNAL'), choice($._sqlstate_clause, $._identifier), optional($._signal_set_clause)),

    _sp_resignal_statement: ($) =>
      seq(keyword('RESIGNAL'), optional(choice($._sqlstate_clause, $._identifier)), optional($._signal_set_clause)),

    _sqlstate_clause: ($) =>
      seq(keyword('SQLSTATE'), optional(keyword('VALUE')), alias($._sqlstate_literal, $.string_literal)),

    _signal_set_clause: ($) =>
      seq(
        keyword('SET'),
        alias($._first_signal_information_item, $.signal_information_item),
        repeat(seq(',', $.signal_information_item))
      ),

    _first_signal_information_item: ($) =>
      seq(field('name', alias($._signal_first_item_name, $.identifier)), '=', field('value', $._signal_allowed_expr)),

    signal_information_item: ($) =>
      seq(field('name', alias($._signal_next_item_name, $.identifier)), '=', field('value', $._signal_allowed_expr)),

    _signal_allowed_expr: ($) => choice($._literal, $.user_variable, $.system_variable, $.column_reference),

    _diagnostics_condition_item_name: ($) =>
      choice(
        ...SIGNAL_CONDITION_ITEMS.map((word) => alias(keyword(word), $.identifier)),
        alias(keyword('RETURNED_SQLSTATE'), $.identifier)
      ),

    get_diagnostics_statement: ($) =>
      seq(
        keyword('GET'),
        optional(choice(keyword('CURRENT'), keyword('STACKED'))),
        keyword('DIAGNOSTICS'),
        choice(
          commaSep1(
            seq(choice($._sp_declared_ident, $.user_variable), '=', choice(keyword('NUMBER'), keyword('ROW_COUNT')))
          ),
          seq(
            keyword('CONDITION'),
            $._signal_allowed_expr,
            commaSep1(seq(choice($._sp_declared_ident, $.user_variable), '=', $._diagnostics_condition_item_name))
          )
        )
      ),

    // =========================================================================
    // Session, Transactions, Locks, Admin & Utility Statements
    // =========================================================================

    _isolation_level_clause: () =>
      seq(
        keywords('ISOLATION LEVEL'),
        choice(
          keywords('REPEATABLE READ'),
          keywords('READ COMMITTED'),
          keywords('READ UNCOMMITTED'),
          keyword('SERIALIZABLE')
        )
      ),

    _transaction_access_mode: () => choice(keywords('READ WRITE'), keywords('READ ONLY')),

    start_transaction_statement: ($) => seq(keywords('START TRANSACTION'), optional($._start_transaction_options)),

    _start_transaction_options: ($) =>
      choice(
        seq(keywords('WITH CONSISTENT SNAPSHOT'), optional(seq(',', $._start_transaction_options))),
        seq(
          keywords('READ ONLY'),
          repeat(seq(',', choice(keywords('WITH CONSISTENT SNAPSHOT'), keywords('READ ONLY'))))
        ),
        seq(
          keywords('READ WRITE'),
          repeat(seq(',', choice(keywords('WITH CONSISTENT SNAPSHOT'), keywords('READ WRITE'))))
        )
      ),

    begin_statement: () => seq(keyword('BEGIN'), optional(keyword('WORK'))),

    commit_statement: ($) =>
      seq(keyword('COMMIT'), optional(keyword('WORK')), optional($._chain_clause), optional($._release_clause)),

    rollback_statement: ($) =>
      seq(
        keyword('ROLLBACK'),
        optional(keyword('WORK')),
        choice(
          seq(keyword('TO'), optional(keyword('SAVEPOINT')), field('savepoint', $._identifier)),
          seq(optional($._chain_clause), optional($._release_clause))
        )
      ),

    _chain_clause: () => seq(keyword('AND'), optional(keyword('NO')), keyword('CHAIN')),

    _release_clause: () => seq(optional(keyword('NO')), keyword('RELEASE')),

    savepoint_statement: ($) => seq(keyword('SAVEPOINT'), field('name', $._identifier)),

    release_savepoint_statement: ($) => seq(keywords('RELEASE SAVEPOINT'), field('name', $._identifier)),

    lock_tables_statement: ($) =>
      seq(
        keyword('LOCK'),
        choice(keyword('TABLES'), keyword('TABLE')),
        commaSep1(
          seq(
            $.qualified_name,
            optional($._table_alias),
            choice(seq(keyword('READ'), optional(keyword('LOCAL'))), keyword('WRITE'))
          )
        )
      ),

    unlock_tables_statement: () => seq(keyword('UNLOCK'), choice(keyword('TABLES'), keyword('TABLE'))),

    lock_instance_statement: () => keywords('LOCK INSTANCE FOR BACKUP'),

    unlock_instance_statement: () => keywords('UNLOCK INSTANCE'),

    xa_statement: ($) =>
      seq(
        keyword('XA'),
        choice(
          seq(choice(keyword('START'), keyword('BEGIN')), $._xid, optional(choice(keyword('JOIN'), keyword('RESUME')))),
          seq(keyword('END'), $._xid, optional(seq(keyword('SUSPEND'), optional(keywords('FOR MIGRATE'))))),
          seq(keyword('PREPARE'), $._xid),
          seq(keyword('COMMIT'), $._xid, optional(keywords('ONE PHASE'))),
          seq(keyword('ROLLBACK'), $._xid),
          seq(keyword('RECOVER'), optional(keywords('CONVERT XID')))
        )
      ),

    _xid: ($) => seq($._xid_string, optional(seq(',', $._xid_string, optional(seq(',', $._ulong_num))))),

    _xid_string: ($) => choice($.string_literal, $.hex_literal, $.bit_literal),

    change_replication_source_statement: ($) =>
      seq(
        keywords('CHANGE REPLICATION SOURCE TO'),
        commaSep1($._replication_source_option),
        optional(seq(keywords('FOR CHANNEL'), $.string_literal))
      ),

    _replication_source_option: ($) =>
      choice(
        seq(
          choice(
            token(
              choice(
                ...[
                  'SOURCE_HOST',
                  'NETWORK_NAMESPACE',
                  'SOURCE_BIND',
                  'SOURCE_USER',
                  'SOURCE_SSL_CA',
                  'SOURCE_SSL_CAPATH',
                  'SOURCE_TLS_VERSION',
                  'SOURCE_SSL_CERT',
                  'SOURCE_SSL_CIPHER',
                  'SOURCE_SSL_KEY',
                  'SOURCE_SSL_CRL',
                  'SOURCE_SSL_CRLPATH',
                  'SOURCE_PUBLIC_KEY_PATH',
                  'SOURCE_COMPRESSION_ALGORITHMS',
                ].map(keywordPattern)
              )
            ),
            keyword('SOURCE_LOG_FILE'),
            keyword('RELAY_LOG_FILE')
          ),
          '=',
          alias($._string_segment, $.string_literal)
        ),
        seq(
          choice(
            token(
              choice(
                ...[
                  'SOURCE_PORT',
                  'SOURCE_CONNECT_RETRY',
                  'SOURCE_RETRY_COUNT',
                  'SOURCE_DELAY',
                  'SOURCE_SSL',
                  'SOURCE_SSL_VERIFY_SERVER_CERT',
                  'GET_SOURCE_PUBLIC_KEY',
                  'SOURCE_ZSTD_COMPRESSION_LEVEL',
                  'SOURCE_AUTO_POSITION',
                ].map(keywordPattern)
              )
            ),
            keyword('RELAY_LOG_POS')
          ),
          '=',
          $._ulong_num
        ),
        seq(choice(keyword('SOURCE_LOG_POS'), keyword('SOURCE_HEARTBEAT_PERIOD')), '=', $.numeric_literal),
        seq(keyword('REQUIRE_ROW_FORMAT'), '=', $._zero_or_one_literal),
        seq(
          token(choice(...['SOURCE_CONNECTION_AUTO_FAILOVER', 'GTID_ONLY'].map(keywordPattern))),
          '=',
          alias($._real_zero_or_one_tok, $.numeric_literal)
        ),
        seq(keyword('SOURCE_TLS_CIPHERSUITES'), '=', choice(alias($._string_segment, $.string_literal), $.null)),
        seq(keyword('PRIVILEGE_CHECKS_USER'), '=', choice($.null, alias($._privilege_check_account, $.account_name))),
        seq(keyword('IGNORE_SERVER_IDS'), '=', '(', commaSep($._ulong_num), ')'),
        seq(
          keyword('REQUIRE_TABLE_PRIMARY_KEY_CHECK'),
          '=',
          choice(keyword('ON'), keyword('OFF'), token(choice(...['STREAM', 'GENERATE'].map(keywordPattern))))
        ),
        seq(keyword('SOURCE_PASSWORD'), '=', alias($._source_password_literal, $.string_literal)),
        seq(
          keyword('ASSIGN_GTIDS_TO_ANONYMOUS_TRANSACTIONS'),
          '=',
          choice(keyword('OFF'), keyword('LOCAL'), alias($._uuid_string_literal, $.string_literal))
        )
      ),

    _ulong_num: ($) => choice($.numeric_literal, alias($._bare_hex_literal, $.hex_literal)),

    _zero_or_one_literal: ($) => alias(choice($._zero_only_tok, $._one_only_tok), $.numeric_literal),

    _privilege_check_account: ($) =>
      seq(field('user', choice($._identifier, alias($._string_segment, $.string_literal))), optional($._account_host)),

    change_replication_filter_statement: ($) =>
      seq(
        keywords('CHANGE REPLICATION FILTER'),
        commaSep1($._replication_filter),
        optional(seq(keywords('FOR CHANNEL'), $.string_literal))
      ),

    _replication_filter: ($) =>
      choice(
        seq(choice(keyword('REPLICATE_DO_DB'), keyword('REPLICATE_IGNORE_DB')), '=', '(', commaSep($._identifier), ')'),
        seq(
          choice(keyword('REPLICATE_DO_TABLE'), keyword('REPLICATE_IGNORE_TABLE')),
          '=',
          '(',
          commaSep($.qualified_name),
          ')'
        ),
        seq(
          choice(keyword('REPLICATE_WILD_DO_TABLE'), keyword('REPLICATE_WILD_IGNORE_TABLE')),
          '=',
          '(',
          commaSep($.string_literal),
          ')'
        ),
        seq(keyword('REPLICATE_REWRITE_DB'), '=', '(', commaSep(seq('(', $._identifier, ',', $._identifier, ')')), ')')
      ),

    _replica_thread_option: () => choice(keyword('IO_THREAD'), keyword('RELAY_THREAD'), keyword('SQL_THREAD')),

    start_replica_statement: ($) =>
      seq(
        keywords('START REPLICA'),
        optional(commaSep1($._replica_thread_option)),
        optional($._replica_until_clause),
        repeat($._replica_connection_option),
        optional(seq(keywords('FOR CHANNEL'), $.string_literal))
      ),

    _replica_until_clause: ($) =>
      seq(
        keyword('UNTIL'),
        choice(
          seq(choice(keyword('SQL_BEFORE_GTIDS'), keyword('SQL_AFTER_GTIDS')), '=', $.string_literal),
          seq(
            keyword('SOURCE_LOG_FILE'),
            '=',
            $.string_literal,
            ',',
            keyword('SOURCE_LOG_POS'),
            '=',
            $.numeric_literal
          ),
          seq(keyword('RELAY_LOG_FILE'), '=', $.string_literal, ',', keyword('RELAY_LOG_POS'), '=', $._ulong_num),
          keyword('SQL_AFTER_MTS_GAPS')
        )
      ),

    _replica_connection_option: ($) =>
      seq(
        choice(keyword('USER'), keyword('PASSWORD'), keyword('DEFAULT_AUTH'), keyword('PLUGIN_DIR')),
        '=',
        $.string_literal
      ),

    stop_replica_statement: ($) =>
      seq(
        keywords('STOP REPLICA'),
        optional(commaSep1($._replica_thread_option)),
        optional(seq(keywords('FOR CHANNEL'), $.string_literal))
      ),

    group_replication_statement: ($) =>
      choice(
        seq(keywords('START GROUP_REPLICATION'), optional(commaSep1($._replica_connection_option))),
        keywords('STOP GROUP_REPLICATION')
      ),

    install_statement: ($) =>
      seq(
        keyword('INSTALL'),
        choice(
          seq(keyword('PLUGIN'), field('name', $._identifier), keyword('SONAME'), field('soname', $.string_literal)),
          seq(
            keyword('COMPONENT'),
            commaSep1($.string_literal),
            optional(seq(keyword('SET'), commaSep1($.variable_assignment)))
          )
        )
      ),

    uninstall_statement: ($) =>
      seq(
        keyword('UNINSTALL'),
        choice(
          seq(keyword('PLUGIN'), field('name', $._identifier)),
          seq(keyword('COMPONENT'), commaSep1($.string_literal))
        )
      ),

    clone_statement: ($) =>
      seq(
        keyword('CLONE'),
        choice(
          seq(keywords('LOCAL DATA DIRECTORY'), optionalEq($.string_literal)),
          seq(
            keywords('INSTANCE FROM'),
            $.account_name,
            ':',
            $._ulong_num,
            keywords('IDENTIFIED BY'),
            $.string_literal,
            optional(seq(keywords('DATA DIRECTORY'), optionalEq($.string_literal))),
            optional(seq(keyword('REQUIRE'), optional(keyword('NO')), keyword('SSL')))
          )
        )
      ),

    cache_index_statement: ($) =>
      seq(
        keywords('CACHE INDEX'),
        choice(
          commaSep1(
            seq(
              $.qualified_name,
              optional(
                seq(
                  optional(choice(keyword('INDEX'), keyword('KEY'))),
                  '(',
                  commaSep1(choice($._identifier, keyword('PRIMARY'))),
                  ')'
                )
              )
            )
          ),
          seq($.qualified_name, keyword('PARTITION'), '(', choice(keyword('ALL'), commaSep1($._identifier)), ')')
        ),
        keyword('IN'),
        choice($._identifier, keyword('DEFAULT'))
      ),

    load_index_statement: ($) =>
      seq(
        keywords('LOAD INDEX INTO CACHE'),
        commaSep1(
          seq(
            $.qualified_name,
            optional(seq(keyword('PARTITION'), '(', choice(keyword('ALL'), commaSep1($._identifier)), ')')),
            optional(
              seq(
                choice(keyword('INDEX'), keyword('KEY')),
                '(',
                commaSep1(choice($._identifier, keyword('PRIMARY'))),
                ')'
              )
            ),
            optional(keywords('IGNORE LEAVES'))
          )
        )
      ),

    _show_profile_head: ($) =>
      seq(
        keyword('PROFILE'),
        optional(
          commaSep1(
            choice(
              keyword('ALL'),
              keywords('BLOCK IO'),
              keywords('CONTEXT SWITCHES'),
              keyword('CPU'),
              keyword('IPC'),
              keyword('MEMORY'),
              keywords('PAGE FAULTS'),
              keyword('SOURCE'),
              keyword('SWAPS')
            )
          )
        ),
        optional(seq(keywords('FOR QUERY'), $.numeric_literal))
      ),

    _show_log_events_tail: ($) =>
      seq(
        keyword('EVENTS'),
        optional(seq(keyword('IN'), $.string_literal)),
        optional(seq(keyword('FROM'), $.numeric_literal))
      ),

    describe_statement: ($) =>
      seq($._explain_cmd, field('table', $.qualified_name), optional(choice($._identifier, $.string_literal))),

    _explain_cmd: () => choice(keyword('EXPLAIN'), keyword('DESCRIBE'), keyword('DESC')),

    _explain_query_only_option: ($) =>
      choice(
        seq(keyword('ANALYZE'), optional($._explain_format)),
        seq(
          keyword('FORMAT'),
          '=',
          choice($._explain_format_json, prec(1, $._illegal)),
          keyword('INTO'),
          field('into', $.user_variable)
        )
      ),

    _explain_format: ($) =>
      seq(keyword('FORMAT'), '=', choice($._explain_format_json, $._explain_format_other, prec(1, $._illegal))),

    _explain_for_schema: ($) =>
      seq(
        keyword('FOR'),
        choice(keyword('SCHEMA'), keyword('DATABASE')),
        field('schema', choice($._identifier, alias($._string_segment, $.string_literal)))
      ),

    _explain_for_connection: ($) =>
      seq(
        keywords('FOR CONNECTION'),
        choice(
          alias($._uint64_literal, $.numeric_literal),
          $.hex_literal,
          seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
        )
      ),

    // =========================================================================
    // Users, Roles, Privileges
    // =========================================================================

    account_name: ($) =>
      choice(
        seq(keyword('CURRENT_USER'), optional(seq('(', ')'))),
        seq(field('user', choice($._identifier, alias($._string_segment, $.string_literal))), optional($._account_host))
      ),

    _role_name: ($) =>
      seq(
        field('user', choice($._role_identifier, alias($._string_segment, $.string_literal))),
        optional($._account_host)
      ),

    _account_host: ($) =>
      seq(
        '@',
        field(
          'host',
          choice(alias($._string_segment, $.string_literal), $.quoted_identifier, alias($._host_name, $.identifier))
        )
      ),

    create_user_statement: ($) =>
      seq(
        keywords('CREATE USER'),
        optional($.if_not_exists),
        commaSep1(alias($._create_user_spec, $.user_specification)),
        optional(seq(keywords('DEFAULT ROLE'), commaSep1(alias($._role_name, $.account_name)))),
        optional($._require_clause),
        optional($._resource_options),
        repeat($._password_or_lock_option),
        optional($._user_attribute)
      ),

    _create_user_spec: ($) =>
      seq(
        $.account_name,
        optional(
          choice(
            seq(
              alias($._identified_with_bare_plugin, $.user_auth_option),
              optional(choice($._initial_auth_option, $._create_user_mfa_tail))
            ),
            seq(alias($._non_bare_create_auth, $.user_auth_option), optional($._create_user_mfa_tail)),
            $._create_user_mfa_tail
          )
        )
      ),

    _identified_with_bare_plugin: ($) => seq(keyword('IDENTIFIED'), keyword('WITH'), $._identifier_or_string),

    _non_bare_create_auth: ($) =>
      seq(
        keyword('IDENTIFIED'),
        choice(
          seq(keyword('BY'), choice(keywords('RANDOM PASSWORD'), $.string_literal)),
          seq(
            keyword('WITH'),
            $._identifier_or_string,
            choice(
              seq(keyword('BY'), choice(keywords('RANDOM PASSWORD'), $.string_literal)),
              seq(keyword('AS'), choice($.string_literal, alias($._bare_hex_literal, $.hex_literal)))
            )
          )
        )
      ),

    _create_user_identification: ($) => choice($._identified_with_bare_plugin, $._non_bare_create_auth),

    _create_user_mfa_tail: ($) =>
      seq(
        keyword('AND'),
        alias($._create_user_identification, $.user_auth_option),
        optional(seq(keyword('AND'), alias($._create_user_identification, $.user_auth_option)))
      ),

    _initial_auth_option: ($) =>
      seq(keywords('INITIAL AUTHENTICATION'), alias($._initial_auth_identification, $.user_auth_option)),

    _initial_auth_identification: ($) =>
      seq(
        keyword('IDENTIFIED'),
        choice(
          seq(keyword('BY'), choice(keywords('RANDOM PASSWORD'), $.string_literal)),
          seq(
            keyword('WITH'),
            $._identifier_or_string,
            keyword('AS'),
            choice($.string_literal, alias($._bare_hex_literal, $.hex_literal))
          )
        )
      ),

    alter_user_statement: ($) =>
      seq(
        keywords('ALTER USER'),
        optional($.if_exists),
        choice(
          seq(keyword('USER'), '(', ')', $._alter_user_self_action),
          alias($._alter_user_registration_spec, $.user_specification),
          seq(
            alias($.account_name, $.user_specification),
            keywords('DEFAULT ROLE'),
            choice(keyword('NONE'), keyword('ALL'), commaSep1(alias($._role_name, $.account_name)))
          ),
          seq(
            commaSep1($.user_specification),
            optional($._require_clause),
            optional($._resource_options),
            repeat($._password_or_lock_option),
            optional($._user_attribute)
          )
        )
      ),

    _factor_clause: ($) => seq($.numeric_literal, keyword('FACTOR')),

    _user_registration_option: ($) =>
      seq(
        $._factor_clause,
        choice(
          keywords('INITIATE REGISTRATION'),
          keyword('UNREGISTER'),
          seq(
            keywords('FINISH REGISTRATION SET CHALLENGE_RESPONSE AS'),
            choice($.string_literal, alias($._bare_hex_literal, $.hex_literal))
          )
        )
      ),

    _alter_user_registration_spec: ($) => seq($.account_name, $._user_registration_option),

    _alter_user_mfa_action: ($) =>
      choice(
        seq(
          keyword('ADD'),
          $._factor_clause,
          alias($._create_user_identification, $.user_auth_option),
          optional(seq(keyword('ADD'), $._factor_clause, alias($._create_user_identification, $.user_auth_option)))
        ),
        seq(
          keyword('MODIFY'),
          $._factor_clause,
          alias($._create_user_identification, $.user_auth_option),
          optional(seq(keyword('MODIFY'), $._factor_clause, alias($._create_user_identification, $.user_auth_option)))
        ),
        seq(keyword('DROP'), $._factor_clause, optional(seq(keyword('DROP'), $._factor_clause)))
      ),

    _alter_user_self_action: ($) =>
      choice(
        $.user_auth_option,
        keywords('DISCARD OLD PASSWORD'),
        $._user_registration_option,
        $._alter_user_mfa_action
      ),

    user_specification: ($) =>
      seq(
        $.account_name,
        optional(choice($.user_auth_option, keywords('DISCARD OLD PASSWORD'), $._alter_user_mfa_action))
      ),

    user_auth_option: ($) =>
      seq(
        keyword('IDENTIFIED'),
        choice(
          seq(
            keyword('BY'),
            choice(keywords('RANDOM PASSWORD'), $.string_literal),
            optional(seq(keyword('REPLACE'), $.string_literal)),
            optional(keywords('RETAIN CURRENT PASSWORD'))
          ),
          seq(
            keyword('WITH'),
            $._identifier_or_string,
            optional(
              choice(
                seq(keyword('BY'), choice(keywords('RANDOM PASSWORD'), $.string_literal)),
                seq(keyword('AS'), choice($.string_literal, alias($._bare_hex_literal, $.hex_literal)))
              )
            ),
            optional(seq(keyword('REPLACE'), $.string_literal)),
            optional(keywords('RETAIN CURRENT PASSWORD'))
          )
        )
      ),

    _require_clause: ($) =>
      seq(keyword('REQUIRE'), choice(keyword('NONE'), keyword('SSL'), keyword('X509'), $._tls_opts_7)),

    ...buildTlsOptionRules(),

    _resource_options: ($) =>
      seq(
        keyword('WITH'),
        repeat1(
          seq(
            choice(
              keyword('MAX_QUERIES_PER_HOUR'),
              keyword('MAX_UPDATES_PER_HOUR'),
              keyword('MAX_CONNECTIONS_PER_HOUR'),
              keyword('MAX_USER_CONNECTIONS')
            ),
            $._ulong_num
          )
        )
      ),

    _password_or_lock_option: ($) =>
      choice(
        seq(
          keywords('PASSWORD EXPIRE'),
          optional(
            choice(keyword('DEFAULT'), keyword('NEVER'), seq(keyword('INTERVAL'), $._real_ulong_num, keyword('DAY')))
          )
        ),
        seq(keywords('PASSWORD HISTORY'), choice(keyword('DEFAULT'), $._real_ulong_num)),
        seq(keywords('PASSWORD REUSE INTERVAL'), choice(keyword('DEFAULT'), seq($._real_ulong_num, keyword('DAY')))),
        seq(keywords('PASSWORD REQUIRE CURRENT'), optional(choice(keyword('DEFAULT'), keyword('OPTIONAL')))),
        seq(keyword('FAILED_LOGIN_ATTEMPTS'), $._real_ulong_num),
        seq(keyword('PASSWORD_LOCK_TIME'), choice($._real_ulong_num, keyword('UNBOUNDED'))),
        seq(keyword('ACCOUNT'), choice(keyword('LOCK'), keyword('UNLOCK')))
      ),

    _user_attribute: ($) =>
      choice(seq(keyword('COMMENT'), $.string_literal), seq(keyword('ATTRIBUTE'), $.string_literal)),

    drop_user_statement: ($) => seq(keywords('DROP USER'), optional($.if_exists), commaSep1($.account_name)),

    rename_user_statement: ($) =>
      seq(keywords('RENAME USER'), commaSep1(seq($.account_name, keyword('TO'), $.account_name))),

    create_role_statement: ($) =>
      seq(keywords('CREATE ROLE'), optional($.if_not_exists), commaSep1(alias($._role_name, $.account_name))),

    drop_role_statement: ($) =>
      seq(keywords('DROP ROLE'), optional($.if_exists), commaSep1(alias($._role_name, $.account_name))),

    set_role_statement: ($) =>
      seq(
        keywords('SET ROLE'),
        choice(
          keyword('DEFAULT'),
          keyword('NONE'),
          seq(keyword('ALL'), optional(seq(keyword('EXCEPT'), commaSep1(alias($._role_name, $.account_name))))),
          commaSep1(alias($._role_name, $.account_name))
        )
      ),

    set_default_role_statement: ($) =>
      seq(
        keywords('SET DEFAULT ROLE'),
        choice(keyword('NONE'), keyword('ALL'), commaSep1(alias($._role_name, $.account_name))),
        keyword('TO'),
        commaSep1($.account_name)
      ),

    set_password_statement: ($) =>
      seq(
        keywords('SET PASSWORD'),
        optional(seq(keyword('FOR'), $.account_name)),
        choice(seq('=', $.string_literal), keywords('TO RANDOM')),
        optional(seq(keyword('REPLACE'), $.string_literal)),
        optional(keywords('RETAIN CURRENT PASSWORD'))
      ),

    grant_statement: ($) =>
      seq(
        keyword('GRANT'),
        choice(
          seq(
            keyword('PROXY'),
            keyword('ON'),
            $.account_name,
            keyword('TO'),
            commaSep1($.account_name),
            optional(keywords('WITH GRANT OPTION'))
          ),
          seq(
            choice(
              seq(
                $._privilege_list_no_cols,
                keyword('ON'),
                optional(choice(keyword('TABLE'), keyword('FUNCTION'), keyword('PROCEDURE')))
              ),
              seq($._privilege_list_has_cols, keyword('ON'), optional(keyword('TABLE')))
            ),
            $.privilege_level,
            keyword('TO'),
            commaSep1($.account_name),
            optional(keywords('WITH GRANT OPTION')),
            optional(
              seq(
                keyword('AS'),
                $.account_name,
                optional(
                  seq(
                    keywords('WITH ROLE'),
                    choice(
                      keyword('DEFAULT'),
                      keyword('NONE'),
                      seq(
                        keyword('ALL'),
                        optional(seq(keyword('EXCEPT'), commaSep1(alias($._role_name, $.account_name))))
                      ),
                      commaSep1(alias($._role_name, $.account_name))
                    )
                  )
                )
              )
            )
          ),
          seq(
            commaSep1(alias($._role_name, $.account_name)),
            keyword('TO'),
            commaSep1($.account_name),
            optional(keywords('WITH ADMIN OPTION'))
          )
        )
      ),

    revoke_statement: ($) =>
      seq(
        keyword('REVOKE'),
        optional($.if_exists),
        choice(
          seq(
            keyword('PROXY'),
            keyword('ON'),
            $.account_name,
            keyword('FROM'),
            commaSep1($.account_name),
            optional($._revoke_tail)
          ),
          seq(
            choice(
              seq(
                $._privilege_list_no_cols,
                keyword('ON'),
                optional(choice(keyword('TABLE'), keyword('FUNCTION'), keyword('PROCEDURE')))
              ),
              seq($._privilege_list_has_cols, keyword('ON'), optional(keyword('TABLE')))
            ),
            $.privilege_level,
            keyword('FROM'),
            commaSep1($.account_name),
            optional($._revoke_tail)
          ),
          seq(
            alias($._revoke_all_privilege, $.privilege_item),
            ',',
            alias($._revoke_grant_option, $.privilege_item),
            keyword('FROM'),
            commaSep1($.account_name),
            optional($._revoke_tail)
          ),
          seq(
            optional(keywords('ADMIN OPTION FOR')),
            commaSep1(alias($._role_name, $.account_name)),
            keyword('FROM'),
            commaSep1($.account_name),
            optional($._revoke_tail)
          )
        )
      ),

    _revoke_all_privilege: () => seq(keyword('ALL'), optional(keyword('PRIVILEGES'))),

    _revoke_grant_option: () => keywords('GRANT OPTION'),

    _revoke_tail: () => repeat1(choice(keywords('IGNORE UNKNOWN USER'), keywords('IGNORE UNKNOWN PRIVILEGE_LEVEL'))),

    _privilege_list_no_cols: ($) =>
      choice(
        alias($._non_column_privilege_item, $.privilege_item),
        seq($._privilege_list_no_cols, ',', alias($._non_column_privilege_item, $.privilege_item))
      ),

    _privilege_list_has_cols: ($) =>
      choice(
        alias($._column_privilege_with_cols, $.privilege_item),
        seq($._privilege_list_no_cols, ',', alias($._column_privilege_with_cols, $.privilege_item)),
        seq($._privilege_list_has_cols, ',', $.privilege_item)
      ),

    privilege_item: ($) => choice($._non_column_privilege_item, $._column_privilege_with_cols),

    _non_column_privilege_item: ($) => choice($._static_non_column_privilege, $._column_capable_privilege),

    _column_privilege_with_cols: ($) => seq($._column_capable_privilege, $.column_list),

    _column_capable_privilege: ($) =>
      choice(
        keyword('SELECT'),
        keyword('INSERT'),
        keyword('UPDATE'),
        keyword('REFERENCES'),
        $._role_identifier,
        alias($._string_segment, $.string_literal)
      ),

    _static_non_column_privilege: () =>
      choice(
        seq(keyword('ALL'), optional(keyword('PRIVILEGES'))),
        keywords('ALTER ROUTINE'),
        keyword('ALTER'),
        keywords('CREATE ROLE'),
        keywords('CREATE ROUTINE'),
        keywords('CREATE TABLESPACE'),
        keywords('CREATE TEMPORARY TABLES'),
        keywords('CREATE USER'),
        keywords('CREATE VIEW'),
        keyword('CREATE'),
        keyword('DELETE'),
        keywords('DROP ROLE'),
        keyword('DROP'),
        keyword('EVENT'),
        keyword('EXECUTE'),
        keyword('FILE'),
        keywords('GRANT OPTION'),
        keyword('INDEX'),
        keywords('LOCK TABLES'),
        keyword('PROCESS'),
        keyword('RELOAD'),
        keywords('REPLICATION CLIENT'),
        keywords('REPLICATION SLAVE'),
        seq(keyword('SHOW'), databasesSym()),
        keywords('SHOW VIEW'),
        keyword('SHUTDOWN'),
        keyword('SUPER'),
        keyword('TRIGGER'),
        keyword('USAGE')
      ),

    privilege_level: ($) => choice(seq('*', optional(seq('.', '*'))), seq($._identifier, '.', '*'), $.qualified_name),

    // =========================================================================
    // Maintenance, Prepared Statements, CALL, DO, HANDLER
    // =========================================================================

    table_maintenance_statement: ($) =>
      choice(
        seq(
          keyword('ANALYZE'),
          optional($._binlog_modifier),
          $._table_or_tables,
          commaSep1($.qualified_name),
          optional(
            choice(
              seq(
                keywords('UPDATE HISTOGRAM ON'),
                choice(
                  seq(
                    commaSep1($._identifier),
                    optional(seq(keyword('WITH'), $._histogram_buckets_literal, keyword('BUCKETS'))),
                    optional(seq(choice(keyword('MANUAL'), keyword('AUTO')), keyword('UPDATE')))
                  ),
                  seq($._identifier, keywords('USING DATA'), alias($._string_segment, $.string_literal))
                )
              ),
              seq(keywords('DROP HISTOGRAM ON'), commaSep1($._identifier))
            )
          )
        ),
        seq(keyword('CHECK'), $._table_or_tables, commaSep1($.qualified_name), repeat($._check_option)),
        seq(
          keyword('CHECKSUM'),
          $._table_or_tables,
          commaSep1($.qualified_name),
          optional(choice(keyword('QUICK'), keyword('EXTENDED')))
        ),
        seq(keyword('OPTIMIZE'), optional($._binlog_modifier), $._table_or_tables, commaSep1($.qualified_name)),
        seq(
          keyword('REPAIR'),
          optional($._binlog_modifier),
          $._table_or_tables,
          commaSep1($.qualified_name),
          repeat($._repair_option)
        )
      ),

    flush_statement: ($) =>
      seq(
        keyword('FLUSH'),
        optional($._binlog_modifier),
        choice(
          seq(
            $._table_or_tables,
            choice(
              seq(commaSep1($.qualified_name), optional(choice(keywords('WITH READ LOCK'), keywords('FOR EXPORT')))),
              optional(keywords('WITH READ LOCK'))
            )
          ),
          commaSep1(
            choice(
              seq(
                optional(
                  choice(keyword('BINARY'), keyword('ENGINE'), keyword('ERROR'), keyword('GENERAL'), keyword('SLOW'))
                ),
                keyword('LOGS')
              ),
              seq(keywords('RELAY LOGS'), optional(seq(keywords('FOR CHANNEL'), $.string_literal))),
              keyword('OPTIMIZER_COSTS'),
              keyword('PRIVILEGES'),
              keyword('STATUS'),
              keyword('USER_RESOURCES')
            )
          )
        )
      ),

    reset_statement: ($) =>
      seq(
        keyword('RESET'),
        choice(
          seq(
            keywords('BINARY LOGS AND GTIDS'),
            optional(seq(keyword('TO'), alias($._binlog_ext_tok, $.numeric_literal)))
          ),
          seq(keyword('REPLICA'), optional(keyword('ALL')), optional(seq(keywords('FOR CHANNEL'), $.string_literal))),
          seq(keyword('PERSIST'), optional(seq(optional($.if_exists), $._persisted_variable_ident)))
        )
      ),

    _persisted_variable_ident: ($) =>
      choice(
        $._identifier,
        seq(choice($._identifier, alias(keyword('DEFAULT'), $.identifier)), '.', $._dot_identifier)
      ),

    shutdown_statement: () => keyword('SHUTDOWN'),

    restart_statement: () => keyword('RESTART'),

    binlog_statement: ($) => seq(keyword('BINLOG'), $.string_literal),

    help_statement: ($) => seq(keyword('HELP'), $.string_literal),

    prepare_statement: ($) =>
      seq(keyword('PREPARE'), field('name', $._identifier), keyword('FROM'), choice($.string_literal, $.user_variable)),

    execute_statement: ($) =>
      seq(
        keyword('EXECUTE'),
        field('name', $._identifier),
        optional(seq(keyword('USING'), commaSep1($.user_variable)))
      ),

    deallocate_statement: ($) =>
      seq(choice(keyword('DEALLOCATE'), keyword('DROP')), keyword('PREPARE'), field('name', $._identifier)),

    _handler_open_or_close: ($) =>
      choice(
        seq(field('table', $.qualified_name), keyword('OPEN'), optional($._table_alias)),
        seq(field('table', $._identifier), keyword('CLOSE'))
      ),

    // =========================================================================
    // Expressions & Operators
    // =========================================================================

    _json_binary_expression: ($) =>
      prec.left(
        PREC.JSON,
        seq(
          field('left', $.column_reference),
          field('operator', choice('->', '->>')),
          field('right', alias($._string_segment, $.string_literal))
        )
      ),

    interval_unit: ($) => choice($._timestamp_unit, $._reserved_interval_unit),

    _timestamp_unit: () =>
      choice(
        keyword('DAY'),
        keyword('YEAR'),
        token(
          choice(
            ...NON_RESERVED_INTERVAL_UNITS.filter((unit) => unit !== 'DAY' && unit !== 'YEAR').map(keywordPattern),
            ...NON_RESERVED_INTERVAL_UNITS.map((unit) => keywordPattern(`SQL_TSI_${unit}`))
          )
        )
      ),

    _date_time_type: () => choice(keyword('DATE'), keyword('TIME'), keyword('TIMESTAMP'), keyword('DATETIME')),

    _reserved_interval_unit: () => RESERVED_INTERVAL_PATTERN(),

    current_time_expression: ($) =>
      choice(
        seq(choice(keyword('CURRENT_DATE'), keyword('UTC_DATE'), keyword('CURRENT_USER')), optional(seq('(', ')'))),
        seq(
          choice(
            keyword('CURRENT_TIME'),
            keyword('CURRENT_TIMESTAMP'),
            keyword('LOCALTIME'),
            keyword('LOCALTIMESTAMP'),
            keyword('UTC_TIME'),
            keyword('UTC_TIMESTAMP')
          ),
          optional(seq('(', optional($._fsp_literal), ')'))
        )
      ),

    _positive_real_ulong_num: ($) =>
      choice(
        alias($._nonzero_uint64_literal, $.numeric_literal),
        alias($._nonzero_bare_hex_literal, $.hex_literal),
        seq(
          choice(
            $._zero_int_literal,
            token(prec(1, /0x0+/)),
            $._overflow_int_literal,
            $._decimal_literal,
            $._float_literal
          ),
          $._unreachable
        )
      ),

    _distinct_keyword: () => choice(keyword('DISTINCT'), keyword('DISTINCTROW')),

    _insert_head: ($) =>
      seq(
        keyword('INSERT'),
        optional(choice(keyword('LOW_PRIORITY'), keyword('DELAYED'), keyword('HIGH_PRIORITY'))),
        optional(keyword('IGNORE')),
        optional(keyword('INTO')),
        field('table', $.qualified_name),
        optional($.partition_names_clause)
      ),

    _replace_head: ($) =>
      seq(
        keyword('REPLACE'),
        optional(choice(keyword('LOW_PRIORITY'), keyword('DELAYED'))),
        optional(keyword('INTO')),
        field('table', $.qualified_name),
        optional($.partition_names_clause)
      ),

    _var_scope: () => choice(keyword('GLOBAL'), keyword('LOCAL'), keyword('SESSION')),

    _set_transaction_body: ($) =>
      seq(
        optional($._var_scope),
        keyword('TRANSACTION'),
        choice(
          seq($._isolation_level_clause, optional(seq(',', $._transaction_access_mode))),
          seq($._transaction_access_mode, optional(seq(',', $._isolation_level_clause)))
        )
      ),

    _set_names_item: ($) =>
      seq(
        keyword('NAMES'),
        choice(
          keyword('DEFAULT'),
          seq($._charset_name, optional(seq(keyword('COLLATE'), choice($._collation_name, keyword('DEFAULT')))))
        )
      ),

    _show_like_or_where_head: ($) =>
      choice(
        seq(
          optional(keyword('EXTENDED')),
          optional(keyword('FULL')),
          choice(keyword('COLUMNS'), keyword('FIELDS')),
          choice(keyword('FROM'), keyword('IN')),
          $.qualified_name,
          optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier))
        ),
        seq(
          optional(keyword('EXTENDED')),
          optional(keyword('FULL')),
          keyword('TABLES'),
          optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier))
        ),
        databasesSym(),
        seq(optional($._var_scope), choice(keyword('VARIABLES'), keyword('STATUS'))),
        seq(keywords('TABLE STATUS'), optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier))),
        seq(choice(keyword('PROCEDURE'), keyword('FUNCTION')), keyword('STATUS')),
        seq(
          choice(keyword('TRIGGERS'), keyword('EVENTS')),
          optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier))
        ),
        choice($._character_set_kw, keyword('COLLATION')),
        seq(keywords('OPEN TABLES'), optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier)))
      ),

    _show_index_head: ($) =>
      seq(
        optional(keyword('EXTENDED')),
        choice(keyword('INDEX'), keyword('INDEXES'), keyword('KEYS')),
        choice(keyword('FROM'), keyword('IN')),
        $.qualified_name,
        optional(seq(choice(keyword('FROM'), keyword('IN')), $._identifier))
      ),

    _locking_clauses: ($) => repeat1($.locking_clause),

    _single_table_parens: ($) => seq('(', choice($.table, alias($._single_table_parens, $.join_table)), ')'),

    _create_table_head: ($) =>
      seq(
        keyword('CREATE'),
        optional(keyword('TEMPORARY')),
        keyword('TABLE'),
        optional($.if_not_exists),
        field('name', $.qualified_name)
      ),

    _create_table_like_body: ($) =>
      choice(
        seq(keyword('LIKE'), field('like', $.qualified_name)),
        seq('(', keyword('LIKE'), field('like', $.qualified_name), ')')
      ),

    _create_table_defs_head: ($) =>
      seq('(', commaSep1($._create_definition), ')', optional($._table_options), optional($.partition_by_clause_ddl)),

    _load_statement_head: ($) =>
      seq(
        keyword('LOAD'),
        choice(
          seq(
            keyword('DATA'),
            $._load_common_infile_head,
            optional($._load_field_or_line_options),
            optional($._load_common_tail)
          ),
          seq(
            keyword('XML'),
            $._load_common_infile_head,
            optional(seq(keywords('ROWS IDENTIFIED BY'), $.string_literal)),
            optional($._load_common_tail)
          )
        )
      ),

    _load_common_infile_head: ($) =>
      seq(
        optional(choice(keyword('LOW_PRIORITY'), keyword('CONCURRENT'))),
        optional(keyword('LOCAL')),
        keyword('INFILE'),
        field('file', $.string_literal),
        optional(choice(keyword('REPLACE'), keyword('IGNORE'))),
        keywords('INTO TABLE'),
        field('table', $.qualified_name),
        optional($.partition_names_clause),
        optional($._charset_clause)
      ),

    _load_common_tail: ($) =>
      choice(
        seq($._load_ignore_lines, optional(seq('(', commaSep1(choice($.column_reference, $.user_variable)), ')'))),
        seq('(', commaSep1(choice($.column_reference, $.user_variable)), ')')
      ),

    _load_ignore_lines: ($) => seq(keyword('IGNORE'), $._mysql_num_literal, choice(keyword('LINES'), keyword('ROWS'))),

    _histogram_buckets_literal: ($) =>
      choice(
        alias($._histogram_buckets_int_literal, $.numeric_literal),
        seq(
          choice(
            $._zero_int_literal,
            $._above_1024_int32_literal,
            $._above_int32_uint64_literal,
            $._overflow_int_literal,
            $._decimal_literal,
            $._float_literal
          ),
          $._unreachable
        )
      ),

    _mysql_num_literal: ($) =>
      choice(
        alias($._zero_int_literal, $.numeric_literal),
        alias($._nonzero_int32_literal, $.numeric_literal),
        seq(
          choice($._above_int32_uint64_literal, $._overflow_int_literal, $._decimal_literal, $._float_literal),
          $._unreachable
        )
      ),

    _static_show_body: ($) =>
      choice(
        seq(
          keyword('CREATE'),
          choice(
            seq(keyword('USER'), $.account_name),
            seq(choice(keyword('DATABASE'), keyword('SCHEMA')), optional($.if_not_exists), $.qualified_name),
            seq(
              choice(
                keyword('TABLE'),
                keyword('VIEW'),
                keyword('PROCEDURE'),
                keyword('FUNCTION'),
                keyword('TRIGGER'),
                keyword('EVENT')
              ),
              $.qualified_name
            )
          )
        ),
        seq(
          keyword('GRANTS'),
          optional(
            seq(
              keyword('FOR'),
              $.account_name,
              optional(seq(keyword('USING'), commaSep1(alias($._role_name, $.account_name))))
            )
          )
        ),
        seq(optional(keyword('FULL')), keyword('PROCESSLIST')),
        seq($._count_func_name, '(', '*', ')', choice(keyword('WARNINGS'), keyword('ERRORS'))),
        seq(choice(keyword('PROCEDURE'), keyword('FUNCTION')), keyword('CODE'), $.qualified_name),
        seq(optional(keyword('STORAGE')), keyword('ENGINES')),
        seq(
          keyword('ENGINE'),
          choice($._identifier, keyword('ALL')),
          choice(keyword('STATUS'), keyword('MUTEX'), keyword('LOGS'))
        ),
        keyword('PRIVILEGES'),
        keyword('PLUGINS'),
        keyword('PROFILES'),
        keywords('BINARY LOGS'),
        keywords('BINARY LOG STATUS'),
        seq(keyword('REPLICA'), keyword('STATUS'), optional(seq(keywords('FOR CHANNEL'), $.string_literal))),
        keyword('REPLICAS')
      ),

    _frame_unbounded_preceding: () => keywords('UNBOUNDED PRECEDING'),

    _frame_unbounded_following: () => keywords('UNBOUNDED FOLLOWING'),

    _frame_current_row: () => keywords('CURRENT ROW'),

    _rows_frame_offset: ($) =>
      choice(
        alias($._uint64_literal, $.numeric_literal),
        $.placeholder,
        seq(choice($._overflow_int_literal, $._decimal_literal, $._float_literal), $._unreachable)
      ),

    _rows_frame_preceding: ($) => seq($._rows_frame_offset, keyword('PRECEDING')),

    _rows_frame_following: ($) => seq($._rows_frame_offset, keyword('FOLLOWING')),

    _sp_declared_ident: ($) =>
      choice(alias($._sp_local_ident, $.identifier), alias($._sp_local_quoted_ident, $.quoted_identifier)),

    _sp_declared_ident_ref: ($) => field('name', $._sp_declared_ident),

    _null_treatment: () => keywords('RESPECT NULLS'),

    _function_name: ($) =>
      choice(
        reserved('function_name', $.identifier),
        alias($._digit_identifier, $.identifier),
        $.quoted_identifier,
        seq(field('schema', $._identifier), '.', field('function', $._dot_identifier)),
        ...[...RESERVED_FUNCTION_NAMES, ...TEMPORAL_LITERAL_KEYWORDS].map((word) => alias(keyword(word), $.identifier)),
        alias(NONCONSTANT_FUNCTION_PATTERN(), $.identifier)
      ),

    _const_function_name: ($) =>
      choice(
        reserved('function_name', $.identifier),
        alias($._digit_identifier, $.identifier),
        alias($._const_quoted_identifier, $.quoted_identifier),
        seq(field('schema', $._identifier), '.', field('function', $._dot_identifier)),
        ...[...CONST_RESERVED_FUNCTION_NAMES, ...TEMPORAL_LITERAL_KEYWORDS].map((word) =>
          alias(keyword(word), $.identifier)
        )
      ),

    _datetime_cast_type: ($) => seq(keyword('DATETIME'), optional(seq('(', $._fsp_literal, ')'))),

    _charset_name: ($) => choice($._identifier, alias($._string_segment, $.string_literal), keyword('BINARY')),

    _cast_charset_modifier: ($) =>
      choice(
        seq(keyword('ascii'), optional(keyword('BINARY'))),
        keywords('BINARY ASCII'),
        seq(keyword('UNICODE'), optional(keyword('BINARY'))),
        keywords('BINARY UNICODE'),
        keyword('BYTE'),
        seq($._character_set_kw, $._charset_name, optional(keyword('BINARY'))),
        seq(keyword('BINARY'), optional(seq($._character_set_kw, $._charset_name)))
      ),

    cast_type: ($) =>
      choice(
        seq(keyword('BINARY'), optional($._field_length)),
        seq(charSym(), optional($._field_length), optional($._cast_charset_modifier)),
        seq(choice(keyword('NCHAR'), seq(keyword('NATIONAL'), charSym())), optional($._field_length)),
        keyword('DATE'),
        $._datetime_cast_type,
        seq(keyword('TIME'), optional(seq('(', $._fsp_literal, ')'))),
        seq(decimalSym(), optional($._float_options)),
        seq(doubleSym(), optional(keyword('PRECISION'))),
        seq(floatSym(), optional($._field_length)),
        keyword('JSON'),
        keyword('REAL'),
        seq(choice(keyword('SIGNED'), keyword('UNSIGNED')), optional(intSym())),
        keyword('YEAR'),
        keyword('POINT'),
        keyword('LINESTRING'),
        keyword('POLYGON'),
        keyword('MULTIPOINT'),
        keyword('MULTILINESTRING'),
        keyword('MULTIPOLYGON'),
        keyword('GEOMETRYCOLLECTION'),
        keyword('GEOMCOLLECTION')
      ),

    // =========================================================================
    // Identifiers & Literals
    // =========================================================================

    qualified_name: ($) =>
      choice(field('name', $._identifier), seq(field('schema', $._identifier), '.', field('name', $._dot_identifier))),

    column_reference: ($) =>
      choice(
        field('name', $._identifier),
        seq(field('table', $._identifier), '.', field('name', $._dot_identifier)),
        seq(
          field('schema', $._identifier),
          '.',
          field('table', $._dot_identifier),
          '.',
          field('name', $._dot_identifier)
        )
      ),

    _lvalue_sysvar_name: ($) =>
      choice(
        field('name', $._lvalue_identifier),
        seq(field('table', $._lvalue_identifier), '.', field('name', $._dot_identifier)),
        seq(field('table', alias(keyword('DEFAULT'), $.identifier)), '.', field('name', $._dot_identifier))
      ),

    _identifier: ($) =>
      choice(
        $.identifier,
        alias($._digit_identifier, $.identifier),
        $.quoted_identifier,
        ...SPECIAL_FUNCTION_NAMES.map((word) => alias(keyword(word), $.identifier)),
        alias(NONCONSTANT_FUNCTION_PATTERN(), $.identifier),
        ...TEMPORAL_LITERAL_KEYWORDS.map((word) => prec(-1, alias(keyword(word), $.identifier)))
      ),

    _role_identifier: ($) =>
      choice(
        reserved('role', $.identifier),
        alias($._digit_identifier, $.identifier),
        $.quoted_identifier,
        ...SPECIAL_FUNCTION_NAMES.map((word) => alias(keyword(word), $.identifier)),
        alias(NONCONSTANT_FUNCTION_PATTERN(), $.identifier),
        ...TEMPORAL_LITERAL_KEYWORDS.map((word) => prec(-1, alias(keyword(word), $.identifier)))
      ),

    _label_identifier: ($) =>
      choice(
        reserved('label', $.identifier),
        alias($._digit_identifier, $.identifier),
        $.quoted_identifier,
        ...SPECIAL_FUNCTION_NAMES.map((word) => alias(keyword(word), $.identifier)),
        alias(NONCONSTANT_FUNCTION_PATTERN(), $.identifier),
        ...TEMPORAL_LITERAL_KEYWORDS.map((word) => prec(-1, alias(keyword(word), $.identifier)))
      ),

    _lvalue_identifier: ($) =>
      choice(
        reserved('lvalue', $.identifier),
        alias($._digit_identifier, $.identifier),
        $.quoted_identifier,
        ...SPECIAL_FUNCTION_NAMES.map((word) => alias(keyword(word), $.identifier)),
        alias(NONCONSTANT_FUNCTION_PATTERN(), $.identifier),
        ...TEMPORAL_LITERAL_KEYWORDS.map((word) => prec(-1, alias(keyword(word), $.identifier)))
      ),

    _dot_identifier: ($) => choice($._identifier, alias($._dot_context, $.identifier)),

    _literal: ($) => choice($.null, $._non_null_literal),

    _non_null_literal: ($) =>
      choice($.boolean_literal, $.numeric_literal, $.string_literal, $.temporal_literal, $.hex_literal, $.bit_literal),

    null: () => keyword('NULL'),

    boolean_literal: () => choice(keyword('TRUE'), keyword('FALSE')),

    numeric_literal: ($) => choice($._uint64_literal, $._overflow_int_literal, $._decimal_literal, $._float_literal),

    _uint64_literal: ($) => choice($._zero_int_literal, $._nonzero_uint64_literal),

    _zero_int_literal: () => token(prec(1, /0+/)),

    _nonzero_uint64_literal: ($) => choice($._nonzero_int32_literal, $._above_int32_uint64_literal),

    _nonzero_int32_literal: ($) => choice($._histogram_buckets_int_literal, $._above_1024_int32_literal),

    _histogram_buckets_int_literal: () => token(prec(1, /0*(?:[1-9][0-9]{0,2}|10(?:[01][0-9]|2[0-4]))/)),

    _above_1024_int32_literal: () =>
      token(
        prec(
          1,
          /0*(?:10(?:2[5-9]|[3-9][0-9])|1[1-9][0-9]{2}|[2-9][0-9]{3}|[1-9][0-9]{4,8}|1[0-9]{9}|2(?:0[0-9]{8}|1(?:[0-3][0-9]{7}|4(?:[0-6][0-9]{6}|7(?:[0-3][0-9]{5}|4(?:[0-7][0-9]{4}|8(?:[0-2][0-9]{3}|3(?:[0-5][0-9]{2}|6(?:[0-3][0-9]|4[0-7])))))))))/
        )
      ),

    _above_int32_uint64_literal: () =>
      token(
        prec(
          1,
          /0*(?:2(?:[2-9][0-9]{8}|1(?:[5-9][0-9]{7}|4(?:[89][0-9]{6}|7(?:[5-9][0-9]{5}|4(?:9[0-9]{4}|8(?:[4-9][0-9]{3}|3(?:[7-9][0-9]{2}|6(?:[5-9][0-9]|4[89]))))))))|[3-9][0-9]{9}|[1-9][0-9]{10,18}|1(?:[0-7][0-9]{18}|8(?:[0-3][0-9]{17}|4(?:[0-3][0-9]{16}|4(?:[0-5][0-9]{15}|6(?:[0-6][0-9]{14}|7(?:[0-3][0-9]{13}|4(?:[0-3][0-9]{12}|40(?:[0-6][0-9]{10}|7(?:[0-2][0-9]{9}|3(?:[0-6][0-9]{8}|70(?:[0-8][0-9]{6}|9(?:[0-4][0-9]{5}|5(?:[0-4][0-9]{4}|5(?:0[0-9]{3}|1(?:[0-5][0-9]{2}|6(?:0[0-9]|1[0-5])))))))))))))))))/
        )
      ),

    _overflow_int_literal: () =>
      token(
        prec(
          1,
          /0*(?:[1-9][0-9]{20}[0-9]*|[2-9][0-9]{19}|1(?:9[0-9]{18}|8(?:[5-9][0-9]{17}|4(?:[5-9][0-9]{16}|4(?:[7-9][0-9]{15}|6(?:[89][0-9]{14}|7(?:[5-9][0-9]{13}|4(?:[5-9][0-9]{12}|4(?:[1-9][0-9]{11}|0(?:[89][0-9]{10}|7(?:[4-9][0-9]{9}|3(?:[89][0-9]{8}|7(?:[1-9][0-9]{7}|09(?:[6-9][0-9]{5}|5(?:[6-9][0-9]{4}|5(?:[2-9][0-9]{3}|1(?:[7-9][0-9]{2}|6(?:[2-9][0-9]|1[6-9]))))))))))))))))))/
        )
      ),

    _decimal_literal: () => token(prec(1, /[0-9]+\.[0-9]*|\.[0-9]+/)),

    _float_literal: () => token(prec(1, /([0-9]+\.[0-9]*|\.[0-9]+|[0-9]+)[eE][+-]?[0-9]+/)),

    _any_charset_introducer: ($) =>
      choice($.charset_introducer, alias($._binary_charset_introducer, $.charset_introducer)),

    string_literal: ($) =>
      prec.right(choice(seq($._any_charset_introducer, repeat1($._string_segment)), $._plain_string_literal)),

    _text_string: ($) =>
      choice(
        alias($._string_segment, $.string_literal),
        alias($._bare_hex_literal, $.hex_literal),
        alias($._bare_bit_literal, $.bit_literal)
      ),

    _text_string_literal: ($) =>
      prec.right(choice(seq($.charset_introducer, repeat1($._string_segment)), $._plain_string_literal)),

    _plain_string_literal: ($) =>
      prec.right(choice(repeat1($._string_segment), seq($._national_string_segment, repeat($._string_segment)))),

    temporal_literal: ($) =>
      prec(
        1,
        seq(
          choice(...TEMPORAL_LITERAL_KEYWORDS.map(keyword)),
          field('value', alias($._string_segment, $.string_literal))
        )
      ),

    hex_literal: ($) => seq(optional($._any_charset_introducer), $._bare_hex_literal),

    _introduced_hex_literal: ($) => seq($.charset_introducer, $._bare_hex_literal),

    _bare_hex_literal: ($) => choice($._quoted_hex_literal, token(prec(1, /0x[0-9a-fA-F]+/))),

    _nonzero_bare_hex_literal: ($) =>
      choice($._nonzero_quoted_hex_literal, token(prec(1, /0x0*[1-9a-fA-F][0-9a-fA-F]*/))),

    bit_literal: ($) => seq(optional($._any_charset_introducer), $._bare_bit_literal),

    _introduced_bit_literal: ($) => seq($.charset_introducer, $._bare_bit_literal),

    _bare_bit_literal: ($) => choice($._quoted_bit_literal, token(prec(1, /0b[01]+/))),

    placeholder: () => '?',

    // Placed last so every keyword token defined above takes lexical priority over `word`.
    identifier: () => new RegExp(`[${IDENTIFIER_NON_DIGIT}][${IDENTIFIER_CHAR}]*`, 'u'),
  },
});
