#!/usr/bin/env python3
"""Pone en la CSP de index.html el hash (sha256) de cada <script> en línea.
Así el navegador solo ejecuta NUESTRO script y nada que se cuele en la página.
Uso: python3 tools/csp.py          -> actualiza index.html
     python3 tools/csp.py --check  -> sale con 1 si el hash no coincide"""

import base64
import hashlib
from pathlib import Path
import re
import sys


def update_csp(html):
    scripts = re.findall(rb'<script(?![^>]*\bsrc=)[^>]*>(.*?)</script>', html, re.S)
    hashes = []
    for script in scripts:
        # El navegador normaliza los saltos de línea al leer el HTML.
        script = script.replace(b'\r\n', b'\n').replace(b'\r', b'\n')
        digest = base64.b64encode(hashlib.sha256(script).digest())
        hashes.append(b"'sha256-" + digest + b"'")
    return re.sub(rb"script-src [^;\"]*", b'script-src ' + b' '.join(hashes), html, count=1)


def main():
    path = Path(__file__).resolve().parent.parent / 'index.html'
    current = path.read_bytes()
    updated = update_csp(current)
    if '--check' in sys.argv:
        return int(updated != current)
    if updated != current:
        path.write_bytes(updated)
        print('CSP actualizada')
    else:
        print('CSP al día')
    return 0


if __name__ == '__main__':
    sys.exit(main())
