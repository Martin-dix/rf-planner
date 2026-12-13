"""Build help.html (the in-app Help tab) from docs/user-guide.md.

Usage:  python3 scripts/build-help.py
Needs:  pip install markdown
"""
import pathlib, re
import markdown

root = pathlib.Path(__file__).resolve().parent.parent
src = (root / "docs" / "user-guide.md").read_text(encoding="utf-8")
md = markdown.Markdown(
    extensions=["tables", "toc"],
    extension_configs={"toc": {"slugify": lambda v, s: "h-" + re.sub(r"[^a-z0-9]+", "-", v.lower()).strip("-")}},
)
html = md.convert(src)
html = html.replace("<table>", '<div class="scroll"><table>').replace("</table>", "</table></div>")
html = html.replace('<a href="https://', '<a target="_blank" rel="noopener" href="https://')
heads = re.findall(r'<h2 id="([^"]+)">(.*?)</h2>', html)
toc = '<nav class="toc" aria-label="Guide contents"><b>Contents</b><ol>' + "".join(
    f'<li><a href="#{i}" data-goto="{i}">{t}</a></li>' for i, t in heads) + "</ol></nav>"
out = f'<h1 class="hh">User guide</h1>\n{toc}\n{html}\n'
(root / "help.html").write_text(out, encoding="utf-8")
print(f"Wrote help.html ({len(heads)} sections)")
