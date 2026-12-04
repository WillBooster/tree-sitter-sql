// @ts-check

/** @import {RuleOrLiteral} from '@willbooster/web-tree-sitter/dsl' */

// The CLI injects the DSL before loading the grammar that imports this module.
const { optional, repeat, seq } = /** @type {typeof globalThis & import('@willbooster/web-tree-sitter/dsl').DSL} */ (
  globalThis
);

/**
 * A keyword token, which appears in the tree as an anonymous node named after the keyword in upper case.
 *
 * @param {string} word
 */
export const keyword = (word) => word.toUpperCase();

/**
 * A sequence of keywords separated by spaces in `phrase`, such as `'PRIMARY KEY'`.
 *
 * @param {string} phrase
 */
export const keywords = (phrase) => seq(...phrase.split(' ').map(keyword));

/** @param {RuleOrLiteral} rule */
export const commaSep1 = (rule) => seq(rule, repeat(seq(',', rule)));

/** @param {RuleOrLiteral} rule */
export const commaSep = (rule) => optional(commaSep1(rule));
