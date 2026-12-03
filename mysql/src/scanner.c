// Reads the `DELIMITER` command of the mysql client, which scripts and dumps use around stored programs, and the
// statement delimiter it sets.
#include "tree_sitter/alloc.h"
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  DELIMITER_COMMAND,
  CUSTOM_DELIMITER,
  END_OF_INPUT,
};

// The client reads a delimiter up to white space; longer ones do not occur in practice.
#define MAX_DELIMITER_LENGTH 16

typedef struct {
  uint8_t length;
  int32_t chars[MAX_DELIMITER_LENGTH];
} Scanner;

static bool is_space(int32_t c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v'; }

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

static void skip_spaces(TSLexer *lexer) {
  while (is_space(lexer->lookahead)) lexer->advance(lexer, true);
}

static bool scan_custom_delimiter(const Scanner *scanner, TSLexer *lexer) {
  for (uint8_t i = 0; i < scanner->length; i++) {
    if (at_eof(lexer) || lexer->lookahead != scanner->chars[i]) return false;
    lexer->advance(lexer, false);
  }
  lexer->result_symbol = CUSTOM_DELIMITER;
  return true;
}

static bool skip_word_ignoring_case(TSLexer *lexer, const char *word) {
  for (; *word; word++) {
    int32_t c = lexer->lookahead;
    if (c >= 'A' && c <= 'Z') c += 'a' - 'A';
    if (c != *word) return false;
    lexer->advance(lexer, false);
  }
  return true;
}

static bool is_blank(int32_t c) { return c == ' ' || c == '\t'; }

static bool is_quote(int32_t c) { return c == '\'' || c == '"' || c == '`'; }

static bool ends_delimiter(TSLexer *lexer, int32_t quote) {
  int32_t c = lexer->lookahead;
  return at_eof(lexer) || c == '\n' || (quote ? c == quote : is_space(c));
}

// Reads a delimiter into `next`. Like the `mysql` client, a delimiter in quotes may hold spaces and does not include the
// quotes.
static bool read_delimiter(TSLexer *lexer, Scanner *next) {
  int32_t quote = is_quote(lexer->lookahead) ? lexer->lookahead : 0;
  if (quote) lexer->advance(lexer, false);
  while (!ends_delimiter(lexer, quote)) {
    if (next->length == MAX_DELIMITER_LENGTH) return false;
    next->chars[next->length++] = lexer->lookahead;
    lexer->advance(lexer, false);
  }
  if (!quote) return true;
  if (lexer->lookahead != quote) return false;
  lexer->advance(lexer, false);
  return true;
}

// `DELIMITER` (in any case), spaces, and the new delimiter, which `;` resets.
static bool scan_delimiter_command(Scanner *scanner, TSLexer *lexer) {
  if (!skip_word_ignoring_case(lexer, "delimiter") || !is_blank(lexer->lookahead)) return false;
  while (is_blank(lexer->lookahead)) lexer->advance(lexer, false);
  Scanner next = {0};
  if (!read_delimiter(lexer, &next) || next.length == 0) return false;
  if (next.length == 1 && next.chars[0] == ';') next.length = 0;
  *scanner = next;
  lexer->result_symbol = DELIMITER_COMMAND;
  return true;
}

void *tree_sitter_mysql_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_mysql_external_scanner_destroy(void *payload) { ts_free(payload); }

unsigned tree_sitter_mysql_external_scanner_serialize(void *payload, char *buffer) {
  const Scanner *scanner = payload;
  unsigned size = 1 + scanner->length * sizeof(int32_t);
  buffer[0] = (char)scanner->length;
  memcpy(buffer + 1, scanner->chars, scanner->length * sizeof(int32_t));
  return size;
}

void tree_sitter_mysql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = payload;
  scanner->length = 0;
  if (length == 0) return;
  scanner->length = (uint8_t)buffer[0];
  memcpy(scanner->chars, buffer + 1, scanner->length * sizeof(int32_t));
}

bool tree_sitter_mysql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  Scanner *scanner = payload;
  // Only error recovery asks for a statement start and a statement end at once, and a token without text there could
  // repeat forever.
  bool in_error_recovery = valid_symbols[DELIMITER_COMMAND] && valid_symbols[END_OF_INPUT];
  skip_spaces(lexer);
  if (valid_symbols[END_OF_INPUT] && !in_error_recovery && at_eof(lexer)) {
    lexer->result_symbol = END_OF_INPUT;
    return true;
  }
  if (valid_symbols[CUSTOM_DELIMITER] && scanner->length > 0 && lexer->lookahead == scanner->chars[0]) {
    return scan_custom_delimiter(scanner, lexer);
  }
  if (valid_symbols[DELIMITER_COMMAND] && (lexer->lookahead == 'd' || lexer->lookahead == 'D')) {
    return scan_delimiter_command(scanner, lexer);
  }
  return false;
}
