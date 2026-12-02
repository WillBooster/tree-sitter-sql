// code-gauge-allow-file fileNcss -- tree-sitter compiles one external scanner C source file per dialect
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  ILLEGAL_TOKEN,
  UNREACHABLE,
  ERROR_SENTINEL,
  COMMENT,
  STRING_LITERAL,
  QUOTED_IDENTIFIER,
  NUMERIC_LITERAL,
  WHOLE_NUMBER_LITERAL,
  SIZE_LITERAL,
  BIND_VARIABLE,
  PKG_SPEC_HEAD,
  JAVA_SOURCE_BODY,
  MLE_SOURCE_BODY,
};

static bool is_digit(int32_t c) { return c >= '0' && c <= '9'; }

static bool is_identifier_start(int32_t c) {
  return (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= 0x80 && c != 0xFEFF);
}

static bool is_identifier_char(int32_t c) {
  return is_identifier_start(c) || is_digit(c) || c == '_' || c == '$' || c == '#';
}

static bool is_size_unit(int32_t c) {
  return c == 'k' || c == 'K' || c == 'm' || c == 'M' || c == 'g' || c == 'G' || c == 't' || c == 'T' || c == 'p' ||
         c == 'P' || c == 'e' || c == 'E';
}

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static enum TokenType error_token(const bool *valid_symbols) {
  return valid_symbols[ERROR_SENTINEL] ? ERROR_SENTINEL : ILLEGAL_TOKEN;
}

static bool emit_token(TSLexer *lexer, const bool *valid_symbols, enum TokenType symbol, bool valid) {
  lexer->mark_end(lexer);
  lexer->result_symbol = (valid && valid_symbols[symbol]) ? symbol : error_token(valid_symbols);
  return true;
}

static bool emit_illegal(TSLexer *lexer, const bool *valid_symbols) {
  lexer->mark_end(lexer);
  lexer->result_symbol = error_token(valid_symbols);
  return true;
}

static void skip_identifier_chars(TSLexer *lexer) {
  while (is_identifier_char(lexer->lookahead)) advance(lexer);
}

// Advances one character when not at EOF and records whether a raw NUL byte was encountered, while continuing to the
// closing delimiter so a NUL inside a literal or comment does not leave its closing delimiter unconsumed.
static bool next_char(TSLexer *lexer, int32_t *out, bool *has_nul) {
  if (at_eof(lexer)) return false;
  int32_t c = lexer->lookahead;
  advance(lexer);
  if (c == 0) *has_nul = true;
  *out = c;
  return true;
}

static bool is_space(int32_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v' || c == 0xFEFF;
}

static void skip_spaces(TSLexer *lexer) {
  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);
}

// During error recovery (`ERROR_SENTINEL` is valid only in `ERROR_STATE`), emitting `COMMENT` triggers `SHIFT_EXTRA`
// recovery back to the enclosing construct on every commented line (`O(n^2)` reallocations); emitting `ERROR_SENTINEL`
// (which no normal parse state accepts) keeps recovery inside `ERROR_STATE` in `O(1)` per comment.
static enum TokenType comment_symbol(const bool *valid_symbols) {
  return valid_symbols[ERROR_SENTINEL] ? ERROR_SENTINEL : COMMENT;
}

static bool scan_line_comment(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  bool has_nul = false;
  while (!at_eof(lexer) && lexer->lookahead != '\n') {
    if (lexer->lookahead == 0) has_nul = true;
    advance(lexer);
  }
  return emit_token(lexer, valid_symbols, comment_symbol(valid_symbols), !has_nul);
}

static bool scan_block_comment(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  bool star = false;
  bool has_nul = false;
  int32_t c = 0;
  while (next_char(lexer, &c, &has_nul)) {
    if (star && c == '/') return emit_token(lexer, valid_symbols, comment_symbol(valid_symbols), !has_nul);
    star = c == '*';
  }
  return emit_illegal(lexer, valid_symbols);
}

static bool scan_standard_string(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  bool has_nul = false;
  int32_t c = 0;
  while (next_char(lexer, &c, &has_nul)) {
    if (c != '\'') continue;
    if (lexer->lookahead != '\'') return emit_token(lexer, valid_symbols, STRING_LITERAL, !has_nul);
    advance(lexer);
  }
  return emit_illegal(lexer, valid_symbols);
}

static int32_t closing_quote_delimiter(int32_t open) {
  if (open == '[') return ']';
  if (open == '{') return '}';
  if (open == '<') return '>';
  if (open == '(') return ')';
  return open;
}

// Oracle alternative-quoted text literals (`q'<d>...<close_d>'` and `nq'...'`). Consuming unclosed literals to EOF as
// ILLEGAL_TOKEN ensures strictly linear O(n) character reads on malformed inputs.
static bool scan_q_string(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  bool has_nul = false;
  int32_t open = 0;
  if (!next_char(lexer, &open, &has_nul) || open == 0 || open == ' ' || open == '\t' || open == '\r' || open == '\n') {
    return emit_illegal(lexer, valid_symbols);
  }
  int32_t close = closing_quote_delimiter(open);
  int32_t c = 0;
  while (next_char(lexer, &c, &has_nul)) {
    if (c == close && lexer->lookahead == '\'') {
      advance(lexer);
      return emit_token(lexer, valid_symbols, STRING_LITERAL, !has_nul);
    }
  }
  return emit_illegal(lexer, valid_symbols);
}

static bool scan_prefixed_string(TSLexer *lexer, const bool *valid_symbols, int32_t first) {
  advance(lexer);
  if (first == 'n' || first == 'N') {
    if (lexer->lookahead == '\'') return scan_standard_string(lexer, valid_symbols);
    if (lexer->lookahead != 'q' && lexer->lookahead != 'Q') return false;
    advance(lexer);
  }
  return lexer->lookahead == '\'' ? scan_q_string(lexer, valid_symbols) : false;
}

// Oracle double-quoted identifiers prohibit empty `""`, NUL bytes, and doubled `""` escapes.
static bool scan_quoted_span(TSLexer *lexer, bool *out_valid) {
  advance(lexer);
  bool has_nul = false;
  int32_t c = 0;
  if (!next_char(lexer, &c, &has_nul) || c == '"') return false;
  while (next_char(lexer, &c, &has_nul)) {
    if (c == '"') return (*out_valid = !has_nul), true;
  }
  return false;
}

static bool scan_quoted_name(TSLexer *lexer, const bool *valid_symbols, enum TokenType symbol) {
  bool valid = false;
  return scan_quoted_span(lexer, &valid) ? emit_token(lexer, valid_symbols, symbol, valid)
                                         : emit_illegal(lexer, valid_symbols);
}

static void skip_block_comment_tail(TSLexer *lexer) {
  advance(lexer);
  while (!at_eof(lexer)) {
    int32_t ch = lexer->lookahead;
    advance(lexer);
    if (ch == '*' && lexer->lookahead == '/') {
      advance(lexer);
      return;
    }
  }
}

static bool skip_comment_step(TSLexer *lexer, int32_t *op_out) {
  if (lexer->lookahead == '-') {
    advance(lexer);
    if (lexer->lookahead != '-') return (*op_out = '-'), false;
    while (!at_eof(lexer) && lexer->lookahead != '\n') advance(lexer);
    return true;
  }
  if (lexer->lookahead != '/') return (*op_out = lexer->lookahead), false;
  advance(lexer);
  if (lexer->lookahead != '*') return (*op_out = '/'), false;
  skip_block_comment_tail(lexer);
  return true;
}

static int32_t next_non_comment_char(TSLexer *lexer) {
  int32_t out = 0;
  do {
    while (is_space(lexer->lookahead)) advance(lexer);
  } while (skip_comment_step(lexer, &out));
  return out;
}

static size_t read_ascii_upper_word(TSLexer *lexer, char *buf, size_t cap, bool *all_ascii) {
  size_t len = 0;
  *all_ascii = true;
  while (is_identifier_char(lexer->lookahead)) {
    int32_t c = lexer->lookahead;
    if (c >= 0x80) *all_ascii = false;
    if (len < cap) buf[len] = (char)((c >= 'a' && c <= 'z') ? (c - 'a' + 'A') : c);
    len++;
    advance(lexer);
  }
  return len;
}

static bool word_eq(const char *buf, size_t len, bool all_ascii, const char *target) {
  size_t n = strlen(target);
  return all_ascii && len == n && memcmp(buf, target, n) == 0;
}

static bool peek_ascii_keyword_in(TSLexer *lexer, const char *const *words) {
  if (!is_identifier_start(lexer->lookahead)) return false;
  char w[16];
  bool all_ascii = true;
  size_t len = read_ascii_upper_word(lexer, w, sizeof(w), &all_ascii);
  if (lexer->lookahead == '\'') return false;
  for (size_t i = 0; words[i] != NULL; i++) {
    if (word_eq(w, len, all_ascii, words[i])) return true;
  }
  return false;
}

static bool is_pkg_header_follower(TSLexer *lexer) {
  static const char *const authid_words[] = {"CURRENT_USER", "DEFINER", NULL};
  static const char *const by_words[] = {"BY", NULL};
  int32_t c = next_non_comment_char(lexer);
  if (c == '.') return true;
  if (!is_identifier_start(c)) return false;
  char w[16];
  bool all_ascii = true;
  size_t len = read_ascii_upper_word(lexer, w, sizeof(w), &all_ascii);
  if (lexer->lookahead == '\'') return false;
  if (word_eq(w, len, all_ascii, "IS") || word_eq(w, len, all_ascii, "AS") || word_eq(w, len, all_ascii, "DEFAULT")) {
    return true;
  }
  int32_t next = next_non_comment_char(lexer);
  if (word_eq(w, len, all_ascii, "SHARING")) return next == '=';
  if (word_eq(w, len, all_ascii, "AUTHID")) return peek_ascii_keyword_in(lexer, authid_words);
  return word_eq(w, len, all_ascii, "ACCESSIBLE") && peek_ascii_keyword_in(lexer, by_words);
}

// Disambiguates `CREATE PACKAGE body IS` / `CREATE PACKAGE "BODY" IS` from `CREATE PACKAGE BODY pkg IS` without
// persistent scanner state.
static bool scan_pkg_spec_head(TSLexer *lexer, const bool *valid_symbols) {
  if (lexer->lookahead == '"') {
    lexer->result_symbol = PKG_SPEC_HEAD;
    return true;
  }
  char w[16];
  bool all_ascii = true;
  size_t len = read_ascii_upper_word(lexer, w, sizeof(w), &all_ascii);
  if (lexer->lookahead == '\'') {
    if (word_eq(w, len, all_ascii, "N")) return scan_standard_string(lexer, valid_symbols);
    if (word_eq(w, len, all_ascii, "Q") || word_eq(w, len, all_ascii, "NQ")) return scan_q_string(lexer, valid_symbols);
  }
  if (word_eq(w, len, all_ascii, "IF")) return false;
  if (word_eq(w, len, all_ascii, "BODY") && !is_pkg_header_follower(lexer)) return false;
  lexer->result_symbol = PKG_SPEC_HEAD;
  return true;
}

static bool scan_exponent_digits(TSLexer *lexer) {
  if (lexer->lookahead == '+' || lexer->lookahead == '-') advance(lexer);
  if (!is_digit(lexer->lookahead)) {
    skip_identifier_chars(lexer);
    return false;
  }
  while (is_digit(lexer->lookahead)) advance(lexer);
  return true;
}

static bool is_float_suffix(int32_t c) { return c == 'f' || c == 'F' || c == 'd' || c == 'D'; }

static bool is_exponent_start(int32_t unit, int32_t next) {
  return (unit == 'e' || unit == 'E') && (next == '+' || next == '-' || is_digit(next));
}

static enum TokenType numeric_token_type(const bool *valid_symbols, bool is_integer) {
  return is_integer && valid_symbols[WHOLE_NUMBER_LITERAL] ? WHOLE_NUMBER_LITERAL : NUMERIC_LITERAL;
}

static bool finish_size_or_exponent(TSLexer *lexer, const bool *valid_symbols, bool *out_done, bool *out_result) {
  int32_t unit = lexer->lookahead;
  advance(lexer);
  if (!is_exponent_start(unit, lexer->lookahead)) {
    bool clean_end = !is_identifier_char(lexer->lookahead);
    if (!clean_end) skip_identifier_chars(lexer);
    *out_done = true;
    *out_result = emit_token(lexer, valid_symbols, SIZE_LITERAL, clean_end);
    return true;
  }
  *out_done = false;
  return scan_exponent_digits(lexer);
}

static bool finish_number_tail(TSLexer *lexer, const bool *valid_symbols, bool allow_size_unit, bool is_integer) {
  if (allow_size_unit && is_size_unit(lexer->lookahead)) {
    bool done = false;
    bool result = false;
    if (!finish_size_or_exponent(lexer, valid_symbols, &done, &result)) return emit_illegal(lexer, valid_symbols);
    if (done) return result;
    is_integer = false;
  } else if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    is_integer = false;
    advance(lexer);
    if (!scan_exponent_digits(lexer)) return emit_illegal(lexer, valid_symbols);
  }
  if (is_float_suffix(lexer->lookahead)) {
    is_integer = false;
    advance(lexer);
  }
  bool clean_end = !is_identifier_char(lexer->lookahead);
  if (!clean_end) skip_identifier_chars(lexer);
  return emit_token(lexer, valid_symbols, numeric_token_type(valid_symbols, is_integer), clean_end);
}

static bool scan_number(TSLexer *lexer, const bool *valid_symbols, bool after_dot) {
  bool allow_size_unit = !after_dot && valid_symbols[SIZE_LITERAL] && !valid_symbols[ERROR_SENTINEL];
  while (is_digit(lexer->lookahead)) advance(lexer);
  if (after_dot) return finish_number_tail(lexer, valid_symbols, false, false);
  lexer->mark_end(lexer);
  if (lexer->lookahead != '.') return finish_number_tail(lexer, valid_symbols, allow_size_unit, true);
  advance(lexer);
  // Leave `..` intact for PL/SQL range bounds such as `FOR i IN 1..10 LOOP`.
  if (lexer->lookahead == '.') {
    enum TokenType sym = numeric_token_type(valid_symbols, true);
    lexer->result_symbol = valid_symbols[sym] ? sym : error_token(valid_symbols);
    return true;
  }
  while (is_digit(lexer->lookahead)) advance(lexer);
  return finish_number_tail(lexer, valid_symbols, false, false);
}

static bool scan_bind_variable(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  int32_t c = lexer->lookahead;
  if (c == '=') return false;
  if (is_identifier_start(c)) {
    skip_identifier_chars(lexer);
    return emit_token(lexer, valid_symbols, BIND_VARIABLE, true);
  }
  if (is_digit(c)) {
    while (is_digit(lexer->lookahead)) advance(lexer);
    bool clean_end = !is_identifier_char(lexer->lookahead);
    if (!clean_end) skip_identifier_chars(lexer);
    return emit_token(lexer, valid_symbols, BIND_VARIABLE, clean_end);
  }
  return c == '"' ? scan_quoted_name(lexer, valid_symbols, BIND_VARIABLE) : false;
}

static bool is_prefixed_string_start(int32_t c) { return c == 'q' || c == 'Q' || c == 'n' || c == 'N'; }

static bool skip_java_quoted(TSLexer *lexer, int32_t quote) {
  advance(lexer);
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '\\') {
      if (at_eof(lexer)) return false;
      advance(lexer);
    } else if (c == quote) {
      return true;
    }
  }
  return false;
}

static bool skip_java_slash(TSLexer *lexer, bool *was_comment) {
  advance(lexer);
  if (lexer->lookahead == '/') {
    *was_comment = true;
    while (!at_eof(lexer) && lexer->lookahead != '\n') advance(lexer);
    return true;
  }
  if (lexer->lookahead != '*') {
    *was_comment = false;
    return true;
  }
  *was_comment = true;
  advance(lexer);
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '*' && lexer->lookahead == '/') {
      advance(lexer);
      return true;
    }
  }
  return false;
}

static const char *const JAVA_TYPE_HEADS[] = {
  "class", "interface", "enum", "record", "public", "private",
  "protected", "abstract", "final", "strictfp", "sealed", "non-sealed",
};

static bool matches_java_type_head(const char *word) {
  for (unsigned i = 0; i < sizeof JAVA_TYPE_HEADS / sizeof *JAVA_TYPE_HEADS; i++) {
    if (strcmp(word, JAVA_TYPE_HEADS[i]) == 0) return true;
  }
  return false;
}

static bool skip_java_trivia(TSLexer *lexer) {
  while (!at_eof(lexer)) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (lexer->lookahead != '/') return true;
    bool was_comment = false;
    if (!skip_java_slash(lexer, &was_comment) || !was_comment) return false;
  }
  return true;
}

static bool is_java_next_type_head(TSLexer *lexer) {
  if (!skip_java_trivia(lexer)) return false;
  if (lexer->lookahead == '@') return true;
  if (!is_identifier_start(lexer->lookahead)) return false;
  char word[16];
  unsigned len = 0;
  while (is_identifier_char(lexer->lookahead) || lexer->lookahead == '-') {
    if (len + 1 < sizeof word) word[len] = (char)lexer->lookahead;
    len++;
    advance(lexer);
  }
  if (len >= sizeof word) return false;
  word[len] = 0;
  return matches_java_type_head(word);
}

static bool advance_java_unit(TSLexer *lexer, int *depth, bool *saw_brace) {
  int32_t c = lexer->lookahead;
  if (c == '"' || c == '\'') return skip_java_quoted(lexer, c);
  if (c == '/') {
    bool was_comment = false;
    return skip_java_slash(lexer, &was_comment);
  }
  if (c == '{') {
    advance(lexer);
    (*depth)++;
    *saw_brace = true;
    return true;
  }
  advance(lexer);
  return true;
}

static bool scan_java_source_body(TSLexer *lexer, const bool *valid_symbols) {
  if (at_eof(lexer) || lexer->lookahead == ';') return false;
  int depth = 0;
  bool saw_brace = false;
  while (!at_eof(lexer)) {
    if (lexer->lookahead != '}') {
      if (!advance_java_unit(lexer, &depth, &saw_brace)) return emit_illegal(lexer, valid_symbols);
      continue;
    }
    if (depth == 0) return emit_illegal(lexer, valid_symbols);
    advance(lexer);
    depth--;
    lexer->mark_end(lexer);
    if (depth == 0 && saw_brace && !is_java_next_type_head(lexer)) {
      lexer->result_symbol = JAVA_SOURCE_BODY;
      return true;
    }
  }
  if (saw_brace && depth == 0) {
    lexer->result_symbol = JAVA_SOURCE_BODY;
    return true;
  }
  return emit_illegal(lexer, valid_symbols);
}

#define MLE_MAX_STACK 128

enum MleFrame {
  MLE_BRACE_CODE = 0,
  MLE_BRACE_TEMPLATE = 1,
  MLE_PAREN_EXPR = 2,
  MLE_PAREN_COND = 3,
  MLE_BRACKET = 4,
};

typedef struct {
  int depth, post_semi_depth;
  bool can_regex, prev_operand, prev_cond_kw, after_dot, saw_content, at_line_start, saw_js_select, w_ascii;
  size_t w_len;
  char w_up[16], w_raw[16];
  uint8_t stack[MLE_MAX_STACK];
} MleScan;

typedef struct {
  const char *head;
  const char *seconds[5];
} SqlTwoWordHead;

static const char *const JS_COND_KEYWORDS[] = {"for", "if", "while", "with", NULL};
static const char *const JS_REGEX_KEYWORDS[] = {
  "await", "case", "delete", "do", "else", "export", "in", "instanceof",
  "new", "of", "return", "throw", "typeof", "void", "yield", NULL,
};
static const char *const JS_STMT_KEYWORDS[] = {
  "async", "break", "class", "const", "continue", "debugger", "do", "export",
  "for", "function", "if", "import", "let", "return", "switch", "throw", "try", "var", "while", NULL,
};
static const char *const SQL_IDENT_FOLLOWED_HEADS[] = {
  "ALTER", "AUDIT", "CALL", "CREATE", "DROP", "GRANT",
  "NOAUDIT", "PURGE", "RENAME", "REVOKE", "SAVEPOINT", "WITH", NULL,
};
static const char *const KW_COMMIT_TAIL[] = {"WORK", "COMMENT", "WRITE", "FORCE", "TO", NULL};
static const char *const KW_SELECT_CLAUSE[] = {
  "AS", "BULK", "CONNECT", "EXCEPT", "FETCH", "FROM", "GROUP", "HAVING", "INTERSECT",
  "INTO", "MINUS", "MODEL", "OFFSET", "ORDER", "QUALIFY", "START", "UNION", "WHERE", "WINDOW", NULL,
};

static const SqlTwoWordHead SQL_TWO_WORD_HEADS[] = {
  {"ADMINISTER", {"KEY", NULL}},
  {"ANALYZE", {"TABLE", "INDEX", "CLUSTER", NULL}},
  {"ASSOCIATE", {"STATISTICS", NULL}},
  {"COMMENT", {"ON", NULL}},
  {"DISASSOCIATE", {"STATISTICS", NULL}},
  {"EXPLAIN", {"PLAN", NULL}},
  {"FLASHBACK", {"TABLE", "DATABASE", "STANDBY", NULL}},
  {"INSERT", {"INTO", "ALL", "FIRST", NULL}},
  {"LOCK", {"TABLE", NULL}},
  {"MERGE", {"INTO", NULL}},
  {"SET", {"TRANSACTION", "CONSTRAINTS", "CONSTRAINT", "ROLE", NULL}},
  {"TRUNCATE", {"TABLE", "CLUSTER", NULL}},
};

static bool is_line_end(TSLexer *lexer) {
  return at_eof(lexer) || lexer->lookahead == '\n' || lexer->lookahead == '\r';
}

static bool is_js_ident_start(int32_t c) { return is_identifier_start(c) || c == '_' || c == '$'; }

static bool word_in_list(const char *w, size_t len, bool all_ascii, const char *const *list) {
  for (size_t i = 0; list[i] != NULL; i++) {
    if (word_eq(w, len, all_ascii, list[i])) return true;
  }
  return false;
}

static bool mle_up_eq(const MleScan *s, const char *target) { return word_eq(s->w_up, s->w_len, s->w_ascii, target); }
static bool mle_raw_eq(const MleScan *s, const char *target) { return word_eq(s->w_raw, s->w_len, s->w_ascii, target); }

static void set_mle_state(MleScan *s, bool can_regex, bool prev_operand, bool prev_cond_kw) {
  s->saw_content = true;
  s->at_line_start = false;
  s->can_regex = can_regex;
  s->prev_operand = prev_operand;
  s->prev_cond_kw = prev_cond_kw;
  s->after_dot = false;
}

static void push_mle_frame(MleScan *s, enum MleFrame frame) {
  if (s->depth < MLE_MAX_STACK) s->stack[s->depth] = (uint8_t)frame;
  s->depth++;
}

static int pop_mle_frame(MleScan *s) {
  if (s->depth <= 0) return -1;
  s->depth--;
  return s->depth < MLE_MAX_STACK ? (int)s->stack[s->depth] : (int)MLE_BRACE_CODE;
}

static int advance_js_regex_unit(TSLexer *lexer, bool *in_class) {
  int32_t c = lexer->lookahead;
  if (c == '\n' || c == '\r') return -1;
  advance(lexer);
  if (c == '\\') return is_line_end(lexer) ? -1 : (advance(lexer), 0);
  if (c == '[') return (*in_class = true), 0;
  if (c == ']') return (*in_class = false), 0;
  return (c == '/' && !*in_class) ? 1 : 0;
}

static bool skip_js_regex(TSLexer *lexer, MleScan *s) {
  bool in_class = false;
  while (!at_eof(lexer)) {
    int step = advance_js_regex_unit(lexer, &in_class);
    if (step < 0) return false;
    if (step > 0) {
      while (is_identifier_char(lexer->lookahead)) advance(lexer);
      return set_mle_state(s, false, true, false), true;
    }
  }
  return false;
}

static int scan_js_template_text(TSLexer *lexer, MleScan *s) {
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '\\') {
      if (at_eof(lexer)) return -1;
      advance(lexer);
    } else if (c == '`') {
      return set_mle_state(s, false, true, false), 0;
    } else if (c == '$' && lexer->lookahead == '{') {
      advance(lexer);
      push_mle_frame(s, MLE_BRACE_TEMPLATE);
      return set_mle_state(s, true, false, false), 0;
    }
  }
  return -1;
}

static void apply_mle_word_role(MleScan *s, bool is_prop) {
  if (is_prop) return set_mle_state(s, false, true, false);
  if (s->prev_cond_kw && mle_raw_eq(s, "await")) return set_mle_state(s, true, false, true);
  if (word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_COND_KEYWORDS)) return set_mle_state(s, true, false, true);
  if (word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_REGEX_KEYWORDS)) return set_mle_state(s, true, false, false);
  set_mle_state(s, false, true, false);
}

static void read_mle_word(TSLexer *lexer, MleScan *s) {
  size_t len = 0;
  s->w_ascii = true;
  while (is_identifier_char(lexer->lookahead)) {
    int32_t c = lexer->lookahead;
    if (c >= 0x80) s->w_ascii = false;
    if (len < sizeof(s->w_up)) {
      s->w_raw[len] = (char)c;
      s->w_up[len] = (char)((c >= 'a' && c <= 'z') ? (c - 'a' + 'A') : c);
    }
    len++;
    advance(lexer);
  }
  s->w_len = len;
  apply_mle_word_role(s, s->after_dot || lexer->lookahead == '\'');
}

static int handle_mle_slash(TSLexer *lexer, MleScan *s, bool mark_slash, bool *was_comment_out) {
  *was_comment_out = false;
  bool line_slash = s->depth == 0 && s->saw_content && s->at_line_start;
  if (line_slash && mark_slash) lexer->mark_end(lexer);
  if (!skip_java_slash(lexer, was_comment_out)) return -1;
  if (*was_comment_out) return (s->at_line_start = false), 0;
  if (line_slash) {
    while (lexer->lookahead == ' ' || lexer->lookahead == '\t') advance(lexer);
    if (is_line_end(lexer)) return 1;
  }
  if (s->can_regex) return skip_js_regex(lexer, s) ? 0 : -1;
  if (lexer->lookahead == '=') advance(lexer);
  return set_mle_state(s, true, false, false), 0;
}

static void skip_mle_inline_spaces(TSLexer *lexer, MleScan *s) {
  while (is_space(lexer->lookahead)) {
    if (lexer->lookahead == '\n' || lexer->lookahead == '\r') s->at_line_start = true;
    advance(lexer);
  }
}

static bool skip_mle_dash_trivia(TSLexer *lexer, MleScan *s, bool *consumed_code) {
  advance(lexer);
  if (lexer->lookahead != '-') {
    if (lexer->lookahead == '=') advance(lexer);
    set_mle_state(s, true, false, false);
    return (*consumed_code = true), false;
  }
  while (!at_eof(lexer) && lexer->lookahead != '\n') advance(lexer);
  return true;
}

static int step_mle_boundary_trivia(TSLexer *lexer, MleScan *s, bool allow_sql_dash, bool *consumed_code) {
  skip_mle_inline_spaces(lexer, s);
  if (allow_sql_dash && lexer->lookahead == '-') {
    return skip_mle_dash_trivia(lexer, s, consumed_code) ? 2 : 0;
  }
  if (lexer->lookahead != '/') return at_eof(lexer) ? 1 : 0;
  bool was_comment = false;
  int sl = handle_mle_slash(lexer, s, false, &was_comment);
  if (sl != 0) return sl;
  return was_comment ? 2 : ((*consumed_code = true), 0);
}

static int skip_mle_boundary_trivia(TSLexer *lexer, MleScan *s, bool allow_sql_dash, bool *consumed_code) {
  *consumed_code = false;
  while (!at_eof(lexer)) {
    int st = step_mle_boundary_trivia(lexer, s, allow_sql_dash, consumed_code);
    if (st != 2) return st;
  }
  return 1;
}

static bool skip_mle_after_head_spaces(TSLexer *lexer, MleScan *s) {
  while (!at_eof(lexer)) {
    skip_mle_inline_spaces(lexer, s);
    if (lexer->lookahead != '/') return true;
    bool was_comment = false;
    if (!skip_java_slash(lexer, &was_comment)) return false;
    if (!was_comment) {
      if (lexer->lookahead == '=') advance(lexer);
      return set_mle_state(s, true, false, false), false;
    }
  }
  return true;
}

static bool read_mle_word_in(TSLexer *lexer, MleScan *s, const char *const *list) {
  if (!is_identifier_start(lexer->lookahead)) return false;
  read_mle_word(lexer, s);
  return lexer->lookahead != '\'' && word_in_list(s->w_up, s->w_len, s->w_ascii, list);
}

static void advance_mle_plus_minus(TSLexer *lexer, MleScan *s, int32_t c) {
  advance(lexer);
  if (lexer->lookahead == c) {
    advance(lexer);
    bool postfix = s->prev_operand;
    return set_mle_state(s, !postfix, postfix, false);
  }
  if (lexer->lookahead == '=') advance(lexer);
  set_mle_state(s, true, false, false);
}

static void advance_mle_dot(TSLexer *lexer, MleScan *s) {
  advance(lexer);
  if (is_digit(lexer->lookahead)) {
    while (is_identifier_char(lexer->lookahead)) advance(lexer);
    return set_mle_state(s, false, true, false);
  }
  if (lexer->lookahead == '.') {
    while (lexer->lookahead == '.') advance(lexer);
    return set_mle_state(s, true, false, false);
  }
  set_mle_state(s, false, false, false);
  s->after_dot = true;
}

static int advance_mle_closer(TSLexer *lexer, MleScan *s, int32_t c, bool *closed_top_brace) {
  *closed_top_brace = false;
  int frame = pop_mle_frame(s);
  if (frame < 0) return -1;
  advance(lexer);
  if (c == ')') {
    if (frame != MLE_PAREN_EXPR && frame != MLE_PAREN_COND) return -1;
    bool cond = frame == MLE_PAREN_COND;
    return set_mle_state(s, cond, !cond, false), 0;
  }
  if (c == ']') return frame == MLE_BRACKET ? (set_mle_state(s, false, true, false), 0) : -1;
  if (frame == MLE_BRACE_TEMPLATE) return scan_js_template_text(lexer, s);
  if (frame != MLE_BRACE_CODE) return -1;
  set_mle_state(s, true, false, false);
  *closed_top_brace = s->depth == 0;
  return 0;
}

static void advance_mle_opener(TSLexer *lexer, MleScan *s, int32_t c) {
  advance(lexer);
  enum MleFrame frame = c == '(' ? (s->prev_cond_kw ? MLE_PAREN_COND : MLE_PAREN_EXPR)
                                 : (c == '{' ? MLE_BRACE_CODE : MLE_BRACKET);
  push_mle_frame(s, frame);
  set_mle_state(s, true, false, false);
}

static int advance_mle_code_token(TSLexer *lexer, MleScan *s, bool *closed_top_brace) {
  *closed_top_brace = false;
  int32_t c = lexer->lookahead;
  if (c == '"' || c == '\'') return set_mle_state(s, false, true, false), (skip_java_quoted(lexer, c) ? 0 : -1);
  if (c == '`') return advance(lexer), scan_js_template_text(lexer, s);
  if (c == '(' || c == '{' || c == '[') return advance_mle_opener(lexer, s, c), 0;
  if (c == '}' || c == ')' || c == ']') return advance_mle_closer(lexer, s, c, closed_top_brace);
  if (c == '+' || c == '-') return advance_mle_plus_minus(lexer, s, c), 0;
  if (c == '.') return advance_mle_dot(lexer, s), 0;
  advance(lexer);
  if (c == '?' && lexer->lookahead == '.') return advance_mle_dot(lexer, s), 0;
  return set_mle_state(s, true, false, false), 0;
}

static int step_mle_inner(TSLexer *lexer, MleScan *s, bool *closed_top_brace) {
  *closed_top_brace = false;
  int32_t c = lexer->lookahead;
  if (is_space(c)) return skip_mle_inline_spaces(lexer, s), 0;
  if (c == '/') {
    bool was_comment = false;
    return handle_mle_slash(lexer, s, false, &was_comment);
  }
  if (is_js_ident_start(c)) {
    bool was_prop = s->after_dot;
    read_mle_word(lexer, s);
    if (!was_prop && mle_raw_eq(s, "select")) s->saw_js_select = true;
    return 0;
  }
  if (is_digit(c)) {
    while (is_identifier_char(lexer->lookahead)) advance(lexer);
    return set_mle_state(s, false, true, false), 0;
  }
  return advance_mle_code_token(lexer, s, closed_top_brace);
}

static int check_mle_paren_query(TSLexer *lexer, MleScan *s);
static int check_mle_post_boundary(TSLexer *lexer, MleScan *s, bool after_semi);

static int check_select_clause_word(TSLexer *lexer, MleScan *s, bool had_operand, bool had_nl, bool js_only) {
  read_mle_word(lexer, s);
  if (mle_up_eq(s, "FOR")) {
    static const char *const kw_update[] = {"UPDATE", NULL};
    return (skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, kw_update)) ? 1 : 0;
  }
  if (word_in_list(s->w_up, s->w_len, s->w_ascii, KW_SELECT_CLAUSE)) return 1;
  if (word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_STMT_KEYWORDS)) return 0;
  if (!had_operand || js_only || mle_raw_eq(s, "in") || mle_raw_eq(s, "instanceof")) return 2;
  if (!had_nl) return 1;
  skip_mle_inline_spaces(lexer, s);
  int32_t nx = lexer->lookahead;
  return (nx == ';' || nx == ',' || is_identifier_start(nx)) ? 1 : 2;
}

static int finish_select_at_semi(TSLexer *lexer, MleScan *s, bool paren_led, bool lower_sel, bool js_only) {
  if (js_only || !s->prev_operand || (paren_led && lower_sel && s->saw_js_select)) return 0;
  if (at_eof(lexer) || s->post_semi_depth >= 4) return 1;
  s->post_semi_depth++;
  advance(lexer);
  set_mle_state(s, true, false, false);
  int next_b = check_mle_post_boundary(lexer, s, true);
  s->post_semi_depth--;
  return next_b;
}

static int step_select_expr_unit(TSLexer *lexer, MleScan *s, bool *js_only) {
  int32_t c = lexer->lookahead;
  if (s->depth == 0) {
    if (c == ',' && !*js_only) return 1;
    if (c == '"' && s->prev_operand && !*js_only) return 1;
    if (c == '=' || c == '?' || c == '{') *js_only = true;
  }
  bool closed_brace = false;
  int st = step_mle_inner(lexer, s, &closed_brace);
  if (st != 0) return st;
  return closed_brace ? 0 : 2;
}

static int scan_mle_select_expr(TSLexer *lexer, MleScan *s, bool paren_led, bool lower_sel) {
  bool js_only = s->after_dot;
  while (!at_eof(lexer)) {
    skip_mle_inline_spaces(lexer, s);
    if (s->depth == 0 && (at_eof(lexer) || lexer->lookahead == ';')) break;
    int st = (!s->depth && !s->after_dot && is_identifier_start(lexer->lookahead))
                 ? check_select_clause_word(lexer, s, s->prev_operand, s->at_line_start, js_only)
                 : step_select_expr_unit(lexer, s, &js_only);
    if (st != 2) return st;
  }
  return finish_select_at_semi(lexer, s, paren_led, lower_sel, js_only);
}

static int match_mle_select_colon(TSLexer *lexer, MleScan *s) {
  advance(lexer);
  set_mle_state(s, true, false, false);
  if (is_digit(lexer->lookahead) || lexer->lookahead == '"') return 1;
  if (!is_identifier_start(lexer->lookahead)) return 0;
  read_mle_word(lexer, s);
  return word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_STMT_KEYWORDS) ? 0 : 1;
}

static int match_mle_select_sign(TSLexer *lexer, MleScan *s, int32_t sign, bool lower_sel) {
  advance(lexer);
  if (lexer->lookahead == sign || lexer->lookahead == '=') {
    bool dbl = lexer->lookahead == sign;
    advance(lexer);
    return set_mle_state(s, !dbl, dbl, false), 0;
  }
  set_mle_state(s, true, false, false);
  return scan_mle_select_expr(lexer, s, false, lower_sel);
}

static int match_mle_select(TSLexer *lexer, MleScan *s, bool lower_sel) {
  int32_t next = lexer->lookahead;
  if (is_identifier_start(next) || is_digit(next) || next == '\'' || next == '"') return 1;
  if (next == ':') return match_mle_select_colon(lexer, s);
  if (next == '+' || next == '-') return match_mle_select_sign(lexer, s, next, lower_sel);
  if (next == '(') {
    int pq = check_mle_paren_query(lexer, s);
    return pq != 0 ? pq : scan_mle_select_expr(lexer, s, true, lower_sel);
  }
  if (next == '.') {
    advance_mle_dot(lexer, s);
    return (!s->after_dot && s->prev_operand) ? 1 : scan_mle_select_expr(lexer, s, false, lower_sel);
  }
  if (next != '*') return 0;
  advance(lexer);
  set_mle_state(s, false, true, false);
  return scan_mle_select_expr(lexer, s, false, lower_sel);
}

static int check_mle_paren_query(TSLexer *lexer, MleScan *s) {
  while (lexer->lookahead == '(') {
    advance(lexer);
    push_mle_frame(s, MLE_PAREN_EXPR);
    set_mle_state(s, true, false, false);
    bool consumed = false;
    int tr = skip_mle_boundary_trivia(lexer, s, false, &consumed);
    if (tr < 0 || consumed) return tr < 0 ? -1 : 0;
  }
  if (!is_identifier_start(lexer->lookahead)) return 0;
  read_mle_word(lexer, s);
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  if (mle_up_eq(s, "WITH")) return (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"') ? 1 : 0;
  return mle_up_eq(s, "SELECT") ? match_mle_select(lexer, s, mle_raw_eq(s, "select")) : 0;
}

static const char *const *find_sql_two_word_seconds(const MleScan *s) {
  for (size_t i = 0; i < sizeof SQL_TWO_WORD_HEADS / sizeof *SQL_TWO_WORD_HEADS; i++) {
    if (mle_up_eq(s, SQL_TWO_WORD_HEADS[i].head)) return SQL_TWO_WORD_HEADS[i].seconds;
  }
  return NULL;
}

static int match_mle_plsql_block_head(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  int32_t next = lexer->lookahead;
  if (is_identifier_start(next) || next == '"') return 1;
  if (next != '<') return 0;
  advance(lexer);
  set_mle_state(s, true, false, false);
  if (lexer->lookahead != '<') return 0;
  advance(lexer);
  skip_mle_inline_spaces(lexer, s);
  return (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"') ? 1 : 0;
}

static int match_mle_delete(TSLexer *lexer, MleScan *s) {
  int32_t next = lexer->lookahead;
  if (next == '(') return check_mle_paren_query(lexer, s);
  if (next == '"') return 1;
  if (!is_identifier_start(next)) return 0;
  read_mle_word(lexer, s);
  if (mle_up_eq(s, "FROM") || mle_up_eq(s, "ONLY")) return 1;
  skip_mle_inline_spaces(lexer, s);
  int32_t la = lexer->lookahead;
  return (la != '.' && la != '[' && la != '(' && la != '?') ? 1 : 0;
}

static int match_mle_commit(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  if (at_eof(lexer) || lexer->lookahead == ';') return 1;
  return read_mle_word_in(lexer, s, KW_COMMIT_TAIL) ? 1 : 0;
}

static int match_mle_update(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  int32_t next = lexer->lookahead;
  if (is_identifier_start(next) || next == '"') return 1;
  return next == '(' ? check_mle_paren_query(lexer, s) : 0;
}

static int match_mle_special_sql_word(TSLexer *lexer, MleScan *s) {
  if (mle_up_eq(s, "BEGIN") || mle_up_eq(s, "DECLARE")) return match_mle_plsql_block_head(lexer, s);
  if (mle_up_eq(s, "COMMIT") || mle_up_eq(s, "ROLLBACK")) return match_mle_commit(lexer, s);
  if (mle_up_eq(s, "UPDATE")) return match_mle_update(lexer, s);
  if (mle_up_eq(s, "DELETE")) return skip_mle_after_head_spaces(lexer, s) ? match_mle_delete(lexer, s) : 0;
  if (!mle_up_eq(s, "SELECT")) return 0;
  bool lower_sel = mle_raw_eq(s, "select");
  return skip_mle_after_head_spaces(lexer, s) ? match_mle_select(lexer, s, lower_sel) : 0;
}

static int match_mle_boundary_ident(TSLexer *lexer, MleScan *s) {
  if (!is_identifier_start(lexer->lookahead)) return 0;
  read_mle_word(lexer, s);
  if (lexer->lookahead == '\'') return 0;
  bool lower_sel = mle_raw_eq(s, "select");
  const char *const *seconds = find_sql_two_word_seconds(s);
  int m = 0;
  if (seconds != NULL) {
    m = (skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, seconds)) ? 1 : 0;
  } else if (word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_IDENT_FOLLOWED_HEADS)) {
    m = (skip_mle_after_head_spaces(lexer, s) && (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"')) ? 1 : 0;
  } else {
    m = match_mle_special_sql_word(lexer, s);
  }
  if (m == 0 && lower_sel) s->saw_js_select = true;
  return m;
}

static int check_mle_post_boundary(TSLexer *lexer, MleScan *s, bool after_semi) {
  bool consumed = false;
  int tr = skip_mle_boundary_trivia(lexer, s, after_semi, &consumed);
  if (tr != 0 || consumed) return tr;
  if (after_semi && lexer->lookahead == '(') return check_mle_paren_query(lexer, s);
  if (after_semi && lexer->lookahead == '<') {
    advance(lexer);
    set_mle_state(s, true, false, false);
    if (lexer->lookahead != '<') return 0;
    advance(lexer);
    skip_mle_inline_spaces(lexer, s);
    return (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"') ? 1 : 0;
  }
  return match_mle_boundary_ident(lexer, s);
}

static int check_mle_at_semi(TSLexer *lexer, MleScan *s) {
  lexer->mark_end(lexer);
  advance(lexer);
  set_mle_state(s, true, false, false);
  return check_mle_post_boundary(lexer, s, true);
}

static int check_mle_after_brace(TSLexer *lexer, MleScan *s) {
  lexer->mark_end(lexer);
  bool consumed = false;
  int tr = skip_mle_boundary_trivia(lexer, s, false, &consumed);
  if (tr != 0 || consumed) return tr;
  return lexer->lookahead == ';' ? check_mle_at_semi(lexer, s) : match_mle_boundary_ident(lexer, s);
}

static int step_mle_source_body(TSLexer *lexer, MleScan *s) {
  if (s->depth == 0 && s->saw_content && lexer->lookahead == ';') return check_mle_at_semi(lexer, s);
  if (lexer->lookahead == '/') {
    bool was_comment = false;
    return handle_mle_slash(lexer, s, true, &was_comment);
  }
  bool closed_brace = false;
  int st = step_mle_inner(lexer, s, &closed_brace);
  if (st != 0) return st;
  return closed_brace ? check_mle_after_brace(lexer, s) : 0;
}

static bool scan_mle_source_body(TSLexer *lexer, const bool *valid_symbols) {
  if (at_eof(lexer) || lexer->lookahead == ';') return false;
  MleScan s = {0};
  s.can_regex = true;
  while (!at_eof(lexer)) {
    int step = step_mle_source_body(lexer, &s);
    if (step < 0) return emit_illegal(lexer, valid_symbols);
    if (step > 0) return (lexer->result_symbol = MLE_SOURCE_BODY), true;
  }
  if (s.saw_content && s.depth == 0) {
    lexer->mark_end(lexer);
    lexer->result_symbol = MLE_SOURCE_BODY;
    return true;
  }
  return emit_illegal(lexer, valid_symbols);
}

static bool scan_number_or_bind(TSLexer *lexer, const bool *valid_symbols, int32_t c) {
  if (c == '.') {
    advance(lexer);
    return is_digit(lexer->lookahead) ? scan_number(lexer, valid_symbols, true) : false;
  }
  if (is_digit(c)) return scan_number(lexer, valid_symbols, false);
  return c == ':' && valid_symbols[BIND_VARIABLE] ? scan_bind_variable(lexer, valid_symbols) : false;
}

void *tree_sitter_oracle_external_scanner_create(void) { return NULL; }

void tree_sitter_oracle_external_scanner_destroy(void *payload) { (void)payload; }

unsigned tree_sitter_oracle_external_scanner_serialize(void *payload, char *buffer) {
  (void)payload;
  (void)buffer;
  return 0;
}

void tree_sitter_oracle_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  (void)payload;
  (void)buffer;
  (void)length;
}

static bool scan_nul_or_comment(TSLexer *lexer, const bool *valid_symbols, bool *peeked_op, bool *result) {
  int32_t c = lexer->lookahead;
  if (c == 0) {
    if (lexer->eof(lexer)) return false;
    while (!at_eof(lexer) && lexer->lookahead == 0) advance(lexer);
    *result = emit_illegal(lexer, valid_symbols);
    return true;
  }
  if (c == '-') {
    advance(lexer);
    if (lexer->lookahead == '-') return (*result = scan_line_comment(lexer, valid_symbols)), true;
    *peeked_op = true;
    return false;
  }
  if (c == '/') {
    advance(lexer);
    if (lexer->lookahead == '*') return (*result = scan_block_comment(lexer, valid_symbols)), true;
    *peeked_op = true;
    return false;
  }
  return false;
}

bool tree_sitter_oracle_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  (void)payload;
  skip_spaces(lexer);
  lexer->mark_end(lexer);
  if (!valid_symbols[ERROR_SENTINEL] && valid_symbols[JAVA_SOURCE_BODY]) {
    return scan_java_source_body(lexer, valid_symbols);
  }
  if (!valid_symbols[ERROR_SENTINEL] && valid_symbols[MLE_SOURCE_BODY]) {
    return scan_mle_source_body(lexer, valid_symbols);
  }
  bool peeked_op = false;
  bool result = false;
  if (scan_nul_or_comment(lexer, valid_symbols, &peeked_op, &result)) return result;
  if (peeked_op) return false;
  int32_t c = lexer->lookahead;
  if (!valid_symbols[ERROR_SENTINEL] && valid_symbols[PKG_SPEC_HEAD] && (c == '"' || is_identifier_start(c))) {
    return scan_pkg_spec_head(lexer, valid_symbols);
  }
  if (c == '\'') return scan_standard_string(lexer, valid_symbols);
  if (is_prefixed_string_start(c)) return scan_prefixed_string(lexer, valid_symbols, c);
  if (c == '"') return scan_quoted_name(lexer, valid_symbols, QUOTED_IDENTIFIER);
  return scan_number_or_bind(lexer, valid_symbols, c);
}
