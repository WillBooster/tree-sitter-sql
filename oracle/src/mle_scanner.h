// code-gauge-allow-file fileNcss -- cohesive Oracle MLE JavaScript and SQL-boundary scanner
#ifndef TREE_SITTER_ORACLE_MLE_SCANNER_H_
#define TREE_SITTER_ORACLE_MLE_SCANNER_H_

#define MLE_MAX_STACK 128

enum MleFrame { MLE_BRACE_CODE, MLE_BRACE_JSON, MLE_BRACE_TEMPLATE, MLE_PAREN_EXPR, MLE_PAREN_COND, MLE_BRACKET };

typedef struct {
  int depth, case_depth;
  bool can_regex, prev_operand, prev_cond_kw, after_dot, after_close_paren, after_close_paren_dot;
  bool saw_content, at_line_start, saw_js_select, js_only, saw_line_slash_comment, saw_sql_alias;
  bool saw_clause_word, in_select_expr, w_ascii, any_nul, body_has_nul;
  size_t w_len;
  char w_up[16], w_raw[16];
  uint8_t stack[MLE_MAX_STACK];
} MleScan;

static void mle_advance(TSLexer *lexer, MleScan *s) { advance_body(lexer, &s->any_nul); }
static void mle_mark_end(TSLexer *lexer, MleScan *s) {
  lexer->mark_end(lexer);
  s->body_has_nul = s->any_nul;
}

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
  "async", "break", "class", "const", "continue", "debugger", "delete", "do", "export",
  "for", "function", "if", "import", "let", "return", "switch", "throw", "try", "var", "while", "with", NULL,
};
static const char *const SQL_IDENT_FOLLOWED_HEADS[] = {
  "ALTER", "AUDIT", "CALL", "CREATE", "DROP", "GRANT",
  "NOAUDIT", "PURGE", "RENAME", "REVOKE", "SAVEPOINT", "WITH", NULL,
};
static const char *const SQL_RESERVED_STMT_HEADS[] = {
  "ALTER", "AUDIT", "CREATE", "DROP", "GRANT", "NOAUDIT", "RENAME", "REVOKE", "WITH", NULL,
};
static const char *const KW_COMMIT_TAIL[] = {"WORK", "COMMENT", "WRITE", "FORCE", "TO", NULL};
static const char *const KW_SELECT_CLAUSE[] = {
  "BULK", "CONNECT", "EXCEPT", "FROM", "GROUP", "HAVING", "INTERSECT",
  "INTO", "MINUS", "MODEL", "OFFSET", "ORDER", "QUALIFY", "START", "UNION", "WHERE", "WINDOW", NULL,
};
static const char *const SQL_INFIX_KEYWORDS[] = {
  "ALL", "AND", "AT", "BETWEEN", "COLLATE", "DISTINCT", "ESCAPE", "IN", "IS", "LIKE", "LIKE2", "LIKE4", "LIKEC",
  "MEMBER", "MULTISET", "NOT", "OF", "OR", "SUBMULTISET", "TIME", "TO", "ZONE", NULL,
};
static const char *const SQL_RESERVED_WORDS[] = {
  "ACCESS", "ADD", "ALL", "ALTER", "AND", "ANY", "AS", "ASC", "AUDIT", "BETWEEN", "BY", "CHAR", "CHECK", "CLUSTER",
  "COLUMN", "COMMENT", "COMPRESS", "CONNECT", "CREATE", "CURRENT", "DATE", "DECIMAL", "DEFAULT", "DELETE", "DESC",
  "DISTINCT", "DROP", "ELSE", "EXCLUSIVE", "EXISTS", "FILE", "FLOAT", "FOR", "FROM", "GRANT", "GROUP", "HAVING",
  "IDENTIFIED", "IMMEDIATE", "IN", "INCREMENT", "INDEX", "INITIAL", "INSERT", "INTEGER", "INTERSECT", "INTO", "IS",
  "LEVEL", "LIKE", "LOCK", "LONG", "MAXEXTENTS", "MINUS", "MLSLABEL", "MODE", "MODIFY", "NOAUDIT", "NOCOMPRESS", "NOT",
  "NOWAIT", "NULL", "NUMBER", "OF", "OFFLINE", "ON", "ONLINE", "OPTION", "OR", "ORDER", "PCTFREE", "PRIOR", "PUBLIC",
  "RAW", "RENAME", "RESOURCE", "REVOKE", "ROW", "ROWID", "ROWNUM", "ROWS", "SELECT", "SESSION", "SET", "SHARE", "SIZE",
  "SMALLINT", "START", "SUCCESSFUL", "SYNONYM", "SYSDATE", "TABLE", "THEN", "TO", "TRIGGER", "UID", "UNION", "UNIQUE",
  "UPDATE", "USER", "VALIDATE", "VALUES", "VARCHAR", "VARCHAR2", "VIEW", "WHENEVER", "WHERE", "WITH", NULL,
};
static const char *const SQL_MEMBER_FORBIDDEN_WORDS[] = {
  "ALL", "ALTER", "AND", "ANY", "AS", "ASC", "BETWEEN", "BY", "CHECK", "CLUSTER", "COMPRESS", "CONNECT", "CREATE",
  "DEFAULT", "DESC", "DISTINCT", "DROP", "ELSE", "EXCLUSIVE", "FOR", "FROM", "GRANT", "GROUP", "HAVING", "IDENTIFIED",
  "IN", "INDEX", "INSERT", "INTERSECT", "INTO", "IS", "LIKE", "LOCK", "MINUS", "NOCOMPRESS", "NOT", "NOWAIT", "NULL",
  "OF", "ON", "OPTION", "OR", "ORDER", "PUBLIC", "REVOKE", "SELECT", "SHARE", "START", "TABLE", "THEN", "TO", "UNION",
  "UNIQUE", "UPDATE", "VALUES", "VIEW", "WHERE", "WITH", NULL,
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
  s->after_close_paren = false;
  s->after_close_paren_dot = false;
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

static int advance_js_regex_unit(TSLexer *lexer, MleScan *s, bool *in_class) {
  int32_t c = lexer->lookahead;
  if (c == '\n' || c == '\r') return -1;
  mle_advance(lexer, s);
  if (c == '\\') return is_line_end(lexer) ? -1 : (mle_advance(lexer, s), 0);
  if (c == '[') return (*in_class = true), 0;
  if (c == ']') return (*in_class = false), 0;
  return (c == '/' && !*in_class) ? 1 : 0;
}

static bool skip_js_regex(TSLexer *lexer, MleScan *s) {
  s->js_only = true;
  bool in_class = false;
  while (!at_eof(lexer)) {
    int step = advance_js_regex_unit(lexer, s, &in_class);
    if (step < 0) return false;
    if (step > 0) {
      while (is_identifier_char(lexer->lookahead)) mle_advance(lexer, s);
      return set_mle_state(s, false, true, false), true;
    }
  }
  return false;
}

static int scan_js_template_text(TSLexer *lexer, MleScan *s) {
  s->js_only = true;
  while (!at_eof(lexer)) {
    int32_t c = lexer->lookahead;
    mle_advance(lexer, s);
    if (c == '\\') {
      if (at_eof(lexer)) return -1;
      mle_advance(lexer, s);
    } else if (c == '`') {
      return set_mle_state(s, false, true, false), 0;
    } else if (c == '$' && lexer->lookahead == '{') {
      mle_advance(lexer, s);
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

static void mark_js_word_if_needed(MleScan *s, int32_t first, bool is_prop, bool followed_by_quote) {
  if (followed_by_quote) return;
  if (is_prop) {
    if (word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_MEMBER_FORBIDDEN_WORDS)) s->js_only = true;
    return;
  }
  if (first == '_' || (first == '$' && (s->w_len < 2 || s->w_raw[1] != '$'))) s->js_only = true;
}

static void read_mle_word(TSLexer *lexer, MleScan *s) {
  int32_t first = lexer->lookahead;
  bool is_prop = s->after_dot;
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
    mle_advance(lexer, s);
  }
  s->w_len = len;
  bool quote = lexer->lookahead == '\'';
  mark_js_word_if_needed(s, first, is_prop, quote);
  apply_mle_word_role(s, is_prop || quote);
}

static bool is_standalone_line_slash(TSLexer *lexer, MleScan *s) {
  while (lexer->lookahead == ' ' || lexer->lookahead == '\t') mle_advance(lexer, s);
  return is_line_end(lexer);
}

static int handle_mle_slash(TSLexer *lexer, MleScan *s, bool mark_slash, int *comment_kind_out) {
  bool line_slash = s->depth == 0 && s->saw_content && s->at_line_start;
  if (line_slash && mark_slash) mle_mark_end(lexer, s);
  int sk = skip_java_slash(lexer, &s->any_nul);
  *comment_kind_out = sk;
  if (sk < 0) return -1;
  if (sk > 0) {
    if (sk == 2) (s->js_only = true, s->saw_line_slash_comment = true);
    return (s->at_line_start = false), 0;
  }
  if (line_slash && is_standalone_line_slash(lexer, s)) return 1;
  if (s->can_regex) return skip_js_regex(lexer, s) ? 0 : -1;
  if (lexer->lookahead == '=') (mle_advance(lexer, s), s->js_only = true);
  return set_mle_state(s, true, false, false), 0;
}

static void skip_mle_inline_spaces(TSLexer *lexer, MleScan *s) {
  while (is_space(lexer->lookahead)) {
    if (lexer->lookahead == '\n' || lexer->lookahead == '\r') s->at_line_start = true;
    mle_advance(lexer, s);
  }
}

static bool skip_mle_dash_trivia(TSLexer *lexer, MleScan *s, bool *consumed_code) {
  mle_advance(lexer, s);
  if (lexer->lookahead != '-') {
    if (lexer->lookahead == '=') mle_advance(lexer, s);
    set_mle_state(s, true, false, false);
    return (*consumed_code = true), false;
  }
  while (!at_eof(lexer) && lexer->lookahead != '\n') mle_advance(lexer, s);
  return true;
}

static int step_mle_boundary_trivia(TSLexer *lexer, MleScan *s, bool allow_sql_dash, bool *consumed_code) {
  skip_mle_inline_spaces(lexer, s);
  if (allow_sql_dash && lexer->lookahead == '-') return skip_mle_dash_trivia(lexer, s, consumed_code) ? 2 : 0;
  if (lexer->lookahead != '/') return at_eof(lexer) ? 1 : 0;
  int ck = 0;
  int sl = handle_mle_slash(lexer, s, false, &ck);
  if (sl != 0) return sl;
  return ck == 1 ? 2 : ((*consumed_code = true), 0);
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
    int sk = skip_java_slash(lexer, &s->any_nul);
    if (sk != 1) {
      if (sk == 0 && lexer->lookahead == '=') mle_advance(lexer, s);
      s->js_only = true;
      return set_mle_state(s, sk == 0, false, false), false;
    }
  }
  return true;
}

static bool read_mle_word_in(TSLexer *lexer, MleScan *s, const char *const *list) {
  if (!is_identifier_start(lexer->lookahead)) return false;
  read_mle_word(lexer, s);
  return lexer->lookahead != '\'' && word_in_list(s->w_up, s->w_len, s->w_ascii, list);
}

static bool is_sql_dash_comment_follow(TSLexer *lexer) {
  return lexer->lookahead == ' ' || lexer->lookahead == '\t' || is_line_end(lexer);
}

static void advance_mle_plus_minus(TSLexer *lexer, MleScan *s, int32_t c) {
  mle_advance(lexer, s);
  if (lexer->lookahead == c) {
    mle_advance(lexer, s);
    if (c == '-' && s->in_select_expr && is_sql_dash_comment_follow(lexer)) {
      while (!at_eof(lexer) && lexer->lookahead != '\n') mle_advance(lexer, s);
      return;
    }
    s->js_only = true;
    bool postfix = s->prev_operand;
    return set_mle_state(s, !postfix, postfix, false);
  }
  if (lexer->lookahead == '=') (mle_advance(lexer, s), s->js_only = true);
  set_mle_state(s, true, false, false);
}

static void advance_mle_dot(TSLexer *lexer, MleScan *s) {
  mle_advance(lexer, s);
  if (is_digit(lexer->lookahead)) {
    while (is_identifier_char(lexer->lookahead)) mle_advance(lexer, s);
    return set_mle_state(s, false, true, false);
  }
  if (lexer->lookahead == '.') {
    while (lexer->lookahead == '.') mle_advance(lexer, s);
    s->js_only = true;
    return set_mle_state(s, true, false, false);
  }
  bool cp = s->after_close_paren;
  set_mle_state(s, false, false, false);
  s->after_dot = true;
  s->after_close_paren_dot = cp;
}

static int advance_mle_closer(TSLexer *lexer, MleScan *s, int32_t c, bool *closed_top_brace) {
  *closed_top_brace = false;
  int frame = pop_mle_frame(s);
  mle_advance(lexer, s);
  if (frame < 0) return -1;
  if (c == ')') {
    if (frame != MLE_PAREN_EXPR && frame != MLE_PAREN_COND) return -1;
    bool cond = frame == MLE_PAREN_COND;
    set_mle_state(s, cond, !cond, false);
    s->after_close_paren = !cond;
    return 0;
  }
  if (c == ']') return frame == MLE_BRACKET ? (set_mle_state(s, false, true, false), 0) : -1;
  if (frame == MLE_BRACE_TEMPLATE) return scan_js_template_text(lexer, s);
  if (frame == MLE_BRACE_JSON) return set_mle_state(s, false, true, false), 0;
  if (frame != MLE_BRACE_CODE) return -1;
  set_mle_state(s, true, false, false);
  *closed_top_brace = s->depth == 0;
  return 0;
}

static bool top_frame_is_json(const MleScan *s) {
  return s->depth > 0 && s->depth <= MLE_MAX_STACK && s->stack[s->depth - 1] == MLE_BRACE_JSON;
}

static enum MleFrame classify_mle_opener(const MleScan *s, int32_t c, bool *mark_js_only) {
  if (c == '(') {
    *mark_js_only = s->after_close_paren;
    return s->prev_cond_kw ? MLE_PAREN_COND : MLE_PAREN_EXPR;
  }
  if (c == '[') {
    *mark_js_only = (s->after_close_paren || !s->prev_operand) && !top_frame_is_json(s);
    return MLE_BRACKET;
  }
  bool json_brace = (s->prev_operand && mle_up_eq(s, "JSON")) || top_frame_is_json(s);
  *mark_js_only = !json_brace;
  return json_brace ? MLE_BRACE_JSON : MLE_BRACE_CODE;
}

static void advance_mle_opener(TSLexer *lexer, MleScan *s, int32_t c) {
  mle_advance(lexer, s);
  bool mark_js_only = false;
  enum MleFrame frame = classify_mle_opener(s, c, &mark_js_only);
  if (mark_js_only) s->js_only = true;
  push_mle_frame(s, frame);
  set_mle_state(s, true, false, false);
}

static void advance_mle_bang_or_pipe(TSLexer *lexer, MleScan *s, int32_t pair) {
  if (lexer->lookahead != pair) {
    s->js_only = true;
    return;
  }
  mle_advance(lexer, s);
  if (lexer->lookahead == '=') (mle_advance(lexer, s), s->js_only = true);
}

static void advance_mle_shift_or_mul(TSLexer *lexer, MleScan *s, int32_t c) {
  int32_t nx = lexer->lookahead;
  if ((c == '<' || c == '>') && (nx == '=' || (c == '<' && nx == '>'))) {
    mle_advance(lexer, s);
    return;
  }
  if (nx == c || ((c == '*' || c == ':') && nx == '=')) (mle_advance(lexer, s), s->js_only = true);
}

static void advance_mle_equals(TSLexer *lexer, MleScan *s) {
  if (lexer->lookahead != '=' && lexer->lookahead != '>') return;
  while (lexer->lookahead == '=') mle_advance(lexer, s);
  if (lexer->lookahead == '>') mle_advance(lexer, s);
  s->js_only = true;
}

static void advance_mle_other_punct(TSLexer *lexer, MleScan *s, int32_t c) {
  mle_advance(lexer, s);
  if (c == '?' && lexer->lookahead == '.') {
    s->js_only = true;
    return advance_mle_dot(lexer, s);
  }
  if (c == '!' || c == '^' || c == '~') advance_mle_bang_or_pipe(lexer, s, '=');
  else if (c == '|') advance_mle_bang_or_pipe(lexer, s, '|');
  else if (c == '<' || c == '>' || c == '*' || c == ':') advance_mle_shift_or_mul(lexer, s, c);
  else if (c == '=') advance_mle_equals(lexer, s);
  else if (c == '?' || c == '&' || c == '%' || c == '#') s->js_only = true;
  set_mle_state(s, true, false, false);
}

static int advance_mle_dot_star(TSLexer *lexer, MleScan *s) {
  mle_advance(lexer, s);
  if (lexer->lookahead != '*' && lexer->lookahead != '=') {
    s->saw_sql_alias = true;
    return set_mle_state(s, false, true, false), 0;
  }
  mle_advance(lexer, s);
  s->js_only = true;
  return set_mle_state(s, true, false, false), 0;
}

static int advance_mle_code_token(TSLexer *lexer, MleScan *s, bool *closed_top_brace) {
  *closed_top_brace = false;
  int32_t c = lexer->lookahead;
  if (c == '"' || c == '\'') return set_mle_state(s, false, true, false), (skip_java_quoted(lexer, c, &s->any_nul) ? 0 : -1);
  if (c == '`') return mle_advance(lexer, s), scan_js_template_text(lexer, s);
  if (c == '(' || c == '{' || c == '[') return advance_mle_opener(lexer, s, c), 0;
  if (c == '}' || c == ')' || c == ']') return advance_mle_closer(lexer, s, c, closed_top_brace);
  if (c == '+' || c == '-') return advance_mle_plus_minus(lexer, s, c), 0;
  if (c == '.') return advance_mle_dot(lexer, s), 0;
  if (c == '*' && s->after_dot) return advance_mle_dot_star(lexer, s);
  return advance_mle_other_punct(lexer, s, c), 0;
}

static void advance_mle_number(TSLexer *lexer, MleScan *s) {
  while (is_digit(lexer->lookahead)) mle_advance(lexer, s);
  if (lexer->lookahead == 'e' || lexer->lookahead == 'E') {
    mle_advance(lexer, s);
    if (lexer->lookahead == '+' || lexer->lookahead == '-') mle_advance(lexer, s);
    if (!is_digit(lexer->lookahead)) s->js_only = true;
    while (is_digit(lexer->lookahead)) mle_advance(lexer, s);
  }
  if (is_float_suffix(lexer->lookahead)) mle_advance(lexer, s);
  if (is_identifier_char(lexer->lookahead)) {
    s->js_only = true;
    while (is_identifier_char(lexer->lookahead)) mle_advance(lexer, s);
  }
  set_mle_state(s, false, true, false);
}

static bool is_js_unary_operand_start(int32_t c) {
  return is_js_ident_start(c) || is_digit(c) || c == '\'' || c == '"' || c == '`' || c == '{' || c == '[' || c == '!' || c == '~';
}

static void check_mle_instanceof(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return;
  int32_t nx = lexer->lookahead;
  if (s->depth > 0 || (nx != ';' && nx != ',' && !at_eof(lexer))) s->js_only = true;
}

static bool is_case_branch_keyword(const MleScan *s) {
  return mle_up_eq(s, "WHEN") || mle_up_eq(s, "THEN") || mle_up_eq(s, "ELSE");
}

static void check_mle_new_operator(TSLexer *lexer, MleScan *s) {
  bool raw_lower = mle_raw_eq(s, "new");
  if (!skip_mle_after_head_spaces(lexer, s)) return;
  int32_t nx = lexer->lookahead;
  if (nx == '(') {
    s->js_only = true;
    return;
  }
  if (!raw_lower || !is_js_unary_operand_start(nx)) return;
  if (s->depth > 0 || !is_identifier_start(nx)) {
    s->js_only = true;
    return;
  }
  read_mle_word(lexer, s);
  if (s->case_depth > 0 && (is_case_branch_keyword(s) || mle_up_eq(s, "END"))) return;
  if (word_in_list(s->w_up, s->w_len, s->w_ascii, KW_SELECT_CLAUSE)) {
    s->saw_clause_word = true;
  } else if (!word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_INFIX_KEYWORDS) &&
             word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_RESERVED_WORDS)) {
    s->js_only = true;
  }
}

static void check_mle_unary_keyword(TSLexer *lexer, MleScan *s) {
  if (mle_raw_eq(s, "delete")) {
    s->js_only = true;
    return;
  }
  if (mle_up_eq(s, "NEW")) return check_mle_new_operator(lexer, s);
  static const char *const kw_unary[] = {"await", "throw", "typeof", "void", "yield", NULL};
  if (!word_in_list(s->w_raw, s->w_len, s->w_ascii, kw_unary)) return;
  if (!skip_mle_after_head_spaces(lexer, s) || !is_js_unary_operand_start(lexer->lookahead)) return;
  if (s->depth > 0 || !is_identifier_start(lexer->lookahead)) s->js_only = true;
}

static void check_mle_js_keyword_op(TSLexer *lexer, MleScan *s, bool was_prop, bool had_operand) {
  if (was_prop || lexer->lookahead == '\'') return;
  if (mle_raw_eq(s, "in")) {
    if (!skip_mle_after_head_spaces(lexer, s) || lexer->lookahead != '(') s->js_only = true;
    return;
  }
  if (had_operand) {
    if (mle_raw_eq(s, "instanceof")) check_mle_instanceof(lexer, s);
    return;
  }
  check_mle_unary_keyword(lexer, s);
}

static int step_mle_inner(TSLexer *lexer, MleScan *s, bool *closed_top_brace) {
  *closed_top_brace = false;
  int32_t c = lexer->lookahead;
  if (is_space(c)) return skip_mle_inline_spaces(lexer, s), 0;
  if (c == '/') {
    int ck = 0;
    return handle_mle_slash(lexer, s, false, &ck);
  }
  if (is_js_ident_start(c)) {
    bool was_prop = s->after_dot, was_cp_dot = s->after_close_paren_dot, had_op = s->prev_operand;
    read_mle_word(lexer, s);
    if (!was_prop && mle_raw_eq(s, "select")) s->saw_js_select = true;
    check_mle_js_keyword_op(lexer, s, was_prop, had_op);
    if (was_cp_dot && (skip_mle_inline_spaces(lexer, s), lexer->lookahead == '(')) s->js_only = true;
    return 0;
  }
  if (is_digit(c)) return advance_mle_number(lexer, s), 0;
  return advance_mle_code_token(lexer, s, closed_top_brace);
}

static int check_mle_paren_query(TSLexer *lexer, MleScan *s);
static int match_mle_delete(TSLexer *lexer, MleScan *s);
static int match_mle_update(TSLexer *lexer, MleScan *s);

static int match_select_two_word_clause(TSLexer *lexer, MleScan *s) {
  if (mle_up_eq(s, "FOR")) {
    static const char *const kw_update[] = {"UPDATE", NULL};
    return (skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, kw_update)) ? 1 : 0;
  }
  if (mle_up_eq(s, "FETCH")) {
    static const char *const kw_fetch[] = {"FIRST", "NEXT", NULL};
    return (skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, kw_fetch)) ? 1 : 2;
  }
  return -1;
}

static int consume_explicit_as_alias(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  if (lexer->lookahead == '"') {
    if (!skip_java_quoted(lexer, '"', &s->any_nul)) return -1;
  } else if (is_identifier_start(lexer->lookahead)) {
    size_t len = 0;
    while (is_identifier_char(lexer->lookahead)) (len++, mle_advance(lexer, s));
    (void)len;
  } else {
    return 0;
  }
  set_mle_state(s, false, true, false);
  s->saw_sql_alias = true;
  return 2;
}

static bool is_valid_post_alias_char(int32_t nx) {
  return nx == ';' || nx == ',' || is_identifier_start(nx) || nx == '-' || nx == '/';
}

static bool is_sql_post_expr_paren_kw(const MleScan *s) {
  return mle_up_eq(s, "OVER") || mle_up_eq(s, "KEEP") || mle_up_eq(s, "FILTER") || mle_up_eq(s, "WITHIN");
}

static int finish_post_operand_after_nl(TSLexer *lexer, MleScan *s, bool is_reserved) {
  if (word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_STMT_KEYWORDS)) {
    skip_mle_inline_spaces(lexer, s);
    if (lexer->lookahead != ';' && lexer->lookahead != ',' && !at_eof(lexer)) return 0;
  }
  skip_mle_inline_spaces(lexer, s);
  int32_t nx = lexer->lookahead;
  if (nx == '(' && is_sql_post_expr_paren_kw(s)) return set_mle_state(s, true, false, false), 2;
  if (!at_eof(lexer) && !is_valid_post_alias_char(nx)) return (s->js_only = true), 0;
  return set_mle_state(s, is_reserved, !is_reserved, false), 2;
}

static int finish_post_operand_word(TSLexer *lexer, MleScan *s, bool had_nl) {
  if (mle_up_eq(s, "NULL") || mle_up_eq(s, "LOCAL")) return set_mle_state(s, false, true, false), 2;
  if (word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_INFIX_KEYWORDS)) return set_mle_state(s, true, false, false), 2;
  bool is_reserved = word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_RESERVED_WORDS);
  if (had_nl) return finish_post_operand_after_nl(lexer, s, is_reserved);
  if (is_reserved) return set_mle_state(s, true, false, false), 2;
  skip_mle_inline_spaces(lexer, s);
  if (at_eof(lexer) || is_valid_post_alias_char(lexer->lookahead)) s->saw_sql_alias = true;
  return set_mle_state(s, false, true, false), 2;
}

static int handle_select_case_word(MleScan *s, bool had_operand) {
  if (!had_operand && mle_up_eq(s, "CASE")) {
    s->case_depth++;
    return set_mle_state(s, true, false, false), 2;
  }
  if (s->case_depth <= 0) return -1;
  if (is_case_branch_keyword(s)) return set_mle_state(s, true, false, false), 2;
  if (!mle_up_eq(s, "END")) return -1;
  s->case_depth--;
  s->saw_sql_alias = true;
  return set_mle_state(s, false, true, false), 2;
}

static int match_top_select_clause(TSLexer *lexer, MleScan *s) {
  int two = match_select_two_word_clause(lexer, s);
  if (two >= 0) return two;
  if (mle_up_eq(s, "AS")) return consume_explicit_as_alias(lexer, s);
  if (!word_in_list(s->w_up, s->w_len, s->w_ascii, KW_SELECT_CLAUSE)) return -1;
  skip_mle_inline_spaces(lexer, s);
  int32_t nx = lexer->lookahead;
  return (nx != '.' && nx != '[' && nx != '=') ? 1 : -1;
}

static bool is_mle_select_follower(int32_t c) {
  return is_identifier_start(c) || is_digit(c) || c == '\'' || c == '"' || c == ':' || c == '+' || c == '-' || c == '(' || c == '*';
}

static int check_nl_select_head(TSLexer *lexer, MleScan *s, bool allow_end) {
  bool lower = mle_raw_eq(s, "select");
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  if (lower && lexer->lookahead == '(') {
    int pq = check_mle_paren_query(lexer, s);
    return pq != 0 ? pq : 2;
  }
  if (lower && !allow_end) return 0;
  return is_mle_select_follower(lexer->lookahead) ? ((allow_end || s->saw_sql_alias) ? 1 : 0) : 0;
}

static bool match_dml_or_ddl_head(TSLexer *lexer, MleScan *s) {
  if (word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_RESERVED_STMT_HEADS)) {
    return skip_mle_after_head_spaces(lexer, s) && (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"');
  }
  if (mle_up_eq(s, "INSERT")) {
    static const char *const kw_ins[] = {"INTO", "ALL", "FIRST", NULL};
    return skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, kw_ins);
  }
  if (mle_up_eq(s, "UPDATE")) return match_mle_update(lexer, s) == 1;
  return skip_mle_after_head_spaces(lexer, s) && match_mle_delete(lexer, s) == 1;
}

static int check_select_stmt_head(TSLexer *lexer, MleScan *s, bool allow_end, bool had_nl) {
  if (had_nl && mle_up_eq(s, "SELECT")) return check_nl_select_head(lexer, s, allow_end);
  bool is_ddl = word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_RESERVED_STMT_HEADS) || mle_up_eq(s, "INSERT");
  bool is_dml = had_nl && (mle_up_eq(s, "UPDATE") || mle_up_eq(s, "DELETE"));
  if (!is_ddl && !is_dml) return -1;
  return (match_dml_or_ddl_head(lexer, s) && (allow_end || s->saw_sql_alias)) ? 1 : 0;
}

static int finish_non_operand_select_word(TSLexer *lexer, MleScan *s) {
  skip_mle_inline_spaces(lexer, s);
  if (lexer->lookahead == ';' || lexer->lookahead == ',') s->prev_operand = true;
  return 2;
}

static int check_select_clause_word(TSLexer *lexer, MleScan *s, bool allow_end, bool had_operand, bool had_nl) {
  s->saw_clause_word = false;
  read_mle_word(lexer, s);
  check_mle_js_keyword_op(lexer, s, false, had_operand);
  if (s->js_only) return 0;
  if (s->saw_clause_word) return 1;
  int cw = handle_select_case_word(s, had_operand);
  if (cw >= 0) return cw;
  if (s->case_depth == 0) {
    int sh = check_select_stmt_head(lexer, s, allow_end, had_nl);
    if (sh >= 0) return sh;
  }
  if (!had_operand) return finish_non_operand_select_word(lexer, s);
  int cl = s->case_depth == 0 ? match_top_select_clause(lexer, s) : -1;
  return cl >= 0 ? cl : finish_post_operand_word(lexer, s, had_nl);
}

static int finish_select_at_semi(TSLexer *lexer, MleScan *s, bool allow_sql_end) {
  if (s->depth != 0 || s->case_depth != 0 || !(allow_sql_end || s->saw_sql_alias) || s->js_only || !s->prev_operand) {
    return 0;
  }
  if (at_eof(lexer)) return 1;
  mle_advance(lexer, s);
  set_mle_state(s, true, false, false);
  return 3;
}

static int step_select_expr_unit(TSLexer *lexer, MleScan *s) {
  if (s->depth == 0 && lexer->lookahead == '"' && s->prev_operand && !s->at_line_start) s->saw_sql_alias = true;
  bool closed_brace = false;
  int st = step_mle_inner(lexer, s, &closed_brace);
  if (st != 0) return st;
  return (closed_brace || s->saw_line_slash_comment) ? 0 : 2;
}

static int scan_mle_select_expr(TSLexer *lexer, MleScan *s, bool allow_sql_end) {
  if (s->saw_line_slash_comment) return 0;
  s->in_select_expr = true;
  while (!at_eof(lexer)) {
    skip_mle_inline_spaces(lexer, s);
    if (s->depth == 0 && (at_eof(lexer) || lexer->lookahead == ';')) break;
    int st = (!s->depth && !s->after_dot && is_identifier_start(lexer->lookahead))
                 ? check_select_clause_word(lexer, s, allow_sql_end, s->prev_operand, s->at_line_start)
                 : step_select_expr_unit(lexer, s);
    if (st != 2) return (s->in_select_expr = false), st;
  }
  s->in_select_expr = false;
  return finish_select_at_semi(lexer, s, allow_sql_end);
}

static int match_mle_select_colon(TSLexer *lexer, MleScan *s) {
  mle_advance(lexer, s);
  set_mle_state(s, true, false, false);
  if (is_digit(lexer->lookahead) || lexer->lookahead == '"') return 1;
  if (!is_identifier_start(lexer->lookahead)) return 0;
  read_mle_word(lexer, s);
  return (lexer->lookahead == '(' || word_in_list(s->w_raw, s->w_len, s->w_ascii, JS_STMT_KEYWORDS)) ? 0 : 1;
}

static int match_mle_select_sign(TSLexer *lexer, MleScan *s, int32_t sign) {
  mle_advance(lexer, s);
  if (lexer->lookahead == sign || lexer->lookahead == '=') {
    bool dbl = lexer->lookahead == sign;
    mle_advance(lexer, s);
    return set_mle_state(s, !dbl, dbl, false), 0;
  }
  set_mle_state(s, true, false, false);
  return scan_mle_select_expr(lexer, s, true);
}

static int match_mle_select_star(TSLexer *lexer, MleScan *s) {
  mle_advance(lexer, s);
  if (lexer->lookahead == '=' || lexer->lookahead == '*') {
    mle_advance(lexer, s);
    return set_mle_state(s, true, false, false), 0;
  }
  set_mle_state(s, true, false, false);
  bool consumed = false;
  int tr = skip_mle_boundary_trivia(lexer, s, false, &consumed);
  if (tr != 0 || consumed) return tr < 0 ? -1 : (consumed ? 0 : 1);
  if (lexer->lookahead == ',') {
    mle_advance(lexer, s);
    set_mle_state(s, true, false, false);
    return scan_mle_select_expr(lexer, s, true);
  }
  if (lexer->lookahead == ';') return (s->prev_operand = true), finish_select_at_semi(lexer, s, true);
  if (!is_identifier_start(lexer->lookahead)) return 0;
  return check_select_clause_word(lexer, s, true, true, s->at_line_start) == 1 ? 1 : 0;
}

static int match_mle_select(TSLexer *lexer, MleScan *s, bool lower_sel, bool after_semi) {
  s->case_depth = 0;
  s->js_only = false;
  s->saw_line_slash_comment = false;
  s->saw_sql_alias = false;
  int32_t next = lexer->lookahead;
  if (is_identifier_start(next) || is_digit(next) || next == '\'' || next == '"') return 1;
  if (next == ':') return match_mle_select_colon(lexer, s);
  if (next == '+' || next == '-') return match_mle_select_sign(lexer, s, next);
  if (next == '(') {
    int pq = check_mle_paren_query(lexer, s);
    bool allow_end = !(lower_sel && (!after_semi || s->saw_js_select));
    return pq != 0 ? pq : scan_mle_select_expr(lexer, s, allow_end);
  }
  if (next == '.') {
    advance_mle_dot(lexer, s);
    return (!s->after_dot && s->prev_operand) ? 1 : 0;
  }
  return next == '*' ? match_mle_select_star(lexer, s) : 0;
}

static int check_mle_paren_query(TSLexer *lexer, MleScan *s) {
  while (lexer->lookahead == '(') {
    mle_advance(lexer, s);
    push_mle_frame(s, MLE_PAREN_EXPR);
    set_mle_state(s, true, false, false);
    bool consumed = false;
    int tr = skip_mle_boundary_trivia(lexer, s, false, &consumed);
    if (tr < 0 || consumed) return tr < 0 ? -1 : 0;
  }
  if (!is_identifier_start(lexer->lookahead)) return 0;
  bool had_op = s->prev_operand;
  read_mle_word(lexer, s);
  check_mle_js_keyword_op(lexer, s, false, had_op);
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  if (mle_up_eq(s, "WITH")) return (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"') ? 1 : 0;
  return mle_up_eq(s, "SELECT") ? match_mle_select(lexer, s, mle_raw_eq(s, "select"), true) : 0;
}

static const char *const *find_sql_two_word_seconds(const MleScan *s) {
  for (size_t i = 0; i < sizeof SQL_TWO_WORD_HEADS / sizeof *SQL_TWO_WORD_HEADS; i++) {
    if (mle_up_eq(s, SQL_TWO_WORD_HEADS[i].head)) return SQL_TWO_WORD_HEADS[i].seconds;
  }
  return NULL;
}

static int match_mle_angle_label(TSLexer *lexer, MleScan *s) {
  mle_advance(lexer, s);
  set_mle_state(s, true, false, false);
  if (lexer->lookahead != '<') return 0;
  mle_advance(lexer, s);
  skip_mle_inline_spaces(lexer, s);
  return (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"') ? 1 : 0;
}

static int match_mle_plsql_block_head(TSLexer *lexer, MleScan *s) {
  if (!skip_mle_after_head_spaces(lexer, s)) return 0;
  int32_t next = lexer->lookahead;
  if (is_identifier_start(next) || next == '"') return 1;
  return next == '<' ? match_mle_angle_label(lexer, s) : 0;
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

static int match_mle_special_sql_word(TSLexer *lexer, MleScan *s, bool after_semi) {
  if (mle_up_eq(s, "BEGIN") || mle_up_eq(s, "DECLARE")) return match_mle_plsql_block_head(lexer, s);
  if (mle_up_eq(s, "COMMIT") || mle_up_eq(s, "ROLLBACK")) return match_mle_commit(lexer, s);
  if (mle_up_eq(s, "UPDATE")) return match_mle_update(lexer, s);
  if (mle_up_eq(s, "DELETE")) return skip_mle_after_head_spaces(lexer, s) ? match_mle_delete(lexer, s) : 0;
  if (!mle_up_eq(s, "SELECT")) return 0;
  bool lower_sel = mle_raw_eq(s, "select");
  return skip_mle_after_head_spaces(lexer, s) ? match_mle_select(lexer, s, lower_sel, after_semi) : 0;
}

static int match_mle_boundary_ident(TSLexer *lexer, MleScan *s, bool after_semi, bool *lower_sel_out) {
  if (!is_identifier_start(lexer->lookahead)) return 0;
  read_mle_word(lexer, s);
  if (lexer->lookahead == '\'') return 0;
  *lower_sel_out = mle_raw_eq(s, "select");
  const char *const *seconds = find_sql_two_word_seconds(s);
  if (seconds != NULL) return (skip_mle_after_head_spaces(lexer, s) && read_mle_word_in(lexer, s, seconds)) ? 1 : 0;
  if (word_in_list(s->w_up, s->w_len, s->w_ascii, SQL_IDENT_FOLLOWED_HEADS)) {
    return (skip_mle_after_head_spaces(lexer, s) && (is_identifier_start(lexer->lookahead) || lexer->lookahead == '"')) ? 1 : 0;
  }
  return match_mle_special_sql_word(lexer, s, after_semi);
}

static int step_mle_post_boundary(TSLexer *lexer, MleScan *s, bool after_semi, bool *any_lower_sel) {
  bool consumed = false;
  int tr = skip_mle_boundary_trivia(lexer, s, after_semi, &consumed);
  if (tr != 0 || consumed) return tr;
  if (after_semi && lexer->lookahead == '(') return check_mle_paren_query(lexer, s);
  if (after_semi && lexer->lookahead == '<') return match_mle_angle_label(lexer, s);
  bool lower_sel = false;
  int m = match_mle_boundary_ident(lexer, s, after_semi, &lower_sel);
  if (lower_sel) *any_lower_sel = true;
  return m;
}

static int check_mle_post_boundary(TSLexer *lexer, MleScan *s, bool after_semi) {
  bool any_lower_sel = false;
  for (;;) {
    int m = step_mle_post_boundary(lexer, s, after_semi, &any_lower_sel);
    if (m != 3) {
      if (m == 0 && any_lower_sel) s->saw_js_select = true;
      return m;
    }
    after_semi = true;
  }
}

static int check_mle_at_semi(TSLexer *lexer, MleScan *s) {
  mle_mark_end(lexer, s);
  mle_advance(lexer, s);
  set_mle_state(s, true, false, false);
  return check_mle_post_boundary(lexer, s, true);
}

static int check_mle_after_brace(TSLexer *lexer, MleScan *s) {
  mle_mark_end(lexer, s);
  bool consumed = false;
  int tr = skip_mle_boundary_trivia(lexer, s, false, &consumed);
  if (tr != 0 || consumed) return tr;
  if (lexer->lookahead == ';') return check_mle_at_semi(lexer, s);
  bool lower_sel = false;
  int m = match_mle_boundary_ident(lexer, s, false, &lower_sel);
  if (m == 3) m = check_mle_post_boundary(lexer, s, true);
  if (m == 0 && lower_sel) s->saw_js_select = true;
  return m;
}

static int step_mle_source_body(TSLexer *lexer, MleScan *s) {
  if (s->depth == 0 && s->saw_content && lexer->lookahead == ';') return check_mle_at_semi(lexer, s);
  if (lexer->lookahead == '/') {
    int ck = 0;
    return handle_mle_slash(lexer, s, true, &ck);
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
    if (step > 0) return finish_marked_body(lexer, valid_symbols, MLE_SOURCE_BODY, s.body_has_nul);
  }
  if (s.saw_content && s.depth == 0) {
    mle_mark_end(lexer, &s);
    return finish_marked_body(lexer, valid_symbols, MLE_SOURCE_BODY, s.body_has_nul);
  }
  return emit_illegal(lexer, valid_symbols);
}

#endif
