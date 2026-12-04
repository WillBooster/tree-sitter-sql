#include "tree_sitter/alloc.h"
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType { DELIMITER_COMMAND, CUSTOM_DELIMITER };

// The mysql client keeps the first 15 bytes of a longer delimiter (`com_delimiter` in client/mysql.cc), which hold at
// most 15 characters.
#define MAX_DELIMITER_LENGTH 15

// The characters of the delimiter that the last DELIMITER command set, at which the mysql client ends statements. It is empty while the
// delimiter is `;`, which the grammar lexes itself.
typedef struct {
  uint8_t length;
  int32_t text[MAX_DELIMITER_LENGTH];
} Scanner;

static bool is_space(int32_t c) { return c == ' ' || c == '\t' || c == '\n' || c == '\r' || c == '\f' || c == '\v'; }

static void advance(TSLexer *lexer) { lexer->advance(lexer, false); }

static bool at_eof(TSLexer *lexer) { return lexer->lookahead == 0 && lexer->eof(lexer); }

void *tree_sitter_mysql_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_mysql_external_scanner_destroy(void *payload) { ts_free(payload); }

unsigned tree_sitter_mysql_external_scanner_serialize(void *payload, char *buffer) {
  const Scanner *scanner = (const Scanner *)payload;
  unsigned size = scanner->length * sizeof scanner->text[0];
  if (size > 0) memcpy(buffer, scanner->text, size);
  return size;
}

void tree_sitter_mysql_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *scanner = (Scanner *)payload;
  unsigned count = length / sizeof scanner->text[0];
  scanner->length = count <= MAX_DELIMITER_LENGTH ? (uint8_t)count : 0;
  if (scanner->length > 0) memcpy(scanner->text, buffer, scanner->length * sizeof scanner->text[0]);
}

// The first character of the delimiter after its leading spaces, or 0 when it has none.
static int32_t first_non_space(const Scanner *scanner) {
  for (unsigned i = 0; i < scanner->length; i++) {
    if (!is_space(scanner->text[i])) return scanner->text[i];
  }
  return 0;
}

// Matches the delimiter whose leading spaces, if any, are the last ones skipped before the token, kept in `spaces`
// (oldest first, `space_count` of them, at most MAX_DELIMITER_LENGTH).
static bool scan_custom_delimiter(Scanner *scanner, TSLexer *lexer, const int32_t *spaces, unsigned space_count) {
  unsigned leading = 0;
  while (leading < scanner->length && is_space(scanner->text[leading])) leading++;
  if (leading == scanner->length || leading > space_count) return false;
  if (memcmp(spaces + space_count - leading, scanner->text, leading * sizeof spaces[0]) != 0) return false;
  for (unsigned i = leading; i < scanner->length; i++) {
    if (lexer->lookahead != scanner->text[i] || at_eof(lexer)) return false;
    advance(lexer);
  }
  lexer->result_symbol = CUSTOM_DELIMITER;
  return true;
}

static unsigned utf8_length(int32_t c) { return c < 0x80 ? 1 : c < 0x800 ? 2 : c < 0x10000 ? 3 : 4; }

// Whether the lookahead still belongs to a delimiter argument opened by `quote` (0 when unquoted). A NUL ends it, so
// that it never matches the end of the input, where the lookahead is 0 too.
static bool in_delimiter(TSLexer *lexer, int32_t quote) {
  int32_t c = lexer->lookahead;
  return c != 0 && (quote ? c != quote && c != '\n' : !is_space(c));
}

// Reads the delimiter that a DELIMITER command sets, which the client also takes quoted, as in `DELIMITER '//'`,
// keeping what is between the quotes; returns how many of its characters fit in the client's 15 bytes of UTF-8, or 0
// when there is none.
static unsigned read_delimiter(TSLexer *lexer, int32_t *text) {
  int32_t quote = lexer->lookahead == '\'' || lexer->lookahead == '"' || lexer->lookahead == '`' ? lexer->lookahead : 0;
  if (quote) advance(lexer);
  unsigned length = 0, bytes = 0;
  for (; in_delimiter(lexer, quote); advance(lexer)) {
    unsigned before = bytes;
    bytes += utf8_length(lexer->lookahead);
    // The client compares bytes, testing a match only at the first byte of a character, so a delimiter matches by code
    // point when it starts with an ASCII character and holds no undecodable byte (-1 as the lookahead, whatever its
    // value). Any other delimiter, and one whose last character the 15 bytes cut, never matches.
    bool matchable = lexer->lookahead > 0 && (length > 0 || lexer->lookahead < 0x80) && bytes <= MAX_DELIMITER_LENGTH;
    if (before < MAX_DELIMITER_LENGTH) text[length++] = matchable ? lexer->lookahead : INT32_MAX;
  }
  if (!quote) return length;
  if (lexer->lookahead != quote) return 0;
  advance(lexer);
  return length;
}

// `DELIMITER` and the word after it, which becomes the delimiter.
static bool scan_delimiter_command(Scanner *scanner, TSLexer *lexer, bool whole_line) {
  for (const char *letter = "delimiter"; *letter; letter++) {
    if ((lexer->lookahead | 0x20) != *letter) return false;
    advance(lexer);
  }
  if (lexer->lookahead != ' ' && lexer->lookahead != '\t') return false;
  while (lexer->lookahead == ' ' || lexer->lookahead == '\t') advance(lexer);
  int32_t text[MAX_DELIMITER_LENGTH];
  unsigned length = read_delimiter(lexer, text);
  if (length == 0) return false;
  while (whole_line && lexer->lookahead != '\n' && !at_eof(lexer)) advance(lexer);
  bool semicolon = length == 1 && text[0] == ';';
  scanner->length = semicolon ? 0 : (uint8_t)length;
  memcpy(scanner->text, text, scanner->length * sizeof text[0]);
  lexer->result_symbol = DELIMITER_COMMAND;
  return true;
}

bool tree_sitter_mysql_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  Scanner *scanner = (Scanner *)payload;
  bool delimiter = valid_symbols[CUSTOM_DELIMITER] && scanner->length > 0;
  if (!delimiter && !valid_symbols[DELIMITER_COMMAND]) return false;
  bool line_start = false;
  unsigned skipped = 0;
  int32_t spaces[MAX_DELIMITER_LENGTH];
  unsigned space_count = 0;
  while (is_space(lexer->lookahead)) {
    line_start = line_start || lexer->lookahead == '\n';
    skipped++;
    if (space_count == MAX_DELIMITER_LENGTH) memmove(spaces, spaces + 1, --space_count * sizeof spaces[0]);
    spaces[space_count++] = lexer->lookahead;
    lexer->advance(lexer, true);
  }
  if (delimiter && !is_space(lexer->lookahead) && lexer->lookahead == first_non_space(scanner)) {
    return scan_custom_delimiter(scanner, lexer, spaces, space_count);
  }
  if (!valid_symbols[DELIMITER_COMMAND] || (lexer->lookahead | 0x20) != 'd') return false;
  // The client reads a DELIMITER command that starts a line to the end of the line, and one after a statement on the
  // same line to the delimiter's end.
  return scan_delimiter_command(scanner, lexer, line_start || lexer->get_column(lexer) == skipped);
}
