#!/usr/bin/env python3
"""Syntax-only check of all Swift files with tree-sitter-swift (pip install tree-sitter tree-sitter-swift).
This is NOT a compile: it finds parse errors only. No type checking, no SDK resolution."""
import pathlib, sys
import tree_sitter_swift as tss
from tree_sitter import Language, Parser

parser = Parser(Language(tss.language()))
root = pathlib.Path(__file__).resolve().parent.parent
bad = 0
files = sorted(list((root / "Typewriter").rglob("*.swift")) + list((root / "Tests").rglob("*.swift")))

def errors(node):
    if node.type == "ERROR" or node.is_missing:
        yield node
    for c in node.children:
        yield from errors(c)

for f in files:
    tree = parser.parse(f.read_bytes())
    errs = list(errors(tree.root_node))
    if errs:
        bad += 1
        for e in errs[:5]:
            print(f"{f.relative_to(root)}:{e.start_point[0]+1}:{e.start_point[1]+1} parse {'missing' if e.is_missing else 'error'}")
print(f"{len(files)} files, {bad} with parse errors")
sys.exit(1 if bad else 0)
