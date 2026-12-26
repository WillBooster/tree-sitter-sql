// code-gauge-allow ncss -- the tokens of one external scanner share its lookahead helpers
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  ILLEGAL_TOKEN, ERROR_SENTINEL, COMMENT, STRING_LITERAL, QUOTED_IDENTIFIER, NUMBER, SIZE_LITERAL, BIND_VARIABLE,
  JSON_OPTIONS, SLASH_LINE, GENERALIZED_INVOCATION_START, SQLPLUS_COMMAND,
  CONSTRUCTOR_NEW, BARE_CONSTRUCTOR_NEW,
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
  return emit_token(lexer, valid_symbols, ILLEGAL_TOKEN, false);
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
  return (*out = c), true;
}

static bool is_space(int32_t c) {
  return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v' || c == 0xFEFF;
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
  TSBlockCommentResult result = lexer->scan_block_comment(lexer, TSCommentStopLF | TSCommentStopCR);
  return emit_token(lexer, valid_symbols, comment_symbol(valid_symbols), result == TSBlockCommentClosed);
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
  if (open == '[' || open == '{' || open == '<') return open + 2;
  return open == '(' ? ')' : open;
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

static bool scan_constructor_new_rest(TSLexer *lexer);

static bool scan_prefixed_string(TSLexer *lexer, const bool *valid_symbols, int32_t first) {
  advance(lexer);
  if (first == 'n' || first == 'N') {
    if (lexer->lookahead == '\'') return scan_standard_string(lexer, valid_symbols);
    if ((lexer->lookahead | 0x20) == 'e' && valid_symbols[CONSTRUCTOR_NEW] && !valid_symbols[ERROR_SENTINEL]) {
      return scan_constructor_new_rest(lexer);
    }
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

static bool emit_clean_ident_end(TSLexer *lexer, const bool *valid_symbols, enum TokenType symbol) {
  bool clean_end = !is_identifier_char(lexer->lookahead);
  if (!clean_end) skip_identifier_chars(lexer);
  return emit_token(lexer, valid_symbols, symbol, clean_end);
}

static bool scan_exponent_digits(TSLexer *lexer) {
  if (lexer->lookahead == '+' || lexer->lookahead == '-') advance(lexer);
  if (!is_digit(lexer->lookahead)) return skip_identifier_chars(lexer), false;
  while (is_digit(lexer->lookahead)) advance(lexer);
  return true;
}

static bool is_float_suffix(int32_t c) { return c == 'f' || c == 'F' || c == 'd' || c == 'D'; }
static bool is_exponent_start(int32_t unit, int32_t next) {
  return (unit == 'e' || unit == 'E') && (next == '+' || next == '-' || is_digit(next));
}

static bool finish_size_or_exponent(TSLexer *lexer, const bool *valid_symbols, bool *out_done, bool *out_result) {
  int32_t unit = lexer->lookahead;
  advance(lexer);
  if (!is_exponent_start(unit, lexer->lookahead)) {
    *out_done = true;
    *out_result = emit_clean_ident_end(lexer, valid_symbols, SIZE_LITERAL);
    return true;
  }
  *out_done = false;
  return scan_exponent_digits(lexer);
}

static bool finish_number_tail(TSLexer *lexer, const bool *valid_symbols, bool allow_size_unit) {
  if (allow_size_unit && is_size_unit(lexer->lookahead)) {
    bool done = false, result = false;
    if (!finish_size_or_exponent(lexer, valid_symbols, &done, &result)) return emit_illegal(lexer, valid_symbols);
    if (done) return result;
  } else if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    advance(lexer);
    if (!scan_exponent_digits(lexer)) return emit_illegal(lexer, valid_symbols);
  }
  if (is_float_suffix(lexer->lookahead)) advance(lexer);
  return emit_clean_ident_end(lexer, valid_symbols, NUMBER);
}

static bool scan_number(TSLexer *lexer, const bool *valid_symbols, bool after_dot) {
  bool allow_size_unit = !after_dot && valid_symbols[SIZE_LITERAL] && !valid_symbols[ERROR_SENTINEL];
  while (is_digit(lexer->lookahead)) advance(lexer);
  if (after_dot) return finish_number_tail(lexer, valid_symbols, false);
  lexer->mark_end(lexer);
  if (lexer->lookahead != '.') return finish_number_tail(lexer, valid_symbols, allow_size_unit);
  advance(lexer);
  // Leave `..` intact for PL/SQL range bounds such as `FOR i IN 1..10 LOOP`.
  if (lexer->lookahead == '.') return (lexer->result_symbol = valid_symbols[NUMBER] ? NUMBER : error_token(valid_symbols)), true;
  while (is_digit(lexer->lookahead)) advance(lexer);
  return finish_number_tail(lexer, valid_symbols, false);
}

static bool scan_bind_variable(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  int32_t c = lexer->lookahead;
  if (c == '=') return false;
  if (is_identifier_start(c)) return skip_identifier_chars(lexer), emit_token(lexer, valid_symbols, BIND_VARIABLE, true);
  if (is_digit(c)) {
    while (is_digit(lexer->lookahead)) advance(lexer);
    return emit_clean_ident_end(lexer, valid_symbols, BIND_VARIABLE);
  }
  return c == '"' ? scan_quoted_name(lexer, valid_symbols, BIND_VARIABLE) : false;
}

static bool is_prefixed_string_start(int32_t c) { return c == 'q' || c == 'Q' || c == 'n' || c == 'N'; }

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
  return (void)payload, (void)buffer, 0;
}

void tree_sitter_oracle_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  (void)payload, (void)buffer, (void)length;
}

static bool scan_nul_or_comment(TSLexer *lexer, const bool *valid_symbols, bool *peeked_op, bool *result) {
  int32_t c = lexer->lookahead;
  if (c == 0) {
    if (lexer->eof(lexer)) return false;
    while (!at_eof(lexer) && lexer->lookahead == 0) advance(lexer);
    return (*result = emit_illegal(lexer, valid_symbols)), true;
  }
  if (c == '-') {
    advance(lexer);
    if (lexer->lookahead == '-') return (*result = scan_line_comment(lexer, valid_symbols)), true;
    return (*peeked_op = true), false;
  }
  if (c == '/') {
    advance(lexer);
    if (lexer->lookahead == '*') return (*result = scan_block_comment(lexer, valid_symbols)), true;
    return (*peeked_op = true), false;
  }
  return false;
}

// Reads an ASCII word of up to 15 letters in lower case; false when it is empty or a name continues after it.
static bool read_word(TSLexer *lexer, char *word) {
  unsigned length = 0;
  while (length < 15 && (lexer->lookahead | 0x20) >= 'a' && (lexer->lookahead | 0x20) <= 'z') {
    word[length++] = (char)(lexer->lookahead | 0x20);
    advance(lexer);
  }
  word[length] = 0;
  return length > 0 && !is_identifier_char(lexer->lookahead);
}

static bool next_word_is(TSLexer *lexer, const char *expected) {
  char word[16];
  if (!is_space(lexer->lookahead)) return false;
  while (is_space(lexer->lookahead)) advance(lexer);
  return read_word(lexer, word) && strcmp(word, expected) == 0;
}

// `JSON` and the options after it in `IS JSON FORMAT JSON STRICT DISALLOW SCALARS WITH UNIQUE KEYS`, read word by word
// so that an alias such as `strict_check` after a bare `IS JSON` stays whole. The token ends after the last complete
// option, and there is none without an option.
static bool scan_json_options(TSLexer *lexer) {
  char word[16];
  if (!read_word(lexer, word) || strcmp(word, "json") != 0) return false;
  bool found = false;
  int next_group = 0;
  while (next_group < 4 && is_space(lexer->lookahead)) {
    while (is_space(lexer->lookahead)) advance(lexer);
    if (!read_word(lexer, word)) break;
    if (next_group <= 0 && strcmp(word, "format") == 0) {
      if (!next_word_is(lexer, "json")) break;
      next_group = 1;
    } else if (next_group <= 1 && (strcmp(word, "strict") == 0 || strcmp(word, "lax") == 0)) {
      next_group = 2;
    } else if (next_group <= 2 && (strcmp(word, "allow") == 0 || strcmp(word, "disallow") == 0)) {
      if (!next_word_is(lexer, "scalars")) break;
      next_group = 3;
    } else if (next_group <= 3 && (strcmp(word, "with") == 0 || strcmp(word, "without") == 0)) {
      if (!next_word_is(lexer, "unique") || !next_word_is(lexer, "keys")) break;
      next_group = 4;
    } else {
      break;
    }
    lexer->mark_end(lexer);
    found = true;
  }
  return found;
}

// A `/` alone on its line, which SQL*Plus reads as the end of a statement, or a block comment at the start of a line.
static bool scan_slash_line(TSLexer *lexer, const bool *valid_symbols) {
  advance(lexer);
  if (lexer->lookahead == '*') return scan_block_comment(lexer, valid_symbols);
  lexer->mark_end(lexer);
  while (lexer->lookahead == ' ' || lexer->lookahead == '\t' || lexer->lookahead == '\r') advance(lexer);
  lexer->result_symbol = SLASH_LINE;
  return lexer->lookahead == '\n' || at_eof(lexer);
}

// SET TRANSACTION, SET ROLE, and SET CONSTRAINT[S] are SQL statements, which SQL*Plus sends to the database.
static bool is_sql_set_word(const char *word) {
  return strcmp(word, "transaction") == 0 || strcmp(word, "role") == 0 || strcmp(word, "constraint") == 0 ||
         strcmp(word, "constraints") == 0;
}

// Reads the rest of a SQL*Plus command up to the end of its line, continuing on the next line after a line that ends
// with `-`, and ends the token at its last character other than a space.
static void skip_sqlplus_command_rest(TSLexer *lexer) {
  bool continued = false;
  while (!at_eof(lexer) && (lexer->lookahead != '\n' || continued)) {
    int32_t c = lexer->lookahead;
    advance(lexer);
    if (c == '\n') continued = false;
    if (is_space(c)) continue;
    continued = c == '-';
    lexer->mark_end(lexer);
  }
}

// The commands of SQL*Plus, and LOAD of SQLcl, that scripts use, each with the letters that its abbreviations may omit in
// upper case.
static const char SQLPLUS_COMMANDS[] =
  "accEPT archive attrIBUTE breAK btiTLE clEAR colUMN compUTE connECT copy defINE descRIBE discONNECT edIT execUTE exit "
  "get help hoST lIST load oradebug passwORD pauSE priNT proMPT quit recover remARK repfOOTER rephEADER rUN savE set "
  "shoW shutdown spoOL staRT startup store timiNG ttiTLE undefINE varIABLE whenever xquery";

static bool is_sqlplus_command(const char *word) {
  const char *command = SQLPLUS_COMMANDS;
  while (*command) {
    const char *rest = word;
    while (*rest && *rest == (*command | 0x20)) rest++, command++;
    if (!*rest && *command < 'a') return true;
    while (*command && *command++ != ' ') continue;
  }
  return false;
}

// `@` runs a script, `!` and `$` run a command of the operating system, and `.` alone on its line ends the SQL buffer.
static bool is_sqlplus_symbol(int32_t c) { return c == '@' || c == '!' || c == '$' || c == '.'; }

// Reads the name of a command, and of the option that SET changes, unless they start a SQL statement.
static bool read_sqlplus_command_name(TSLexer *lexer) {
  char word[16];
  if (!read_word(lexer, word) || !is_sqlplus_command(word)) return false;
  lexer->mark_end(lexer);
  if (strcmp(word, "set") != 0) return true;
  while (lexer->lookahead == ' ' || lexer->lookahead == '\t') advance(lexer);
  if (!read_word(lexer, word)) return true;
  lexer->mark_end(lexer);
  return !is_sql_set_word(word);
}

static bool scan_sqlplus_command(TSLexer *lexer) {
  if (is_sqlplus_symbol(lexer->lookahead)) {
    advance(lexer);
    lexer->mark_end(lexer);
  } else if (!read_sqlplus_command_name(lexer)) {
    return false;
  }
  skip_sqlplus_command_rest(lexer);
  lexer->result_symbol = SQLPLUS_COMMAND;
  return true;
}

// Skips the rest of a comment after its first character; false when a block comment is unterminated.
static bool skip_comment_rest(TSLexer *lexer, int32_t first) {
  if (first == '-') {
    while (lexer->lookahead != '\n' && !at_eof(lexer)) advance(lexer);
    return true;
  }
  advance(lexer);
  return lexer->scan_block_comment(lexer, TSCommentStopLF | TSCommentStopCR) != TSBlockCommentUnterminated;
}

// Skips spaces and comments; false when a comment is unterminated or a lone `-` or `/` follows.
static bool skip_trivia(TSLexer *lexer) {
  for (;;) {
    while (is_space(lexer->lookahead)) advance(lexer);
    int32_t first = lexer->lookahead;
    if (first != '-' && first != '/') return true;
    advance(lexer);
    if (lexer->lookahead != (first == '-' ? '-' : '*') || !skip_comment_rest(lexer, first)) return false;
  }
}

// Oracle's reserved words (the SQL reserved words and PL/SQL's Table D-1) that may follow an operand and precede `(`
// or `;`, as in `new IN (1, 2)`, `SELECT new FROM (...)`, or `CASE WHEN a THEN new END;`, where `new` is a name. A
// reserved word never names an object type unquoted, whereas a word Oracle does not reserve may, so `new` before such a
// word and `(` or `;` is read as NEW.
static const char *const OPERAND_FOLLOWERS[] = {
  "all", "and", "any", "as", "asc", "at", "begin", "between", "by", "case", "columns", "connect", "declare", "default",
  "desc", "else", "end", "exists", "fetch", "for", "from", "group", "having", "if", "in", "intersect", "into", "is",
  "like", "minus", "not", "of", "on", "or", "order", "prior", "rows", "select", "set", "start", "then", "to", "type",
  "union", "values", "when", "where", "with",
};

static bool is_operand_follower(const char *word) {
  for (size_t i = 0; i < sizeof(OPERAND_FOLLOWERS) / sizeof(OPERAND_FOLLOWERS[0]); i++) {
    if (strcmp(word, OPERAND_FOLLOWERS[i]) == 0) return true;
  }
  return false;
}

// Skips an unquoted name as `identifier` in grammar.js defines it, and copies it in lower case to `word`, which is empty
// for a name that is too long or holds a substitution variable; false when no name follows.
static bool skip_name(TSLexer *lexer, char word[16]) {
  if (!is_identifier_start(lexer->lookahead) && lexer->lookahead != '&') return false;
  unsigned length = 0;
  while (is_identifier_char(lexer->lookahead) || lexer->lookahead == '&') {
    if (lexer->lookahead == '&') {
      advance(lexer);
      if (lexer->lookahead == '&') advance(lexer);
      if (!is_identifier_char(lexer->lookahead)) return false;
      skip_identifier_chars(lexer);
      if (lexer->lookahead == '.') advance(lexer);
      length = 16;
    } else {
      if (length < 15) word[length] = (char)(lexer->lookahead | 0x20);
      length++;
      advance(lexer);
    }
  }
  word[length < 16 ? length : 0] = 0;
  return true;
}

// Skips a part of a type name; false when it is missing or is a word of OPERAND_FOLLOWERS.
static bool skip_type_name_part(TSLexer *lexer) {
  char word[16];
  return skip_trivia(lexer) && skip_name(lexer, word) && !is_operand_follower(word) && skip_trivia(lexer);
}

// The rest of the NEW of a constructor invocation such as `NEW t(1)`, `NEW s.t (1)`, or `NEW t;`, which a type name and
// `(` or `;` follow, so that `new` stays a name elsewhere.
static bool scan_constructor_new_rest(TSLexer *lexer) {
  char word[16];
  if (!read_word(lexer, word) || strcmp(word, "ew") != 0 || !is_space(lexer->lookahead)) return false;
  lexer->mark_end(lexer);
  lexer->result_symbol = CONSTRUCTOR_NEW;
  do {
    if (!skip_type_name_part(lexer)) return false;
  } while (lexer->lookahead == '.' && (advance(lexer), true));
  if (lexer->lookahead == ';') lexer->result_symbol = BARE_CONSTRUCTOR_NEW;
  return lexer->lookahead == '(' || lexer->lookahead == ';';
}

// The `(` of `(SELF AS supertype)`, which is followed by a name and AS.
static bool scan_generalized_invocation_start(TSLexer *lexer) {
  advance(lexer);
  lexer->mark_end(lexer);
  if (!skip_trivia(lexer)) return false;
  char word[16];
  if (lexer->lookahead == '"') {
    do advance(lexer);
    while (lexer->lookahead != '"' && lexer->lookahead != '\n' && !at_eof(lexer));
    if (lexer->lookahead != '"') return false;
    advance(lexer);
  } else {
    if (!skip_name(lexer, word)) return false;
  }
  lexer->result_symbol = GENERALIZED_INVOCATION_START;
  return skip_trivia(lexer) && read_word(lexer, word) && strcmp(word, "as") == 0;
}

// Whether the lexer is at the start of a line. `get_column` reads the line again up to the lexer, which would take
// quadratic time when error recovery skips the tokens of a long line, so it is called only where a byte order mark, which
// it leaves out, may be all that precedes the lexer.
static bool at_line_start(TSLexer *lexer) {
  TSLexerPosition position;
  lexer->get_position(lexer, &position);
  return position.column == 0 || (position.bytes <= 3 && lexer->get_column(lexer) == 0);
}

// Skips spaces; true when the next character is the first other than a space on its line.
static bool skip_spaces(TSLexer *lexer) {
  bool line_start = at_line_start(lexer);
  while (is_space(lexer->lookahead)) {
    line_start = line_start || lexer->lookahead == '\n';
    lexer->advance(lexer, true);
  }
  return line_start;
}

bool tree_sitter_oracle_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  (void)payload;
  bool line_start = skip_spaces(lexer);
  lexer->mark_end(lexer);
  if (line_start && lexer->lookahead == '/' && valid_symbols[SLASH_LINE] && !valid_symbols[ERROR_SENTINEL]) {
    return scan_slash_line(lexer, valid_symbols);
  }
  if (line_start && valid_symbols[SQLPLUS_COMMAND] && !valid_symbols[ERROR_SENTINEL] &&
      (is_identifier_start(lexer->lookahead) || is_sqlplus_symbol(lexer->lookahead))) {
    return scan_sqlplus_command(lexer);
  }
  if (lexer->lookahead == '(' && valid_symbols[GENERALIZED_INVOCATION_START] && !valid_symbols[ERROR_SENTINEL]) {
    return scan_generalized_invocation_start(lexer);
  }
  bool peeked_op = false, result = false;
  if (scan_nul_or_comment(lexer, valid_symbols, &peeked_op, &result)) return result;
  if (peeked_op) return false;
  int32_t c = lexer->lookahead;
  if ((c | 0x20) == 'j' && valid_symbols[JSON_OPTIONS] && !valid_symbols[ERROR_SENTINEL]) {
    lexer->result_symbol = JSON_OPTIONS;
    return scan_json_options(lexer);
  }
  if (c == '\'') return scan_standard_string(lexer, valid_symbols);
  if (is_prefixed_string_start(c)) return scan_prefixed_string(lexer, valid_symbols, c);
  if (c == '"') return scan_quoted_name(lexer, valid_symbols, QUOTED_IDENTIFIER);
  return scan_number_or_bind(lexer, valid_symbols, c);
}
