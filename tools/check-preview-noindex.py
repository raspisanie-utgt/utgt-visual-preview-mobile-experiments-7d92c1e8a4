"""Refuse to deploy any indexable HTML from the disposable preview build."""
import sys
from pathlib import Path
from html.parser import HTMLParser


class RobotsMeta(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.directives = []

    def handle_starttag(self, tag, attrs):
        if tag == "head":
            self.in_head = True
        if tag == "meta" and self.in_head:
            attrs = dict(attrs)
            if (attrs.get("name") or "").lower() == "robots":
                self.directives.extend(
                    directive.strip().lower()
                    for directive in (attrs.get("content") or "").split(",")
                )

    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False


def check(root):
    pages = sorted(root.rglob("*.html"))
    if not (root / "index.html").is_file():
        raise SystemExit("Preview root index.html is missing")
    failed = []
    for page in pages:
        parser = RobotsMeta()
        parser.feed(page.read_text(encoding="utf-8"))
        if "noindex" not in parser.directives or "index" in parser.directives:
            failed.append(str(page.relative_to(root)))
    if failed:
        raise SystemExit("Missing or conflicting noindex: " + ", ".join(failed))
    print(f"Preview noindex verified for {len(pages)} HTML pages.")


if __name__ == "__main__":
    check(Path(sys.argv[1]))
