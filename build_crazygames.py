import os
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXPORT_DIR = ROOT / 'exports'
ZIP_PATH = EXPORT_DIR / 'bowgravity-crazygames.zip'

# Individual standalone web files required for CrazyGames (no server/capacitor/SW files)
INCLUDE_DIRS = ['css', 'js', 'assets']
INCLUDE_FILES = ['index.html']


def transform_index_html(content: str) -> str:
    # Remove PWA manifest link (not needed inside CrazyGames iframe and can warn on cross-origin)
    content = re.sub(r'^\s*<link\s+rel="manifest"[^>]*>\s*\n', '', content, flags=re.MULTILINE)
    # Add basic description meta if absent
    if 'name="description"' not in content:
        content = content.replace(
            '<title>Ragdoll Mayhem: Stunt Archers</title>',
            '<meta name="description" content="2D physics-based active-ragdoll archery duel across 4 worlds, 5 levels, and selectable characters." />\n  <title>Ragdoll Mayhem: Stunt Archers</title>',
            1,
        )
    return content


def transform_main_js(content: str) -> str:
    # Skip service worker registration on CrazyGames so new builds update cleanly inside iframes
    content = re.sub(
        r'\n*// Register offline Service Worker[\s\S]*?\.catch\(\(\) => \{\}\);\s*\}\s*\n?',
        '\n',
        content,
    )
    return content


def transform_duel_manager(content: str) -> str:
    # Prevent arrow keys and spacebar from scrolling the host CrazyGames page
    old = "window.addEventListener('keydown', (e) => {"
    new = (
        "window.addEventListener('keydown', (e) => {\n"
        "      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) e.preventDefault();"
    )
    if old in content and 'e.preventDefault()' not in content.split(old, 1)[1][:180]:
        content = content.replace(old, new, 1)
    return content


def transform_settings_modal(content: str) -> str:
    # Remove host-only download row from the standalone CrazyGames package
    content = re.sub(
        r'\n?\s*// EXPORT_ONLY_START[\s\S]*?// EXPORT_ONLY_END\s*\n?',
        '\n',
        content,
    )
    content = re.sub(
        r'\n?\s*<!-- EXPORT_ONLY_START -->[\s\S]*?<!-- EXPORT_ONLY_END -->\s*\n?',
        '\n',
        content,
    )
    return content


TRANSFORMS = {
    'index.html': transform_index_html,
    'js/main.js': transform_main_js,
    'js/engine/DuelGameManager.js': transform_duel_manager,
    'js/ui/SettingsModal.js': transform_settings_modal,
}


def build():
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    added = []

    with zipfile.ZipFile(ZIP_PATH, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        candidates = []
        for rel in INCLUDE_FILES:
            p = ROOT / rel
            if p.is_file():
                candidates.append(p)
        for d in INCLUDE_DIRS:
            dp = ROOT / d
            if dp.is_dir():
                for p in sorted(dp.rglob('*')):
                    if p.is_file():
                        candidates.append(p)

        for p in sorted(candidates, key=lambda x: x.relative_to(ROOT).as_posix()):
            rel_posix = p.relative_to(ROOT).as_posix()
            if rel_posix in TRANSFORMS:
                text = p.read_text(encoding='utf-8')
                text = TRANSFORMS[rel_posix](text)
                zf.writestr(rel_posix, text.encode('utf-8'))
            else:
                zf.write(p, arcname=rel_posix)
            added.append(rel_posix)

    print(f"Created {ZIP_PATH} with {len(added)} files ({ZIP_PATH.stat().st_size} bytes):")
    for item in added:
        print(f"  - {item}")


if __name__ == '__main__':
    build()
