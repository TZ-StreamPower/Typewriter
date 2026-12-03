#!/usr/bin/env python3
"""Simulated-mobile end-to-end test of the experimental preview (Playwright, Chromium + WebKit, touch emulation).
THIS IS NOT iPhone TESTING: it cannot reproduce iOS Safari's keyboard, IME, audio session or performance.
Usage: python tools/test_experimental.py [base_url] [shots_dir]   (base default http://127.0.0.1:8002/Typewriter/experimental/)
"""
import pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8002/Typewriter/experimental/").rstrip("/") + "/"
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / ".work" / "exp-shots"
SHOTS.mkdir(parents=True, exist_ok=True)
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"
fails, passed = [], 0


def check(name, ok, detail=""):
    global passed
    if ok:
        passed += 1
    else:
        fails.append(f"{name}: {detail}")


def texts(page):
    return page.evaluate("() => __mt.comp.blocks.map(b => b.ch || '_').join('')")


def settle(page, stage):
    page.wait_for_function("(s) => __mt.S.stage === s && !__mt.S.busy", arg=stage, timeout=15000)
    page.wait_for_timeout(250)


def run(pw, engine, w, h):
    tag = f"{engine}-{w}x{h}"
    b = getattr(pw, engine).launch()
    ctx = b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA, accept_downloads=True)
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)

    # --- mode selection ---
    page.goto(BASE)
    page.wait_for_selector("a.west")
    check(f"{tag} modes: two entries", page.locator("main a").count() == 2)
    page.click("#openStudioArch")
    page.wait_for_selector("#studioArch:not([hidden])")
    check(f"{tag} studio archive drawer opens", page.locator("#studioArch").is_visible())
    page.click("#saClose")
    page.screenshot(path=str(SHOTS / f"{tag}-0-modes.png"))

    # --- Western still works (regression + V3 archive/export/find) ---
    page.click("a.west")
    page.wait_for_selector("#screen")
    check(f"{tag} western url", page.url.endswith("/western/"), page.url)
    check(f"{tag} western home shows modes link", page.locator("#modes").is_visible())
    page.click("#plus")
    page.wait_for_timeout(500)
    page.evaluate("__ref.type('Hello studio world')")
    page.wait_for_timeout(200)
    page.click(".t[data-id='find']")
    page.fill("#findInput", "studio")
    page.wait_for_timeout(120)
    check(f"{tag} western find highlights hit", page.inner_text("#findCount").startswith("1") and page.locator(".g.hit").count() == 6, page.inner_text("#findCount"))
    page.click("#findClose")
    page.click("#share")
    with page.expect_download() as wdl:
        page.click("[data-export='png']")
    check(f"{tag} western export png", wdl.value.suggested_filename.endswith(".png"), wdl.value.suggested_filename)
    page.click(".t[data-id='box']")
    page.wait_for_timeout(150)
    check(f"{tag} western archive lists typed page", page.locator("#archList .arch-item").count() >= 1)
    page.click("#archClose")
    page.screenshot(path=str(SHOTS / f"{tag}-1-western.png"))
    check(f"{tag} western has no errors", not errors, str(errors))
    page.goto(BASE + "western/")
    page.click("#modes")
    page.wait_for_selector("a.zh")
    check(f"{tag} modes link returns to selection", page.url == BASE, page.url)

    # --- Movable type ---
    page.click("a.zh")
    page.wait_for_selector("#frame")
    page.wait_for_function("window.__mt")
    page.evaluate("localStorage.removeItem('typewriter.movable.v1')")
    page.reload()
    page.wait_for_function("window.__mt")
    check(f"{tag} movable url", page.url.endswith("/movable/"), page.url)
    check(f"{tag} demo vocabulary labelled incomplete", page.evaluate("__mt.lexicon.complete") is False and "demonstration" in page.inner_text(".note").lower())
    page.click("#ime")
    page.keyboard.type("nihao", delay=20)
    check(f"{tag} candidates appear", page.locator("#cands .chip").count() > 0 and page.locator("#cands .chip").first.inner_text().startswith("你好"), page.locator("#cands").inner_text())
    check(f"{tag} nothing printed while buffer pending", texts(page) == "")
    page.screenshot(path=str(SHOTS / f"{tag}-2-candidates.png"))
    page.keyboard.press("Space")
    page.wait_for_timeout(150)
    check(f"{tag} space picks first", texts(page) == "你好", texts(page))
    page.keyboard.type("zhongguo", delay=10)
    page.keyboard.press("2")
    page.wait_for_timeout(150)
    check(f"{tag} digit picks 2nd candidate", len(texts(page)) == 3 and texts(page).startswith("你好"), texts(page))
    check(f"{tag} partial pick leaves remainder in buffer", page.input_value("#ime") == "guo" and texts(page) == "你好中", page.input_value("#ime") + texts(page))
    page.keyboard.press("Escape")
    page.keyboard.press("Backspace")
    page.keyboard.press("Backspace")
    page.wait_for_timeout(150)
    check(f"{tag} backspace removes blocks", texts(page) == "你", texts(page))
    page.keyboard.type("zhongguo", delay=10)
    page.keyboard.press("Enter")
    page.wait_for_timeout(200)
    check(f"{tag} word candidate", texts(page).endswith("中国"), texts(page))

    # tap candidate chip + library tap
    page.keyboard.type("huo", delay=10)
    page.locator("#cands .chip").first.click()
    page.wait_for_timeout(150)
    page.click(".tab[data-tab=lib]")
    page.wait_for_selector("#lib .chip")
    page.click("#groups [data-group=z]")
    page.locator("#lib .chip").first.click()
    page.wait_for_timeout(150)
    n_before = len(texts(page))
    check(f"{tag} library tap places a block", n_before >= 5, texts(page))
    page.screenshot(path=str(SHOTS / f"{tag}-3-library.png"))

    # drag a library chip into the frame at the first cell
    chip = page.locator("#lib .chip").nth(1)
    cb = chip.bounding_box()
    bed = page.locator("#bed").bounding_box()
    first = texts(page)[0]
    page.mouse.move(cb["x"] + 20, cb["y"] + 20)
    page.mouse.down()
    page.mouse.move(cb["x"] + 20, cb["y"] - 30, steps=4)
    page.mouse.move(bed["x"] + 10, bed["y"] + 10, steps=8)
    page.mouse.up()
    page.wait_for_timeout(300)
    check(f"{tag} drag-and-drop inserts at slot 0", len(texts(page)) == n_before + 1 and texts(page)[0] != first, texts(page))

    # select first block -> move later / spacer / undo
    page.locator(".blk[aria-label$='position 1']").click()
    page.wait_for_timeout(200)
    check(f"{tag} selection shows actions", page.locator("#actions").is_visible())
    t0 = texts(page)
    page.click("#aNext")
    page.wait_for_timeout(200)
    check(f"{tag} move later", texts(page)[1] == t0[0] and texts(page)[0] == t0[1], t0 + " -> " + texts(page))
    page.click("#undo")
    page.wait_for_timeout(200)
    check(f"{tag} undo", texts(page) == t0, texts(page))
    page.locator(".blk[aria-label$='position 1']").click()
    page.wait_for_timeout(100)
    if not page.locator("#actions").is_visible():
        page.locator(".blk[aria-label$='position 1']").click()
        page.wait_for_timeout(100)
    page.click("#aQuad")
    page.wait_for_timeout(200)
    check(f"{tag} blank spacer", "_" in texts(page), texts(page))
    page.click("#undo")
    page.wait_for_timeout(200)

    # script + direction
    page.click("[data-script=t]")
    page.wait_for_timeout(250)
    check(f"{tag} traditional conversion", "國" in texts(page), texts(page))
    page.click("[data-script=s]")
    page.click("[data-dir=v]")
    page.wait_for_timeout(600)
    first_box = page.locator(".blk[aria-label$='position 1']").bounding_box()
    bed = page.locator("#bed").bounding_box()
    check(f"{tag} vertical: first block at top-right", first_box["x"] > bed["x"] + bed["width"] * 0.6 and first_box["y"] < bed["y"] + 10, str(first_box))
    page.screenshot(path=str(SHOTS / f"{tag}-4-vertical.png"))
    page.click("[data-dir=h]")
    page.wait_for_timeout(500)
    page.click("[data-script=t]")
    page.wait_for_timeout(300)
    page.screenshot(path=str(SHOTS / f"{tag}-4b-traditional.png"))
    page.click("[data-script=s]")
    page.wait_for_timeout(200)

    # --- ink ---
    page.click("#toInk")
    settle(page, "ink")
    first_box = page.locator(".blk[aria-label$='position 1']").bounding_box()
    bed = page.locator("#bed").bounding_box()
    check(f"{tag} forme mirrored: first block at right", first_box["x"] > bed["x"] + bed["width"] * 0.6, str(first_box))
    check(f"{tag} glyph mirrored", page.evaluate("getComputedStyle(document.querySelector('.blk .g')).transform") not in ("none", "matrix(1, 0, 0, 1, 0, 0)"))
    check(f"{tag} paper step locked until inked", page.locator("#toPaper").is_disabled())
    page.screenshot(path=str(SHOTS / f"{tag}-5-forme-clean.png"))
    bb = page.locator("#bed").bounding_box()
    page.mouse.move(bb["x"] + 4, bb["y"] + 10)
    page.mouse.down()
    page.mouse.move(bb["x"] + bb["width"] / 2, bb["y"] + 10, steps=10)
    page.screenshot(path=str(SHOTS / f"{tag}-5b-brushing.png"))
    page.mouse.move(bb["x"] + bb["width"] - 4, bb["y"] + 10, steps=10)
    page.mouse.up()
    check(f"{tag} manual brush inks blocks", page.evaluate("__mt.S.ink.some(v => v > 0.3)"))
    page.click("#autoInk")
    settle(page, "ink")
    check(f"{tag} auto ink unlocks paper", page.locator("#toPaper").is_enabled())
    page.screenshot(path=str(SHOTS / f"{tag}-6-inked.png"))

    # --- paper + press ---
    page.click("#toPaper")
    settle(page, "press")
    page.screenshot(path=str(SHOTS / f"{tag}-7-paper.png"))
    check(f"{tag} lift locked until rubbed", page.locator("#toLift").is_disabled())
    sb = page.locator("#sheet").bounding_box()
    page.mouse.move(sb["x"] + 30, sb["y"] + sb["height"] / 2)
    page.mouse.down()
    page.mouse.move(sb["x"] + sb["width"] / 2, sb["y"] + sb["height"] / 2, steps=8)
    page.screenshot(path=str(SHOTS / f"{tag}-7b-rubbing.png"))
    page.mouse.up()
    page.click("#autoPress")
    settle(page, "press")
    check(f"{tag} rubbing unlocks lift", page.locator("#toLift").is_enabled())
    page.screenshot(path=str(SHOTS / f"{tag}-8-rubbed.png"))
    page.click("#toLift")
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS / f"{tag}-9-peeling.png"))
    settle(page, "print")
    page.wait_for_timeout(500)
    page.screenshot(path=str(SHOTS / f"{tag}-10-print.png"))
    ink = page.evaluate("__mt.inkPixels()")
    check(f"{tag} print has ink", ink > 3000, str(ink))
    # orientation: the first reading-order glyph sits at the START (left) of line 1 in a horizontal layout
    q = page.evaluate("""() => { const c = document.getElementById('printCanvas'), g = c.getContext('2d'), W = c.width, cell = W / 1.14 / 6, off = (W - W / 1.14) / 2;
        const dark = (col) => { const d = g.getImageData(off + col * cell, off, cell, cell).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] < 90) n++; return n; };
        return __mt.comp.blocks.map((b, i) => i < 6 ? dark(i) : 0).slice(0, 6); }""")
    n_glyph = min(6, len(texts(page)))
    check(f"{tag} print upright: glyph cells in reading order, rest empty", all(v > 150 for v in q[:n_glyph]) and all(v == 0 for v in q[n_glyph:]), str(q))
    with page.expect_download() as dl:
        page.click("#save")
    name = dl.value.suggested_filename
    check(f"{tag} export png", name.endswith(".png"), name)
    dl.value.save_as(str(SHOTS / f"{tag}-export.png"))

    # --- persistence ---
    saved = texts(page)
    page.reload()
    page.wait_for_function("window.__mt")
    check(f"{tag} persistence", texts(page) == saved, texts(page) + " vs " + saved)

    # --- again / back (re-enter the print stage first) ---
    page.click("#toInk")
    settle(page, "ink")
    page.click("#autoInk")
    settle(page, "ink")
    page.click("#toPaper")
    settle(page, "press")
    page.click("#autoPress")
    settle(page, "press")
    page.click("#toLift")
    settle(page, "print")
    page.click("#again")
    settle(page, "ink")
    check(f"{tag} another copy returns to ink", page.locator("#toPaper").is_disabled())
    page.click("[data-p=ink] [data-back]")
    settle(page, "set")
    check(f"{tag} back to typesetting", page.locator("#toInk").is_visible())

    # --- V3 movable archive + vertical punctuation ---
    page.click("#archiveBtn")
    page.wait_for_selector("#archive:not([hidden])")
    check(f"{tag} movable archive lists finished print", page.locator("#archList .arch-item").count() >= 1)
    page.click("#archClose")
    page.click("#clear")
    page.evaluate("__mt.comp.insertMany(0, ['“', '春', '”', '，']); document.querySelector('[data-dir=v]').click();")
    page.wait_for_timeout(200)
    check(f"{tag} vertical punctuation converts on dir toggle", texts(page) == "﹁春﹂︐", texts(page))
    page.click("[data-dir=h]")
    page.wait_for_timeout(150)
    check(f"{tag} horizontal punctuation restores on dir toggle", texts(page) == "“春”，", texts(page))

    # --- IME composition via CDP (Chromium only) ---
    if engine == "chromium":
        page.evaluate("document.querySelector('#clear').click()")
        page.click("#ime")
        cdp = ctx.new_cdp_session(page)
        cdp.send("Input.imeSetComposition", {"text": "ni", "selectionStart": 2, "selectionEnd": 2})
        page.wait_for_timeout(100)
        check(f"{tag} IME: composing text not printed", texts(page) == "", texts(page))
        cdp.send("Input.insertText", {"text": "你"})
        page.wait_for_timeout(200)
        check(f"{tag} IME: commit prints one block", texts(page) == "你", texts(page))
        cdp.send("Input.imeSetComposition", {"text": "hao", "selectionStart": 3, "selectionEnd": 3})
        page.wait_for_timeout(100)
        check(f"{tag} IME: second composition pending", texts(page) == "你", texts(page))
        cdp.send("Input.insertText", {"text": "hao"})            # an IME committing raw Latin must NOT print blocks
        page.wait_for_timeout(200)
        check(f"{tag} IME: raw Latin commit never becomes blocks", texts(page) == "你", texts(page))
        page.fill("#ime", "")

    # --- layout bounds (keyboard-sized visible area emulation) ---
    page.set_viewport_size({"width": w, "height": 520})
    page.wait_for_timeout(500)
    fb = page.locator("#frame").bounding_box()
    pb = page.locator("#panel").bounding_box()
    check(f"{tag} short viewport: frame above panel", fb["y"] + fb["height"] <= pb["y"] + 1 and fb["y"] >= 0, f"{fb} {pb}")
    page.screenshot(path=str(SHOTS / f"{tag}-11-short.png"))
    check(f"{tag} no console errors", not errors, str(errors[:3]))
    b.close()


with sync_playwright() as pw:
    for engine, w, h in [("chromium", 390, 844), ("webkit", 390, 844), ("chromium", 375, 667), ("chromium", 430, 932)]:
        try:
            run(pw, engine, w, h)
        except Exception as e:  # noqa: BLE001
            fails.append(f"{engine}-{w}x{h} CRASH: {type(e).__name__}: {str(e)[:400]}")
print(f"passed {passed}, failed {len(fails)}")
for f in fails:
    print("FAIL", f)
sys.exit(1 if fails else 0)
