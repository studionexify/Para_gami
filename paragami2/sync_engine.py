"""Copy the block engine from generator/index.html into paragami2/index.html, so both apps grow blocks the same way.
Run after any engine change:  python3 paragami2/sync_engine.py"""
import pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
TAG = re.compile(r'(<script type="text/plain" id="engine">)(.*?)(</script>)', re.S)
src = TAG.search((root / 'generator/index.html').read_text()).group(2)
dst = root / 'paragami2/index.html'
html, n = TAG.subn(lambda m: m.group(1) + src + m.group(3), dst.read_text(), count=1)
assert n == 1 and src.strip(), 'engine block not found'
dst.write_text(html)
print(f'engine synced: {len(src)} chars')
