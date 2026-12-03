#!/usr/bin/env python3
"""Arma index.html desde src/ y sincroniza los hashes de la CSP."""

import argparse
from itertools import zip_longest
from pathlib import Path
import re
import sys

# Evita dejar archivos generados en tools/ al importar la lógica de CSP.
sys.dont_write_bytecode = True
from csp import update_csp

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / 'src'
OUTPUT = ROOT / 'index.html'
INCLUDE = re.compile(
    rb'^[ \t]*(?:<!--@include (css/[a-z0-9-]+\.css)-->'
    rb'|//@include (js/[a-z0-9-]+\.js))[ \t]*(?:\r?\n|\Z)',
    re.MULTILINE,
)


def build():
    template = (SOURCE / 'index.html').read_bytes()

    def include(match):
        filename = (match[1] or match[2]).decode('ascii')
        return (SOURCE / filename).read_bytes()

    return update_csp(INCLUDE.sub(include, template))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Verifica el armado sin escribir index.html.')
    args = parser.parse_args()
    assembled = build()
    published = OUTPUT.read_bytes() if OUTPUT.exists() else b''
    if assembled == published:
        print('index.html al día')
        return 0
    if args.check:
        for number, (disk, source) in enumerate(
            zip_longest(published.splitlines(keepends=True), assembled.splitlines(keepends=True)), 1
        ):
            if disk != source:
                print(f'index.html difiere del armado en la línea {number}.', file=sys.stderr)
                break
        return 1
    OUTPUT.write_bytes(assembled)
    print('index.html armado desde src')
    return 0


if __name__ == '__main__':
    sys.exit(main())
