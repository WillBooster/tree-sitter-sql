// A dialect-distinctive source and the tree it parses to with each grammar.
export const ExpectedTrees = {
  mysql: {
    source: "FLUSH RELAY LOGS FOR CHANNEL 'r';\n",
    tree: '(source_file (flush_statement (string_literal)))',
  },
  oracle: {
    source: "SELECT q'[hi]' FROM dual CONNECT BY PRIOR a = b;\n",
    tree: '(source_file (select_statement (select_core (select_list (select_item value: (string_literal))) (from_clause (table_reference name: (object_name name: (identifier)))) (hierarchical_query_clause connect_by: (binary_expression left: (unary_expression operand: (identifier)) right: (identifier))))))',
  },
  postgresql: {
    source: 'SELECT $tag$hi $tag$::text[];\n',
    tree: '(source_file (select_statement (select_clause (select_target value: (cast_expression value: (string_literal) type: (type_name (identifier)))))))',
  },
  sqlite: {
    source: 'PRAGMA journal_mode = WAL;\n',
    tree: '(source_file (pragma_statement name: (qualified_name name: (identifier)) value: (identifier)))',
  },
};
