"""Bundle src/ into a single self-contained dist/carcassonne.html.

Pure stdlib. The ES modules use only single-line `import`/`export` statements,
so bundling = strip imports, drop `export ` prefixes, concatenate in dependency
order into one classic <script>. Name collisions across files surface as
immediate redeclaration errors, which is what we want.
"""
import re
from pathlib import Path

ROOT = Path(__file__).parent

ORDER = [
    "src/engine/tiles.js",
    "src/engine/board.js",
    "src/engine/features.js",
    "src/engine/scoring.js",
    "src/engine/game.js",
    "src/ui/art.js",
    "src/ui/sound.js",
    "src/ui/board-view.js",
    "src/ui/screens.js",
    "src/app.js",
]

def bundle_js() -> str:
    parts = []
    for rel in ORDER:
        txt = (ROOT / rel).read_text(encoding="utf-8")
        txt = re.sub(r"^import .*$", "", txt, flags=re.M)
        txt = re.sub(r"^export ", "", txt, flags=re.M)
        parts.append(f"// ===== {rel} =====\n{txt.strip()}\n")
    return "\n".join(parts)

def main():
    js = bundle_js()
    tpl = (ROOT / "src/index.template.html").read_text(encoding="utf-8")
    assert "/*__BUNDLE__*/" in tpl
    out = tpl.replace("/*__BUNDLE__*/", js)
    dist = ROOT / "dist"
    dist.mkdir(exist_ok=True)
    (dist / "carcassonne.html").write_text(out, encoding="utf-8")
    (dist / "bundle.js").write_text(js, encoding="utf-8")  # for `node --check`
    print(f"dist/carcassonne.html  {len(out) / 1024:.0f} kB")

if __name__ == "__main__":
    main()
