"""Apply the snow preview only to a disposable site checkout. Never edit the schedule repository."""
import re
import shutil
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def change(path, old, new):
    text = path.read_text(encoding="utf-8")
    if text.count(old) != 1:
        raise ValueError(f"{path.name}: expected one marker {old[:40]!r}")
    path.write_text(text.replace(old, new), encoding="utf-8")


def prepare(root, appearance):
    site = root / "site"
    if not (site / "appearance-rules.js").is_file() or site.resolve() in (
            (HERE / "site").resolve(), (appearance / "site").resolve()):
        raise ValueError("Expected the isolated appearance demo checkout")
    # Apply the two-group picker and substitution controls to this pinned preview only.
    subprocess.run(["git", "apply", str(HERE / "schedule-ui.patch")], cwd=root, check=True)
    subprocess.run(["git", "apply", str(HERE / "teacher-ui.patch")], cwd=root, check=True)
    subprocess.run(["git", "apply", str(HERE / "holiday-ui.patch")], cwd=root, check=True)
    shutil.copytree(HERE / "site" / "recess", site / "recess", dirs_exist_ok=True)
    shutil.copytree(HERE / "site" / "zachet", site / "zachet", dirs_exist_ok=True)
    subprocess.run(["node", str(HERE / "tools" / "zachet-roster.cjs"),
                    str(root / "data" / "groups"), str(site / "zachet" / "roster.js")], check=True)
    for filename in ("snow.js", "appearance-renderer.js", "winter.js", "whiteout.js", "winter.css",
                     "teacher-tools.js", "teacher-view.js", "teacher-tools.css"):
        shutil.copyfile(HERE / "site" / filename, site / filename)
    rules = site / "appearance-rules.js"
    change(rules, "mode: 'off', manual: 'snow', intensity: 45",
           "mode: 'manual', manual: 'snow', intensity: 65")
    change(rules, "'utgt-appearance-v1'", "'utgt-appearance-preview-v4'")
    change(rules, "'utgt-ukhta-weather-v1'", "'utgt-ukhta-weather-preview-v1'")

    page = site / "index.html"
    # The preview mirrors real timetable data. Keep it accessible by direct
    # link but out of search results; never modify production robots/canonical.
    for preview_page in (page, site / "privacy.html"):
        change(preview_page, "<head>", '<head>\n  <meta name="robots" content="noindex,nofollow">')
    # Keep game code off the timetable's loading path.
    switch = '<label class="switch" id="langSwitch"'
    change(page, switch, '''<a class="quest-entry" href="zachet/">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M7 6h10q3 0 4 5l1 6q0 4-4 1l-3-3H9l-3 3q-4 3-4-1l1-6q1-5 4-5Z"/><path d="M6 11h4m-2-2v4m7-1h.1M18 10h.1"/>
      </svg><span><b>Зачётный квест</b><small>Найди преподавателей и сдай зачёты</small></span><strong>Играть</strong>
    </a>
    ''' + switch)
    # Keep the new timetable, room flags, "My group" and date handling intact.
    # Only the appearance button and its own dialog come from the old page.
    legacy = (appearance / "site" / "index.html").read_text(encoding="utf-8")
    start = legacy.index('<button type="button" id="appearanceBtn"')
    button = legacy[start:legacy.index(">", start) + 1] + (
        '<svg viewBox="0 0 24 24" aria-hidden="true"><g stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3"/><path transform="rotate(60 12 12)" d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3"/><path transform="rotate(120 12 12)" d="M12 2v20M9 4l3 3 3-3M9 20l3-3 3 3"/></g></svg></button>')
    start = legacy.index('<dialog id="appearanceDialog"')
    dialog = legacy[start:legacy.index("</dialog>", start) + len("</dialog>")]
    controls_end = '        </div>\n        <div class="favorite-groups"'
    change(page, controls_end, '          ' + button + '\n' + controls_end)
    change(page, "</body>", dialog + "\n</body>")
    # Keep a versioned src in the HTML for build_site and the offline cache.
    # An inert template keeps the browser from preloading it ahead of lessons.
    change(page, '<script src="visit-stats.js" defer></script>',
           '<template id="winterScript"><script src="winter-effects.js"></script></template>')
    boot = (HERE / "site" / "winter-boot.js").read_text(encoding="utf-8")
    change(page, '</body>', '<script>\n' + boot + '\n</script>\n</body>')
    change(page, '</head>', '  <link rel="stylesheet" href="appearance.css">\n'
           '  <link rel="stylesheet" href="winter.css">\n</head>')
    change(page, "<title>УТЖТ — расписание групп</title>", "<title>Тест · Мои группы · УТЖТ</title>")
    demos = (HERE / "site" / "preview-tools.html").read_text(encoding="utf-8")
    refresh = '<button type="button" id="forceRefreshAppearance"'
    change(page, refresh, demos + '\n' + refresh)
    change(page, '<meta name="apple-mobile-web-app-title" content="УТЖТ">',
           '<meta name="apple-mobile-web-app-title" content="УТЖТ Тест">')
    manifest = site / "manifest.webmanifest"
    change(manifest, '"name": "Расписание УТЖТ"', '"name": "УТЖТ · Тест оформления"')
    change(manifest, '"short_name": "УТЖТ"', '"short_name": "УТЖТ Тест"')
    change(page, "<body>", "<body>\n" + (HERE / "site" / "winter.html").read_text(encoding="utf-8"))
    change(page, 'name="intensity" min="0" max="100">',
           'name="intensity" min="0" max="100" aria-describedby="snowHint">\n      <p id="snowHint" hidden></p>')
    change(page, 'Праздничные украшения</label>', 'Праздничные украшения и гирлянда</label>')
    change(site / "appearance.js", 'renderer.configure(prefs, visual, motion.matches);',
           '''renderer.configure(prefs, visual, motion.matches);
    if (win.UTGTWinter) win.UTGTWinter.configure(prefs, visual, motion.matches);''')
    # Single request, explicit execution order, and no partial initialization
    # when a connection drops between the snow engine and its renderer.
    parts = ("appearance-rules", "snow", "appearance-renderer", "whiteout", "winter", "appearance")
    (site / "winter-effects.js").write_text(
        "\n;\n".join((site / f"{name}.js").read_text(encoding="utf-8") for name in parts),
        encoding="utf-8")
    with (site / "appearance.css").open("a", encoding="utf-8") as css:
        css.write("""
.lesson.now::before, .lesson.next::before { z-index: 4; }
/* The horizontal desktop scroller otherwise clips the snow above the date buttons. */
.desk .desk-bar .tabs { padding-block: 5px; margin-block: -5px; }
""")
    # The demo is a subpath of the same origin. Leave the real group's preferences,
    # daily visit count, service worker registration and offline caches alone.
    for path in (site / "app.js", page, site / "room-survey.js", site / "teacher-view.js"):
        text = path.read_text(encoding="utf-8")
        text = re.sub(r"""(['"])utgt-(?!(?:desk|appearance-preview-v4)['"])""", r"\1utgt-preview-", text)
        path.write_text(text, encoding="utf-8")
    app = site / "app.js"
    # Refresh the link on group and language changes, not just on the first load.
    toggle = '$("langSwitch").hidden = !!state.teacher;'
    change(app, toggle, toggle + '''
    if (!state.teacher && state.group) {
      document.querySelector(".quest-entry").href = "zachet/?group=" + encodeURIComponent(state.group)
        + "&lang=" + (lang() === "немецкий" ? "de" : "en");
    }''')
    # A worker for / belongs to production. Installing the preview's own
    # nested registration for the first time is not an update of this page.
    change(app, '!!navigator.serviceWorker.controller, reloading = false;',
           '''navigator.serviceWorker.controller &&
      navigator.serviceWorker.controller.scriptURL === new URL("sw.js", location.href).href, reloading = false;''')
    code = app.read_text(encoding="utf-8")
    code = code.replace('document.title = "Расписание УТЖТ · "', 'document.title = "Тест · Мои группы · "')
    counter = code[code.index("    // Анонимный счётчик устройств"):code.index("    // Проверка интернета для значка")]
    if "fetch(COUNTER" not in counter:
        raise ValueError("Check the demo visit counter")
    code = code.replace(counter, "")
    app.write_text(re.sub(r"(?m)^  var COUNTER = .+\n", "", code), encoding="utf-8")
    worker = site / "sw.js"
    change(worker, 'utgt-__BUILD__', 'utgt-preview-__BUILD__')
    change(worker, '/^utgt-[0-9a-f]{10}$/', '/^utgt-preview-[0-9a-f]{10}$/')
    change(worker, 'url.origin !== location.origin', '!url.href.startsWith(self.registration.scope)')


if __name__ == "__main__":
    prepare(Path(sys.argv[1]), Path(sys.argv[2]))
