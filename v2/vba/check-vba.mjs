#!/usr/bin/env node
/**
 * VBA syntax checker — parses the macro sources with the tree-sitter
 * VBA grammar and fails on ERROR / MISSING (recovery) nodes.
 *
 * Usage: node check-vba.mjs [file.vba ...]
 *   No arguments: checks the five macro modules next to this script.
 *   Exit codes: 0 = all sources parsed cleanly, 1 = syntax errors,
 *               2 = usage/tooling error (e.g. missing dependencies).
 */

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const MODULES = ['bom.vba', 'handlers.vba', 'ui.vba', 'prep.vba', 'hypercmp.vba']

let Parser
let VBA
try {
  Parser = (await import('tree-sitter')).default
  VBA = (await import('tree-sitter-vba')).default
} catch (err) {
  console.error('check-vba: missing dependencies — run `npm install` first')
  console.error(String(err))
  process.exit(2)
}

const parser = new Parser()
// Pass the module itself (the README contract); `VBA.language` is the
// raw C object and skips the node-type metadata the runtime needs.
parser.setLanguage(VBA)

/** 1-based line of a tree-sitter point. */
function lineOf(pos) { return pos.row + 1 }

function checkFile(file) {
  // Read as latin1: the VBA sources are cp1252/ASCII; utf8 would
  // throw on the occasional non-ASCII byte (e.g. € in comments).
  const src = readFileSync(file, 'latin1')
  const tree = parser.parse(src)
  const errors = []

  const visit = (node) => {
    if (node.type === 'ERROR' || node.isMissing) {
      const near = src
        .slice(node.startIndex, Math.min(node.endIndex, node.startIndex + 60))
        .replace(/\s+/g, ' ')
      errors.push(
        `${file}:${lineOf(node.startPosition)}:${node.startPosition.column + 1}: ` +
        `${node.type} near "${near}"`,
      )
      return // don't descend into a recovery node's junk
    }
    for (const child of node.namedChildren) visit(child)
  }
  visit(tree.rootNode)
  return errors
}

const files = process.argv.slice(2).length > 0
  ? process.argv.slice(2)
  : MODULES.map((m) => join(here, m))

let failed = 0
for (const file of files) {
  try {
    const errors = checkFile(file)
    if (errors.length === 0) {
      console.log(`${file}: OK`)
    } else {
      failed++
      for (const e of errors) console.error(e)
    }
  } catch (err) {
    failed++
    console.error(`${file}: cannot check — ${err.message ?? err}`)
  }
}
process.exit(failed > 0 ? 1 : 0)
