// code-gauge-allow-file fileNcss -- tree-sitter compiles one external scanner C source file per dialect
// MySQL 8.4 external scanner.
#include "tree_sitter/alloc.h"
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  COMMENT,
  RECOVERY_COMMENT,
  VERSION_COMMENT_START,
  VERSION_COMMENT_END,
  STRING_SEGMENT,
  NATIONAL_STRING_SEGMENT,
  CHARSET_INTRODUCER,
  BINARY_CHARSET_INTRODUCER,
  QUOTED_HEX_LITERAL,
  QUOTED_BIT_LITERAL,
  USER_VARIABLE,
  SYS_VAR_READ_SCOPE,
  SYS_VAR_PERSIST_SCOPE,
  SYS_VAR_RVALUE_HEAD,
  SYS_VAR_LVALUE_HEAD,
  SYS_VAR_PREFIX_SEGMENT,
  SYS_VAR_RVALUE_SEGMENT,
  SYS_VAR_IDENT_SEGMENT,
  SYS_VAR_LVALUE_SEGMENT,
  SYS_VAR_DOT_PREFIX,
  SYS_VAR_DOT_SEG,
  NOW_FUNC_NAME,
  CURTIME_FUNC_NAME,
  SYSDATE_FUNC_NAME,
  ZERO_ARG_FUNC_NAME,
  DATE_ADD_SUB_FUNC_NAME,
  ADDDATE_SUBDATE_FUNC_NAME,
  CAST_FUNC_NAME,
  COUNT_FUNC_NAME,
  GROUP_CONCAT_FUNC_NAME,
  JSON_OBJECTAGG_FUNC_NAME,
  WINDOW_DISTINCT_AGG_FUNC_NAME,
  SUM_FUNC_NAME,
  ALL_ONLY_AGG_FUNC_NAME,
  TRIM_FUNC_NAME,
  SUBSTRING_FUNC_NAME,
  EXTRACT_FUNC_NAME,
  POSITION_FUNC_NAME,
  ROLLUP_FUNC_HEAD,
  QUOTED_IDENTIFIER,
  DIGIT_IDENTIFIER,
  HOST_NAME,
  STATEMENT_TERMINATOR,
  END_OF_INPUT,
  ILLEGAL_TOKEN,
  QUALIFIER_DOT,
  DOT_CONTEXT,
  UNREACHABLE,
};

typedef struct {
  uint32_t comment_end_byte;
  bool in_version_comment;
  bool in_ident_sep;
} Scanner;

// Reserved words in MySQL 8.4.11 (keep in sync with RESERVED in mysql/grammar.js).
static const char *const MYSQL_RESERVED_WORDS[] = {
  "ACCESSIBLE", "ADD", "ALL", "ALTER", "ANALYZE", "AND", "AS", "ASC", "ASENSITIVE", "BEFORE", "BETWEEN", "BIGINT",
  "BINARY", "BLOB", "BOTH", "BY", "CALL", "CASCADE", "CASE", "CHANGE", "CHAR", "CHARACTER", "CHECK", "COLLATE",
  "COLUMN", "CONDITION", "CONSTRAINT", "CONTINUE", "CONVERT", "CREATE", "CROSS", "CUBE", "CUME_DIST", "CURRENT_DATE",
  "CURRENT_TIME", "CURRENT_TIMESTAMP", "CURRENT_USER", "CURSOR", "DATABASE", "DATABASES", "DAY_HOUR",
  "DAY_MICROSECOND", "DAY_MINUTE", "DAY_SECOND", "DEC", "DECIMAL", "DECLARE", "DEFAULT", "DELAYED", "DELETE",
  "DENSE_RANK", "DESC", "DESCRIBE", "DETERMINISTIC", "DISTINCT", "DISTINCTROW", "DIV", "DOUBLE", "DROP", "DUAL",
  "EACH", "ELSE", "ELSEIF", "EMPTY", "ENCLOSED", "ESCAPED", "EXCEPT", "EXISTS", "EXIT", "EXPLAIN", "FALSE", "FETCH",
  "FIRST_VALUE", "FLOAT", "FLOAT4", "FLOAT8", "FOR", "FORCE", "FOREIGN", "FROM", "FULLTEXT", "FUNCTION", "GENERATED",
  "GET", "GRANT", "GROUP", "GROUPING", "GROUPS", "HAVING", "HIGH_PRIORITY", "HOUR_MICROSECOND", "HOUR_MINUTE",
  "HOUR_SECOND", "IF", "IGNORE", "IN", "INDEX", "INFILE", "INNER", "INOUT", "INSENSITIVE", "INSERT", "INT", "INT1",
  "INT2", "INT3", "INT4", "INT8", "INTEGER", "INTERSECT", "INTERVAL", "INTO", "IO_AFTER_GTIDS", "IO_BEFORE_GTIDS",
  "IS", "ITERATE", "JOIN", "JSON_TABLE", "KEY", "KEYS", "KILL", "LAG", "LAST_VALUE", "LATERAL", "LEAD", "LEADING",
  "LEAVE", "LEFT", "LIKE", "LIMIT", "LINEAR", "LINES", "LOAD", "LOCALTIME", "LOCALTIMESTAMP", "LOCK", "LONG",
  "LONGBLOB", "LONGTEXT", "LOOP", "LOW_PRIORITY", "MATCH", "MAXVALUE", "MEDIUMBLOB", "MEDIUMINT", "MEDIUMTEXT",
  "MIDDLEINT", "MINUTE_MICROSECOND", "MINUTE_SECOND", "MOD", "MODIFIES", "NATURAL", "NOT", "NO_WRITE_TO_BINLOG",
  "NTH_VALUE", "NTILE", "NULL", "NUMERIC", "OF", "ON", "OPTIMIZE", "OPTIMIZER_COSTS", "OPTION", "OPTIONALLY", "OR",
  "ORDER", "OUT", "OUTER", "OUTFILE", "OVER", "PARTITION", "PERCENT_RANK", "PRECISION", "PRIMARY", "PROCEDURE",
  "PURGE", "QUALIFY", "RANGE", "RANK", "READ", "READS", "READ_WRITE", "REAL", "RECURSIVE", "REFERENCES", "REGEXP",
  "RELEASE", "RENAME", "REPEAT", "REPLACE", "REQUIRE", "RESIGNAL", "RESTRICT", "RETURN", "REVOKE", "RIGHT", "RLIKE",
  "ROW", "ROWS", "ROW_NUMBER", "SCHEMA", "SCHEMAS", "SECOND_MICROSECOND", "SELECT", "SENSITIVE", "SEPARATOR", "SET",
  "SHOW", "SIGNAL", "SMALLINT", "SPATIAL", "SPECIFIC", "SQL", "SQLEXCEPTION", "SQLSTATE", "SQLWARNING",
  "SQL_BIG_RESULT", "SQL_CALC_FOUND_ROWS", "SQL_SMALL_RESULT", "SSL", "STARTING", "STORED", "STRAIGHT_JOIN", "SYSTEM",
  "TABLE", "TABLESAMPLE", "TERMINATED", "THEN", "TINYBLOB", "TINYINT", "TINYTEXT", "TO", "TRAILING", "TRIGGER",
  "TRUE", "UNDO", "UNION", "UNIQUE", "UNLOCK", "UNSIGNED", "UPDATE", "USAGE", "USE", "USING", "UTC_DATE", "UTC_TIME",
  "UTC_TIMESTAMP", "VALUES", "VARBINARY", "VARCHAR", "VARCHARACTER", "VARYING", "VIRTUAL", "WHEN", "WHERE", "WHILE",
  "WINDOW", "WITH", "WRITE", "XOR", "YEAR_MONTH", "ZEROFILL",
};

// MySQL 8.4 character sets recognized as `_charset` introducers even when separated by whitespace from the literal.
static const char *const MYSQL_CHARSETS[] = {
  "armscii8", "ascii",   "big5",    "binary",  "cp1250",  "cp1251",  "cp1256",   "cp1257",  "cp850",
  "cp852",    "cp866",   "cp932",   "dec8",    "eucjpms", "euckr",   "gb18030",  "gb2312",  "gbk",
  "geostd8",  "greek",   "hebrew",  "hp8",     "keybcs2", "koi8r",   "koi8u",    "latin1",  "latin2",
  "latin5",   "latin7",  "macce",   "macroman","sjis",    "swe7",    "tis620",   "ucs2",    "ujis",
  "utf16",    "utf16le", "utf32",   "utf8",    "utf8mb3", "utf8mb4",
};

static bool is_digit(int32_t c) { return c >= '0' && c <= '9'; }

static bool is_hex_digit(int32_t c) { return is_digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }

static bool is_ascii_alpha(int32_t c) { return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z'); }

static bool is_space(int32_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\v' || c == '\f' || c == '\r' || c == 0xFEFF;
}

static bool is_identifier_char(int32_t c) {
  return (c >= 0x80 && c != 0xFEFF) || is_digit(c) || is_ascii_alpha(c) || c == '_' || c == '$';
}

static bool is_user_var_char(int32_t c) { return is_identifier_char(c) || c == '.'; }

// MySQL `--` comments require the second `-` to be followed by whitespace, a control character, or EOF.
static bool is_dash_comment_follower(int32_t c) { return (c >= 0x01 && c <= 0x20) || c == 0x7F; }

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static uint32_t current_byte(TSLexer *lexer) {
  TSLexerPosition pos;
  lexer->get_position(lexer, &pos);
  return pos.bytes;
}

static bool emit(TSLexer *lexer, enum TokenType symbol) {
  lexer->mark_end(lexer);
  lexer->result_symbol = symbol;
  return true;
}

static bool skip_spaces(TSLexer *lexer) {
  bool skipped = false;
  while (is_space(lexer->lookahead)) {
    lexer->advance(lexer, true);
    skipped = true;
  }
  return skipped;
}

static char ascii_lower(int32_t c) { return (c >= 'A' && c <= 'Z') ? (char)(c - 'A' + 'a') : (char)c; }

static bool is_mysql_charset(const char *word) {
  for (unsigned i = 0; i < sizeof MYSQL_CHARSETS / sizeof *MYSQL_CHARSETS; i++) {
    if (strcmp(word, MYSQL_CHARSETS[i]) == 0) return true;
  }
  return false;
}

static bool is_mysql_reserved_word(const char *upper) {
  for (unsigned lo = 0, hi = sizeof MYSQL_RESERVED_WORDS / sizeof *MYSQL_RESERVED_WORDS; lo < hi;) {
    unsigned mid = lo + (hi - lo) / 2;
    int cmp = strcmp(upper, MYSQL_RESERVED_WORDS[mid]);
    if (cmp == 0) return true;
    if (cmp < 0) hi = mid;
    else lo = mid + 1;
  }
  return false;
}

static bool scan_line_comment(TSLexer *lexer, enum TokenType ok_symbol) {
  bool has_nul = false;
  while (!at_eof(lexer) && lexer->lookahead != '\n') {
    if (lexer->lookahead == 0) has_nul = true;
    advance(lexer);
  }
  return emit(lexer, has_nul ? ILLEGAL_TOKEN : ok_symbol);
}

static bool scan_dash_comment(TSLexer *lexer, enum TokenType ok_symbol) {
  advance(lexer);
  if (lexer->lookahead != '-') return false;
  advance(lexer);
  if ((lexer->lookahead == 0 && !lexer->eof(lexer)) || at_eof(lexer) || is_dash_comment_follower(lexer->lookahead)) {
    return scan_line_comment(lexer, ok_symbol);
  }
  return false;
}

typedef enum {
  GUARD_EMPTY_CHECK,
  GUARD_ACTIVE_BODY,
  GUARD_INACTIVE,
} VersionGuard;

static bool try_open_nested_comment(TSLexer *lexer, bool allow_nested, unsigned *depth) {
  if (!allow_nested || *depth != 1 || lexer->lookahead != '*') return false;
  advance(lexer);
  *depth = 2;
  return true;
}

static bool step_comment_char(TSLexer *lexer, bool allow_nested, bool *star, unsigned *depth) {
  int32_t c = lexer->lookahead;
  advance(lexer);
  if (*star && c == '/') {
    *star = false;
    return --(*depth) == 0;
  }
  *star = (c != '/' || !try_open_nested_comment(lexer, allow_nested, depth)) && (c == '*');
  return false;
}

static bool scan_comment_tail(Scanner *scanner, TSLexer *lexer, bool allow_nested, enum TokenType ok_symbol) {
  bool has_nul = false;
  bool star = false;
  unsigned depth = 1;
  while (!at_eof(lexer)) {
    if (lexer->lookahead == 0) has_nul = true;
    if (step_comment_char(lexer, allow_nested, &star, &depth)) {
      scanner->comment_end_byte = current_byte(lexer);
      return emit(lexer, has_nul ? ILLEGAL_TOKEN : ok_symbol);
    }
  }
  scanner->in_version_comment = false;
  return emit(lexer, ILLEGAL_TOKEN);
}

static VersionGuard check_sixth_version_digit(TSLexer *lexer, uint32_t *ver, uint32_t *header_end) {
  if (!is_digit(lexer->lookahead)) return *ver > 80499 ? GUARD_INACTIVE : GUARD_EMPTY_CHECK;
  uint32_t d6 = (uint32_t)(lexer->lookahead - '0');
  advance(lexer);
  if (is_space(lexer->lookahead)) {
    *ver = *ver * 10 + d6;
    if (header_end) {
      lexer->mark_end(lexer);
      *header_end = current_byte(lexer);
    }
    return *ver > 80499 ? GUARD_INACTIVE : GUARD_EMPTY_CHECK;
  }
  return *ver > 80499 ? GUARD_INACTIVE : GUARD_ACTIVE_BODY;
}

static VersionGuard parse_version_guard(TSLexer *lexer, uint32_t *header_end) {
  unsigned digits = 0;
  uint32_t ver = 0;
  while (digits < 5 && is_digit(lexer->lookahead)) {
    ver = ver * 10 + (uint32_t)(lexer->lookahead - '0');
    advance(lexer);
    digits++;
  }
  if (digits == 0) return GUARD_EMPTY_CHECK;
  if (digits < 5) return GUARD_ACTIVE_BODY;
  if (header_end) {
    lexer->mark_end(lexer);
    *header_end = current_byte(lexer);
  }
  return check_sixth_version_digit(lexer, &ver, header_end);
}

static bool scan_version_comment_open(Scanner *scanner, TSLexer *lexer, enum TokenType ok_symbol) {
  lexer->mark_end(lexer);
  uint32_t header_end = current_byte(lexer);
  VersionGuard guard = parse_version_guard(lexer, &header_end);
  if (guard == GUARD_INACTIVE) return scan_comment_tail(scanner, lexer, true, ok_symbol);
  if (guard == GUARD_EMPTY_CHECK) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (lexer->lookahead == '*') {
      advance(lexer);
      if (lexer->lookahead == '/') {
        advance(lexer);
        scanner->comment_end_byte = current_byte(lexer);
        return emit(lexer, ok_symbol);
      }
    }
  }
  scanner->in_version_comment = true;
  scanner->comment_end_byte = header_end;
  lexer->result_symbol = VERSION_COMMENT_START;
  return true;
}

static bool scan_slash_comment(Scanner *scanner, TSLexer *lexer, enum TokenType ok_symbol) {
  advance(lexer);
  if (lexer->lookahead != '*') return false;
  advance(lexer);
  if (!scanner->in_version_comment && lexer->lookahead == '!') {
    advance(lexer);
    return scan_version_comment_open(scanner, lexer, ok_symbol);
  }
  return scan_comment_tail(scanner, lexer, false, ok_symbol);
}

static bool scan_string_escape(TSLexer *lexer, bool *has_nul) {
  advance(lexer);
  if (at_eof(lexer)) return false;
  if (lexer->lookahead == 0) *has_nul = true;
  advance(lexer);
  return true;
}

static bool scan_delimited_step(TSLexer *lexer, int32_t quote, bool backslash_escapes, bool *has_nul, bool *closed) {
  int32_t c = lexer->lookahead;
  if (c == 0) *has_nul = true;
  if (backslash_escapes && c == '\\') return scan_string_escape(lexer, has_nul);
  advance(lexer);
  if (c != quote) return true;
  if (lexer->lookahead == quote) {
    advance(lexer);
    return true;
  }
  *closed = true;
  return true;
}

static bool scan_delimited(
  TSLexer *lexer, int32_t quote, bool backslash_escapes, bool allow_empty, enum TokenType target_symbol
) {
  advance(lexer);
  bool has_nul = false;
  bool closed = false;
  unsigned steps = 0;
  while (!at_eof(lexer)) {
    if (!scan_delimited_step(lexer, quote, backslash_escapes, &has_nul, &closed)) return emit(lexer, ILLEGAL_TOKEN);
    if (closed) {
      bool invalid = (!backslash_escapes && has_nul) || (!allow_empty && steps == 0);
      return emit(lexer, invalid ? ILLEGAL_TOKEN : target_symbol);
    }
    steps++;
  }
  return emit(lexer, ILLEGAL_TOKEN);
}

static bool scan_string_token(TSLexer *lexer, int32_t quote, enum TokenType target_symbol) {
  return scan_delimited(lexer, quote, true, true, target_symbol);
}

static void skip_peek_line_comment(TSLexer *lexer) {
  while (!at_eof(lexer) && lexer->lookahead != '\n') advance(lexer);
}

static void skip_peek_block_comment(TSLexer *lexer, bool allow_nested) {
  bool star = false;
  unsigned depth = 1;
  while (!at_eof(lexer)) {
    if (step_comment_char(lexer, allow_nested, &star, &depth)) return;
  }
}

static bool try_skip_peek_dash_comment(TSLexer *lexer) {
  advance(lexer);
  if (lexer->lookahead != '-') return false;
  advance(lexer);
  bool follower =
      at_eof(lexer) || (lexer->lookahead == 0 && !lexer->eof(lexer)) || is_dash_comment_follower(lexer->lookahead);
  if (follower) skip_peek_line_comment(lexer);
  return follower;
}

static bool skip_peek_version_guard(TSLexer *lexer, bool *in_ver, int32_t *out) {
  VersionGuard guard = parse_version_guard(lexer, NULL);
  if (guard == GUARD_INACTIVE) return skip_peek_block_comment(lexer, true), true;
  if (guard == GUARD_EMPTY_CHECK) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (lexer->lookahead == '*') {
      advance(lexer);
      if (lexer->lookahead != '/') return (*out = '*'), false;
      return advance(lexer), true;
    }
  }
  *in_ver = true;
  return true;
}

static bool try_skip_peek_slash_comment(TSLexer *lexer, bool *in_ver, int32_t *out) {
  advance(lexer);
  if (lexer->lookahead != '*') return (*out = '/'), false;
  advance(lexer);
  if (!*in_ver && lexer->lookahead == '!') {
    advance(lexer);
    return skip_peek_version_guard(lexer, in_ver, out);
  }
  skip_peek_block_comment(lexer, false);
  return true;
}

static bool step_peek_comment(TSLexer *lexer, bool *in_ver, int32_t *out) {
  int32_t c = lexer->lookahead;
  if (c == '#') return skip_peek_line_comment(lexer), true;
  if (c == '-') return try_skip_peek_dash_comment(lexer) || ((*out = '-'), false);
  if (c == '/') return try_skip_peek_slash_comment(lexer, in_ver, out);
  if (*in_ver && c == '*') {
    advance(lexer);
    if (lexer->lookahead != '/') return (*out = '*'), false;
    *in_ver = false;
    return advance(lexer), true;
  }
  *out = c;
  return false;
}

static int32_t peek_next_non_comment_char(const Scanner *scanner, TSLexer *lexer) {
  bool in_ver = scanner->in_version_comment;
  int32_t out = 0;
  for (;;) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (!step_peek_comment(lexer, &in_ver, &out)) return out;
  }
}

static bool read_backtick_span(TSLexer *lexer, bool *has_nul, bool *has_sup, unsigned *char_len) {
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    *has_nul = *has_nul || c == 0;
    *has_sup = *has_sup || c > 0xFFFF;
    advance(lexer);
    if (c == '`' && lexer->lookahead != '`') return true;
    if (c == '`') advance(lexer);
    (*char_len)++;
  }
  return false;
}

static bool scan_backtick_body(
  Scanner *scanner, TSLexer *lexer, bool allow_empty, bool is_user_var, const bool *valid_symbols
) {
  advance(lexer);
  bool has_nul = false;
  bool has_sup = false;
  unsigned char_len = 0;
  if (!read_backtick_span(lexer, &has_nul, &has_sup, &char_len)) return emit(lexer, ILLEGAL_TOKEN);
  lexer->mark_end(lexer);
  scanner->comment_end_byte = current_byte(lexer);
  bool invalid = has_nul || (!allow_empty && char_len == 0) || (!is_user_var && has_sup);
  if (invalid) return (lexer->result_symbol = ILLEGAL_TOKEN), true;
  lexer->result_symbol =
      is_user_var ? USER_VARIABLE : (valid_symbols[QUOTED_IDENTIFIER] ? QUOTED_IDENTIFIER : ILLEGAL_TOKEN);
  return true;
}

static void record_charset_char(int32_t c, char *charset, unsigned cap, unsigned *len, bool *charset_ok) {
  if (!*charset_ok) return;
  if (!is_ascii_alpha(c) && !is_digit(c)) {
    *charset_ok = false;
    return;
  }
  if (*len + 1 < cap) charset[*len] = ascii_lower(c);
  (*len)++;
}

static bool scan_bare_ident_for_supplementary(TSLexer *lexer, int32_t first) {
  bool has_sup = first > 0xFFFF;
  while (is_identifier_char(lexer->lookahead)) {
    if (lexer->lookahead > 0xFFFF) has_sup = true;
    advance(lexer);
  }
  return has_sup && emit(lexer, ILLEGAL_TOKEN);
}

static bool scan_charset_or_underscore_ident(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  char charset[32];
  unsigned length = 0;
  bool charset_ok = true;
  bool has_sup = false;
  while (is_identifier_char(lexer->lookahead)) {
    if (lexer->lookahead > 0xFFFF) has_sup = true;
    record_charset_char(lexer->lookahead, charset, sizeof charset, &length, &charset_ok);
    advance(lexer);
  }
  if (has_sup) return emit(lexer, ILLEGAL_TOKEN);
  charset[length < sizeof charset ? length : sizeof charset - 1] = 0;
  if (charset_ok && length > 0 && length < sizeof charset && is_mysql_charset(charset)) {
    enum TokenType sym = strcmp(charset, "binary") == 0 ? BINARY_CHARSET_INTRODUCER : CHARSET_INTRODUCER;
    return emit(lexer, valid_symbols[sym] ? sym : ILLEGAL_TOKEN);
  }
  return false;
}

typedef struct {
  char ascii_upper[32];
  unsigned char_len;
  bool valid, quoted, string_lit, all_ascii;
} SysVarSeg;

static bool is_prefixed_literal_letter(int32_t c) {
  return c == 'n' || c == 'N' || c == 'x' || c == 'X' || c == 'b' || c == 'B';
}

static int32_t decode_mysql_escape_char(int32_t e) {
  if (e == '0') return 0;
  if (e == 'b') return '\b';
  if (e == 'n') return '\n';
  if (e == 'r') return '\r';
  if (e == 't') return '\t';
  if (e == 'Z') return 0x1A;
  return e;
}

static bool is_restricted_lvalue_word(const char *upper) {
  return strcmp(upper, "GLOBAL") == 0 || strcmp(upper, "LOCAL") == 0 || strcmp(upper, "PERSIST") == 0 ||
         strcmp(upper, "PERSIST_ONLY") == 0 || strcmp(upper, "SESSION") == 0;
}

static void sysvar_push_char(SysVarSeg *seg, int32_t c) {
  if (c >= 0x80) seg->all_ascii = false;
  if (seg->char_len + 1 < sizeof seg->ascii_upper) {
    seg->ascii_upper[seg->char_len] = (c >= 'a' && c <= 'z') ? (char)(c - 'a' + 'A') : (c < 0x80 ? (char)c : '?');
  }
  seg->char_len++;
}

static bool finalize_sysvar_seg(SysVarSeg *seg, bool ok) {
  seg->ascii_upper[seg->char_len < sizeof seg->ascii_upper ? seg->char_len : sizeof seg->ascii_upper - 1] = 0;
  seg->valid = ok && seg->char_len > 0;
  return seg->valid;
}

static bool read_sysvar_backtick(TSLexer *lexer, SysVarSeg *seg) {
  advance(lexer);
  seg->quoted = true;
  bool has_sup = false;
  while (!at_eof(lexer) && lexer->lookahead != 0) {
    int32_t c = lexer->lookahead;
    has_sup = has_sup || c > 0xFFFF;
    advance(lexer);
    if (c == '`' && lexer->lookahead != '`') return finalize_sysvar_seg(seg, !has_sup);
    if (c == '`') advance(lexer);
    sysvar_push_char(seg, c);
  }
  return false;
}

static bool read_sysvar_string(TSLexer *lexer, int32_t quote, SysVarSeg *seg) {
  advance(lexer);
  seg->string_lit = true;
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '\\') {
      if (at_eof(lexer)) return false;
      c = decode_mysql_escape_char(lexer->lookahead);
      advance(lexer);
    } else if (c == quote) {
      if (lexer->lookahead != quote) return finalize_sysvar_seg(seg, true);
      advance(lexer);
    }
    sysvar_push_char(seg, c);
  }
  return false;
}

static bool read_sysvar_unquoted(TSLexer *lexer, bool reject_prefix_quote, SysVarSeg *seg) {
  if (!is_identifier_char(lexer->lookahead)) return false;
  int32_t first = lexer->lookahead;
  bool has_non_digit = !is_digit(first);
  bool has_sup = first > 0xFFFF;
  advance(lexer);
  if (reject_prefix_quote && lexer->lookahead == '\'' && is_prefixed_literal_letter(first)) return false;
  sysvar_push_char(seg, first);
  while (is_identifier_char(lexer->lookahead)) {
    int32_t c = lexer->lookahead;
    has_non_digit = has_non_digit || !is_digit(c);
    has_sup = has_sup || c > 0xFFFF;
    advance(lexer);
    sysvar_push_char(seg, c);
  }
  return finalize_sysvar_seg(seg, has_non_digit && !has_sup);
}

static bool read_sysvar_segment(TSLexer *lexer, bool allow_string, bool reject_prefix_quote, SysVarSeg *seg) {
  *seg = (SysVarSeg){{0}, 0, false, false, false, true};
  if (lexer->lookahead == '`') return read_sysvar_backtick(lexer, seg);
  if (allow_string && (lexer->lookahead == '\'' || lexer->lookahead == '"')) {
    return read_sysvar_string(lexer, lexer->lookahead, seg);
  }
  return read_sysvar_unquoted(lexer, reject_prefix_quote, seg);
}

static bool reject_sysvar_tail(TSLexer *lexer) {
  while (!at_eof(lexer) && (lexer->lookahead == '`' || is_identifier_char(lexer->lookahead))) advance(lexer);
  return emit(lexer, ILLEGAL_TOKEN);
}

static bool sysvar_seg_is_reserved(const SysVarSeg *seg) {
  return seg->all_ascii && seg->char_len < sizeof seg->ascii_upper && is_mysql_reserved_word(seg->ascii_upper);
}

static bool sysvar_seg_is_scope_reserved(const SysVarSeg *seg) {
  return seg->all_ascii && seg->char_len < sizeof seg->ascii_upper &&
         (strcmp(seg->ascii_upper, "GLOBAL") == 0 || strcmp(seg->ascii_upper, "LOCAL") == 0 ||
          strcmp(seg->ascii_upper, "SESSION") == 0);
}

static bool sysvar_seg_is_lvalue_restricted(const SysVarSeg *seg) {
  return seg->all_ascii && seg->char_len < sizeof seg->ascii_upper && is_restricted_lvalue_word(seg->ascii_upper);
}

static bool sysvar_seg_is_bare_word(const SysVarSeg *seg, const char *word) {
  return !seg->quoted && !seg->string_lit && seg->all_ascii && strcmp(seg->ascii_upper, word) == 0;
}

static enum TokenType match_sysvar_scope_head(const bool *valid_symbols, const SysVarSeg *seg) {
  if (sysvar_seg_is_bare_word(seg, "GLOBAL") || sysvar_seg_is_bare_word(seg, "SESSION") ||
      sysvar_seg_is_bare_word(seg, "LOCAL")) {
    return valid_symbols[SYS_VAR_READ_SCOPE] ? SYS_VAR_READ_SCOPE : ILLEGAL_TOKEN;
  }
  if (sysvar_seg_is_bare_word(seg, "PERSIST") || sysvar_seg_is_bare_word(seg, "PERSIST_ONLY")) {
    return valid_symbols[SYS_VAR_PERSIST_SCOPE] ? SYS_VAR_PERSIST_SCOPE : ILLEGAL_TOKEN;
  }
  return UNREACHABLE;
}

static enum TokenType classify_sysvar_head(
  const Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, const SysVarSeg *seg
) {
  bool has_dot = peek_next_non_comment_char(scanner, lexer) == '.';
  if (has_dot) {
    enum TokenType scope_sym = match_sysvar_scope_head(valid_symbols, seg);
    if (scope_sym != UNREACHABLE) return scope_sym;
    if (sysvar_seg_is_scope_reserved(seg)) return ILLEGAL_TOKEN;
  }
  bool allow_def = has_dot && valid_symbols[SYS_VAR_LVALUE_HEAD] && sysvar_seg_is_bare_word(seg, "DEFAULT");
  if (!allow_def && !seg->quoted && (sysvar_seg_is_reserved(seg) || sysvar_seg_is_scope_reserved(seg))) {
    return ILLEGAL_TOKEN;
  }
  if (!valid_symbols[SYS_VAR_LVALUE_HEAD]) return valid_symbols[SYS_VAR_RVALUE_HEAD] ? SYS_VAR_RVALUE_HEAD : ILLEGAL_TOKEN;
  return (seg->quoted || !sysvar_seg_is_lvalue_restricted(seg)) ? SYS_VAR_LVALUE_HEAD : ILLEGAL_TOKEN;
}

static bool scan_system_variable_head(const Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  bool any_valid = valid_symbols[SYS_VAR_READ_SCOPE] || valid_symbols[SYS_VAR_PERSIST_SCOPE] ||
                   valid_symbols[SYS_VAR_RVALUE_HEAD] || valid_symbols[SYS_VAR_LVALUE_HEAD];
  SysVarSeg seg;
  if (!read_sysvar_segment(lexer, false, false, &seg)) return reject_sysvar_tail(lexer);
  lexer->mark_end(lexer);
  lexer->result_symbol = any_valid ? classify_sysvar_head(scanner, lexer, valid_symbols, &seg) : ILLEGAL_TOKEN;
  return true;
}

static bool scan_sysvar_contiguous_dot(const Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (!is_identifier_char(lexer->lookahead)) return valid_symbols[QUALIFIER_DOT] && emit(lexer, QUALIFIER_DOT);
  SysVarSeg seg = {{0}, 0, false, false, false, true};
  if (!read_sysvar_unquoted(lexer, false, &seg)) return reject_sysvar_tail(lexer);
  lexer->mark_end(lexer);
  if (valid_symbols[SYS_VAR_DOT_PREFIX] && peek_next_non_comment_char(scanner, lexer) == '.') {
    lexer->result_symbol = sysvar_seg_is_scope_reserved(&seg) ? ILLEGAL_TOKEN : SYS_VAR_DOT_PREFIX;
    return true;
  }
  lexer->result_symbol = valid_symbols[SYS_VAR_DOT_SEG] ? SYS_VAR_DOT_SEG : ILLEGAL_TOKEN;
  return true;
}

static enum TokenType classify_sysvar_prefix_seg(const bool *valid_symbols, const SysVarSeg *seg) {
  bool is_lval = valid_symbols[SYS_VAR_LVALUE_SEGMENT];
  if (is_lval && sysvar_seg_is_bare_word(seg, "DEFAULT")) return SYS_VAR_PREFIX_SEGMENT;
  bool unquoted_res = !seg->quoted && !seg->string_lit && sysvar_seg_is_reserved(seg);
  bool ok = !sysvar_seg_is_scope_reserved(seg) && !unquoted_res &&
            (!is_lval || (!seg->string_lit && (seg->quoted || !sysvar_seg_is_lvalue_restricted(seg))));
  return ok ? SYS_VAR_PREFIX_SEGMENT : ILLEGAL_TOKEN;
}

static enum TokenType classify_sysvar_final_seg(const bool *valid_symbols, const SysVarSeg *seg) {
  bool ident_ok = !seg->string_lit && (seg->quoted || !sysvar_seg_is_reserved(seg));
  if (valid_symbols[SYS_VAR_LVALUE_SEGMENT]) {
    return (ident_ok && (seg->quoted || !sysvar_seg_is_lvalue_restricted(seg))) ? SYS_VAR_LVALUE_SEGMENT : ILLEGAL_TOKEN;
  }
  if (valid_symbols[SYS_VAR_IDENT_SEGMENT]) return ident_ok ? SYS_VAR_IDENT_SEGMENT : ILLEGAL_TOKEN;
  return ((ident_ok || seg->string_lit) && valid_symbols[SYS_VAR_RVALUE_SEGMENT]) ? SYS_VAR_RVALUE_SEGMENT : ILLEGAL_TOKEN;
}

static bool scan_sysvar_dot_segment(const Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  SysVarSeg seg;
  if (!read_sysvar_segment(lexer, true, false, &seg)) return reject_sysvar_tail(lexer);
  lexer->mark_end(lexer);
  bool is_pfx = valid_symbols[SYS_VAR_PREFIX_SEGMENT] && peek_next_non_comment_char(scanner, lexer) == '.';
  lexer->result_symbol = is_pfx ? classify_sysvar_prefix_seg(valid_symbols, &seg) : classify_sysvar_final_seg(valid_symbols, &seg);
  return true;
}

static bool scan_at_variable(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (lexer->lookahead == '@') return scan_system_variable_head(scanner, lexer, valid_symbols);
  if (!valid_symbols[USER_VARIABLE]) return false;

  if (lexer->lookahead == '\'' || lexer->lookahead == '"') {
    return scan_string_token(lexer, lexer->lookahead, USER_VARIABLE);
  }
  if (lexer->lookahead == '`') return scan_backtick_body(scanner, lexer, true, true, valid_symbols);
  if (is_user_var_char(lexer->lookahead)) {
    while (is_user_var_char(lexer->lookahead)) advance(lexer);
    return emit(lexer, USER_VARIABLE);
  }
  return !valid_symbols[UNREACHABLE] && emit(lexer, ILLEGAL_TOKEN);
}

static void consume_malformed_num_tail(TSLexer *lexer) {
  while (is_identifier_char(lexer->lookahead) || lexer->lookahead == '.') advance(lexer);
}

static bool finish_illegal_digit_tail(TSLexer *lexer) {
  while (is_identifier_char(lexer->lookahead)) advance(lexer);
  return emit(lexer, ILLEGAL_TOKEN);
}

static bool finish_digit_ident_tail(TSLexer *lexer, const bool *valid_symbols, bool has_sup) {
  while (is_identifier_char(lexer->lookahead)) {
    if (lexer->lookahead > 0xFFFF) has_sup = true;
    advance(lexer);
  }
  if (has_sup) return emit(lexer, ILLEGAL_TOKEN);
  return emit(lexer, valid_symbols[DIGIT_IDENTIFIER] ? DIGIT_IDENTIFIER : ILLEGAL_TOKEN);
}

static bool scan_malformed_exponent(TSLexer *lexer) {
  advance(lexer);
  if (lexer->lookahead == '+' || lexer->lookahead == '-') advance(lexer);
  return !is_digit(lexer->lookahead) && finish_illegal_digit_tail(lexer);
}

static bool scan_radix_literal(TSLexer *lexer, bool is_hex, const bool *valid_symbols) {
  advance(lexer);
  unsigned digits = 0;
  while (is_hex ? is_hex_digit(lexer->lookahead) : (lexer->lookahead == '0' || lexer->lookahead == '1')) {
    advance(lexer);
    digits++;
  }
  if (digits > 0 && !is_identifier_char(lexer->lookahead)) return false;
  return finish_digit_ident_tail(lexer, valid_symbols, false);
}

static bool scan_integer_exponent(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (lexer->lookahead == '+' || lexer->lookahead == '-') {
    lexer->mark_end(lexer);
    advance(lexer);
    if (is_digit(lexer->lookahead)) return false;
    lexer->result_symbol = valid_symbols[DIGIT_IDENTIFIER] ? DIGIT_IDENTIFIER : ILLEGAL_TOKEN;
    return true;
  }
  if (is_digit(lexer->lookahead)) return false;
  return finish_digit_ident_tail(lexer, valid_symbols, false);
}

static bool scan_fraction_and_exponent(TSLexer *lexer, bool require_digit) {
  advance(lexer);
  if (require_digit && !is_digit(lexer->lookahead)) return false;
  while (is_digit(lexer->lookahead)) advance(lexer);
  return (lexer->lookahead == 'e' || lexer->lookahead == 'E') && scan_malformed_exponent(lexer);
}

static bool scan_quoted_hex_or_bit(TSLexer *lexer, bool is_hex, const bool *valid_symbols) {
  advance(lexer);
  unsigned digits = 0;
  bool valid_chars = true;
  while (!at_eof(lexer) && lexer->lookahead != '\'') {
    int32_t c = lexer->lookahead;
    if (!(is_hex ? is_hex_digit(c) : (c == '0' || c == '1'))) valid_chars = false;
    advance(lexer);
    digits++;
  }
  if (lexer->lookahead != '\'') return emit(lexer, ILLEGAL_TOKEN);
  advance(lexer);
  if (!valid_chars || (is_hex && digits % 2 != 0)) return emit(lexer, ILLEGAL_TOKEN);
  enum TokenType sym = is_hex ? QUOTED_HEX_LITERAL : QUOTED_BIT_LITERAL;
  return emit(lexer, valid_symbols[sym] ? sym : ILLEGAL_TOKEN);
}

// Distinguishes valid numbers (`123`, `1e10`, `0x1F`, `0b01`), digit-leading identifiers (`123abc`, `1e_col`,
// `0xZZ`, `0X1F`, `0b2`), and malformed floating-point literals (`1.2e`, `.5e+a`).
static bool scan_digit_or_float(TSLexer *lexer, const bool *valid_symbols) {
  if (lexer->lookahead == '.') return valid_symbols[USER_VARIABLE] && scan_fraction_and_exponent(lexer, true);
  int32_t first = lexer->lookahead;
  advance(lexer);
  if (first == '0' && (lexer->lookahead == 'x' || lexer->lookahead == 'b')) {
    return scan_radix_literal(lexer, lexer->lookahead == 'x', valid_symbols);
  }
  while (is_digit(lexer->lookahead)) advance(lexer);
  if (lexer->lookahead == '.') return scan_fraction_and_exponent(lexer, false);
  if (lexer->lookahead == 'e' || lexer->lookahead == 'E') return scan_integer_exponent(lexer, valid_symbols);
  return is_identifier_char(lexer->lookahead) && finish_digit_ident_tail(lexer, valid_symbols, false);
}

typedef struct {
  const char *name;
  enum TokenType sym;
} ParenFuncEntry;

static const ParenFuncEntry MYSQL_PAREN_FUNCS[] = {
  {"ADDDATE", ADDDATE_SUBDATE_FUNC_NAME}, {"BIT_AND", ALL_ONLY_AGG_FUNC_NAME}, {"BIT_OR", ALL_ONLY_AGG_FUNC_NAME},
  {"BIT_XOR", ALL_ONLY_AGG_FUNC_NAME}, {"CAST", CAST_FUNC_NAME}, {"COUNT", COUNT_FUNC_NAME},
  {"CURDATE", ZERO_ARG_FUNC_NAME}, {"CURTIME", CURTIME_FUNC_NAME}, {"DATE_ADD", DATE_ADD_SUB_FUNC_NAME},
  {"DATE_SUB", DATE_ADD_SUB_FUNC_NAME}, {"EXTRACT", EXTRACT_FUNC_NAME}, {"GROUP_CONCAT", GROUP_CONCAT_FUNC_NAME},
  {"JSON_ARRAYAGG", ALL_ONLY_AGG_FUNC_NAME}, {"JSON_OBJECTAGG", JSON_OBJECTAGG_FUNC_NAME},
  {"MAX", WINDOW_DISTINCT_AGG_FUNC_NAME}, {"MID", SUBSTRING_FUNC_NAME}, {"MIN", WINDOW_DISTINCT_AGG_FUNC_NAME},
  {"NOW", NOW_FUNC_NAME}, {"POSITION", POSITION_FUNC_NAME}, {"ROLLUP", ROLLUP_FUNC_HEAD},
  {"SESSION_USER", ZERO_ARG_FUNC_NAME}, {"STD", ALL_ONLY_AGG_FUNC_NAME}, {"STDDEV", ALL_ONLY_AGG_FUNC_NAME},
  {"STDDEV_POP", ALL_ONLY_AGG_FUNC_NAME}, {"STDDEV_SAMP", ALL_ONLY_AGG_FUNC_NAME},
  {"ST_COLLECT", WINDOW_DISTINCT_AGG_FUNC_NAME}, {"SUBDATE", ADDDATE_SUBDATE_FUNC_NAME},
  {"SUBSTR", SUBSTRING_FUNC_NAME}, {"SUBSTRING", SUBSTRING_FUNC_NAME}, {"SUM", SUM_FUNC_NAME},
  {"SYSDATE", SYSDATE_FUNC_NAME}, {"SYSTEM_USER", ZERO_ARG_FUNC_NAME}, {"TRIM", TRIM_FUNC_NAME},
  {"VARIANCE", ALL_ONLY_AGG_FUNC_NAME}, {"VAR_POP", ALL_ONLY_AGG_FUNC_NAME}, {"VAR_SAMP", ALL_ONLY_AGG_FUNC_NAME},
};

static enum TokenType match_paren_func_keyword(const char *upper, const bool *valid_symbols) {
  for (size_t i = 0; i < sizeof(MYSQL_PAREN_FUNCS) / sizeof(MYSQL_PAREN_FUNCS[0]); i++) {
    if (strcmp(upper, MYSQL_PAREN_FUNCS[i].name) != 0) continue;
    enum TokenType sym = MYSQL_PAREN_FUNCS[i].sym;
    if (valid_symbols[sym]) return sym;
    return sym != ROLLUP_FUNC_HEAD && valid_symbols[NOW_FUNC_NAME] ? ILLEGAL_TOKEN : UNREACHABLE;
  }
  return UNREACHABLE;
}

static bool has_paren_func_slot(const bool *valid_symbols) {
  for (unsigned sym = NOW_FUNC_NAME; sym <= ROLLUP_FUNC_HEAD; sym++) {
    if (valid_symbols[sym]) return true;
  }
  return false;
}

static char ascii_upper_char(int32_t c) { return (c >= 'a' && c <= 'z') ? (char)(c - 'a' + 'A') : (char)c; }

static unsigned read_unquoted_upper(TSLexer *lexer, int32_t first, char upper[16], bool *all_ascii, bool *has_sup) {
  unsigned len = 0;
  *all_ascii = first < 0x80;
  *has_sup = first > 0xFFFF;
  upper[len++] = ascii_upper_char(first);
  while (is_identifier_char(lexer->lookahead)) {
    int32_t c = lexer->lookahead;
    *all_ascii = *all_ascii && c < 0x80;
    *has_sup = *has_sup || c > 0xFFFF;
    if (len + 1 < 16) upper[len] = ascii_upper_char(c);
    len++;
    advance(lexer);
  }
  if (len < 16) upper[len] = 0;
  return len;
}

static bool scan_unquoted_word(const Scanner *scanner, TSLexer *lexer, int32_t first, const bool *valid_symbols) {
  if (!has_paren_func_slot(valid_symbols)) return scan_bare_ident_for_supplementary(lexer, first);
  char upper[16];
  bool all_ascii = true;
  bool has_sup = false;
  unsigned len = read_unquoted_upper(lexer, first, upper, &all_ascii, &has_sup);
  if (has_sup) return emit(lexer, ILLEGAL_TOKEN);
  if (!all_ascii || len > 14) return false;
  enum TokenType fn_sym = match_paren_func_keyword(upper, valid_symbols);
  if (fn_sym == UNREACHABLE || (fn_sym != ROLLUP_FUNC_HEAD && lexer->lookahead != '(')) return false;
  lexer->mark_end(lexer);
  if (fn_sym == ROLLUP_FUNC_HEAD && peek_next_non_comment_char(scanner, lexer) != '(') return false;
  lexer->result_symbol = fn_sym;
  return true;
}

static bool scan_prefixed_literal_or_ident(
  const Scanner *scanner, TSLexer *lexer, int32_t c, const bool *valid_symbols
) {
  advance(lexer);
  if (lexer->lookahead != '\'') {
    return !valid_symbols[UNREACHABLE] && scan_unquoted_word(scanner, lexer, c, valid_symbols);
  }
  if (c == 'n' || c == 'N') {
    return scan_string_token(
      lexer, '\'', valid_symbols[NATIONAL_STRING_SEGMENT] ? NATIONAL_STRING_SEGMENT : ILLEGAL_TOKEN
    );
  }
  return scan_quoted_hex_or_bit(lexer, c == 'x' || c == 'X', valid_symbols);
}

static bool scan_host_name(TSLexer *lexer) {
  if (!is_user_var_char(lexer->lookahead)) return false;
  while (is_user_var_char(lexer->lookahead)) advance(lexer);
  return emit(lexer, HOST_NAME);
}

void *tree_sitter_mysql_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_mysql_external_scanner_destroy(void *payload) { ts_free(payload); }

unsigned tree_sitter_mysql_external_scanner_serialize(void *payload, char *buffer) {
  const Scanner *scanner = (const Scanner *)payload;
  if (!scanner->in_version_comment && !scanner->in_ident_sep && scanner->comment_end_byte == 0) return 0;
  buffer[0] = (char)((scanner->in_version_comment ? 1 : 0) | (scanner->in_ident_sep ? 2 : 0));
  memcpy(buffer + 1, &scanner->comment_end_byte, sizeof(uint32_t));
  return 5;
}

void tree_sitter_mysql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = (Scanner *)payload;
  uint8_t flags = length > 0 ? (uint8_t)buffer[0] : 0;
  scanner->in_version_comment = (flags & 1) != 0;
  scanner->in_ident_sep = (flags & 2) != 0;
  scanner->comment_end_byte = 0;
  if (length >= 5) memcpy(&scanner->comment_end_byte, buffer + 1, sizeof(uint32_t));
}

static bool scan_version_comment_end(Scanner *scanner, TSLexer *lexer) {
  advance(lexer);
  if (lexer->lookahead != '/') return false;
  advance(lexer);
  scanner->in_version_comment = false;
  scanner->comment_end_byte = current_byte(lexer);
  return emit(lexer, VERSION_COMMENT_END);
}

static bool scan_top_level_semicolon(Scanner *scanner, TSLexer *lexer) {
  advance(lexer);
  scanner->comment_end_byte = 0;
  scanner->in_ident_sep = false;
  if (scanner->in_version_comment) {
    scanner->in_version_comment = false;
    return emit(lexer, ILLEGAL_TOKEN);
  }
  return emit(lexer, STATEMENT_TERMINATOR);
}

static bool scan_default_token(const Scanner *scanner, TSLexer *lexer, int32_t c, const bool *valid_symbols) {
  if (valid_symbols[UNREACHABLE]) return false;
  if (is_digit(c) || c == '.') return scan_digit_or_float(lexer, valid_symbols);
  if (is_identifier_char(c)) {
    advance(lexer);
    return scan_unquoted_word(scanner, lexer, c, valid_symbols);
  }
  return false;
}

static bool scan_token_by_start(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, bool dot_ident) {
  int32_t c = lexer->lookahead;
  if (dot_ident && is_identifier_char(c)) return scan_bare_ident_for_supplementary(lexer, 0) || emit(lexer, DOT_CONTEXT);
  switch (c) {
    case '\'':
    case '"':
      return scan_string_token(lexer, c, valid_symbols[STRING_SEGMENT] ? STRING_SEGMENT : ILLEGAL_TOKEN);
    case '`':
      return scan_backtick_body(scanner, lexer, false, false, valid_symbols);
    case 'n':
    case 'N':
    case 'x':
    case 'X':
    case 'b':
    case 'B':
      return scan_prefixed_literal_or_ident(scanner, lexer, c, valid_symbols);
    case '@':
      return scan_at_variable(scanner, lexer, valid_symbols);
    case '_':
      return !valid_symbols[UNREACHABLE] && scan_charset_or_underscore_ident(lexer, valid_symbols);
    default:
      return scan_default_token(scanner, lexer, c, valid_symbols);
  }
}

static bool scan_comment_if_present(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, bool *out) {
  enum TokenType comment_symbol = valid_symbols[RECOVERY_COMMENT] ? RECOVERY_COMMENT : COMMENT;
  if (lexer->lookahead == '#') {
    *out = scan_line_comment(lexer, comment_symbol);
    scanner->comment_end_byte = current_byte(lexer);
    return true;
  }
  if (lexer->lookahead == '-') {
    *out = scan_dash_comment(lexer, comment_symbol);
    if (*out) scanner->comment_end_byte = current_byte(lexer);
    return true;
  }
  if (lexer->lookahead == '/') return (*out = scan_slash_comment(scanner, lexer, comment_symbol)), true;
  return false;
}

static bool scan_eof_token(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  scanner->comment_end_byte = 0;
  scanner->in_ident_sep = false;
  if (scanner->in_version_comment && !valid_symbols[UNREACHABLE]) {
    scanner->in_version_comment = false;
    return emit(lexer, ILLEGAL_TOKEN);
  }
  return !scanner->in_version_comment && valid_symbols[END_OF_INPUT] && emit(lexer, END_OF_INPUT);
}

static bool scan_nul_run(TSLexer *lexer) {
  while (lexer->lookahead == 0 && !lexer->eof(lexer)) advance(lexer);
  return emit(lexer, ILLEGAL_TOKEN);
}

static bool scan_contextual_sysvar(
  const Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, bool *handled
) {
  if (valid_symbols[UNREACHABLE]) return (*handled = false), false;
  *handled = true;
  if ((valid_symbols[SYS_VAR_DOT_PREFIX] || valid_symbols[SYS_VAR_DOT_SEG]) && lexer->lookahead == '.') {
    return scan_sysvar_contiguous_dot(scanner, lexer, valid_symbols);
  }
  if (valid_symbols[SYS_VAR_PREFIX_SEGMENT] || valid_symbols[SYS_VAR_RVALUE_SEGMENT] ||
      valid_symbols[SYS_VAR_IDENT_SEGMENT] || valid_symbols[SYS_VAR_LVALUE_SEGMENT]) {
    return scan_sysvar_dot_segment(scanner, lexer, valid_symbols);
  }
  *handled = false;
  return false;
}

static bool scan_qualifier_dot(Scanner *scanner, TSLexer *lexer, bool eligible_before_dot) {
  advance(lexer);
  if (!eligible_before_dot && is_digit(lexer->lookahead)) {
    consume_malformed_num_tail(lexer);
    return emit(lexer, ILLEGAL_TOKEN);
  }
  scanner->in_ident_sep = is_identifier_char(lexer->lookahead);
  return emit(lexer, QUALIFIER_DOT);
}

static bool scan_post_guard_token(
  Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, bool adjacent, bool was_sep
) {
  bool non_recovery = !valid_symbols[UNREACHABLE];
  if (non_recovery && valid_symbols[QUALIFIER_DOT] && lexer->lookahead == '.') {
    return scan_qualifier_dot(scanner, lexer, adjacent);
  }
  if (non_recovery && valid_symbols[HOST_NAME] && scan_host_name(lexer)) return true;
  return scan_token_by_start(
    scanner, lexer, valid_symbols, non_recovery && adjacent && was_sep && valid_symbols[DOT_CONTEXT]
  );
}

bool tree_sitter_mysql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  Scanner *scanner = (Scanner *)payload;
  bool was_sep = scanner->in_ident_sep;
  scanner->in_ident_sep = false;
  uint32_t raw_start = current_byte(lexer);
  bool had_space = skip_spaces(lexer);
  if (at_eof(lexer)) return scan_eof_token(scanner, lexer, valid_symbols);
  if (lexer->lookahead == 0) return scan_nul_run(lexer);
  if (scanner->in_version_comment && lexer->lookahead == '*') return scan_version_comment_end(scanner, lexer);
  if (!valid_symbols[UNREACHABLE] && lexer->lookahead == ';' && valid_symbols[STATEMENT_TERMINATOR]) {
    return scan_top_level_semicolon(scanner, lexer);
  }
  bool comment_result = false;
  if (scan_comment_if_present(scanner, lexer, valid_symbols, &comment_result)) return comment_result;
  bool guard_handled = false;
  bool guard_res = scan_contextual_sysvar(scanner, lexer, valid_symbols, &guard_handled);
  if (guard_handled) return guard_res;
  bool adjacent = !had_space && (raw_start == 0 || raw_start != scanner->comment_end_byte);
  return scan_post_guard_token(scanner, lexer, valid_symbols, adjacent, was_sep);
}
