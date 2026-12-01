// code-gauge-allow-file fileNcss -- tree-sitter compiles one scanner.c covering Oracle lexing, sequence masks, FK tries, MATCH_RECOGNIZE, and PL/SQL scopes
#include "tree_sitter/alloc.h"
#include "tree_sitter/parser.h"

#include <stdbool.h>
#include <stdint.h>
#include <string.h>

enum TokenType {
  ILLEGAL_TOKEN, UNREACHABLE, ERROR_SENTINEL, COMMENT, STRING_LITERAL, QUOTED_IDENTIFIER,
  NUMERIC_LITERAL, WHOLE_NUMBER_LITERAL, SIZE_LITERAL, BIND_VARIABLE,
  REL_TABLE_OPEN, CAPTURE_NAME, COMMIT_TYPELESS_COL, COMMIT_FK_COL, REL_TABLE_CLOSE_RESOLVED, REL_TABLE_CLOSE_UNRESOLVED,
  MR_OPEN, MR_ENTER_MEAS, MR_ENTER_DEF, MR_ENTER_INNER, MR_CHECK_FINAL_ENTER_INNER,
  MR_ENTER_PREV, MR_ENTER_PREV_INNER, MR_CHECK_PREV_FINAL_ENTER_INNER, MR_EXIT,
  MR_ENTER_OFFSET, MR_NON_OFFSET, MR_OFFSET_BAD_IDENT, MR_ALLOW_RECOGNITION,
  FILTER_ENTER, FILTER_EXIT, RET_ENTER, RET_EXIT, ALLOW_RET_OLD_NEW, ALLOW_SUBQUERY, ALLOW_OVER,
  SEQ_OPT_OPEN, SEQ_CHK_START, SEQ_CHK_INCREMENT, SEQ_CHK_MAXVALUE, SEQ_CHK_MINVALUE, SEQ_CHK_CYCLE,
  SEQ_CHK_CACHE, SEQ_CHK_ORDER, SEQ_CHK_KEEP, SEQ_CHK_SCALE, SEQ_CHK_SHARD, SEQ_CHK_SESSION, SEQ_CHK_RESTART,
  PLSQL_CAP_UNIT_NAME, PLSQL_CAP_PKG_NAME, PLSQL_MARK_TRIGGER, PLSQL_MARK_BARE_RETURN,
  PLSQL_PUSH_PROC_UNIT, PLSQL_PUSH_FUNC_UNIT, PLSQL_PUSH_TIMING_UNIT, PLSQL_ON_LABEL, PLSQL_AFTER_LABEL,
  PLSQL_ENTER_BLOCK_DECL, PLSQL_ENTER_BEGIN, PLSQL_ENTER_IF_THEN, PLSQL_ENTER_CASE,
  PLSQL_ENTER_BRANCH_SIBLING, PLSQL_ENTER_LOOP, PLSQL_ENTER_HANDLER,
  PLSQL_CHECK_IN_LOOP, PLSQL_CHECK_LOOP_LABEL, PLSQL_CHECK_RETURN_BARE, PLSQL_CHECK_RETURN_EXPR,
  PLSQL_RECORD_GOTO, PLSQL_CHECK_END_NAME, PLSQL_CLEAR_TRIGGER, PLSQL_POP_SEMI,
};

enum MrMode { MR_NONE = 0, MR_MEAS = 1, MR_DEF = 2, MR_INNER = 3, MR_PREV_MEAS = 4, MR_PREV_DEF = 5, MR_OFFSET = 6 };
enum RoutineKind { ROUTINE_BARE_ONLY = 0, ROUTINE_EXPR_REQUIRED = 1 };

typedef struct { uint32_t lo, eq, hi, val; uint8_t ch; } TrieNode;
typedef struct { uint32_t trie_root, key_off, key_len; } TableState;
typedef struct { uint32_t a, b, next; } PairNode;

typedef struct {
  uint32_t parent_frame, opener_trie, pending_trie, pending_label_head, loop_trie, unit_label_trie, unit_label_count;
  uint32_t label_def_head, goto_head, region_list_head, region_count, current_region, block_enc_region;
  uint8_t routine_kind, in_loop, is_unit_boundary, is_top_pending, pending_is_trigger, pending_bare_return;
  uint8_t frame_ready_for_begin;
} PlsqlState;

typedef struct { uint32_t root, unresolved, plsql_state, filter_depth; uint16_t seq_opt_mask; uint8_t mr_depth, ret_depth; } ScanHeader;

typedef struct {
  TrieNode *nodes; uint32_t node_len, node_cap;
  TableState *states; uint32_t state_len, state_cap;
  uint8_t *keys; uint32_t key_len, key_cap;
  PlsqlState *plsql_states; uint32_t plsql_state_len, plsql_state_cap;
  PairNode *pairs; uint32_t pair_len, pair_cap;
  ScanHeader hdr; uint8_t mr_modes[255]; bool lex_advanced;
} Scanner;

#define GROW_ARENA(arr, len, cap, T, init_cap)           \
  do {                                                   \
    if ((len) == 0) {                                    \
      (cap) = (init_cap);                                \
      (arr) = (T *)ts_calloc((cap), sizeof(T));          \
      (len) = 1;                                         \
    } else if ((len) >= (cap)) {                         \
      (cap) *= 2;                                        \
      (arr) = (T *)ts_realloc((arr), (cap) * sizeof(T)); \
    }                                                    \
  } while (0)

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

static bool emit_zero_width(TSLexer *lexer, enum TokenType symbol) {
  lexer->result_symbol = symbol;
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

static void append_key_byte(Scanner *s, uint8_t b) {
  if (s->key_len >= s->key_cap) {
    uint32_t next_cap = s->key_cap ? s->key_cap * 2 : 256;
    s->keys = (uint8_t *)ts_realloc(s->keys, next_cap * sizeof(uint8_t));
    s->key_cap = next_cap;
  }
  s->keys[s->key_len++] = b;
}

static void append_key_utf8(Scanner *s, int32_t cp) {
  if (cp < 0x80) {
    append_key_byte(s, (uint8_t)cp);
  } else if (cp < 0x800) {
    append_key_byte(s, (uint8_t)(0xC0 | (cp >> 6)));
    append_key_byte(s, (uint8_t)(0x80 | (cp & 0x3F)));
  } else if (cp < 0x10000) {
    append_key_byte(s, (uint8_t)(0xE0 | (cp >> 12)));
    append_key_byte(s, (uint8_t)(0x80 | ((cp >> 6) & 0x3F)));
    append_key_byte(s, (uint8_t)(0x80 | (cp & 0x3F)));
  } else {
    append_key_byte(s, (uint8_t)(0xF0 | (cp >> 18)));
    append_key_byte(s, (uint8_t)(0x80 | ((cp >> 12) & 0x3F)));
    append_key_byte(s, (uint8_t)(0x80 | ((cp >> 6) & 0x3F)));
    append_key_byte(s, (uint8_t)(0x80 | (cp & 0x3F)));
  }
}

static uint32_t push_trie_node(Scanner *s, TrieNode node) {
  GROW_ARENA(s->nodes, s->node_len, s->node_cap, TrieNode, 64);
  uint32_t idx = s->node_len++;
  s->nodes[idx] = node;
  return idx;
}

static uint32_t push_table_state(Scanner *s, uint32_t trie_root, uint32_t key_off, uint32_t key_len) {
  GROW_ARENA(s->states, s->state_len, s->state_cap, TableState, 32);
  uint32_t idx = s->state_len++;
  s->states[idx] = (TableState){trie_root, key_off, key_len};
  return idx;
}

static uint32_t trie_get(const Scanner *s, uint32_t root, const uint8_t *key, uint32_t len) {
  uint32_t cur = root;
  uint32_t i = 0;
  while (cur != 0 && i < len) {
    const TrieNode *n = &s->nodes[cur];
    uint8_t b = key[i];
    if (b < n->ch) {
      cur = n->lo;
    } else if (b > n->ch) {
      cur = n->hi;
    } else {
      i++;
      if (i == len) return n->val;
      cur = n->eq;
    }
  }
  return 0;
}

static void link_trie_child(Scanner *s, uint32_t parent, uint8_t dir, uint32_t child, uint32_t *new_root) {
  if (dir == 0) {
    *new_root = child;
  } else if (dir == 1) {
    s->nodes[parent].lo = child;
  } else if (dir == 2) {
    s->nodes[parent].eq = child;
  } else {
    s->nodes[parent].hi = child;
  }
}

static uint32_t trie_set(Scanner *s, uint32_t root, const uint8_t *key, uint32_t len, uint32_t val) {
  uint32_t new_root = 0;
  uint32_t parent = 0;
  uint32_t cur = root;
  uint8_t dir = 0;
  uint32_t i = 0;
  while (i < len) {
    uint8_t b = key[i];
    TrieNode copy = cur != 0 ? s->nodes[cur] : (TrieNode){0, 0, 0, 0, b};
    uint32_t idx = push_trie_node(s, copy);
    link_trie_child(s, parent, dir, idx, &new_root);
    parent = idx;
    if (b < copy.ch) {
      cur = copy.lo;
      dir = 1;
    } else if (b > copy.ch) {
      cur = copy.hi;
      dir = 3;
    } else {
      i++;
      if (i == len) {
        s->nodes[idx].val = val;
        break;
      }
      cur = copy.eq;
      dir = 2;
    }
  }
  return new_root;
}

typedef struct { uint32_t start, end; int32_t delta; uint8_t stride; } UpperRange;

// Unicode 15.0 Simple_Uppercase_Mapping ranges matching Oracle Database 23ai AL32UTF8 unquoted identifier folding.
static const UpperRange ORACLE_UPPER_RANGES[199] = {
    {0x00B5,0x00B5,743,1},{0x00E0,0x00F6,-32,1},{0x00F8,0x00FE,-32,1},{0x00FF,0x00FF,121,1},{0x0101,0x012F,-1,2},{0x0131,0x0131,-232,1},{0x0133,0x0137,-1,2},{0x013A,0x0148,-1,2},
    {0x014B,0x0177,-1,2},{0x017A,0x017E,-1,2},{0x017F,0x017F,-300,1},{0x0180,0x0180,195,1},{0x0183,0x0185,-1,2},{0x0188,0x0188,-1,1},{0x018C,0x018C,-1,1},{0x0192,0x0192,-1,1},
    {0x0195,0x0195,97,1},{0x0199,0x0199,-1,1},{0x019A,0x019A,163,1},{0x019E,0x019E,130,1},{0x01A1,0x01A5,-1,2},{0x01A8,0x01A8,-1,1},{0x01AD,0x01AD,-1,1},{0x01B0,0x01B0,-1,1},
    {0x01B4,0x01B6,-1,2},{0x01B9,0x01B9,-1,1},{0x01BD,0x01BD,-1,1},{0x01BF,0x01BF,56,1},{0x01C5,0x01C5,-1,1},{0x01C6,0x01C6,-2,1},{0x01C8,0x01C8,-1,1},{0x01C9,0x01C9,-2,1},
    {0x01CB,0x01CB,-1,1},{0x01CC,0x01CC,-2,1},{0x01CE,0x01DC,-1,2},{0x01DD,0x01DD,-79,1},{0x01DF,0x01EF,-1,2},{0x01F2,0x01F2,-1,1},{0x01F3,0x01F3,-2,1},{0x01F5,0x01F5,-1,1},
    {0x01F9,0x021F,-1,2},{0x0223,0x0233,-1,2},{0x023C,0x023C,-1,1},{0x023F,0x0240,10815,1},{0x0242,0x0242,-1,1},{0x0247,0x024F,-1,2},{0x0250,0x0250,10783,1},{0x0251,0x0251,10780,1},
    {0x0252,0x0252,10782,1},{0x0253,0x0253,-210,1},{0x0254,0x0254,-206,1},{0x0256,0x0257,-205,1},{0x0259,0x0259,-202,1},{0x025B,0x025B,-203,1},{0x025C,0x025C,42319,1},{0x0260,0x0260,-205,1},
    {0x0261,0x0261,42315,1},{0x0263,0x0263,-207,1},{0x0265,0x0265,42280,1},{0x0266,0x0266,42308,1},{0x0268,0x0268,-209,1},{0x0269,0x0269,-211,1},{0x026A,0x026A,42308,1},{0x026B,0x026B,10743,1},
    {0x026C,0x026C,42305,1},{0x026F,0x026F,-211,1},{0x0271,0x0271,10749,1},{0x0272,0x0272,-213,1},{0x0275,0x0275,-214,1},{0x027D,0x027D,10727,1},{0x0280,0x0280,-218,1},{0x0282,0x0282,42307,1},
    {0x0283,0x0283,-218,1},{0x0287,0x0287,42282,1},{0x0288,0x0288,-218,1},{0x0289,0x0289,-69,1},{0x028A,0x028B,-217,1},{0x028C,0x028C,-71,1},{0x0292,0x0292,-219,1},{0x029D,0x029D,42261,1},
    {0x029E,0x029E,42258,1},{0x0345,0x0345,84,1},{0x0371,0x0373,-1,2},{0x0377,0x0377,-1,1},{0x037B,0x037D,130,1},{0x03AC,0x03AC,-38,1},{0x03AD,0x03AF,-37,1},{0x03B1,0x03C1,-32,1},
    {0x03C2,0x03C2,-31,1},{0x03C3,0x03CB,-32,1},{0x03CC,0x03CC,-64,1},{0x03CD,0x03CE,-63,1},{0x03D0,0x03D0,-62,1},{0x03D1,0x03D1,-57,1},{0x03D5,0x03D5,-47,1},{0x03D6,0x03D6,-54,1},
    {0x03D7,0x03D7,-8,1},{0x03D9,0x03EF,-1,2},{0x03F0,0x03F0,-86,1},{0x03F1,0x03F1,-80,1},{0x03F2,0x03F2,7,1},{0x03F3,0x03F3,-116,1},{0x03F5,0x03F5,-96,1},{0x03F8,0x03F8,-1,1},
    {0x03FB,0x03FB,-1,1},{0x0430,0x044F,-32,1},{0x0450,0x045F,-80,1},{0x0461,0x0481,-1,2},{0x048B,0x04BF,-1,2},{0x04C2,0x04CE,-1,2},{0x04CF,0x04CF,-15,1},{0x04D1,0x052F,-1,2},
    {0x0561,0x0586,-48,1},{0x10D0,0x10FA,3008,1},{0x10FD,0x10FF,3008,1},{0x13F8,0x13FD,-8,1},{0x1C80,0x1C80,-6254,1},{0x1C81,0x1C81,-6253,1},{0x1C82,0x1C82,-6244,1},{0x1C83,0x1C84,-6242,1},
    {0x1C85,0x1C85,-6243,1},{0x1C86,0x1C86,-6236,1},{0x1C87,0x1C87,-6181,1},{0x1C88,0x1C88,35266,1},{0x1D79,0x1D79,35332,1},{0x1D7D,0x1D7D,3814,1},{0x1D8E,0x1D8E,35384,1},{0x1E01,0x1E95,-1,2},
    {0x1E9B, 0x1E9B, -59, 1},   {0x1EA1, 0x1EFF, -1, 2},    {0x1F00, 0x1F07, 8, 1},     {0x1F10, 0x1F15, 8, 1},
    {0x1F20, 0x1F27, 8, 1},     {0x1F30, 0x1F37, 8, 1},     {0x1F40, 0x1F45, 8, 1},     {0x1F51, 0x1F57, 8, 2},
    {0x1F60, 0x1F67, 8, 1},     {0x1F70, 0x1F71, 74, 1},    {0x1F72, 0x1F75, 86, 1},    {0x1F76, 0x1F77, 100, 1},
    {0x1F78, 0x1F79, 128, 1},   {0x1F7A, 0x1F7B, 112, 1},   {0x1F7C, 0x1F7D, 126, 1},   {0x1F80, 0x1F87, 8, 1},
    {0x1F90, 0x1F97, 8, 1},     {0x1FA0, 0x1FA7, 8, 1},     {0x1FB0, 0x1FB1, 8, 1},     {0x1FB3, 0x1FB3, 9, 1},
    {0x1FBE, 0x1FBE, -7205, 1}, {0x1FC3, 0x1FC3, 9, 1},     {0x1FD0, 0x1FD1, 8, 1},     {0x1FE0, 0x1FE1, 8, 1},
    {0x1FE5, 0x1FE5, 7, 1},     {0x1FF3, 0x1FF3, 9, 1},     {0x214E, 0x214E, -28, 1},   {0x2170, 0x217F, -16, 1},
    {0x2184, 0x2184, -1, 1},    {0x24D0, 0x24E9, -26, 1},   {0x2C30, 0x2C5F, -48, 1},   {0x2C61, 0x2C61, -1, 1},
    {0x2C65, 0x2C65, -10795, 1},{0x2C66, 0x2C66, -10792, 1},{0x2C68, 0x2C6C, -1, 2},    {0x2C73, 0x2C73, -1, 1},
    {0x2C76, 0x2C76, -1, 1},    {0x2C81, 0x2CE3, -1, 2},    {0x2CEC, 0x2CEE, -1, 2},    {0x2CF3, 0x2CF3, -1, 1},
    {0x2D00, 0x2D25, -7264, 1}, {0x2D27, 0x2D27, -7264, 1}, {0x2D2D, 0x2D2D, -7264, 1}, {0xA641, 0xA66D, -1, 2},
    {0xA681, 0xA69B, -1, 2},    {0xA723, 0xA72F, -1, 2},    {0xA733, 0xA76F, -1, 2},    {0xA77A, 0xA77C, -1, 2},
    {0xA77F, 0xA787, -1, 2},    {0xA78C, 0xA78C, -1, 1},    {0xA791, 0xA793, -1, 2},    {0xA794, 0xA794, 48, 1},
    {0xA797, 0xA7A9, -1, 2},    {0xA7B5, 0xA7C3, -1, 2},    {0xA7C8, 0xA7CA, -1, 2},    {0xA7D1, 0xA7D1, -1, 1},
    {0xA7D7, 0xA7D9, -1, 2},    {0xA7F6, 0xA7F6, -1, 1},    {0xAB53, 0xAB53, -928, 1},  {0xAB70, 0xABBF, -38864, 1},
    {0xFF41, 0xFF5A, -32, 1},   {0x10428, 0x1044F, -40, 1}, {0x104D8, 0x104FB, -40, 1}, {0x10597, 0x105A1, -39, 1},
    {0x105A3, 0x105B1, -39, 1}, {0x105B3, 0x105B9, -39, 1}, {0x105BB, 0x105BC, -39, 1}, {0x10CC0, 0x10CF2, -64, 1},
    {0x118C0, 0x118DF, -32, 1}, {0x16E60, 0x16E7F, -32, 1}, {0x1E922, 0x1E943, -34, 1},
};

static int32_t oracle_simple_upper(int32_t cp) {
  if (cp >= 'a' && cp <= 'z') return cp - 'a' + 'A';
  if (cp < 0x80) return cp;
  unsigned lo = 0;
  unsigned hi = sizeof ORACLE_UPPER_RANGES / sizeof *ORACLE_UPPER_RANGES;
  while (lo < hi) {
    unsigned mid = lo + (hi - lo) / 2;
    const UpperRange *r = &ORACLE_UPPER_RANGES[mid];
    if ((uint32_t)cp < r->start) {
      hi = mid;
    } else if ((uint32_t)cp > r->end) {
      lo = mid + 1;
    } else {
      return (r->stride == 1 || (((uint32_t)cp - r->start) & 1u) == 0) ? cp + r->delta : cp;
    }
  }
  return cp;
}

static bool scan_norm_key(Scanner *s, TSLexer *lexer, uint32_t *out_off, bool *out_quoted) {
  uint32_t off = s->key_len;
  *out_off = off;
  *out_quoted = false;
  if (lexer->lookahead == '"') {
    *out_quoted = true;
    s->lex_advanced = true;
    advance(lexer);
    while (!at_eof(lexer) && lexer->lookahead != '"' && lexer->lookahead != 0) {
      append_key_utf8(s, lexer->lookahead);
      advance(lexer);
    }
    if (lexer->lookahead != '"' || s->key_len == off) {
      s->key_len = off;
      return false;
    }
    return true;
  }
  if (!is_identifier_start(lexer->lookahead)) return false;
  s->lex_advanced = true;
  while (is_identifier_char(lexer->lookahead)) {
    append_key_utf8(s, oracle_simple_upper(lexer->lookahead));
    advance(lexer);
  }
  if (lexer->lookahead == '\'') {
    s->key_len = off;
    return false;
  }
  return s->key_len > off;
}

static bool kw_eq(const uint8_t *k, uint32_t len, bool quoted, const char *w) {
  size_t n = strlen(w);
  return !quoted && len == n && memcmp(k, w, n) == 0;
}

static void capture_pending_name(Scanner *s, TSLexer *lexer) {
  uint32_t key_off = 0;
  bool quoted = false;
  bool ok = scan_norm_key(s, lexer, &key_off, &quoted);
  uint32_t key_len = ok ? s->key_len - key_off : 0;
  uint32_t cur_trie = s->hdr.root != 0 ? s->states[s->hdr.root].trie_root : 0;
  s->hdr.root = push_table_state(s, cur_trie, key_off, key_len);
}

static void commit_col_role(Scanner *s, bool is_fk) {
  if (s->hdr.root == 0) return;
  TableState st = s->states[s->hdr.root];
  if (st.key_len == 0) return;
  uint32_t prev = trie_get(s, st.trie_root, s->keys + st.key_off, st.key_len);
  if (is_fk ? (prev == 2) : (prev != 0)) {
    s->hdr.root = push_table_state(s, st.trie_root, 0, 0);
    return;
  }
  uint32_t next_trie = trie_set(s, st.trie_root, s->keys + st.key_off, st.key_len, is_fk ? 2u : 1u);
  s->hdr.root = push_table_state(s, next_trie, 0, 0);
  if (!is_fk) {
    s->hdr.unresolved++;
  } else if (prev == 1 && s->hdr.unresolved > 0) {
    s->hdr.unresolved--;
  }
}

static uint32_t push_plsql_state(Scanner *s, PlsqlState st) {
  GROW_ARENA(s->plsql_states, s->plsql_state_len, s->plsql_state_cap, PlsqlState, 32);
  uint32_t idx = s->plsql_state_len++;
  s->plsql_states[idx] = st;
  return idx;
}

static uint32_t push_pair(Scanner *s, uint32_t a, uint32_t b, uint32_t next) {
  GROW_ARENA(s->pairs, s->pair_len, s->pair_cap, PairNode, 32);
  uint32_t idx = s->pair_len++;
  s->pairs[idx] = (PairNode){a, b, next};
  return idx;
}

static PlsqlState current_plsql(const Scanner *s) {
  return s->hdr.plsql_state != 0 ? s->plsql_states[s->hdr.plsql_state] : (PlsqlState){0};
}

static uint32_t intern_unit_label(Scanner *s, PlsqlState *st, uint32_t off, uint32_t len) {
  uint32_t lid = trie_get(s, st->unit_label_trie, s->keys + off, len);
  if (lid == 0) {
    lid = ++st->unit_label_count;
    st->unit_label_trie = trie_set(s, st->unit_label_trie, s->keys + off, len, lid);
  }
  return lid;
}

static void reset_plsql_pending(PlsqlState *st) {
  st->pending_trie = st->pending_label_head = st->pending_bare_return = st->pending_is_trigger = 0;
}

static uint32_t clean_parent_idx(Scanner *s, PlsqlState cur) {
  if (cur.is_top_pending) return cur.parent_frame;
  if (!cur.pending_trie && !cur.pending_label_head && !cur.pending_bare_return && !cur.pending_is_trigger) {
    return s->hdr.plsql_state;
  }
  reset_plsql_pending(&cur);
  return push_plsql_state(s, cur);
}

static void add_region_to_state(Scanner *s, PlsqlState *st, uint32_t parent_region) {
  uint32_t r = ++st->region_count;
  st->region_list_head = push_pair(s, r, parent_region, st->region_list_head);
  st->current_region = r;
}

static void push_unit_frame(Scanner *s, uint8_t routine_kind, bool keep_opener) {
  PlsqlState cur = current_plsql(s);
  PlsqlState next = {.parent_frame = clean_parent_idx(s, cur), .opener_trie = keep_opener ? cur.pending_trie : 0,
                     .routine_kind = routine_kind, .is_unit_boundary = 1, .frame_ready_for_begin = 1};
  s->hdr.plsql_state = push_plsql_state(s, next);
}

static void enter_anon_block(Scanner *s, bool with_begin) {
  PlsqlState cur = current_plsql(s), next = {0};
  if (s->hdr.plsql_state == 0 || cur.is_top_pending) {
    next = (PlsqlState){.parent_frame = cur.parent_frame, .opener_trie = cur.pending_trie,
                        .routine_kind = ROUTINE_BARE_ONLY, .is_unit_boundary = 1};
  } else {
    next = cur;
    next.parent_frame = clean_parent_idx(s, cur);
    next.opener_trie = cur.pending_trie;
    reset_plsql_pending(&next);
    next.is_unit_boundary = 0;
    next.block_enc_region = cur.current_region;
    next.current_region = 0;
  }
  next.frame_ready_for_begin = with_begin ? 0 : 1;
  if (with_begin) add_region_to_state(s, &next, next.block_enc_region);
  s->hdr.plsql_state = push_plsql_state(s, next);
}

static void enter_child_construct(Scanner *s, bool is_loop, bool is_case) {
  PlsqlState cur = current_plsql(s), next = cur;
  next.parent_frame = clean_parent_idx(s, cur);
  next.opener_trie = (is_loop || is_case) ? cur.pending_trie : 0;
  reset_plsql_pending(&next);
  next.is_unit_boundary = next.is_top_pending = next.frame_ready_for_begin = 0;
  if (is_loop) {
    next.in_loop = 1;
    for (uint32_t p = cur.pending_label_head; p != 0; p = s->pairs[p].next) {
      next.loop_trie = trie_set(s, next.loop_trie, s->keys + s->pairs[p].a, s->pairs[p].b, 1);
    }
  }
  if (!is_case) add_region_to_state(s, &next, cur.current_region);
  s->hdr.plsql_state = push_plsql_state(s, next);
}

typedef struct {
  uint32_t *first_child, *next_sib, *reg_def, *def_lbl, *def_next, *reg_goto, *goto_lbl, *goto_next, *active, *stk;
} GotoGraph;

static bool run_goto_dfs(const GotoGraph *g) {
  uint32_t sp = 0;
  g->stk[sp++] = 0;
  while (sp > 0) {
    uint32_t entry = g->stk[--sp];
    uint32_t r = entry & 0x7FFFFFFFu;
    if ((entry & 0x80000000u) != 0) {
      for (uint32_t d = g->reg_def[r]; d != 0; d = g->def_next[d]) g->active[g->def_lbl[d]]--;
      continue;
    }
    for (uint32_t d = g->reg_def[r]; d != 0; d = g->def_next[d]) g->active[g->def_lbl[d]]++;
    for (uint32_t x = g->reg_goto[r]; x != 0; x = g->goto_next[x]) {
      if (g->active[g->goto_lbl[x]] == 0) return false;
    }
    g->stk[sp++] = r | 0x80000000u;
    for (uint32_t c = g->first_child[r]; c != 0; c = g->next_sib[c]) g->stk[sp++] = c;
  }
  return true;
}

static void populate_goto_graph(const Scanner *s, const PlsqlState *u, GotoGraph *g) {
  for (uint32_t e = u->region_list_head; e != 0; e = s->pairs[e].next) {
    PairNode re = s->pairs[e];
    g->next_sib[re.a] = g->first_child[re.b];
    g->first_child[re.b] = re.a;
  }
  for (uint32_t d = u->label_def_head, di = 1; d != 0; d = s->pairs[d].next, di++) {
    PairNode pd = s->pairs[d];
    g->def_lbl[di] = pd.a;
    g->def_next[di] = g->reg_def[pd.b];
    g->reg_def[pd.b] = di;
  }
  for (uint32_t x = u->goto_head, xi = 1; x != 0; x = s->pairs[x].next, xi++) {
    PairNode px = s->pairs[x];
    g->goto_lbl[xi] = px.a;
    g->goto_next[xi] = g->reg_goto[px.b];
    g->reg_goto[px.b] = xi;
  }
}

static bool validate_unit_gotos(const Scanner *s, const PlsqlState *u) {
  if (u->goto_head == 0) return true;
  if (u->label_def_head == 0) return false;
  uint32_t r_len = u->region_count + 1, d_len = 1, x_len = 1, l_len = u->unit_label_count + 1;
  for (uint32_t d = u->label_def_head; d != 0; d = s->pairs[d].next) d_len++;
  for (uint32_t x = u->goto_head; x != 0; x = s->pairs[x].next) x_len++;
  uint32_t total = 6 * r_len + 2 * d_len + 2 * x_len + l_len, stack_buf[64] = {0};
  uint32_t *buf = total <= 64 ? stack_buf : (uint32_t *)ts_calloc(total, sizeof(uint32_t));
  GotoGraph g = {
      buf,
      buf + r_len,
      buf + 2 * r_len,
      buf + 3 * r_len,
      buf + 3 * r_len + d_len,
      buf + 3 * r_len + 2 * d_len,
      buf + 4 * r_len + 2 * d_len,
      buf + 4 * r_len + 2 * d_len + x_len,
      buf + 4 * r_len + 2 * d_len + 2 * x_len,
      buf + 4 * r_len + 2 * d_len + 2 * x_len + l_len,
  };
  populate_goto_graph(s, u, &g);
  bool ok = run_goto_dfs(&g);
  if (buf != stack_buf) ts_free(buf);
  return ok;
}

static bool pop_plsql_frame(Scanner *s) {
  if (s->hdr.plsql_state == 0) return true;
  PlsqlState cur = s->plsql_states[s->hdr.plsql_state];
  if (cur.is_unit_boundary) {
    if (!validate_unit_gotos(s, &cur)) return false;
    s->hdr.plsql_state = cur.parent_frame;
    return true;
  }
  if (cur.parent_frame == 0) return (s->hdr.plsql_state = 0), true;
  PlsqlState r = s->plsql_states[cur.parent_frame];
  r.pending_trie = r.pending_label_head = r.frame_ready_for_begin = 0;
  r.unit_label_trie = cur.unit_label_trie; r.unit_label_count = cur.unit_label_count;
  r.label_def_head = cur.label_def_head; r.goto_head = cur.goto_head;
  r.region_list_head = cur.region_list_head; r.region_count = cur.region_count;
  s->hdr.plsql_state = push_plsql_state(s, r);
  return true;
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

static bool peek_keyword_in(Scanner *s, TSLexer *lexer, const char *const *words) {
  uint32_t off = 0;
  bool quoted = false;
  if (!scan_norm_key(s, lexer, &off, &quoted)) return false;
  uint32_t len = s->key_len - off;
  const uint8_t *k = s->keys + off;
  bool hit = false;
  for (size_t i = 0; !quoted && words[i] != NULL; i++) {
    if (kw_eq(k, len, false, words[i])) {
      hit = true;
      break;
    }
  }
  s->key_len = off;
  return hit;
}

static bool peek_labeled_construct_start(Scanner *s, TSLexer *lexer) {
  static const char *const words[] = {"DECLARE", "BEGIN", "LOOP", "WHILE", "FOR", "CASE", NULL};
  return lexer->lookahead == '<' || peek_keyword_in(s, lexer, words);
}

static bool is_pkg_clause_after_kw(Scanner *s, TSLexer *lexer, uint32_t off, uint32_t len) {
  static const char *const authid_words[] = {"CURRENT_USER", "DEFINER", NULL};
  static const char *const by_words[] = {"BY", NULL};
  const uint8_t *k = s->keys + off;
  if (kw_eq(k, len, false, "IS") || kw_eq(k, len, false, "AS") || kw_eq(k, len, false, "DEFAULT")) return true;
  int32_t next = next_non_comment_char(lexer);
  if (kw_eq(s->keys + off, len, false, "SHARING")) return next == '=';
  if (kw_eq(s->keys + off, len, false, "AUTHID")) return peek_keyword_in(s, lexer, authid_words);
  return kw_eq(s->keys + off, len, false, "ACCESSIBLE") && peek_keyword_in(s, lexer, by_words);
}

static bool is_pkg_header_follower(Scanner *s, TSLexer *lexer) {
  int32_t c = next_non_comment_char(lexer);
  if (c == '.') return true;
  if (!is_identifier_start(c)) return false;
  uint32_t off = 0;
  bool quoted = false;
  if (!scan_norm_key(s, lexer, &off, &quoted)) return false;
  uint32_t len = s->key_len - off;
  bool ok = !quoted && is_pkg_clause_after_kw(s, lexer, off, len);
  s->key_len = off;
  return ok;
}

static bool mark_scan_key(Scanner *s, TSLexer *lexer, uint32_t *out_off, bool *out_quoted) {
  lexer->mark_end(lexer);
  return scan_norm_key(s, lexer, out_off, out_quoted);
}

static void record_pending_ident(Scanner *s, uint32_t off, uint32_t len, bool reset_trie) {
  PlsqlState next = current_plsql(s);
  if (s->hdr.plsql_state == 0) next.is_top_pending = 1;
  uint32_t base_trie = (reset_trie || next.pending_is_trigger) ? 0 : next.pending_trie;
  next.pending_trie = trie_set(s, base_trie, s->keys + off, len, 1);
  next.pending_is_trigger = 0;
  if (reset_trie) {
    next.pending_label_head = 0;
    next.pending_bare_return = 0;
  } else {
    next.pending_label_head = push_pair(s, off, len, next.pending_label_head);
    if (next.current_region != 0) {
      uint32_t lid = intern_unit_label(s, &next, off, len);
      next.label_def_head = push_pair(s, lid, next.current_region, next.label_def_head);
    }
  }
  s->hdr.plsql_state = push_plsql_state(s, next);
}

static bool scan_cap_unit_name(Scanner *s, TSLexer *lexer, bool check_pkg_body) {
  uint32_t off = 0;
  bool quoted = false;
  if (!mark_scan_key(s, lexer, &off, &quoted)) return false;
  uint32_t len = s->key_len - off;
  if (kw_eq(s->keys + off, len, quoted, "IF") ||
      (check_pkg_body && kw_eq(s->keys + off, len, quoted, "BODY") && !is_pkg_header_follower(s, lexer))) {
    s->key_len = off;
    return false;
  }
  record_pending_ident(s, off, len, true);
  lexer->result_symbol = check_pkg_body ? PLSQL_CAP_PKG_NAME : PLSQL_CAP_UNIT_NAME;
  return true;
}

static bool scan_on_label(Scanner *s, TSLexer *lexer) {
  uint32_t off = 0;
  bool quoted = false;
  if (!mark_scan_key(s, lexer, &off, &quoted)) return false;
  record_pending_ident(s, off, s->key_len - off, false);
  lexer->result_symbol = PLSQL_ON_LABEL;
  return true;
}

static void clear_plsql_pending(Scanner *s, bool keep_bare_return) {
  if (s->hdr.plsql_state == 0) return;
  PlsqlState cur = s->plsql_states[s->hdr.plsql_state];
  if (cur.is_top_pending) { s->hdr.plsql_state = cur.parent_frame; return; }
  cur.pending_trie = cur.pending_label_head = 0;
  if (!keep_bare_return) cur.pending_bare_return = 0;
  s->hdr.plsql_state = push_plsql_state(s, cur);
}

static bool scan_plsql_unit_or_label(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[PLSQL_CAP_PKG_NAME] || valid_symbols[PLSQL_CAP_UNIT_NAME]) {
    return scan_cap_unit_name(s, lexer, valid_symbols[PLSQL_CAP_PKG_NAME]);
  }
  if (valid_symbols[PLSQL_ON_LABEL]) return scan_on_label(s, lexer);
  if (!valid_symbols[PLSQL_AFTER_LABEL]) return false;
  lexer->mark_end(lexer);
  if (!peek_labeled_construct_start(s, lexer)) clear_plsql_pending(s, true);
  return (lexer->result_symbol = PLSQL_AFTER_LABEL), true;
}

static void set_pending_flag(Scanner *s, bool is_trigger) {
  if (s->hdr.plsql_state == 0) return;
  PlsqlState next = s->plsql_states[s->hdr.plsql_state];
  if (is_trigger) next.pending_is_trigger = 1; else next.pending_bare_return = 1;
  s->hdr.plsql_state = push_plsql_state(s, next);
}

static bool scan_plsql_frame_enter(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[PLSQL_MARK_TRIGGER]) return set_pending_flag(s, true), emit_zero_width(lexer, PLSQL_MARK_TRIGGER);
  if (valid_symbols[PLSQL_MARK_BARE_RETURN]) return set_pending_flag(s, false), emit_zero_width(lexer, PLSQL_MARK_BARE_RETURN);
  if (valid_symbols[PLSQL_PUSH_PROC_UNIT]) return push_unit_frame(s, ROUTINE_BARE_ONLY, true), emit_zero_width(lexer, PLSQL_PUSH_PROC_UNIT);
  if (valid_symbols[PLSQL_PUSH_FUNC_UNIT]) {
    uint8_t rk = current_plsql(s).pending_bare_return ? ROUTINE_BARE_ONLY : ROUTINE_EXPR_REQUIRED;
    return push_unit_frame(s, rk, true), emit_zero_width(lexer, PLSQL_PUSH_FUNC_UNIT);
  }
  if (valid_symbols[PLSQL_PUSH_TIMING_UNIT]) return push_unit_frame(s, ROUTINE_BARE_ONLY, false), emit_zero_width(lexer, PLSQL_PUSH_TIMING_UNIT);
  if (!valid_symbols[PLSQL_ENTER_BLOCK_DECL]) return false;
  return enter_anon_block(s, false), emit_zero_width(lexer, PLSQL_ENTER_BLOCK_DECL);
}

static void enter_sibling_or_handler_region(Scanner *s, bool use_parent_region) {
  PlsqlState next = current_plsql(s);
  uint32_t enc = use_parent_region ? (next.parent_frame != 0 ? s->plsql_states[next.parent_frame].current_region : 0)
                                   : next.block_enc_region;
  next.pending_trie = 0;
  next.pending_label_head = 0;
  add_region_to_state(s, &next, enc);
  s->hdr.plsql_state = push_plsql_state(s, next);
}

static bool scan_plsql_region_enter(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[PLSQL_ENTER_BEGIN]) {
    PlsqlState cur = current_plsql(s);
    if (s->hdr.plsql_state != 0 && cur.frame_ready_for_begin) {
      cur.pending_trie = 0;
      cur.pending_label_head = 0;
      cur.frame_ready_for_begin = 0;
      add_region_to_state(s, &cur, cur.block_enc_region);
      s->hdr.plsql_state = push_plsql_state(s, cur);
    } else {
      enter_anon_block(s, true);
    }
    return emit_zero_width(lexer, PLSQL_ENTER_BEGIN);
  }
  if (valid_symbols[PLSQL_ENTER_IF_THEN] || valid_symbols[PLSQL_ENTER_CASE] || valid_symbols[PLSQL_ENTER_LOOP]) {
    enum TokenType sym = valid_symbols[PLSQL_ENTER_IF_THEN] ? PLSQL_ENTER_IF_THEN
                         : valid_symbols[PLSQL_ENTER_CASE]  ? PLSQL_ENTER_CASE
                                                            : PLSQL_ENTER_LOOP;
    enter_child_construct(s, sym == PLSQL_ENTER_LOOP, sym == PLSQL_ENTER_CASE);
    return emit_zero_width(lexer, sym);
  }
  if (!valid_symbols[PLSQL_ENTER_BRANCH_SIBLING] && !valid_symbols[PLSQL_ENTER_HANDLER]) return false;
  bool sib = valid_symbols[PLSQL_ENTER_BRANCH_SIBLING];
  enter_sibling_or_handler_region(s, sib);
  return emit_zero_width(lexer, sib ? PLSQL_ENTER_BRANCH_SIBLING : PLSQL_ENTER_HANDLER);
}

static bool scan_loop_exit_check(Scanner *s, TSLexer *lexer, const bool *valid_symbols, PlsqlState cur) {
  if (!cur.in_loop) return false;
  lexer->mark_end(lexer);
  if (lexer->lookahead == ';') {
    if (!valid_symbols[PLSQL_CHECK_IN_LOOP]) return false;
    lexer->result_symbol = PLSQL_CHECK_IN_LOOP;
    return true;
  }
  uint32_t off = 0;
  bool quoted = false;
  if (!scan_norm_key(s, lexer, &off, &quoted)) return false;
  uint32_t len = s->key_len - off;
  bool is_when = kw_eq(s->keys + off, len, quoted, "WHEN");
  bool in_trie = !is_when && valid_symbols[PLSQL_CHECK_LOOP_LABEL] && trie_get(s, cur.loop_trie, s->keys + off, len) != 0;
  s->key_len = off;
  if (in_trie) {
    lexer->result_symbol = PLSQL_CHECK_LOOP_LABEL;
    return true;
  }
  if (!is_when || !valid_symbols[PLSQL_CHECK_IN_LOOP]) return false;
  lexer->result_symbol = PLSQL_CHECK_IN_LOOP;
  return true;
}

static bool scan_plsql_transfer_check(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  PlsqlState cur = current_plsql(s);
  if (valid_symbols[PLSQL_CHECK_LOOP_LABEL] || valid_symbols[PLSQL_CHECK_IN_LOOP]) {
    if (scan_loop_exit_check(s, lexer, valid_symbols, cur)) return true;
    if (s->lex_advanced) return false;
  }
  if (valid_symbols[PLSQL_CHECK_RETURN_BARE] && lexer->lookahead == ';') {
    return cur.routine_kind == ROUTINE_BARE_ONLY && emit_zero_width(lexer, PLSQL_CHECK_RETURN_BARE);
  }
  if (valid_symbols[PLSQL_CHECK_RETURN_EXPR] && lexer->lookahead != ';') {
    return cur.routine_kind == ROUTINE_EXPR_REQUIRED && emit_zero_width(lexer, PLSQL_CHECK_RETURN_EXPR);
  }
  if (!valid_symbols[PLSQL_RECORD_GOTO] || cur.current_region == 0) return false;
  uint32_t off = 0;
  bool quoted = false;
  if (!mark_scan_key(s, lexer, &off, &quoted)) return false;
  uint32_t lid = intern_unit_label(s, &cur, off, s->key_len - off);
  s->key_len = off;
  cur.goto_head = push_pair(s, lid, cur.current_region, cur.goto_head);
  s->hdr.plsql_state = push_plsql_state(s, cur);
  lexer->result_symbol = PLSQL_RECORD_GOTO;
  return true;
}

static bool scan_plsql_close_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[PLSQL_CHECK_END_NAME] && (lexer->lookahead == '"' || is_identifier_start(lexer->lookahead))) {
    uint32_t off = 0;
    bool quoted = false;
    if (!mark_scan_key(s, lexer, &off, &quoted)) return false;
    bool ok = trie_get(s, current_plsql(s).opener_trie, s->keys + off, s->key_len - off) != 0;
    s->key_len = off;
    if (!ok) return false;
    lexer->result_symbol = PLSQL_CHECK_END_NAME;
    return true;
  }
  if (valid_symbols[PLSQL_POP_SEMI] && lexer->lookahead == ';') {
    if (!pop_plsql_frame(s)) return false;
    advance(lexer);
    return emit_token(lexer, valid_symbols, PLSQL_POP_SEMI, true);
  }
  if (!valid_symbols[PLSQL_CLEAR_TRIGGER]) return false;
  clear_plsql_pending(s, false);
  return emit_zero_width(lexer, PLSQL_CLEAR_TRIGGER);
}

static bool scan_plsql_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols, bool *result) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  s->lex_advanced = false;
  if (scan_plsql_unit_or_label(s, lexer, valid_symbols) ||
      (!s->lex_advanced && scan_plsql_frame_enter(s, lexer, valid_symbols)) ||
      (!s->lex_advanced && scan_plsql_region_enter(s, lexer, valid_symbols)) ||
      (!s->lex_advanced && scan_plsql_transfer_check(s, lexer, valid_symbols)) ||
      (!s->lex_advanced && scan_plsql_close_step(s, lexer, valid_symbols))) {
    *result = true;
    return true;
  }
  if (!s->lex_advanced) return false;
  *result = false;
  return true;
}

static bool scan_seq_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  if (valid_symbols[SEQ_OPT_OPEN]) {
    s->hdr.seq_opt_mask = 0;
    return emit_zero_width(lexer, SEQ_OPT_OPEN);
  }
  for (unsigned bit = 0; bit <= SEQ_CHK_RESTART - SEQ_CHK_START; bit++) {
    enum TokenType sym = (enum TokenType)(SEQ_CHK_START + bit);
    if (valid_symbols[sym]) {
      uint16_t mask = (uint16_t)(1u << bit);
      if ((s->hdr.seq_opt_mask & mask) != 0) return false;
      s->hdr.seq_opt_mask |= mask;
      return emit_zero_width(lexer, sym);
    }
  }
  return false;
}

static void mr_push(Scanner *s, uint8_t mode) {
  if (s->hdr.mr_depth == sizeof(s->mr_modes)) {
    memmove(s->mr_modes, s->mr_modes + 1, sizeof(s->mr_modes) - 1);
    s->hdr.mr_depth--;
  }
  s->mr_modes[s->hdr.mr_depth++] = mode;
}

static uint8_t mr_top(const Scanner *s) { return s->hdr.mr_depth > 0 ? s->mr_modes[s->hdr.mr_depth - 1] : MR_NONE; }

static void mr_set_top(Scanner *s, uint8_t mode) {
  if (s->hdr.mr_depth > 0) {
    s->mr_modes[s->hdr.mr_depth - 1] = mode;
  } else {
    mr_push(s, mode);
  }
}

static bool scan_mr_clause_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[MR_OPEN]) {
    mr_push(s, MR_NONE);
    return emit_zero_width(lexer, MR_OPEN);
  }
  if (valid_symbols[MR_ENTER_MEAS]) {
    mr_set_top(s, MR_MEAS);
    return emit_zero_width(lexer, MR_ENTER_MEAS);
  }
  if (valid_symbols[MR_ENTER_DEF]) {
    mr_set_top(s, MR_DEF);
    return emit_zero_width(lexer, MR_ENTER_DEF);
  }
  if (valid_symbols[MR_ENTER_OFFSET] && s->hdr.mr_depth > 0) {
    s->mr_modes[s->hdr.mr_depth - 1] = MR_OFFSET;
    return emit_zero_width(lexer, MR_ENTER_OFFSET);
  }
  if (valid_symbols[MR_EXIT] && s->hdr.mr_depth > 0) {
    s->hdr.mr_depth--;
    return emit_zero_width(lexer, MR_EXIT);
  }
  return false;
}

static bool scan_mr_ident_segment(TSLexer *lexer) {
  if (lexer->lookahead == '"') {
    advance(lexer);
    while (!at_eof(lexer) && lexer->lookahead != '"' && lexer->lookahead != 0) advance(lexer);
    if (lexer->lookahead != '"') return false;
    advance(lexer);
    return true;
  }
  if (!is_identifier_start(lexer->lookahead)) return false;
  skip_identifier_chars(lexer);
  return true;
}

static bool is_mr_dotted_call(TSLexer *lexer) {
  int32_t c = '.';
  while (c == '.') {
    advance(lexer);
    if (next_non_comment_char(lexer) == 0 || !scan_mr_ident_segment(lexer)) return false;
    c = next_non_comment_char(lexer);
  }
  return c == '(';
}

static bool kw_in_list(const char *buf, size_t len, const char *const *kws, size_t count) {
  for (size_t i = 0; i < count; i++) {
    if (strlen(kws[i]) == len && memcmp(buf, kws[i], len) == 0) return true;
  }
  return false;
}

static size_t scan_mr_upper_word(TSLexer *lexer, char *upper, size_t cap) {
  size_t len = 0;
  while (is_identifier_char(lexer->lookahead)) {
    int32_t ch = lexer->lookahead;
    if (len < cap) upper[len] = (char)((ch >= 'a' && ch <= 'z') ? (ch - 'a' + 'A') : ch);
    len++;
    advance(lexer);
  }
  return len;
}

static bool is_q_string_prefix(const char *u, size_t len) {
  return (len == 1 && u[0] == 'Q') || (len == 2 && u[0] == 'N' && u[1] == 'Q');
}

static bool is_mr_offset_const_or_reserved_kw(const char *buf, size_t len) {
  static const char *const kws[] = {
      "ALL", "BETWEEN", "CASE", "CURRENT_DATE", "CURRENT_TIMESTAMP", "DBTIMEZONE", "DEFAULT", "DISTINCT", "ELSE",
      "FALSE", "FROM", "IN", "INTERSECT", "IS", "LIKE", "LOCALTIMESTAMP", "MINUS", "NOT", "NULL", "OF",
      "SESSIONTIMEZONE", "SET", "SYSDATE", "SYSTIMESTAMP", "THEN", "TRUE", "UID", "UNIQUE", "USER", "WITH",
  };
  return kw_in_list(buf, len, kws, sizeof(kws) / sizeof(kws[0]));
}

static bool is_mr_const_value_word_start(TSLexer *lexer) {
  static const char *const val_kws[] = {
      "CASE", "CURRENT_DATE", "CURRENT_TIMESTAMP", "DATE", "DBTIMEZONE", "EXISTS", "FALSE", "FROM", "INTERVAL", "JSON",
      "LOCALTIMESTAMP", "NOSCHEMACHECK", "NOT", "NULL", "OF", "SCHEMACHECK", "SESSIONTIMEZONE", "SYSDATE",
      "SYSTIMESTAMP", "TIMESTAMP", "TRUE", "UID", "USER",
  };
  char w[24];
  size_t wlen = scan_mr_upper_word(lexer, w, sizeof(w));
  if (lexer->lookahead == '\'' && ((wlen == 1 && w[0] == 'N') || is_q_string_prefix(w, wlen))) return true;
  if (kw_in_list(w, wlen, val_kws, sizeof(val_kws) / sizeof(val_kws[0]))) return true;
  int32_t next = next_non_comment_char(lexer);
  return next == '(' || (next == '.' && is_mr_dotted_call(lexer));
}

static bool is_mr_const_expr_starter(TSLexer *lexer, int32_t c, bool allow_sign) {
  if (c == '\'' || c == ':' || c == '(' || is_digit(c) || c == '.') return true;
  if (allow_sign && (c == '+' || c == '-')) return true;
  if (c == '"') return scan_mr_ident_segment(lexer) && next_non_comment_char(lexer) == '.' && is_mr_dotted_call(lexer);
  return is_identifier_start(c) && is_mr_const_value_word_start(lexer);
}

static bool is_mr_fixed_follow_kw(TSLexer *lexer, const char *buf, size_t len, int32_t c) {
  static const char *const ret_types[] = {"BLOB", "CLOB", "JSON", "NVARCHAR2", "RAW", "VARCHAR2"};
  if (len == 6 && memcmp(buf, "STRICT", 6) == 0 && c == ')') return true;
  if (!is_identifier_start(c)) return false;
  char next_w[16];
  size_t nlen = scan_mr_upper_word(lexer, next_w, sizeof(next_w));
  if (len == 6 && memcmp(buf, "ABSENT", 6) == 0) return nlen == 2 && memcmp(next_w, "ON", 2) == 0;
  if (len == 7 && memcmp(buf, "WITHOUT", 7) == 0) return nlen == 6 && memcmp(next_w, "UNIQUE", 6) == 0;
  return len == 9 && memcmp(buf, "RETURNING", 9) == 0 && kw_in_list(next_w, nlen, ret_types, 6);
}

static bool is_mr_offset_clause_starter_kw(TSLexer *lexer, const char *buf, size_t len, int32_t c) {
  static const char *const temporal_kws[] = {"DATE", "INTERVAL", "TIMESTAMP"};
  static const char *const val_prefix_kws[] = {
      "BOTH", "ENTITYESCAPING", "KEY", "LEADING", "LIKE2", "LIKE4", "LIKEC", "MEMBER", "NOENTITYESCAPING",
      "NOSCHEMACHECK", "SCHEMACHECK", "SUBMULTISET", "TRAILING",
  };
  if (c == '\'' && kw_in_list(buf, len, temporal_kws, 3)) return true;
  if ((c == '{' || c == '[') && len == 4 && memcmp(buf, "JSON", 4) == 0) return true;
  if (len == 4 && memcmp(buf, "WHEN", 4) == 0) return is_mr_const_expr_starter(lexer, c, true);
  if (kw_in_list(buf, len, val_prefix_kws, sizeof(val_prefix_kws) / sizeof(val_prefix_kws[0]))) {
    return is_mr_const_expr_starter(lexer, c, false);
  }
  return is_mr_fixed_follow_kw(lexer, buf, len, c);
}

static bool is_mr_offset_allowed_follow(TSLexer *lexer, const char *upper, size_t len, bool unquoted) {
  int32_t c = next_non_comment_char(lexer);
  if (c == '(') return true;
  if (c == '.') return is_mr_dotted_call(lexer);
  if (c == '=') {
    advance(lexer);
    return lexer->lookahead == '>';
  }
  return unquoted && is_mr_offset_clause_starter_kw(lexer, upper, len, c);
}

static bool scan_mr_offset_quoted(TSLexer *lexer, const bool *valid_symbols) {
  bool valid = false;
  if (!scan_quoted_span(lexer, &valid) || !valid) return emit_illegal(lexer, valid_symbols);
  lexer->mark_end(lexer);
  bool ok = is_mr_offset_allowed_follow(lexer, "", 0, false);
  lexer->result_symbol = !ok ? MR_OFFSET_BAD_IDENT : (valid_symbols[QUOTED_IDENTIFIER] ? QUOTED_IDENTIFIER : ILLEGAL_TOKEN);
  return true;
}

static bool scan_mr_offset_ident_or_quoted(TSLexer *lexer, const bool *valid_symbols) {
  if (lexer->lookahead == '"') return scan_mr_offset_quoted(lexer, valid_symbols);
  char upper[32];
  size_t len = scan_mr_upper_word(lexer, upper, sizeof(upper));
  if (lexer->lookahead == '\'') {
    if (len == 1 && upper[0] == 'N') return scan_standard_string(lexer, valid_symbols);
    if (is_q_string_prefix(upper, len)) return scan_q_string(lexer, valid_symbols);
  }
  lexer->mark_end(lexer);
  bool ok = is_mr_offset_const_or_reserved_kw(upper, len) || is_mr_offset_allowed_follow(lexer, upper, len, true);
  return !ok && ((lexer->result_symbol = MR_OFFSET_BAD_IDENT), true);
}

static bool scan_ret_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[RET_ENTER]) {
    if (s->hdr.ret_depth < UINT8_MAX) s->hdr.ret_depth++;
    return emit_zero_width(lexer, RET_ENTER);
  }
  if (valid_symbols[RET_EXIT]) {
    if (s->hdr.ret_depth > 0) s->hdr.ret_depth--;
    return emit_zero_width(lexer, RET_EXIT);
  }
  return valid_symbols[ALLOW_RET_OLD_NEW] && s->hdr.ret_depth > 0 && emit_zero_width(lexer, ALLOW_RET_OLD_NEW);
}

static bool scan_filter_subquery_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  if (scan_ret_step(s, lexer, valid_symbols)) return true;
  if (valid_symbols[FILTER_ENTER]) {
    if (s->hdr.filter_depth < UINT32_MAX) s->hdr.filter_depth++;
    return emit_zero_width(lexer, FILTER_ENTER);
  }
  if (valid_symbols[FILTER_EXIT]) {
    if (s->hdr.filter_depth > 0) s->hdr.filter_depth--;
    return emit_zero_width(lexer, FILTER_EXIT);
  }
  if (valid_symbols[ALLOW_OVER]) {
    return s->hdr.filter_depth == 0 && s->hdr.ret_depth == 0 && emit_zero_width(lexer, ALLOW_OVER);
  }
  return valid_symbols[ALLOW_SUBQUERY] && s->hdr.filter_depth == 0 && mr_top(s) != MR_OFFSET &&
         emit_zero_width(lexer, ALLOW_SUBQUERY);
}

static bool scan_mr_pred_step(const Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  uint8_t top = mr_top(s);
  if (valid_symbols[MR_ALLOW_RECOGNITION]) {
    return (top == MR_MEAS || top == MR_DEF) && emit_zero_width(lexer, MR_ALLOW_RECOGNITION);
  }
  return valid_symbols[MR_NON_OFFSET] && top != MR_OFFSET && emit_zero_width(lexer, MR_NON_OFFSET);
}

typedef struct { enum TokenType sym; uint8_t from, to; } MrTransition;

static bool scan_mr_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  if (scan_mr_clause_step(s, lexer, valid_symbols) || scan_mr_pred_step(s, lexer, valid_symbols)) return true;
  static const MrTransition transitions[] = {
      {MR_ENTER_INNER, MR_MEAS, MR_INNER}, {MR_ENTER_INNER, MR_DEF, MR_INNER},
      {MR_CHECK_FINAL_ENTER_INNER, MR_MEAS, MR_INNER},
      {MR_ENTER_PREV, MR_MEAS, MR_PREV_MEAS}, {MR_ENTER_PREV, MR_DEF, MR_PREV_DEF},
      {MR_ENTER_PREV_INNER, MR_PREV_MEAS, MR_INNER}, {MR_ENTER_PREV_INNER, MR_PREV_DEF, MR_INNER},
      {MR_CHECK_PREV_FINAL_ENTER_INNER, MR_PREV_MEAS, MR_INNER},
  };
  uint8_t top = mr_top(s);
  for (size_t i = 0; i < sizeof(transitions) / sizeof(transitions[0]); i++) {
    if (valid_symbols[transitions[i].sym] && top == transitions[i].from) {
      return mr_push(s, transitions[i].to), emit_zero_width(lexer, transitions[i].sym);
    }
  }
  return false;
}

static bool scan_rel_table_step(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  int32_t c = lexer->lookahead;
  if (valid_symbols[REL_TABLE_OPEN]) { s->hdr.root = s->hdr.unresolved = 0; return emit_zero_width(lexer, REL_TABLE_OPEN); }
  if ((valid_symbols[COMMIT_TYPELESS_COL] || valid_symbols[COMMIT_FK_COL]) && (c == ',' || c == ')')) {
    bool is_fk = valid_symbols[COMMIT_FK_COL];
    commit_col_role(s, is_fk);
    return emit_zero_width(lexer, is_fk ? COMMIT_FK_COL : COMMIT_TYPELESS_COL);
  }
  if (valid_symbols[CAPTURE_NAME]) {
    lexer->mark_end(lexer);
    capture_pending_name(s, lexer);
    return (lexer->result_symbol = CAPTURE_NAME), true;
  }
  enum TokenType close_sym = s->hdr.unresolved == 0 ? REL_TABLE_CLOSE_RESOLVED : REL_TABLE_CLOSE_UNRESOLVED;
  if (!valid_symbols[close_sym]) return false;
  s->hdr.root = s->hdr.unresolved = s->hdr.seq_opt_mask = 0;
  return emit_zero_width(lexer, close_sym);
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

static bool scan_number_or_bind(TSLexer *lexer, const bool *valid_symbols, int32_t c) {
  if (c == '.') {
    advance(lexer);
    return is_digit(lexer->lookahead) ? scan_number(lexer, valid_symbols, true) : false;
  }
  if (is_digit(c)) return scan_number(lexer, valid_symbols, false);
  return c == ':' && valid_symbols[BIND_VARIABLE] ? scan_bind_variable(lexer, valid_symbols) : false;
}

void *tree_sitter_oracle_external_scanner_create(void) { return ts_calloc(1, sizeof(Scanner)); }

void tree_sitter_oracle_external_scanner_destroy(void *payload) {
  Scanner *s = (Scanner *)payload;
  if (!s) return;
  ts_free(s->nodes); ts_free(s->states); ts_free(s->keys); ts_free(s->plsql_states); ts_free(s->pairs); ts_free(s);
}

unsigned tree_sitter_oracle_external_scanner_serialize(void *payload, char *buffer) {
  const Scanner *s = (const Scanner *)payload;
  if (!s || (s->hdr.root == 0 && s->hdr.unresolved == 0 && s->hdr.plsql_state == 0 && s->hdr.seq_opt_mask == 0 &&
             s->hdr.mr_depth == 0 && s->hdr.filter_depth == 0 && s->hdr.ret_depth == 0)) {
    return 0;
  }
  memcpy(buffer, &s->hdr, sizeof(ScanHeader));
  if (s->hdr.mr_depth > 0) memcpy(buffer + sizeof(ScanHeader), s->mr_modes, s->hdr.mr_depth);
  return (unsigned)sizeof(ScanHeader) + s->hdr.mr_depth;
}

void tree_sitter_oracle_external_scanner_deserialize(void *payload, const char *buffer, unsigned length) {
  Scanner *s = (Scanner *)payload;
  if (!s) return;
  s->hdr = (ScanHeader){0};
  if (length < sizeof(ScanHeader)) return;
  ScanHeader h;
  memcpy(&h, buffer, sizeof(ScanHeader));
  if (length != sizeof(ScanHeader) + h.mr_depth) return;
  s->hdr = h;
  if (h.mr_depth > 0) memcpy(s->mr_modes, buffer + sizeof(ScanHeader), h.mr_depth);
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

static bool scan_zero_width_after_op_peek(Scanner *s, TSLexer *lexer, const bool *valid_symbols) {
  if (valid_symbols[ERROR_SENTINEL] || s == NULL) return false;
  if (valid_symbols[REL_TABLE_OPEN]) {
    s->hdr.root = s->hdr.unresolved = 0;
    return emit_zero_width(lexer, REL_TABLE_OPEN);
  }
  enum TokenType close_sym = s->hdr.unresolved == 0 ? REL_TABLE_CLOSE_RESOLVED : REL_TABLE_CLOSE_UNRESOLVED;
  if (valid_symbols[close_sym]) {
    s->hdr.root = s->hdr.unresolved = s->hdr.seq_opt_mask = 0;
    return emit_zero_width(lexer, close_sym);
  }
  if (scan_seq_step(s, lexer, valid_symbols) || scan_plsql_frame_enter(s, lexer, valid_symbols) ||
      scan_plsql_region_enter(s, lexer, valid_symbols)) {
    return true;
  }
  if (valid_symbols[PLSQL_AFTER_LABEL]) return clear_plsql_pending(s, true), emit_zero_width(lexer, PLSQL_AFTER_LABEL);
  if (valid_symbols[PLSQL_CHECK_RETURN_EXPR]) {
    return current_plsql(s).routine_kind == ROUTINE_EXPR_REQUIRED && emit_zero_width(lexer, PLSQL_CHECK_RETURN_EXPR);
  }
  if (!valid_symbols[PLSQL_CLEAR_TRIGGER]) return false;
  return clear_plsql_pending(s, false), emit_zero_width(lexer, PLSQL_CLEAR_TRIGGER);
}

bool tree_sitter_oracle_external_scanner_scan(void *payload, TSLexer *lexer, const bool *valid_symbols) {
  skip_spaces(lexer);
  lexer->mark_end(lexer);
  Scanner *s = (Scanner *)payload;
  if ((lexer->lookahead != 0 || lexer->eof(lexer)) &&
      (scan_filter_subquery_step(s, lexer, valid_symbols) || scan_mr_step(s, lexer, valid_symbols))) {
    return true;
  }
  bool peeked_op = false;
  bool result = false;
  if (scan_nul_or_comment(lexer, valid_symbols, &peeked_op, &result)) return result;
  if (peeked_op) return scan_zero_width_after_op_peek(s, lexer, valid_symbols);
  if (scan_rel_table_step(s, lexer, valid_symbols)) return true;
  if (scan_seq_step(s, lexer, valid_symbols)) return true;
  if (scan_plsql_step(s, lexer, valid_symbols, &result)) return result;
  int32_t c = lexer->lookahead;
  if (c == '\'') return scan_standard_string(lexer, valid_symbols);
  if (s != NULL && !valid_symbols[ERROR_SENTINEL] && mr_top(s) == MR_OFFSET && valid_symbols[MR_OFFSET_BAD_IDENT] &&
      (c == '"' || is_identifier_start(c))) {
    return scan_mr_offset_ident_or_quoted(lexer, valid_symbols);
  }
  if (is_prefixed_string_start(c)) return scan_prefixed_string(lexer, valid_symbols, c);
  if (c == '"') return scan_quoted_name(lexer, valid_symbols, QUOTED_IDENTIFIER);
  return scan_number_or_bind(lexer, valid_symbols, c);
}
