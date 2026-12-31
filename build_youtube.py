import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXPORT_DIR = ROOT / 'exports'
ZIP_PATH = EXPORT_DIR / 'bowgravity-youtube.zip'

INCLUDE_DIRS = ['css', 'js', 'assets']
INCLUDE_FILES = ['index.html']


def transform_index_html(content: str) -> str:
    # Remove PWA manifest link (YouTube Playables runs inside a sandboxed host iframe)
    content = re.sub(r'^\s*<link\s+rel="manifest"[^>]*>\s*\n', '', content, flags=re.MULTILINE)
    # Remove external/platform subtitle text so UI is clean for YouTube Playables review
    content = content.replace('Stunt Archers · Web &amp; Android', 'Stunt Archers')
    # Inject official YouTube Playables SDK v1 script in <head> BEFORE any game code
    sdk_tag = '  <script src="https://www.youtube.com/game_api/v1"></script>\n'
    if 'youtube.com/game_api/v1' not in content:
        content = content.replace('</head>', f'{sdk_tag}</head>', 1)
    return content


def transform_main_js(content: str) -> str:
    # Strip offline service worker registration so YouTube Playables updates cleanly
    content = re.sub(
        r'\n*// Register offline Service Worker[\s\S]*?\.catch\(\(\) => \{\}\);\s*\}\s*\n?',
        '\n',
        content,
    )
    return content


def transform_settings_modal(content: str) -> str:
    # Strip host-only export download buttons
    content = re.sub(
        r'\n?\s*<!-- EXPORT_ONLY_START -->[\s\S]*?<!-- EXPORT_ONLY_END -->\s*\n?',
        '\n',
        content,
    )
    # Strip developer-only modding hint inside Characters tab for retail store polish
    content = re.sub(
        r'\n?\s*const note = document\.createElement\(\x27div\x27\);[\s\S]*?body\.appendChild\(note\);\s*\n?',
        '\n',
        content,
    )
    # Remove "on Android/mobile" wording from fullscreen hint for platform neutrality
    content = content.replace(
        'Best played fullscreen in landscape on Android/mobile',
        'Toggle fullscreen display mode'
    )
    content = content.replace(
        'Tactile feedback on Android &amp; mobile devices',
        'Tactile vibration feedback on supported devices'
    )
    return content


TRANSFORMS = {
    'index.html': transform_index_html,
    'js/main.js': transform_main_js,
    'js/ui/SettingsModal.js': transform_settings_modal,
}


def build():
    EXPORT_DIR.mkdir(parents=True, exist_ok=True)
    added = []
    total_uncompressed = 0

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
                data = text.encode('utf-8')
                zf.writestr(rel_posix, data)
                total_uncompressed += len(data)
            else:
                zf.write(p, arcname=rel_posix)
                total_uncompressed += p.stat().st_size
            added.append(rel_posix)

    print(
        f"Created {ZIP_PATH} with {len(added)} files "
        f"({ZIP_PATH.stat().st_size} bytes compressed, {total_uncompressed} bytes uncompressed):"
    )
    for item in added:
        print(f"  - {item}")


if __name__ == '__main__':
    build()
