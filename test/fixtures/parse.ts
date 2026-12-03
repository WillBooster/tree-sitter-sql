// A dialect-distinctive source and the tree it parses to with each grammar.
export const ExpectedTrees = {
  mysql: {
    source: 'INSERT INTO t VALUES (1) ON DUPLICATE KEY UPDATE `a` = 2;\n',
    tree: '(source_file (insert_statement table: (qualified_name name: (identifier)) (values_clause (row (numeric_literal))) (assignment left: (column_reference name: (quoted_identifier)) right: (numeric_literal))))',
  },
  oracle: {
    source: "SELECT q'[hi]' FROM dual CONNECT BY PRIOR a = b;\n",
    tree: '(source_file (select_statement (select_core (select_item value: (string_literal)) (from_clause (table_reference table: (object_name (identifier)))) (hierarchical_clause (binary_expression left: (unary_expression operand: (column_reference (identifier))) right: (column_reference (identifier)))))))',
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
