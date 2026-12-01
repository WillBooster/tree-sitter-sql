// code-gauge-allow-file fileNcss -- tree-sitter compiles one scanner.c covering PostgreSQL comments, literals, numbers, parameters, typmods, and DDL option masks
#include "tree_sitter/alloc.h"
#include "tree_sitter/array.h"
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  COMMENT,
  STRING_LITERAL,
  BIT_STRING_LITERAL,
  NCHAR_PREFIX,
  QUOTED_IDENTIFIER,
  POSITIONAL_PARAMETER,
  CUSTOM_OPERATOR,
  PLUS,
  MINUS,
  ICONST,
  INT64_LITERAL,
  INT64_MIN_MAG_LITERAL,
  BIT_TYPMOD_LITERAL,
  CHAR_TYPMOD_LITERAL,
  CHAR_ICONST_LITERAL,
  FLOAT_PREC_LITERAL,
  NUMERIC_PREC_LITERAL,
  NUMERIC_SCALE_LITERAL,
  NUMERIC_SCALE_MAG_LITERAL,
  DEF_BOOLEAN_STRING,
  QUOTED_ROLE_OPTION,
  QUOTED_STATS_KIND,
  QUOTED_PG_CATALOG,
  QUOTED_PG_BIT_TYPE,
  QUOTED_PG_CHAR_TYPE,
  QUOTED_PG_NUMERIC_TYPE,
  QUOTED_DEF_BOOLEAN,
  QUOTED_OP_FUNC,
  QUOTED_OP_RIGHTARG,
  QUOTED_OP_LEFTARG,
  QUOTED_OP_SEL_ATTR,
  QUOTED_OP_PAIR_ATTR,
  QUOTED_OP_BOOL_ATTR,
  QUOTED_PRIV_SEL_UPD,
  QUOTED_PRIV_INS_REF,
  QUOTED_PRIV_TBL_ONLY,
  QUOTED_PRIV_USAGE,
  QUOTED_PRIV_CREATE,
  QUOTED_PRIV_DB,
  QUOTED_PRIV_EXECUTE,
  QUOTED_PRIV_PARAM,
  QUOTED_PART_STRATEGY,
  QUOTED_HASH_MODULUS,
  QUOTED_HASH_REMAINDER,
  DDL_OPT_OPEN,
  DDL_OPT_CLOSE_PAREN,
  DDL_OPT_CLOSE,
  ROUTINE_BODY_CLOSE,
  ROUTINE_OPT_BODY,
  ROUTINE_OPT_LANGUAGE,
  ROUTINE_OPT_VOLATILITY,
  ROUTINE_OPT_STRICTNESS,
  ROUTINE_OPT_SECURITY,
  ROUTINE_OPT_LEAKPROOF,
  ROUTINE_OPT_COST,
  ROUTINE_OPT_ROWS,
  ROUTINE_OPT_SUPPORT,
  ROUTINE_OPT_PARALLEL,
  ROUTINE_OPT_WINDOW,
  ROUTINE_OPT_TRANSFORM,
  SEQ_OPT_AS,
  SEQ_OPT_INCREMENT,
  SEQ_OPT_MINVALUE,
  SEQ_OPT_MAXVALUE,
  SEQ_OPT_START,
  SEQ_OPT_CACHE,
  SEQ_OPT_CYCLE,
  SEQ_OPT_OWNED_BY,
  SEQ_OPT_RESTART,
  SEQ_OPT_LOGGED,
  SEQ_OPT_SEQUENCE_NAME,
  SEQ_OPT_GENERATED,
  ILLEGAL_TOKEN,
  UNREACHABLE,
};

static const char *const ROLE_OPTION_IDENTS[] = {
    "superuser", "nosuperuser", "createdb",    "nocreatedb",    "createrole", "nocreaterole", "noinherit",
    "login",     "nologin",     "replication", "noreplication", "bypassrls",  "nobypassrls",
};

static const char *const STATS_KIND_IDENTS[] = {
    "ndistinct",
    "dependencies",
    "mcv",
};

static const char *const PG_CATALOG_IDENTS[] = {
    "pg_catalog",
};

static const char *const PG_BIT_TYPE_IDENTS[] = {
    "bit",
    "varbit",
};

static const char *const PG_CHAR_TYPE_IDENTS[] = {
    "bpchar",
    "varchar",
};

static const char *const PG_NUMERIC_TYPE_IDENTS[] = {
    "numeric",
};

static const char *const DEF_BOOLEAN_WORDS[] = {
    "true",
    "false",
    "on",
    "off",
};

static const char *const OP_FUNC_IDENTS[] = {"function", "procedure"};
static const char *const OP_RIGHTARG_IDENTS[] = {"rightarg"};
static const char *const OP_LEFTARG_IDENTS[] = {"leftarg"};
static const char *const OP_SEL_ATTR_IDENTS[] = {"restrict", "join"};
static const char *const OP_PAIR_ATTR_IDENTS[] = {"commutator", "negator"};
static const char *const OP_BOOL_ATTR_IDENTS[] = {"hashes", "merges"};
static const char *const PRIV_SEL_UPD_IDENTS[] = {"select", "update"};
static const char *const PRIV_INS_REF_IDENTS[] = {"insert", "references"};
static const char *const PRIV_TBL_ONLY_IDENTS[] = {"delete", "truncate", "trigger", "maintain"};
static const char *const PRIV_USAGE_IDENTS[] = {"usage"};
static const char *const PRIV_CREATE_IDENTS[] = {"create"};
static const char *const PRIV_DB_IDENTS[] = {"connect", "temporary", "temp"};
static const char *const PRIV_EXECUTE_IDENTS[] = {"execute"};
static const char *const PRIV_PARAM_IDENTS[] = {"set", "alter system"};
static const char *const PART_STRATEGY_IDENTS[] = {"range", "list", "hash"};
static const char *const HASH_MODULUS_IDENTS[] = {"modulus"};
static const char *const HASH_REMAINDER_IDENTS[] = {"remainder"};

typedef struct {
  enum TokenType sym;
  const char *const *words;
  unsigned count;
  bool case_fold;
} QuotedIdentClass;

#define IDENT_CLASS(sym, arr, fold) {sym, arr, (unsigned)(sizeof(arr) / sizeof(*(arr))), fold}

static const QuotedIdentClass QUOTED_IDENT_CLASSES[] = {
    IDENT_CLASS(QUOTED_ROLE_OPTION, ROLE_OPTION_IDENTS, false),
    IDENT_CLASS(QUOTED_STATS_KIND, STATS_KIND_IDENTS, false),
    IDENT_CLASS(QUOTED_PG_CATALOG, PG_CATALOG_IDENTS, false),
    IDENT_CLASS(QUOTED_PG_BIT_TYPE, PG_BIT_TYPE_IDENTS, false),
    IDENT_CLASS(QUOTED_PG_CHAR_TYPE, PG_CHAR_TYPE_IDENTS, false),
    IDENT_CLASS(QUOTED_PG_NUMERIC_TYPE, PG_NUMERIC_TYPE_IDENTS, false),
    IDENT_CLASS(QUOTED_DEF_BOOLEAN, DEF_BOOLEAN_WORDS, true),
    IDENT_CLASS(QUOTED_OP_FUNC, OP_FUNC_IDENTS, false),
    IDENT_CLASS(QUOTED_OP_RIGHTARG, OP_RIGHTARG_IDENTS, false),
    IDENT_CLASS(QUOTED_OP_LEFTARG, OP_LEFTARG_IDENTS, false),
    IDENT_CLASS(QUOTED_OP_SEL_ATTR, OP_SEL_ATTR_IDENTS, false),
    IDENT_CLASS(QUOTED_OP_PAIR_ATTR, OP_PAIR_ATTR_IDENTS, false),
    IDENT_CLASS(QUOTED_OP_BOOL_ATTR, OP_BOOL_ATTR_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_SEL_UPD, PRIV_SEL_UPD_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_INS_REF, PRIV_INS_REF_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_TBL_ONLY, PRIV_TBL_ONLY_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_USAGE, PRIV_USAGE_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_CREATE, PRIV_CREATE_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_DB, PRIV_DB_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_EXECUTE, PRIV_EXECUTE_IDENTS, false),
    IDENT_CLASS(QUOTED_PRIV_PARAM, PRIV_PARAM_IDENTS, false),
    IDENT_CLASS(QUOTED_PART_STRATEGY, PART_STRATEGY_IDENTS, true),
    IDENT_CLASS(QUOTED_HASH_MODULUS, HASH_MODULUS_IDENTS, false),
    IDENT_CLASS(QUOTED_HASH_REMAINDER, HASH_REMAINDER_IDENTS, false),
};

typedef struct {
  uint32_t pure_pm_end;
  uint16_t ddl_opt_mask;
} Scanner;

typedef Array(int32_t) CharArray;

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static bool is_space(int32_t c) { return c > 0 && c <= ' ' && strchr(" \t\n\r\f\v", c) != NULL; }

static bool is_horiz_space(int32_t c) { return c > 0 && c <= ' ' && strchr(" \t\f\v", c) != NULL; }

static bool is_digit(int32_t c) { return c >= '0' && c <= '9'; }

static bool is_hex_digit(int32_t c) { return is_digit(c) || (c >= 'a' && c <= 'f') || (c >= 'A' && c <= 'F'); }

static bool is_oct_digit(int32_t c) { return c >= '0' && c <= '7'; }

static bool is_bin_digit(int32_t c) { return c == '0' || c == '1'; }

static int32_t hex_value(int32_t c) {
  return is_digit(c) ? (c - '0') : ((c >= 'a' && c <= 'f') ? (c - 'a' + 10) : (c - 'A' + 10));
}

static int32_t ascii_lower(int32_t c) { return (c >= 'A' && c <= 'Z') ? (c - 'A' + 'a') : c; }

static bool is_ident_start(int32_t c) {
  return c >= 0x80 || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static bool is_ident_cont(int32_t c) { return is_ident_start(c) || is_digit(c) || c == '$'; }

static bool is_qualifying_op_char(int32_t c) { return c > 0 && c < 0x80 && strchr("~!@#%^&|`?", c) != NULL; }

static bool is_op_char(int32_t c) { return c > 0 && c < 0x80 && strchr("+-*/<>=~!@#%^&|`?", c) != NULL; }

static bool emit_result(TSLexer *lexer, const bool *valid_symbols, enum TokenType symbol, bool valid) {
  enum TokenType chosen = (valid && valid_symbols[symbol]) ? symbol : ILLEGAL_TOKEN;
  if (chosen == ILLEGAL_TOKEN && !valid_symbols[ILLEGAL_TOKEN]) return false;
  lexer->result_symbol = chosen;
  return true;
}

static bool is_error_recovery(const bool *valid_symbols) {
  return valid_symbols[UNREACHABLE] && valid_symbols[BIT_STRING_LITERAL];
}

static bool scan_line_comment_body(TSLexer *lexer, bool skip) {
  bool has_nul = false;
  while (!at_eof(lexer) && lexer->lookahead != '\n' && lexer->lookahead != '\r') {
    if (lexer->lookahead == 0) has_nul = true;
    lexer->advance(lexer, skip && !has_nul);
  }
  return !has_nul;
}

static void step_block_comment(TSLexer *lexer, unsigned *depth, bool *has_nul, bool skip_close) {
  int32_t c = lexer->lookahead;
  advance(lexer);
  if (c == 0) *has_nul = true;
  if (c == '/' && !at_eof(lexer) && lexer->lookahead == '*') {
    advance(lexer);
    (*depth)++;
  } else if (c == '*' && !at_eof(lexer) && lexer->lookahead == '/') {
    (*depth)--;
    lexer->advance(lexer, skip_close && *depth == 0 && !*has_nul);
  }
}

static bool scan_block_comment_body(TSLexer *lexer, bool skip_close) {
  unsigned depth = 1;
  bool has_nul = false;
  while (!at_eof(lexer) && depth > 0) step_block_comment(lexer, &depth, &has_nul, skip_close);
  return depth == 0 && !has_nul;
}

// PostgreSQL continues single-quoted literals only across whitespace and `--` line comments that include a newline.
static bool scan_quote_continuation(TSLexer *lexer) {
  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (is_horiz_space(c)) {
      advance(lexer);
    } else if (c == '\n' || c == '\r') {
      saw_newline = true;
      advance(lexer);
    } else if (c == '-') {
      advance(lexer);
      if (lexer->lookahead != '-' || !scan_line_comment_body(lexer, false)) return false;
    } else {
      return saw_newline && c == '\'';
    }
  }
}

typedef struct {
  CharArray *out;
  unsigned max_out;
  bool c_escapes;
  bool done;
  bool expecting_low;
  bool invalid;
} QuotedState;

static void push_bounded_char(CharArray *out, unsigned max_out, int32_t c) {
  if (out != NULL && (max_out == 0 || out->size < max_out)) array_push(out, c);
}

static bool step_codepoint(uint32_t cp, bool *expecting_low) {
  if (cp == 0 || cp > 0x10FFFF) return false;
  bool is_high = cp >= 0xD800 && cp <= 0xDBFF;
  bool is_low = cp >= 0xDC00 && cp <= 0xDFFF;
  bool prev_high = *expecting_low;
  *expecting_low = prev_high ? false : is_high;
  return prev_high ? is_low : !is_low;
}

static void fail_quote(QuotedState *s) {
  s->invalid = true;
  s->expecting_low = false;
}

static bool scan_unicode_c_escape(TSLexer *lexer, QuotedState *s, unsigned digits) {
  advance(lexer);
  uint32_t cp = 0;
  for (unsigned i = 0; i < digits; i++) {
    if (!is_hex_digit(lexer->lookahead)) return fail_quote(s), true;
    cp = (cp << 4) | (uint32_t)hex_value(lexer->lookahead);
    advance(lexer);
  }
  bool prev_high = s->expecting_low;
  if (!step_codepoint(cp, &s->expecting_low)) {
    fail_quote(s);
    return true;
  }
  if (!s->expecting_low) push_bounded_char(s->out, s->max_out, prev_high ? 0x10000 : (int32_t)cp);
  return true;
}

static bool scan_hex_byte_escape(TSLexer *lexer, int32_t *decoded) {
  advance(lexer);
  if (!is_hex_digit(lexer->lookahead)) {
    *decoded = 'x';
    return true;
  }
  uint32_t byte = 0;
  for (unsigned i = 0; i < 2 && is_hex_digit(lexer->lookahead); i++) {
    byte = (byte << 4) | (uint32_t)hex_value(lexer->lookahead);
    advance(lexer);
  }
  *decoded = (int32_t)byte;
  return byte != 0;
}

static bool scan_oct_byte_escape(TSLexer *lexer, int32_t *decoded) {
  uint32_t byte = 0;
  for (unsigned i = 0; i < 3 && is_oct_digit(lexer->lookahead); i++) {
    byte = (byte << 3) | (uint32_t)(lexer->lookahead - '0');
    advance(lexer);
  }
  *decoded = (int32_t)(byte & 0xFF);
  return (byte & 0xFF) != 0;
}

static int32_t decode_simple_c_escape(int32_t c) {
  if (c == 'b') return '\b';
  if (c == 'f') return '\f';
  if (c == 'n') return '\n';
  if (c == 'r') return '\r';
  if (c == 't') return '\t';
  return c;
}

static bool scan_c_escape(TSLexer *lexer, QuotedState *s) {
  if (at_eof(lexer)) return false;
  int32_t c = lexer->lookahead;
  if (c == 'u' || c == 'U') return scan_unicode_c_escape(lexer, s, c == 'u' ? 4 : 8);
  if (s->expecting_low || c == 0) fail_quote(s);
  int32_t decoded = 0;
  bool ok = c == 'x' ? scan_hex_byte_escape(lexer, &decoded)
                     : (is_oct_digit(c) ? scan_oct_byte_escape(lexer, &decoded)
                                        : (advance(lexer), decoded = decode_simple_c_escape(c), true));
  if (!ok) fail_quote(s);
  push_bounded_char(s->out, s->max_out, decoded);
  return true;
}

static bool step_quoted_char(TSLexer *lexer, int32_t quote, QuotedState *s) {
  int32_t c = lexer->lookahead;
  advance(lexer);
  if (c == 0) return fail_quote(s), true;
  if (c == quote) {
    if (lexer->lookahead != quote) {
      if (s->expecting_low) s->invalid = true;
      s->done = true;
      return true;
    }
    advance(lexer);
  } else if (s->c_escapes && c == '\\') {
    return scan_c_escape(lexer, s);
  }
  if (s->expecting_low) fail_quote(s);
  push_bounded_char(s->out, s->max_out, c);
  return true;
}

static bool scan_quoted_segment(
    TSLexer *lexer, int32_t quote, bool c_escapes, CharArray *out, unsigned max_out, unsigned *count) {
  advance(lexer);
  QuotedState s = {.out = out, .max_out = max_out, .c_escapes = c_escapes};
  while (!at_eof(lexer) && !s.done) {
    if (!step_quoted_char(lexer, quote, &s)) return false;
    if (!s.done) (*count)++;
  }
  return s.done && !s.invalid;
}

static bool scan_string_segments(TSLexer *lexer, bool c_escapes, CharArray *out, unsigned max_out) {
  unsigned count = 0;
  for (;;) {
    if (!scan_quoted_segment(lexer, '\'', c_escapes, out, max_out, &count)) {
      lexer->mark_end(lexer);
      return false;
    }
    lexer->mark_end(lexer);
    if (!scan_quote_continuation(lexer)) return true;
  }
}

static bool scan_double_quoted(TSLexer *lexer, CharArray *out) {
  unsigned count = 0;
  bool ok = scan_quoted_segment(lexer, '"', false, out, 0, &count) && count > 0;
  lexer->mark_end(lexer);
  return ok;
}

static bool skip_one_comment(TSLexer *lexer, int32_t first) {
  advance(lexer);
  if (first == '-') return lexer->lookahead == '-' && (advance(lexer), scan_line_comment_body(lexer, false));
  return lexer->lookahead == '*' && (advance(lexer), scan_block_comment_body(lexer, false));
}

static bool skip_spaces_and_comments(TSLexer *lexer) {
  for (;;) {
    while (is_space(lexer->lookahead)) advance(lexer);
    int32_t c = lexer->lookahead;
    if (c != '-' && c != '/') return true;
    if (!skip_one_comment(lexer, c)) return false;
  }
}

static bool match_ascii_word(TSLexer *lexer, const char *word) {
  for (; *word != '\0'; word++) {
    int32_t c = lexer->lookahead;
    if (ascii_lower(c) != *word) return false;
    advance(lexer);
  }
  return !is_ident_cont(lexer->lookahead);
}

static bool is_valid_uescape_char(int32_t c) {
  return c > 0 && c <= 0x7F && !is_hex_digit(c) && strchr("+'\"", c) == NULL && !is_space(c);
}

static bool parse_hex_run(const CharArray *buf, unsigned *idx, unsigned digits, uint32_t *out) {
  if (*idx + digits > buf->size) return false;
  uint32_t val = 0;
  for (unsigned i = 0; i < digits; i++) {
    int32_t c = buf->contents[*idx + i];
    if (!is_hex_digit(c)) return false;
    val = (val << 4) | (uint32_t)hex_value(c);
  }
  *idx += digits;
  *out = val;
  return true;
}

static bool matches_word_table(const CharArray *buf, const char *const *words, unsigned count, bool case_fold) {
  for (unsigned i = 0; i < count; i++) {
    const char *kw = words[i];
    unsigned len = (unsigned)strlen(kw);
    if (buf->size != len) continue;
    bool match = true;
    for (unsigned j = 0; j < len; j++) {
      int32_t ch = case_fold ? ascii_lower(buf->contents[j]) : buf->contents[j];
      if (ch != (int32_t)kw[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

static bool is_def_boolean_text(const CharArray *buf) {
  return matches_word_table(buf, DEF_BOOLEAN_WORDS, sizeof DEF_BOOLEAN_WORDS / sizeof *DEF_BOOLEAN_WORDS, true);
}

static void select_int_radix(const CharArray *buf, unsigned *idx, unsigned *base, bool (**valid_digit)(int32_t)) {
  *base = 10;
  *valid_digit = is_digit;
  if (*idx + 1 >= buf->size || buf->contents[*idx] != '0') return;
  int32_t r = ascii_lower(buf->contents[*idx + 1]);
  if (r == 'x') {
    *base = 16;
    *valid_digit = is_hex_digit;
  } else if (r == 'o') {
    *base = 8;
    *valid_digit = is_oct_digit;
  } else if (r == 'b') {
    *base = 2;
    *valid_digit = is_bin_digit;
  } else {
    return;
  }
  *idx += 2;
  if (*idx < buf->size && buf->contents[*idx] == '_') (*idx)++;
}

static bool parse_int32_digits(
    const CharArray *buf, unsigned *idx, unsigned base, bool (*valid_digit)(int32_t), uint64_t limit, uint64_t *out) {
  if (*idx >= buf->size || !valid_digit(buf->contents[*idx])) return false;
  uint64_t accum = 0;
  bool prev_underscore = false;
  while (*idx < buf->size) {
    int32_t c = buf->contents[*idx];
    if (valid_digit(c)) {
      uint64_t d = (uint64_t)hex_value(c);
      if (accum > (limit - d) / base) return false;
      accum = accum * base + d;
      prev_underscore = false;
    } else if (c == '_') {
      if (prev_underscore) return false;
      prev_underscore = true;
    } else {
      break;
    }
    (*idx)++;
  }
  *out = accum;
  return !prev_underscore;
}

// Matches PostgreSQL 18 `pg_strtoint32_safe`: ASCII spaces, optional +/-, 0x/0o/0b radix, single `_` separators.
static bool parse_pg_int32_text(const CharArray *buf, int32_t *out) {
  unsigned i = 0;
  while (i < buf->size && is_space(buf->contents[i])) i++;
  if (i >= buf->size) return false;
  bool neg = buf->contents[i] == '-';
  if (neg || buf->contents[i] == '+') i++;
  unsigned base = 10;
  bool (*valid_digit)(int32_t) = is_digit;
  select_int_radix(buf, &i, &base, &valid_digit);
  uint64_t limit = neg ? ((uint64_t)INT32_MAX + 1ULL) : (uint64_t)INT32_MAX;
  uint64_t accum = 0;
  if (!parse_int32_digits(buf, &i, base, valid_digit, limit, &accum)) return false;
  while (i < buf->size && is_space(buf->contents[i])) i++;
  if (i != buf->size) return false;
  *out = neg ? (accum == (uint64_t)INT32_MAX + 1ULL ? INT32_MIN : -(int32_t)accum) : (int32_t)accum;
  return true;
}

static enum TokenType active_typmod_symbol(const bool *valid_symbols) {
  if (is_error_recovery(valid_symbols)) return UNREACHABLE;
  if (valid_symbols[BIT_TYPMOD_LITERAL]) return BIT_TYPMOD_LITERAL;
  if (valid_symbols[CHAR_TYPMOD_LITERAL]) return CHAR_TYPMOD_LITERAL;
  if (valid_symbols[NUMERIC_PREC_LITERAL]) return NUMERIC_PREC_LITERAL;
  if (valid_symbols[NUMERIC_SCALE_LITERAL]) return NUMERIC_SCALE_LITERAL;
  return UNREACHABLE;
}

static bool check_typmod_int32_range(enum TokenType sym, int32_t val) {
  if (sym == BIT_TYPMOD_LITERAL) return val >= 1 && val <= 83886080;
  if (sym == CHAR_TYPMOD_LITERAL) return val >= 1 && val <= 10485760;
  if (sym == NUMERIC_PREC_LITERAL) return val >= 1 && val <= 1000;
  return sym == NUMERIC_SCALE_LITERAL && val >= -1000 && val <= 1000;
}

static bool check_decoded_typmod(enum TokenType sym, const CharArray *buf) {
  int32_t val = 0;
  return parse_pg_int32_text(buf, &val) && check_typmod_int32_range(sym, val);
}

static void push_decoded_codepoint(CharArray *decoded, uint32_t cp, uint32_t *high_surrogate) {
  if (decoded == NULL) return;
  if (cp >= 0xD800 && cp <= 0xDBFF) {
    *high_surrogate = cp;
    return;
  }
  if (*high_surrogate != 0) {
    cp = 0x10000 + ((*high_surrogate - 0xD800) << 10) + (cp - 0xDC00);
    *high_surrogate = 0;
  }
  array_push(decoded, (int32_t)cp);
}

static bool step_unicode_char(
    const CharArray *buf, unsigned *idx, int32_t esc, bool *expecting_low, CharArray *decoded, uint32_t *high_sur) {
  int32_t c = buf->contents[(*idx)++];
  if (c != esc) {
    if (*expecting_low) return false;
    if (decoded != NULL) array_push(decoded, c);
    return true;
  }
  if (*idx >= buf->size) return false;
  if (buf->contents[*idx] == esc) {
    (*idx)++;
    if (*expecting_low) return false;
    if (decoded != NULL) array_push(decoded, esc);
    return true;
  }
  uint32_t cp = 0;
  bool ok = buf->contents[*idx] == '+' ? ((*idx)++, parse_hex_run(buf, idx, 6, &cp)) : parse_hex_run(buf, idx, 4, &cp);
  if (!ok || !step_codepoint(cp, expecting_low)) return false;
  push_decoded_codepoint(decoded, cp, high_sur);
  return true;
}

static bool decode_unicode_escapes(const CharArray *buf, int32_t esc, CharArray *decoded) {
  bool expecting_low = false;
  uint32_t high_sur = 0;
  for (unsigned i = 0; i < buf->size;) {
    if (!step_unicode_char(buf, &i, esc, &expecting_low, decoded, &high_sur)) return false;
  }
  return !expecting_low;
}

static bool scan_dollar_body(TSLexer *lexer, const CharArray *tag, CharArray *out, unsigned max_out) {
  bool has_nul = false;
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == 0) has_nul = true;
    if (c != '$') {
      push_bounded_char(out, max_out, c);
      continue;
    }
    unsigned matched = 0;
    while (matched < tag->size && lexer->lookahead == tag->contents[matched]) {
      advance(lexer);
      matched++;
    }
    if (matched == tag->size && lexer->lookahead == '$') {
      advance(lexer);
      lexer->mark_end(lexer);
      return !has_nul;
    }
    push_bounded_char(out, max_out, '$');
    for (unsigned i = 0; i < matched; i++) push_bounded_char(out, max_out, tag->contents[i]);
  }
  lexer->mark_end(lexer);
  return false;
}

static bool scan_dollar_string(TSLexer *lexer, CharArray *out, unsigned max_out) {
  if (lexer->lookahead != '$' && !is_ident_start(lexer->lookahead)) {
    lexer->mark_end(lexer);
    return false;
  }
  CharArray tag = array_new();
  while (lexer->lookahead != '$' && is_ident_cont(lexer->lookahead)) {
    array_push(&tag, lexer->lookahead);
    advance(lexer);
  }
  if (lexer->lookahead != '$') {
    array_delete(&tag);
    lexer->mark_end(lexer);
    return false;
  }
  advance(lexer);
  bool ok = scan_dollar_body(lexer, &tag, out, max_out);
  array_delete(&tag);
  return ok;
}

static bool scan_uescape_sconst(TSLexer *lexer, CharArray *esc_buf) {
  if (lexer->lookahead == '\'') return scan_string_segments(lexer, false, esc_buf, 2);
  if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    advance(lexer);
    if (lexer->lookahead == '\'') return scan_string_segments(lexer, true, esc_buf, 2);
    lexer->mark_end(lexer);
    return false;
  }
  if (lexer->lookahead == '$') {
    advance(lexer);
    if (!is_digit(lexer->lookahead)) return scan_dollar_string(lexer, esc_buf, 2);
  }
  lexer->mark_end(lexer);
  return false;
}

static bool scan_uescape_clause(TSLexer *lexer, int32_t *esc_out) {
  if (!skip_spaces_and_comments(lexer)) {
    lexer->mark_end(lexer);
    return false;
  }
  CharArray esc_buf = array_new();
  bool ok = scan_uescape_sconst(lexer, &esc_buf) && esc_buf.size == 1 && is_valid_uescape_char(esc_buf.contents[0]);
  if (ok) *esc_out = esc_buf.contents[0];
  array_delete(&esc_buf);
  return ok;
}

static bool has_special_quoted_ident(const bool *valid_symbols) {
  for (unsigned i = 0; i < sizeof QUOTED_IDENT_CLASSES / sizeof *QUOTED_IDENT_CLASSES; i++) {
    if (valid_symbols[QUOTED_IDENT_CLASSES[i].sym]) return true;
  }
  return false;
}

static enum TokenType select_quoted_ident_symbol(const bool *valid_symbols, const CharArray *decoded) {
  for (unsigned i = 0; i < sizeof QUOTED_IDENT_CLASSES / sizeof *QUOTED_IDENT_CLASSES; i++) {
    const QuotedIdentClass *cls = &QUOTED_IDENT_CLASSES[i];
    if (valid_symbols[cls->sym] && matches_word_table(decoded, cls->words, cls->count, cls->case_fold)) return cls->sym;
  }
  return QUOTED_IDENTIFIER;
}

static bool maybe_scan_uescape(TSLexer *lexer, int32_t *esc) {
  if (!skip_spaces_and_comments(lexer)) return true;
  if (lexer->lookahead != 'u' && lexer->lookahead != 'U') return true;
  return !match_ascii_word(lexer, "uescape") || scan_uescape_clause(lexer, esc);
}

static bool finish_decoded_string(
    TSLexer *lexer, const bool *valid_symbols, enum TokenType typmod_sym, bool want_bool, const CharArray *decoded,
    bool ok) {
  if (typmod_sym != UNREACHABLE) {
    if (ok && check_decoded_typmod(typmod_sym, decoded)) return emit_result(lexer, valid_symbols, typmod_sym, true);
    if (ok && valid_symbols[STRING_LITERAL]) return emit_result(lexer, valid_symbols, STRING_LITERAL, true);
    return emit_result(lexer, valid_symbols, typmod_sym, false);
  }
  if (want_bool) {
    return emit_result(lexer, valid_symbols, DEF_BOOLEAN_STRING, ok && is_def_boolean_text(decoded));
  }
  return emit_result(lexer, valid_symbols, STRING_LITERAL, ok);
}

static bool emit_typmod_or_expr_ident(
    TSLexer *lexer, const bool *valid_symbols, enum TokenType typmod_sym, const CharArray *decoded, bool ok) {
  if (ok && check_decoded_typmod(typmod_sym, decoded)) return emit_result(lexer, valid_symbols, typmod_sym, true);
  if (ok) {
    enum TokenType ident_sym = select_quoted_ident_symbol(valid_symbols, decoded);
    if (valid_symbols[ident_sym]) return emit_result(lexer, valid_symbols, ident_sym, true);
  }
  return emit_result(lexer, valid_symbols, typmod_sym, false);
}

static bool scan_unicode_literal(TSLexer *lexer, const bool *valid_symbols, bool is_ident) {
  CharArray body = array_new();
  bool closed = is_ident ? scan_double_quoted(lexer, &body) : scan_string_segments(lexer, false, &body, 0);
  int32_t esc = '\\';
  if (!closed || !maybe_scan_uescape(lexer, &esc)) {
    array_delete(&body);
    return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
  }
  bool non_rec = !is_error_recovery(valid_symbols);
  enum TokenType typmod_sym = active_typmod_symbol(valid_symbols);
  bool want_bool = !is_ident && non_rec && valid_symbols[DEF_BOOLEAN_STRING];
  bool check_ident = is_ident && non_rec && has_special_quoted_ident(valid_symbols);
  bool need_decode = typmod_sym != UNREACHABLE || want_bool || check_ident;
  CharArray decoded = array_new();
  bool valid = decode_unicode_escapes(&body, esc, need_decode ? &decoded : NULL);
  bool res = !is_ident
                 ? finish_decoded_string(lexer, valid_symbols, typmod_sym, want_bool, &decoded, valid)
                 : (typmod_sym != UNREACHABLE
                        ? emit_typmod_or_expr_ident(lexer, valid_symbols, typmod_sym, &decoded, valid)
                        : emit_result(
                              lexer, valid_symbols,
                              check_ident ? select_quoted_ident_symbol(valid_symbols, &decoded) : QUOTED_IDENTIFIER,
                              valid));
  array_delete(&decoded);
  array_delete(&body);
  return res;
}

static bool scan_positional_param(TSLexer *lexer, const bool *valid_symbols) {
  int64_t val = 0;
  bool overflow = false;
  while (is_digit(lexer->lookahead)) {
    if (!overflow) {
      val = val * 10 + (lexer->lookahead - '0');
      if (val > INT32_MAX) overflow = true;
    }
    advance(lexer);
  }
  bool trailing = is_ident_cont(lexer->lookahead);
  while (is_ident_cont(lexer->lookahead)) advance(lexer);
  lexer->mark_end(lexer);
  return emit_result(lexer, valid_symbols, POSITIONAL_PARAMETER, !overflow && !trailing);
}

static bool scan_dollar(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (is_digit(lexer->lookahead)) return scan_positional_param(lexer, valid_symbols);
  enum TokenType typmod_sym = active_typmod_symbol(valid_symbols);
  bool want_bool = !is_error_recovery(valid_symbols) && valid_symbols[DEF_BOOLEAN_STRING];
  if (typmod_sym != UNREACHABLE || want_bool) {
    CharArray body = array_new();
    bool ok = scan_dollar_string(lexer, &body, 0);
    bool res = finish_decoded_string(lexer, valid_symbols, typmod_sym, want_bool, &body, ok);
    array_delete(&body);
    return res;
  }
  return emit_result(lexer, valid_symbols, STRING_LITERAL, scan_dollar_string(lexer, NULL, 0));
}

typedef struct {
  bool valid;
  bool is_int32;
  bool is_int64;
  bool is_int64_min_mag;
  uint64_t val;
} NumberClass;

static NumberClass classify_int_value(bool ok, uint64_t val, bool overflow) {
  bool fits = ok && !overflow;
  return (NumberClass){
    .valid = ok,
    .is_int32 = fits && val <= (uint64_t)INT32_MAX,
    .is_int64 = fits && val <= (uint64_t)INT64_MAX,
    .is_int64_min_mag = fits && val == (uint64_t)INT64_MAX + 1ULL,
    .val = val,
  };
}

static void accum_digit(uint64_t *accum, bool *overflow, unsigned base, uint64_t digit) {
  if (accum == NULL || *overflow) return;
  if (*accum > (UINT64_MAX - digit) / base) {
    *overflow = true;
  } else {
    *accum = *accum * base + digit;
  }
}

static bool scan_digits_accum(
    TSLexer *lexer, bool (*valid_digit)(int32_t), unsigned base, bool after_digit, uint64_t *accum, bool *overflow) {
  bool valid = true;
  while (valid_digit(lexer->lookahead) || lexer->lookahead == '_') {
    if (lexer->lookahead == '_') {
      if (!after_digit) valid = false;
      after_digit = false;
    } else {
      accum_digit(accum, overflow, base, (uint64_t)hex_value(lexer->lookahead));
      after_digit = true;
    }
    advance(lexer);
  }
  return valid && after_digit;
}

static bool finish_number(TSLexer *lexer, bool valid) {
  if (!is_ident_cont(lexer->lookahead)) return valid;
  while (is_ident_cont(lexer->lookahead)) advance(lexer);
  return false;
}

static bool scan_fraction_and_exponent(TSLexer *lexer) {
  bool valid = true;
  if (is_digit(lexer->lookahead) || lexer->lookahead == '_') {
    valid = scan_digits_accum(lexer, is_digit, 10, false, NULL, NULL);
  }
  if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    advance(lexer);
    if (lexer->lookahead == '+' || lexer->lookahead == '-') advance(lexer);
    if (!is_digit(lexer->lookahead)) return finish_number(lexer, false);
    valid = scan_digits_accum(lexer, is_digit, 10, false, NULL, NULL) && valid;
  }
  return finish_number(lexer, valid);
}

static NumberClass scan_decimal_number(TSLexer *lexer, bool after_digit, uint64_t initial) {
  uint64_t val = initial;
  bool overflow = false;
  bool valid = scan_digits_accum(lexer, is_digit, 10, after_digit, &val, &overflow);
  lexer->mark_end(lexer);
  if (lexer->lookahead == '.') {
    advance(lexer);
    if (lexer->lookahead == '.') return classify_int_value(valid, val, overflow);
    bool ok = scan_fraction_and_exponent(lexer) && valid;
    lexer->mark_end(lexer);
    return (NumberClass){.valid = ok};
  }
  if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    bool ok = scan_fraction_and_exponent(lexer) && valid;
    lexer->mark_end(lexer);
    return (NumberClass){.valid = ok};
  }
  bool ok = finish_number(lexer, valid);
  lexer->mark_end(lexer);
  return classify_int_value(ok, val, overflow);
}

static NumberClass scan_radix_number(TSLexer *lexer, bool (*valid_digit)(int32_t), unsigned base) {
  advance(lexer);
  if (lexer->lookahead == '_') advance(lexer);
  if (!valid_digit(lexer->lookahead)) {
    bool ok = finish_number(lexer, false);
    lexer->mark_end(lexer);
    return (NumberClass){.valid = ok};
  }
  uint64_t val = 0;
  bool overflow = false;
  bool ok = finish_number(lexer, scan_digits_accum(lexer, valid_digit, base, false, &val, &overflow));
  lexer->mark_end(lexer);
  return classify_int_value(ok, val, overflow);
}

static NumberClass scan_number(TSLexer *lexer) {
  if (lexer->lookahead != '0') return scan_decimal_number(lexer, false, 0);
  advance(lexer);
  int32_t c = lexer->lookahead;
  if (c == 'x' || c == 'X') return scan_radix_number(lexer, is_hex_digit, 16);
  if (c == 'o' || c == 'O') return scan_radix_number(lexer, is_oct_digit, 8);
  if (c == 'b' || c == 'B') return scan_radix_number(lexer, is_bin_digit, 2);
  return scan_decimal_number(lexer, true, 0);
}

static uint32_t current_byte(TSLexer *lexer) {
  TSLexerPosition pos;
  lexer->get_position(lexer, &pos);
  return pos.bytes;
}

static bool is_builtin_operator(int32_t first, int32_t second, unsigned len) {
  if (len == 1) return first == '%' || first == '^' || !is_qualifying_op_char(first);
  if (len != 2) return false;
  return (first == '<' && (second == '=' || second == '>')) || (first == '>' && second == '=') ||
         (first == '!' && second == '=') || (first == '=' && second == '>');
}

static bool emit_pm_token(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t c, uint32_t pm_end) {
  enum TokenType sym = c == '+' ? PLUS : MINUS;
  if (!valid_symbols[sym]) return false;
  scanner->pure_pm_end = pm_end;
  lexer->result_symbol = sym;
  return true;
}

static bool finish_operator_tail(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t single_op, bool builtin, uint32_t pm_run_end) {
  if (single_op == '+' || single_op == '-') {
    return emit_pm_token(scanner, lexer, valid_symbols, single_op, pm_run_end);
  }
  if (builtin || !emit_result(lexer, valid_symbols, CUSTOM_OPERATOR, true)) return false;
  scanner->pure_pm_end = pm_run_end;
  return true;
}

static bool is_comment_start(int32_t c, int32_t next) {
  return (c == '-' && next == '-') || (c == '/' && next == '*');
}

static bool scan_custom_operator_tail(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t first) {
  lexer->mark_end(lexer);
  bool has_qualifying = is_qualifying_op_char(first);
  unsigned total_len = 1;
  unsigned confirmed_len = 1;
  int32_t second = 0;
  uint32_t pm_run_end = 0;

  while (is_op_char(lexer->lookahead)) {
    uint32_t before_c = current_byte(lexer);
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (is_comment_start(c, lexer->lookahead)) {
      pm_run_end = before_c;
      break;
    }
    if (++total_len == 2) second = c;
    if (is_qualifying_op_char(c)) has_qualifying = true;
    if (has_qualifying || (c != '+' && c != '-')) {
      confirmed_len = total_len;
      lexer->mark_end(lexer);
      pm_run_end = 0;
    } else {
      pm_run_end = current_byte(lexer);
    }
  }
  if (confirmed_len >= 64) {
    scanner->pure_pm_end = pm_run_end;
    lexer->result_symbol = ILLEGAL_TOKEN;
    return true;
  }
  return finish_operator_tail(
      scanner, lexer, valid_symbols, confirmed_len == 1 ? first : 0, is_builtin_operator(first, second, confirmed_len),
      pm_run_end);
}

static bool scan_comment_after_first(TSLexer *lexer, const bool *valid_symbols, int32_t first, bool *skipped_comment) {
  bool skip = is_error_recovery(valid_symbols);
  lexer->advance(lexer, first == '-' && skip);
  bool ok = first == '-' ? scan_line_comment_body(lexer, skip) : scan_block_comment_body(lexer, skip);
  if (ok && skip) {
    *skipped_comment = true;
    return false;
  }
  lexer->mark_end(lexer);
  return emit_result(lexer, valid_symbols, COMMENT, ok);
}

static bool scan_operator_or_comment(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, uint32_t start, bool *skipped_comment) {
  int32_t first = lexer->lookahead;
  if ((first == '+' || first == '-') && start < scanner->pure_pm_end) {
    if (!emit_pm_token(scanner, lexer, valid_symbols, first, scanner->pure_pm_end)) return false;
    advance(lexer);
    lexer->mark_end(lexer);
    return true;
  }
  advance(lexer);
  if (is_comment_start(first, lexer->lookahead)) {
    return scan_comment_after_first(lexer, valid_symbols, first, skipped_comment);
  }
  bool any_op_valid = valid_symbols[CUSTOM_OPERATOR] || valid_symbols[PLUS] || valid_symbols[MINUS] ||
                      valid_symbols[ILLEGAL_TOKEN] || is_op_char(lexer->lookahead);
  return any_op_valid && scan_custom_operator_tail(scanner, lexer, valid_symbols, first);
}

static bool scan_bit_segment(TSLexer *lexer, bool is_hex, bool *valid_digits) {
  advance(lexer);
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '\'') return true;
    if (c == 0 || !(is_hex ? is_hex_digit(c) : is_bin_digit(c))) *valid_digits = false;
  }
  return false;
}

static bool scan_bit_string(TSLexer *lexer, bool is_hex) {
  bool valid_digits = true;
  for (;;) {
    if (!scan_bit_segment(lexer, is_hex, &valid_digits)) {
      lexer->mark_end(lexer);
      return false;
    }
    lexer->mark_end(lexer);
    if (!scan_quote_continuation(lexer)) return valid_digits;
  }
}

static bool scan_plain_or_escape_string_token(TSLexer *lexer, const bool *valid_symbols, bool c_escapes) {
  enum TokenType typmod_sym = active_typmod_symbol(valid_symbols);
  bool want_bool = !is_error_recovery(valid_symbols) && valid_symbols[DEF_BOOLEAN_STRING];
  if (typmod_sym != UNREACHABLE || want_bool) {
    CharArray body = array_new();
    bool ok = scan_string_segments(lexer, c_escapes, &body, 0);
    bool res = finish_decoded_string(lexer, valid_symbols, typmod_sym, want_bool, &body, ok);
    array_delete(&body);
    return res;
  }
  return emit_result(lexer, valid_symbols, STRING_LITERAL, scan_string_segments(lexer, c_escapes, NULL, 0));
}

static bool scan_prefixed_literal(TSLexer *lexer, const bool *valid_symbols, int32_t prefix) {
  advance(lexer);
  if (prefix == 'u' || prefix == 'U') {
    if (lexer->lookahead != '&') return false;
    advance(lexer);
    return (lexer->lookahead == '\'' || lexer->lookahead == '"') &&
           scan_unicode_literal(lexer, valid_symbols, lexer->lookahead == '"');
  }
  if (prefix == 'n' || prefix == 'N') {
    if (lexer->lookahead != '\'') return false;
    lexer->mark_end(lexer);
    return emit_result(lexer, valid_symbols, NCHAR_PREFIX, !is_error_recovery(valid_symbols));
  }
  if (lexer->lookahead != '\'') return false;
  if (prefix == 'b' || prefix == 'B' || prefix == 'x' || prefix == 'X') {
    return emit_result(lexer, valid_symbols, BIT_STRING_LITERAL, scan_bit_string(lexer, prefix == 'x' || prefix == 'X'));
  }
  return scan_plain_or_escape_string_token(lexer, valid_symbols, true);
}

static bool emit_int64_slot(TSLexer *lexer, const bool *valid_symbols, NumberClass num) {
  if (num.is_int64) return emit_result(lexer, valid_symbols, INT64_LITERAL, true);
  if (num.is_int64_min_mag && valid_symbols[INT64_MIN_MAG_LITERAL]) {
    return emit_result(lexer, valid_symbols, INT64_MIN_MAG_LITERAL, true);
  }
  return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
}

static bool scan_leading_dot_number(TSLexer *lexer, const bool *valid_symbols, bool want_int_slot) {
  advance(lexer);
  if (!is_digit(lexer->lookahead)) return false;
  bool valid = scan_fraction_and_exponent(lexer);
  if (valid && !want_int_slot) return false;
  lexer->mark_end(lexer);
  return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
}

static enum TokenType active_iconst_range_symbol(const bool *valid_symbols) {
  if (is_error_recovery(valid_symbols)) return UNREACHABLE;
  if (valid_symbols[CHAR_ICONST_LITERAL]) return CHAR_ICONST_LITERAL;
  if (valid_symbols[FLOAT_PREC_LITERAL]) return FLOAT_PREC_LITERAL;
  if (valid_symbols[NUMERIC_SCALE_MAG_LITERAL]) return NUMERIC_SCALE_MAG_LITERAL;
  return UNREACHABLE;
}

static bool check_iconst_range_symbol(enum TokenType sym, NumberClass num) {
  if (!num.is_int32) return false;
  if (sym == CHAR_ICONST_LITERAL) return num.val >= 1 && num.val <= 10485760ULL;
  if (sym == FLOAT_PREC_LITERAL) return num.val >= 1 && num.val <= 53ULL;
  return sym == NUMERIC_SCALE_MAG_LITERAL && num.val <= 1000ULL;
}

static bool emit_bounded_number_slot(
    TSLexer *lexer, const bool *valid_symbols, enum TokenType sym, bool ok, NumberClass num) {
  if (!ok && num.valid && valid_symbols[POSITIONAL_PARAMETER]) return false;
  return emit_result(lexer, valid_symbols, sym, ok);
}

static bool scan_number_or_iconst(TSLexer *lexer, const bool *valid_symbols, bool leading_dot) {
  bool non_rec = !is_error_recovery(valid_symbols);
  enum TokenType typmod_sym = active_typmod_symbol(valid_symbols);
  enum TokenType range_sym = active_iconst_range_symbol(valid_symbols);
  bool want_iconst = non_rec && valid_symbols[ICONST];
  bool want_int64 = non_rec && (valid_symbols[INT64_LITERAL] || valid_symbols[INT64_MIN_MAG_LITERAL]);
  if (leading_dot) {
    bool want_slot = typmod_sym != UNREACHABLE || range_sym != UNREACHABLE || want_iconst || want_int64;
    return scan_leading_dot_number(lexer, valid_symbols, want_slot);
  }
  NumberClass num = scan_number(lexer);
  if (typmod_sym != UNREACHABLE) {
    bool ok = num.is_int32 && check_typmod_int32_range(typmod_sym, (int32_t)num.val);
    return emit_bounded_number_slot(lexer, valid_symbols, typmod_sym, ok, num);
  }
  if (range_sym != UNREACHABLE) {
    return emit_bounded_number_slot(lexer, valid_symbols, range_sym, check_iconst_range_symbol(range_sym, num), num);
  }
  if (want_iconst) return emit_result(lexer, valid_symbols, ICONST, num.is_int32);
  if (want_int64) return emit_int64_slot(lexer, valid_symbols, num);
  return !num.valid && emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
}

static bool scan_double_quoted_token(TSLexer *lexer, const bool *valid_symbols) {
  bool non_rec = !is_error_recovery(valid_symbols);
  enum TokenType typmod_sym = active_typmod_symbol(valid_symbols);
  bool check_ident = non_rec && has_special_quoted_ident(valid_symbols);
  CharArray body = array_new();
  bool ok = scan_double_quoted(lexer, (typmod_sym != UNREACHABLE || check_ident) ? &body : NULL);
  bool res = typmod_sym != UNREACHABLE
                 ? emit_typmod_or_expr_ident(lexer, valid_symbols, typmod_sym, &body, ok)
                 : emit_result(
                       lexer, valid_symbols,
                       check_ident ? select_quoted_ident_symbol(valid_symbols, &body) : QUOTED_IDENTIFIER, ok);
  array_delete(&body);
  return res;
}

static bool is_ddl_close_boundary_after_first(TSLexer *lexer, int32_t first, bool allow_comma_and_schema) {
  if (first == 0) return true;
  if (first == ';') return true;
  if (!allow_comma_and_schema) return false;
  if (first == ',') return true;
  int32_t low = ascii_lower(first);
  if (low == 'c') return match_ascii_word(lexer, "reate");
  if (low == 'g') return match_ascii_word(lexer, "rant");
  return false;
}

static bool scan_ddl_mask_bit(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, unsigned sym, bool advanced) {
  unsigned bit_idx = sym <= ROUTINE_OPT_TRANSFORM ? (sym - ROUTINE_OPT_BODY) : (sym - SEQ_OPT_AS);
  uint16_t bit = (uint16_t)(1u << bit_idx);
  if ((scanner->ddl_opt_mask & bit) != 0) {
    if (!advanced && !at_eof(lexer)) advance(lexer);
    lexer->mark_end(lexer);
    return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
  }
  scanner->ddl_opt_mask |= bit;
  lexer->result_symbol = (enum TokenType)sym;
  return true;
}

static bool scan_ddl_close_token(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t first, bool require_body, bool *handled) {
  if (!is_ddl_close_boundary_after_first(lexer, first, !require_body)) return false;
  *handled = true;
  bool ok = !require_body || (scanner->ddl_opt_mask & 1u) != 0;
  scanner->ddl_opt_mask = 0;
  if (!ok) {
    lexer->mark_end(lexer);
    return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
  }
  lexer->result_symbol = require_body ? ROUTINE_BODY_CLOSE : DDL_OPT_CLOSE;
  return true;
}

static bool try_scan_ddl_opt_token(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t first, bool advanced, bool *handled) {
  *handled = false;
  if (is_error_recovery(valid_symbols)) {
    scanner->ddl_opt_mask = 0;
    return false;
  }
  if (valid_symbols[DDL_OPT_OPEN] || valid_symbols[DDL_OPT_CLOSE_PAREN]) {
    *handled = true;
    scanner->ddl_opt_mask = 0;
    lexer->result_symbol = valid_symbols[DDL_OPT_OPEN] ? DDL_OPT_OPEN : DDL_OPT_CLOSE_PAREN;
    return true;
  }
  for (unsigned sym = ROUTINE_OPT_BODY; sym <= SEQ_OPT_GENERATED; sym++) {
    if (!valid_symbols[sym]) continue;
    *handled = true;
    return scan_ddl_mask_bit(scanner, lexer, valid_symbols, sym, advanced);
  }
  if (!valid_symbols[ROUTINE_BODY_CLOSE] && !valid_symbols[DDL_OPT_CLOSE]) return false;
  if (!advanced && !at_eof(lexer)) advance(lexer);
  return scan_ddl_close_token(scanner, lexer, valid_symbols, first, valid_symbols[ROUTINE_BODY_CLOSE], handled);
}

void *tree_sitter_postgresql_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }
void tree_sitter_postgresql_external_scanner_destroy(void *p) { ts_free(p); }

unsigned tree_sitter_postgresql_external_scanner_serialize(void *p, char *b) {
  const Scanner *s = (const Scanner *)p;
  if (s->pure_pm_end == 0 && s->ddl_opt_mask == 0) return 0;
  memcpy(b, &s->pure_pm_end, sizeof s->pure_pm_end);
  memcpy(b + sizeof s->pure_pm_end, &s->ddl_opt_mask, sizeof s->ddl_opt_mask);
  return (unsigned)(sizeof s->pure_pm_end + sizeof s->ddl_opt_mask);
}

void tree_sitter_postgresql_external_scanner_deserialize(void *p, const char *b, unsigned n) {
  Scanner *s = (Scanner *)p;
  s->pure_pm_end = 0;
  s->ddl_opt_mask = 0;
  if (n == sizeof s->pure_pm_end + sizeof s->ddl_opt_mask) {
    memcpy(&s->pure_pm_end, b, sizeof s->pure_pm_end);
    memcpy(&s->ddl_opt_mask, b + sizeof s->pure_pm_end, sizeof s->ddl_opt_mask);
  }
}

static bool scan_nul_run(TSLexer *lexer, const bool *valid_symbols) {
  while (!at_eof(lexer) && lexer->lookahead == 0) advance(lexer);
  lexer->mark_end(lexer);
  return emit_result(lexer, valid_symbols, ILLEGAL_TOKEN, false);
}

static bool scan_non_op_token(TSLexer *lexer, const bool *valid_symbols, int32_t c) {
  if (c == 0) return scan_nul_run(lexer, valid_symbols);
  if (c == '\'') return scan_plain_or_escape_string_token(lexer, valid_symbols, false);
  if (c == '"') return scan_double_quoted_token(lexer, valid_symbols);
  if (c > 0 && c < 0x80 && strchr("eEnNbBxXuU", c) != NULL) return scan_prefixed_literal(lexer, valid_symbols, c);
  if (c == '$') return scan_dollar(lexer, valid_symbols);
  return (c == '.' || is_digit(c)) && scan_number_or_iconst(lexer, valid_symbols, c == '.');
}

static bool peek_comment_and_emit(TSLexer *lexer, const bool *valid_symbols, bool *skipped_comment, bool *was_comment) {
  *was_comment = false;
  int32_t c = lexer->lookahead;
  if (c != '-' && c != '/') return false;
  advance(lexer);
  if (!is_comment_start(c, lexer->lookahead)) return false;
  *was_comment = true;
  return scan_comment_after_first(lexer, valid_symbols, c, skipped_comment);
}

static bool scan_dash_or_slash_head(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, uint32_t start, int32_t first, bool *skipped_comment) {
  if (start < scanner->pure_pm_end && first == '-') {
    if (!emit_pm_token(scanner, lexer, valid_symbols, '-', scanner->pure_pm_end)) return false;
    advance(lexer);
    lexer->mark_end(lexer);
    return true;
  }
  if (start >= scanner->pure_pm_end) scanner->pure_pm_end = 0;
  bool was_comment = false;
  bool comment_res = peek_comment_and_emit(lexer, valid_symbols, skipped_comment, &was_comment);
  if (was_comment) return comment_res;
  bool ddl_handled = false;
  bool ddl_res = try_scan_ddl_opt_token(scanner, lexer, valid_symbols, first, true, &ddl_handled);
  if (ddl_handled) return ddl_res;
  bool any_op_valid = valid_symbols[CUSTOM_OPERATOR] || valid_symbols[PLUS] || valid_symbols[MINUS] ||
                      valid_symbols[ILLEGAL_TOKEN] || is_op_char(lexer->lookahead);
  return any_op_valid && scan_custom_operator_tail(scanner, lexer, valid_symbols, first);
}

static bool step_scanner_token(
    Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, uint32_t start, int32_t first, bool *skipped_comment) {
  if (first == '-' || first == '/') {
    return scan_dash_or_slash_head(scanner, lexer, valid_symbols, start, first, skipped_comment);
  }
  bool ddl_handled = false;
  bool ddl_res = try_scan_ddl_opt_token(scanner, lexer, valid_symbols, first, false, &ddl_handled);
  if (ddl_handled) return ddl_res;
  if (first == 0 && at_eof(lexer)) return false;
  if (!is_op_char(first)) {
    scanner->pure_pm_end = 0;
    return scan_non_op_token(lexer, valid_symbols, first);
  }
  if (start >= scanner->pure_pm_end) scanner->pure_pm_end = 0;
  return scan_operator_or_comment(scanner, lexer, valid_symbols, start, skipped_comment);
}

bool tree_sitter_postgresql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  Scanner *scanner = (Scanner *)payload;
  for (;;) {
    while (is_space(lexer->lookahead)) lexer->advance(lexer, true);
    lexer->mark_end(lexer);
    int32_t first = at_eof(lexer) ? 0 : lexer->lookahead;
    bool skipped_comment = false;
    bool ok = step_scanner_token(scanner, lexer, valid_symbols, current_byte(lexer), first, &skipped_comment);
    if (!skipped_comment) return ok;
  }
}
