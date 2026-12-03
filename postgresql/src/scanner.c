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
  QUOTED_IDENTIFIER,
  POSITIONAL_PARAMETER,
  CUSTOM_OPERATOR,
  PLUS,
  MINUS,
  ILLEGAL_TOKEN,
  UNREACHABLE,
  JSON_OPTIONS,
  TYPE_REFERENCE,
};

// The end of the current run of `+` and `-` characters that PostgreSQL's lexer splits into one-character operators;
// the scanner returns them one at a time.
typedef struct {
  uint32_t pure_pm_end;
} Scanner;

typedef Array(int32_t) CharArray;

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

// PostgreSQL reads its input as a C string, so a NUL character is illegal even inside a string, identifier, or comment.
static bool at_nul(TSLexer *lexer) { return lexer->lookahead == 0; }

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static bool is_space(int32_t c) { return c > 0 && c <= ' ' && strchr(" \t\n\r\f\v", c) != NULL; }

static bool is_digit(int32_t c) { return c >= '0' && c <= '9'; }

static bool is_ident_start(int32_t c) {
  return c >= 0x80 || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || c == '_';
}

static bool is_ident_cont(int32_t c) { return is_ident_start(c) || is_digit(c) || c == '$'; }

static bool is_qualifying_op_char(int32_t c) { return c > 0 && c < 0x80 && strchr("~!@#%^&|`?", c) != NULL; }

static bool is_op_char(int32_t c) { return c > 0 && c < 0x80 && strchr("+-*/<>=~!@#%^&|`?", c) != NULL; }

static uint32_t current_byte(TSLexer *lexer) {
  TSLexerPosition pos;
  lexer->get_position(lexer, &pos);
  return pos.bytes;
}

// An unterminated token becomes an illegal token that ends at the end of the input, so that the parser does not scan
// the rest of the input again from each later position. The caller marks the end of the token.
static bool emit(TSLexer *lexer, const bool *valid_symbols, enum TokenType symbol, bool ok) {
  enum TokenType chosen = ok ? symbol : ILLEGAL_TOKEN;
  if (!valid_symbols[chosen]) return false;
  lexer->result_symbol = chosen;
  return true;
}

static void skip_line_comment(TSLexer *lexer) {
  while (!at_nul(lexer) && lexer->lookahead != '\n' && lexer->lookahead != '\r') advance(lexer);
}

// Block comments nest.
static bool skip_block_comment(TSLexer *lexer) {
  unsigned depth = 1;
  while (!at_nul(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '/' && lexer->lookahead == '*') {
      advance(lexer);
      depth++;
    } else if (c == '*' && lexer->lookahead == '/') {
      advance(lexer);
      if (--depth == 0) return true;
    }
  }
  return false;
}

// PostgreSQL continues a single-quoted literal with another one after white space that holds a newline.
static bool scan_quote_continuation(TSLexer *lexer) {
  bool saw_newline = false;
  for (;;) {
    int32_t c = lexer->lookahead;
    if (c == '\n' || c == '\r') {
      saw_newline = true;
      advance(lexer);
    } else if (is_space(c)) {
      advance(lexer);
    } else if (c == '-') {
      advance(lexer);
      if (lexer->lookahead != '-') return false;
      skip_line_comment(lexer);
    } else {
      return saw_newline && c == '\'';
    }
  }
}

static bool scan_quoted(TSLexer *lexer, int32_t quote, bool backslash_escapes) {
  advance(lexer);
  bool closed = false;
  while (!closed && !at_nul(lexer)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == quote) {
      if (lexer->lookahead != quote) closed = true;
      else advance(lexer);
    } else if (backslash_escapes && c == '\\' && !at_nul(lexer)) {
      advance(lexer);
    }
  }
  lexer->mark_end(lexer);
  return closed;
}

static bool scan_string(TSLexer *lexer, bool backslash_escapes) {
  for (;;) {
    if (!scan_quoted(lexer, '\'', backslash_escapes)) return false;
    if (!scan_quote_continuation(lexer)) return true;
  }
}

// Reads what follows a `$` inside a dollar-quoted string, and tells whether it closes the string.
static bool scan_dollar_close(TSLexer *lexer, const CharArray *tag) {
  unsigned matched = 0;
  while (matched < tag->size && lexer->lookahead == tag->contents[matched]) {
    advance(lexer);
    matched++;
  }
  if (matched < tag->size || lexer->lookahead != '$') return false;
  advance(lexer);
  return true;
}

static bool scan_dollar_string(TSLexer *lexer) {
  CharArray tag = array_new();
  while (lexer->lookahead != '$' && is_ident_cont(lexer->lookahead)) {
    array_push(&tag, lexer->lookahead);
    advance(lexer);
  }
  bool ok = false;
  if (lexer->lookahead == '$') {
    advance(lexer);
    while (!ok && !at_nul(lexer)) {
      int32_t c = lexer->lookahead;
      advance(lexer);
      ok = c == '$' && scan_dollar_close(lexer, &tag);
    }
  }
  array_delete(&tag);
  lexer->mark_end(lexer);
  return ok;
}

static bool scan_dollar(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (is_digit(lexer->lookahead)) {
    while (is_digit(lexer->lookahead)) advance(lexer);
    lexer->mark_end(lexer);
    return emit(lexer, valid_symbols, POSITIONAL_PARAMETER, true);
  }
  if (lexer->lookahead != '$' && !is_ident_start(lexer->lookahead)) return false;
  return emit(lexer, valid_symbols, STRING_LITERAL, scan_dollar_string(lexer));
}

// A letter followed by a quote prefixes a literal (`E'...'`, `N'...'`, `B'...'`, `X'...'`, `U&'...'`, `U&"..."`);
// otherwise the letter starts an identifier, which the grammar's lexer reads.
static bool scan_prefixed_literal(TSLexer *lexer, const bool *valid_symbols, int32_t prefix) {
  advance(lexer);
  if (prefix == 'u' || prefix == 'U') {
    if (lexer->lookahead != '&') return false;
    advance(lexer);
    if (lexer->lookahead == '"') return emit(lexer, valid_symbols, QUOTED_IDENTIFIER, scan_quoted(lexer, '"', false));
    if (lexer->lookahead != '\'') return false;
    return emit(lexer, valid_symbols, STRING_LITERAL, scan_string(lexer, false));
  }
  if (lexer->lookahead != '\'') return false;
  if (prefix == 'b' || prefix == 'B' || prefix == 'x' || prefix == 'X') {
    return emit(lexer, valid_symbols, BIT_STRING_LITERAL, scan_string(lexer, false));
  }
  return emit(lexer, valid_symbols, STRING_LITERAL, scan_string(lexer, prefix == 'e' || prefix == 'E'));
}

static bool emit_pm_token(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t c, uint32_t pm_end) {
  enum TokenType symbol = c == '+' ? PLUS : MINUS;
  if (!valid_symbols[symbol]) return false;
  scanner->pure_pm_end = pm_end;
  lexer->result_symbol = symbol;
  return true;
}

static bool is_builtin_operator(int32_t first, int32_t second, unsigned length) {
  if (length == 1) return first == '%' || first == '^' || !is_qualifying_op_char(first);
  if (length != 2) return false;
  return (first == '<' && (second == '=' || second == '>')) || (first == '>' && second == '=') ||
         (first == '!' && second == '=') || (first == '=' && second == '>');
}

typedef struct {
  unsigned confirmed;
  int32_t second;
  uint32_t pm_run_end;
} OperatorRun;

// PostgreSQL reads the longest run of operator characters, which stops before `--` or `/*`, and drops trailing `+` and
// `-` characters from a run without any of ``~!@#%^&|`?``. The end of the operator is marked after its last confirmed
// character.
static OperatorRun read_operator_run(TSLexer *lexer, int32_t first) {
  OperatorRun run = {.confirmed = 1};
  bool has_qualifying = is_qualifying_op_char(first);
  unsigned length = 1;
  while (is_op_char(lexer->lookahead)) {
    uint32_t before = current_byte(lexer);
    int32_t c = lexer->lookahead;
    advance(lexer);
    if ((c == '-' && lexer->lookahead == '-') || (c == '/' && lexer->lookahead == '*')) {
      run.pm_run_end = before;
      break;
    }
    if (++length == 2) run.second = c;
    has_qualifying = has_qualifying || is_qualifying_op_char(c);
    if (has_qualifying || (c != '+' && c != '-')) {
      run.confirmed = length;
      lexer->mark_end(lexer);
      run.pm_run_end = 0;
    } else {
      run.pm_run_end = current_byte(lexer);
    }
  }
  return run;
}

// The one- and two-character operators of the grammar are read by the grammar's lexer.
static bool scan_operator(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, int32_t first) {
  lexer->mark_end(lexer);
  OperatorRun run = read_operator_run(lexer, first);
  if (run.confirmed == 1 && (first == '+' || first == '-')) {
    return emit_pm_token(scanner, lexer, valid_symbols, first, run.pm_run_end);
  }
  if (is_builtin_operator(first, run.second, run.confirmed) || !valid_symbols[CUSTOM_OPERATOR]) return false;
  scanner->pure_pm_end = run.pm_run_end;
  lexer->result_symbol = CUSTOM_OPERATOR;
  return true;
}

static bool scan_operator_or_comment(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols, uint32_t start) {
  int32_t first = lexer->lookahead;
  if ((first == '+' || first == '-') && start < scanner->pure_pm_end) {
    advance(lexer);
    lexer->mark_end(lexer);
    return emit_pm_token(scanner, lexer, valid_symbols, first, scanner->pure_pm_end);
  }
  scanner->pure_pm_end = 0;
  advance(lexer);
  if (first == '-' && lexer->lookahead == '-') {
    skip_line_comment(lexer);
    lexer->mark_end(lexer);
    return emit(lexer, valid_symbols, COMMENT, true);
  }
  if (first == '/' && lexer->lookahead == '*') {
    advance(lexer);
    bool closed = skip_block_comment(lexer);
    lexer->mark_end(lexer);
    return emit(lexer, valid_symbols, COMMENT, closed);
  }
  return scan_operator(scanner, lexer, valid_symbols, first);
}

// Reads an ASCII word of up to 15 letters in lower case; false when it is empty or a name continues after it.
static bool read_word(TSLexer *lexer, char *word) {
  unsigned length = 0;
  while (length < 15 && (lexer->lookahead | 0x20) >= 'a' && (lexer->lookahead | 0x20) <= 'z') {
    word[length++] = (char)(lexer->lookahead | 0x20);
    advance(lexer);
  }
  word[length] = 0;
  return length > 0 && !is_ident_cont(lexer->lookahead);
}

static bool next_word_is(TSLexer *lexer, const char *expected) {
  char word[16];
  if (!is_space(lexer->lookahead)) return false;
  while (is_space(lexer->lookahead)) advance(lexer);
  return read_word(lexer, word) && strcmp(word, expected) == 0;
}

// `JSON` and the options after it in `IS JSON OBJECT WITH UNIQUE KEYS`, read word by word so that an alias such as
// `object_ok` after a bare `IS JSON` stays whole. The token ends after the last complete option, and there is none
// without an option.
static bool scan_json_options(TSLexer *lexer) {
  char word[16];
  if (!read_word(lexer, word) || strcmp(word, "json") != 0) return false;
  bool found = false;
  int next_group = 0;
  while (next_group < 2 && is_space(lexer->lookahead)) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (!read_word(lexer, word)) break;
    if (next_group == 0 && (strcmp(word, "value") == 0 || strcmp(word, "scalar") == 0 || strcmp(word, "array") == 0 ||
                            strcmp(word, "object") == 0)) {
      next_group = 1;
    } else if (strcmp(word, "with") == 0 || strcmp(word, "without") == 0) {
      if (!next_word_is(lexer, "unique")) break;
      next_group = 2;
      lexer->mark_end(lexer);
      found = true;
      if (!next_word_is(lexer, "keys")) break;
    } else {
      break;
    }
    lexer->mark_end(lexer);
    found = true;
  }
  return found;
}

// Whether what follows a spaced `% TYPE` ends a routine's parameter or return type, which a column named type after a
// modulo or similarity operator rarely does: a parameter separator, a routine option, or AS before the routine body.
static bool ends_routine_type(TSLexer *lexer) {
  static const char *const options[] = {"default", "language", "immutable", "stable", "volatile", "strict", "security",
                                        "returns", "cost", "rows", "parallel", "called", "leakproof", "window",
                                        "set", "support", "transform", "begin"};
  char word[16];
  while (is_space(lexer->lookahead)) advance(lexer);
  int32_t c = lexer->lookahead;
  if (c == ',' || c == ')') return true;
  if (!read_word(lexer, word)) return false;
  if (strcmp(word, "as") == 0) {
    while (is_space(lexer->lookahead)) advance(lexer);
    return lexer->lookahead == '\'' || lexer->lookahead == '$';
  }
  for (unsigned i = 0; i < sizeof options / sizeof options[0]; i++) {
    if (strcmp(word, options[i]) == 0) return true;
  }
  return false;
}

// `%TYPE` or `%ROWTYPE` after a type, with optional white space after `%`, read word by word so that a modulo such as
// `x::int % type_id` keeps its operand. A `%` that starts a longer operator, such as `%>`, is read as that operator.
static bool scan_type_reference(Scanner *scanner, TSLexer *lexer, const bool *valid_symbols) {
  char word[16];
  advance(lexer);
  if (is_op_char(lexer->lookahead)) {
    scanner->pure_pm_end = 0;
    return scan_operator(scanner, lexer, valid_symbols, '%');
  }
  bool spaced = is_space(lexer->lookahead);
  while (is_space(lexer->lookahead)) advance(lexer);
  if (!read_word(lexer, word) || (strcmp(word, "type") != 0 && strcmp(word, "rowtype") != 0)) return false;
  lexer->mark_end(lexer);
  lexer->result_symbol = TYPE_REFERENCE;
  return !spaced || ends_routine_type(lexer);
}

void *tree_sitter_postgresql_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_postgresql_external_scanner_destroy(void *payload) { ts_free(payload); }

unsigned tree_sitter_postgresql_external_scanner_serialize(void *payload, char *buffer) {
  const Scanner *scanner = (const Scanner *)payload;
  if (scanner->pure_pm_end == 0) return 0;
  memcpy(buffer, &scanner->pure_pm_end, sizeof scanner->pure_pm_end);
  return (unsigned)sizeof scanner->pure_pm_end;
}

void tree_sitter_postgresql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = (Scanner *)payload;
  scanner->pure_pm_end = 0;
  if (length == sizeof scanner->pure_pm_end) memcpy(&scanner->pure_pm_end, buffer, sizeof scanner->pure_pm_end);
}

bool tree_sitter_postgresql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  Scanner *scanner = (Scanner *)payload;
  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);
  if (at_eof(lexer)) return false;
  int32_t c = lexer->lookahead;
  if (c == '%' && valid_symbols[TYPE_REFERENCE] && !valid_symbols[UNREACHABLE]) {
    return scan_type_reference(scanner, lexer, valid_symbols);
  }
  if (is_op_char(c)) return scan_operator_or_comment(scanner, lexer, valid_symbols, current_byte(lexer));
  scanner->pure_pm_end = 0;
  if ((c | 0x20) == 'j' && valid_symbols[JSON_OPTIONS] && !valid_symbols[UNREACHABLE]) {
    lexer->result_symbol = JSON_OPTIONS;
    return scan_json_options(lexer);
  }
  if (c == '\'') return emit(lexer, valid_symbols, STRING_LITERAL, scan_string(lexer, false));
  if (c == '"') return emit(lexer, valid_symbols, QUOTED_IDENTIFIER, scan_quoted(lexer, '"', false));
  if (c == '$') return scan_dollar(lexer, valid_symbols);
  if (c > 0 && c < 0x80 && strchr("eEnNbBxXuU", c) != NULL) return scan_prefixed_literal(lexer, valid_symbols, c);
  if (c == 0) {
    while (!at_eof(lexer) && lexer->lookahead == 0) advance(lexer);
    lexer->mark_end(lexer);
    return emit(lexer, valid_symbols, ILLEGAL_TOKEN, false);
  }
  return false;
}
