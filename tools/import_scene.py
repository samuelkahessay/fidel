"""Turn a CodeAV scene into the caption-free artwork the app plays.

    python3 tools/import_scene.py path/to/scene.json missing-key

CodeAV stores a scene as JSON with one animated SVG. The caption band is painted
last, over a `tint` rectangle, so everything before that rectangle is artwork.
This keeps the artwork, drops definitions only the captions used, shortens
coordinates and writes curriculum/Scenes/<id>.svg. Lines, timing and clips live
in curriculum/Data/scenes.json.
"""
import json
import re
import sys
from pathlib import Path
from xml.etree import ElementTree

SCENES = Path(__file__).resolve().parents[1] / 'curriculum/Scenes'
VIEW_BOX = '0 0 1080 1296'
CAPTIONS = re.compile(r'<rect x="0" y="0" width="1080" height="1920" fill="url\(#tint\)"\s*/>')
FORBIDDEN = re.compile(r'<script|<foreignObject|<image|\son\w+=|(?:href|src)="(?!#)|url\((?!#)', re.I)


def definitions(defs):
    """Top-level children of <defs> as (id, markup)."""
    root = ElementTree.fromstring(f'<defs xmlns:xlink="http://www.w3.org/1999/xlink">{defs}</defs>')
    return [(child.get('id'), ElementTree.tostring(child, encoding='unicode')) for child in root]


def references(markup):
    return set(re.findall(r'url\(#([^)]+)\)', markup)) | set(re.findall(r'href="#([^"]+)"', markup))


def shorten(markup):
    markup = re.sub(r'-?\d+\.\d{3,}', lambda m: f'{float(m[0]):.2f}'.rstrip('0').rstrip('.'), markup)
    markup = re.sub(r'\s{2,}', ' ', markup)
    return re.sub(r'\s+(/?>)', r'\1', markup)


def artwork(svg):
    head, defs, body = re.fullmatch(r'(<svg[^>]*>)<defs>(.*?)</defs>(.*)', svg.strip(), re.S).groups()
    parts = CAPTIONS.split(body)
    if len(parts) != 2:
        raise SystemExit(f'expected one caption tint, found {len(parts) - 1}')
    art = parts[0]
    available = definitions(defs)
    keep, queue = set(), references(art)
    while queue:
        name = queue.pop()
        if name in keep:
            continue
        keep.add(name)
        queue |= references(dict(available)[name])
    kept = ''.join(markup for name, markup in available if name in keep)
    out = shorten(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VIEW_BOX}" preserveAspectRatio="xMidYMid slice"><defs>{kept}</defs>{art}</svg>')
    if FORBIDDEN.search(out.replace('http://www.w3.org/2000/svg', '')):
        raise SystemExit('artwork contains scripts, handlers or outside references')
    ElementTree.fromstring(out)
    return out


if __name__ == '__main__':
    source, scene = Path(sys.argv[1]), sys.argv[2]
    svg = json.loads(source.read_text())['svg']
    art = artwork(svg)
    SCENES.mkdir(exist_ok=True)
    (SCENES / f'{scene}.svg').write_text(art + '\n')
    print(f'{scene}: {len(svg):,} -> {len(art):,} bytes')
