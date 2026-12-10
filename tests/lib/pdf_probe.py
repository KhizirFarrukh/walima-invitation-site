"""PDF facts for the print tests (PR-*, QR-04): page sizes, embedded fonts, page renders.

    python tests/lib/pdf_probe.py <file.pdf> <out-dir> [dpi ...]

Prints JSON: {"pages": [[w_pt, h_pt], ...], "fonts": [base names], "renders": {"<dpi>": [png paths]}}
"""
import json
import os
import sys

import pymupdf


def main():
    pdf, out = sys.argv[1], sys.argv[2]
    dpis = [int(d) for d in sys.argv[3:]]
    os.makedirs(out, exist_ok=True)
    doc = pymupdf.open(pdf)
    fonts = set()
    pages = []
    for page in doc:
        pages.append([round(page.rect.width, 1), round(page.rect.height, 1)])
        for f in page.get_fonts(full=True):
            # base font names come as "ABCDEF+Family-Style" for embedded subsets
            fonts.add(f[3].split('+', 1)[-1])
    renders = {}
    stem = os.path.splitext(os.path.basename(pdf))[0]
    for dpi in dpis:
        renders[str(dpi)] = []
        for i, page in enumerate(doc):
            path = os.path.join(out, f'{stem}-p{i + 1}-{dpi}dpi.png')
            page.get_pixmap(dpi=dpi, alpha=False).save(path)
            renders[str(dpi)].append(path)
    print(json.dumps({'pages': pages, 'fonts': sorted(fonts), 'renders': renders}))


if __name__ == '__main__':
    main()
