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

static const char *const SQL_STMT_HEADS[] = {
  "ALTER", "ANALYZE", "ASSOCIATE", "AUDIT", "BEGIN", "CALL", "COMMENT", "COMMIT",
  "CREATE", "DECLARE", "DISASSOCIATE", "DROP", "EXPLAIN", "FLASHBACK", "GRANT",
  "INSERT", "LOCK", "MERGE", "NOAUDIT", "PURGE", "RENAME", "REVOKE", "ROLLBACK",
  "SAVEPOINT", "SELECT", "TRUNCATE", "UPDATE", NULL,
};

static bool is_mle_end_after_semi(TSLexer *lexer) {
  while (!at_eof(lexer)) {
    if (!skip_java_trivia(lexer)) return false;
    if (lexer->lookahead != '-') break;
    advance(lexer);
    if (lexer->lookahead != '-') return false;
    while (!at_eof(lexer) && lexer->lookahead != '\n') advance(lexer);
  }
  return at_eof(lexer) || peek_ascii_keyword_in(lexer, SQL_STMT_HEADS);
}

static bool advance_mle_unit(TSLexer *lexer, int *depth, bool *saw_content) {
  int32_t c = lexer->lookahead;
  if (is_space(c)) return advance(lexer), true;
  if (c == '/') {
    bool was_comment = false;
    if (!skip_java_slash(lexer, &was_comment)) return false;
    if (!was_comment) *saw_content = true;
    return true;
  }
  *saw_content = true;
  if (c == '"' || c == '\'' || c == '`') return skip_java_quoted(lexer, c);
  if (c == '{' || c == '(' || c == '[') return advance(lexer), (*depth)++, true;
  if (c == '}' || c == ')' || c == ']') {
    if (*depth == 0) return false;
    advance(lexer);
    (*depth)--;
  } else {
    advance(lexer);
  }
  return true;
}

static bool check_mle_top_boundary(TSLexer *lexer, int32_t prev) {
  lexer->mark_end(lexer);
  if (prev == ';') {
    advance(lexer);
    return is_mle_end_after_semi(lexer);
  }
  if (!skip_java_trivia(lexer)) return false;
  if (at_eof(lexer)) return true;
  if (lexer->lookahead == ';') {
    advance(lexer);
    return is_mle_end_after_semi(lexer);
  }
  return peek_ascii_keyword_in(lexer, SQL_STMT_HEADS);
}

static int step_mle_source_body(TSLexer *lexer, int *depth, bool *saw_content) {
  if (*depth == 0 && *saw_content && lexer->lookahead == ';') {
    return check_mle_top_boundary(lexer, ';') ? 1 : 0;
  }
  int32_t c = lexer->lookahead;
  if (!advance_mle_unit(lexer, depth, saw_content)) return -1;
  return (c == '}' && *depth == 0 && check_mle_top_boundary(lexer, '}')) ? 1 : 0;
}

static bool scan_mle_source_body(TSLexer *lexer, const bool *valid_symbols) {
  if (at_eof(lexer) || lexer->lookahead == ';') return false;
  int depth = 0;
  bool saw_content = false;
  while (!at_eof(lexer)) {
    int step = step_mle_source_body(lexer, &depth, &saw_content);
    if (step < 0) return emit_illegal(lexer, valid_symbols);
    if (step > 0) return (lexer->result_symbol = MLE_SOURCE_BODY), true;
  }
  if (saw_content && depth == 0) {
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
