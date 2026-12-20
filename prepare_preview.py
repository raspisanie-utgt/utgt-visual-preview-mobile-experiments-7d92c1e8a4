"""Apply the snow preview only to a disposable site checkout. Never edit the schedule repository."""
import re
import shutil
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent


def change(path, old, new):
    text = path.read_text(encoding="utf-8")
    if text.count(old) != 1:
        raise ValueError(f"{path.name}: expected one marker {old[:40]!r}")
    path.write_text(text.replace(old, new), encoding="utf-8")


def prepare(root):
    site = root / "site"
    if not (site / "appearance-rules.js").is_file() or site.resolve() == (HERE / "site").resolve():
        raise ValueError("Expected the isolated appearance demo checkout")
    for filename in ("snow.js", "appearance-renderer.js", "winter.js", "whiteout.js", "winter.css"):
        shutil.copyfile(HERE / "site" / filename, site / filename)
    rules = site / "appearance-rules.js"
    change(rules, "mode: 'off', manual: 'snow', intensity: 45",
           "mode: 'manual', manual: 'snow', intensity: 65")
    change(rules, "'utgt-appearance-v1'", "'utgt-appearance-preview-v4'")
    change(rules, "'utgt-ukhta-weather-v1'", "'utgt-ukhta-weather-preview-v1'")

    page = site / "index.html"
    # Keep a versioned src in the HTML for build_site and the offline cache.
    # An inert template keeps the browser from preloading it ahead of lessons.
    change(page, '<script src="appearance-rules.js" defer></script>',
           '<template id="winterScript"><script src="winter-effects.js"></script></template>')
    for name in ("appearance-renderer", "appearance"):
        change(page, f'<script src="{name}.js" defer></script>', '')
    boot = (HERE / "site" / "winter-boot.js").read_text(encoding="utf-8")
    change(page, '</body>', '<script>\n' + boot + '\n</script>\n</body>')
    change(page, '<link rel="stylesheet" href="appearance.css">',
           '<link rel="stylesheet" href="appearance.css">\n  <link rel="stylesheet" href="winter.css">')
    change(page, "<title>УТЖТ — расписание групп</title>", "<title>Тест · Снег V5.2 · УТЖТ</title>")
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
    for path in (site / "app.js", page, site / "room-survey.js"):
        text = path.read_text(encoding="utf-8")
        text = re.sub(r"""(['"])utgt-(?!desk['"])""", r"\1utgt-preview-", text)
        path.write_text(text, encoding="utf-8")
    app = site / "app.js"
    # Do not let a slow or interrupted news refresh hide the timetable.
    change(app, '      loadJSON("data/news.json").catch(function () { return { items: [] }; }),\n', '')
    change(app, '''news: r[5],
        teachers: r[6], info: r[7], rooms: r[8]''', '''teachers: r[5], info: r[6], rooms: r[7]''')
    change(app, '''function drawNews() {
    var items = (state.data.news.items || []).filter''', '''var newsRequest = 0;
  function drawNews() {
    var request = ++newsRequest, saved = false;
    getJSON("data/news.json", function () { saved = true; }).then(function (feed) {
      if (request !== newsRequest || (saved && !$("news").hidden)) return;
      if (feed && Array.isArray(feed.items)) showItems(feed.items);
    }).catch(function () {});
  }
  function showItems(rows) {
    var items = rows.filter''')
    # The pinned demo predates the fix for late desktop.js and network changes.
    # Let the initial timetable decide which day to open before redrawing it.
    for event, previous in (("utgt-desk", "state.group || state.teacher"), ("offline", "state.data")):
        change(app, f'window.addEventListener("{event}", function () {{ if ({previous}) render(); }});',
               f'window.addEventListener("{event}", function () {{ if (state.initialized && (state.group || state.teacher)) render(); }});')
    # Share a pending group request between the header, selected day and next column.
    change(app, '''return getJSON("data/groups/" + groupInfo(name).file).then(function (s) {
      state.schedules[name] = s;
      return s;
    });''', '''var schedules = state.schedules;
    schedules[name] = getJSON("data/groups/" + groupInfo(name).file).catch(function (err) {
      delete schedules[name];
      throw err;
    });
    return schedules[name];''')
    # Mirror the timetable fix while this demo still uses the frozen source.
    # A closed teacher search should not download 18 unrelated groups.
    change(app, 'if (kind === "where") $("whereInput").focus();',
           'if (kind === "where") { refreshWhere(A.moscowNow()); $("whereInput").focus(); }')
    change(app, 'state.whereT = store(WHERE_KEY) || null;', '''state.whereT = store(WHERE_KEY) || null;
    $("whereD").addEventListener("toggle", function () { if (this.open) refreshWhere(A.moscowNow()); });''')
    change(app, '$("whereD").hidden = false;', '''$("whereD").hidden = false;
    if (!$("whereD").open && !($("panel").open && $("panel").dataset.kind === "where")) return;
    state.whereFailed = false;
    if (!state.teacherList) drawWhereList();''')
    change(app, 'if (!state.teacherList) { list.innerHTML', '''if (state.whereFailed) {
      list.innerHTML = '<small role="alert">Не удалось загрузить список преподавателей.</small>' +
        '<button type="button" class="retry-where">Повторить</button>';
      return;
    }
    if (!state.teacherList) { list.innerHTML''')
    change(app, 'var b = e.target.closest("button[data-where]");',
           '''if (e.target.closest(".retry-where")) return refreshWhere(A.moscowNow());
      var b = e.target.closest("button[data-where]");''')
    change(app, '''if (!$("whereInput").value) drawWhereList();
    }, function () { drawWhereList(); });''', '''drawWhereList();
    }, function () { state.whereFailed = true; drawWhereList(); });''')
    change(app, '''if (!state.teacherList) setTimeout(function () { loadTeacherList().then(function () { if (state.pickWho !== "teacher") drawPicker(); }, function () {}); }, 600);''',
           'if (state.pickWho === "teacher" && !state.teacherList) showTeacherList();')
    # First-time visitors who choose a group or a teacher in the picker
    # should see the same date as somebody who followed a direct link.
    for kind in ("Group", "Teacher"):
        start = f'function set{kind}(name) {{'
        change(app, start, start + '\n    var first = !state.group && !state.teacher;')
        update = f'params.set("{kind.lower()}", name);\n    history.replaceState(null, "", "?" + params.toString());'
        change(app, update + '\n    render(true);', update + '\n    renderPick(first);')
    change(app, 'function render(animate) {', '''function renderPick(first) {
    if (!first || params.get("date")) return render(true);
    var now = A.moscowNow(), group = state.group, token = render.token;
    state.needsFirstDay = true;
    var day = state.teacher ? teacherDay(now.date) :
      Promise.all([scheduleFor(group), zamenaFor(now.date)]).then(function (r) {
        return build(now.date, r[0], zamenaForGroup(r[1], group));
      });
    return day.then(function (today) {
      if (outdated(token)) return;
      var last = today.items[today.items.length - 1];
      if (today.weekday === 7 || !last || (!last.startOnly && now.minutes >= last.end)) state.offset = nextOffset(now);
      render(true);
    }).catch(function () { renderFailure(token); });
  }
  function render(animate) {
    if (state.needsFirstDay && !animate) return;
    state.needsFirstDay = false;''')
    change(app, 'if (state.group || state.teacher) render(animate);',
           '''if (state.needsFirstDay) return renderPick(true);
      if (state.group || state.teacher) render(animate);''')
    # A practice block covering lessons 3–8 is three pairs on one card.
    change(app, 'var n = ag.items.length, first = ag.items[0], last = ag.items[n - 1];',
           '''var slots = {};
    ag.items.forEach(function (item) {
      (item.lessons || []).forEach(function (n) { if (n > 0) slots[Math.ceil(n / 2)] = true; });
    });
    var n = Object.keys(slots).length, first = ag.items[0], last = ag.items[ag.items.length - 1];''')
    change(app, 'return n + " " + C.plural(n, "пара", "пары", "пар") + " · " +',
           'return (n ? n + " " + C.plural(n, "пара", "пары", "пар") + " · " : "") +')
    # A worker for / belongs to production. Installing the preview's own
    # nested registration for the first time is not an update of this page.
    change(app, '!!navigator.serviceWorker.controller, reloading = false;',
           '''navigator.serviceWorker.controller &&
      navigator.serviceWorker.controller.scriptURL === new URL("sw.js", location.href).href, reloading = false;''')
    code = app.read_text(encoding="utf-8")
    code = code.replace('document.title = "Расписание УТЖТ · "', 'document.title = "Тест · Снег V5.2 · "')
    counter = code[code.index("    // Анонимный счётчик устройств"):code.index("    // Проверка интернета для значка")]
    if "fetch(COUNTER" not in counter:
        raise ValueError("Check the demo visit counter")
    code = code.replace(counter, "")
    app.write_text(re.sub(r"(?m)^  var COUNTER = .+\n", "", code), encoding="utf-8")
    worker = site / "sw.js"
    change(worker, 'utgt-__BUILD__', 'utgt-preview-__BUILD__')
    change(worker, 'return k !== CACHE;', 'return k.startsWith("utgt-preview-") && k !== CACHE;')
    change(worker, 'url.origin !== location.origin', '!url.href.startsWith(self.registration.scope)')
    # Links to a particular test build also carry ?v, but the cached page
    # lives at the root of the preview and must be available offline.
    change(worker, 'if (url.searchParams.has("v")) {',
           'if (req.mode !== "navigate" && url.searchParams.has("v")) {')
    refresh = site / "force-refresh.js"
    change(refresh, 'location.href.startsWith(r.scope)', 'r.scope === new URL("./", location.href).href')
    code = refresh.read_text(encoding="utf-8")
    old = next(line for line in code.splitlines() if 'await Promise.all(keys.filter' in line)
    change(refresh, old, """        await Promise.all(keys.filter(k => k.startsWith('utgt-preview-')).map(k => caches.delete(k)));""")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
