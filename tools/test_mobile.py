#!/usr/bin/env python3
"""Simulated-mobile tests of the standalone preview (Playwright: Chromium + WebKit, touch + mobile emulation).

THIS IS NOT iPhone TESTING. It emulates viewport, touch and user agent; it cannot reproduce iOS Safari's
real keyboard, safe areas, audio session, rubber-banding or performance. See docs/MOBILE_PREVIEW.md.

Usage: python tools/test_mobile.py [base_url] [shots_dir]
"""
import json, pathlib, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8011/"
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT / ".work" / "mobile-shots"
SHOTS.mkdir(parents=True, exist_ok=True)
VIEWPORTS = [(375, 812), (390, 844), (393, 852), (430, 932)]
KEYBOARD = 291          # approx. iOS keyboard height (pt) used to emulate the visible area above it
TEXT = "This is a sample page for layout testing. It wraps by word.\nSecond paragraph here"
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1"

results, failures = [], []


def check(name, ok, detail=""):
    results.append({"check": name, "ok": bool(ok), "detail": detail})
    if not ok:
        failures.append(f"{name}: {detail}")


def rect(page, sel):
    return page.evaluate("""(s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect();
        return {l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height}; }""", sel)


def run(pw, engine, w, h):
    tag = f"{engine}-{w}x{h}"
    browser = getattr(pw, engine).launch()
    ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=UA)
    page = ctx.new_page()
    errors = []
    page.on("console", lambda m: errors.append(f"console.{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    page.on("requestfailed", lambda r: errors.append(f"requestfailed: {r.url}"))
    page.on("response", lambda r: errors.append(f"http {r.status}: {r.url}") if r.status >= 400 else None)
    page.add_init_script("""window.__cls = 0; try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; })
        .observe({type: 'layout-shift', buffered: true}); } catch (e) {}""")
    page.goto(BASE, wait_until="load")
    page.wait_for_timeout(300)

    # --- home ---
    check(f"{tag} native input mode (coarse pointer)", page.evaluate("window.__ref.native") is True)
    check(f"{tag} no horizontal overflow (home)", page.evaluate("document.documentElement.scrollWidth <= innerWidth && document.body.scrollWidth <= innerWidth"))
    check(f"{tag} viewport meta blocks zoom", "user-scalable=no" in page.evaluate("document.querySelector('meta[name=viewport]').content"))
    page.screenshot(path=str(SHOTS / f"{tag}_1-home.png"))

    # --- open the editor with a real tap ---
    page.tap("#plus")
    page.wait_for_timeout(500)
    st = page.evaluate("({view: window.__ref.state.view, kb: window.__ref.state.kb, focused: document.activeElement && document.activeElement.id, kbDisp: getComputedStyle(document.querySelector('#kb')).display})")
    check(f"{tag} tap + opens editor", st["view"] == "editor", str(st))
    check(f"{tag} native input focused (OS keyboard would open)", st["focused"] == "ti", str(st))
    check(f"{tag} drawn keyboard hidden (no duplicate keyboard)", st["kbDisp"] == "none", str(st))
    has_audio = page.evaluate("typeof (window.AudioContext || window.webkitAudioContext) !== 'undefined'")
    if has_audio:
        check(f"{tag} AudioContext unlocked by first tap", page.evaluate("window.__ref.sound.ctx && window.__ref.sound.ctx.state") == "running",
              str(page.evaluate("window.__ref.sound.ctx && window.__ref.sound.ctx.state")))
    else:
        results.append({"check": f"{tag} AudioContext unlock", "ok": True, "detail": "SKIPPED: this Playwright engine has no Web Audio"})

    # --- emulate the OS keyboard: visible area shrinks by the keyboard height ---
    page.set_viewport_size({"width": w, "height": h - KEYBOARD})
    page.wait_for_timeout(500)
    page.keyboard.type(TEXT, delay=8)
    page.wait_for_timeout(400)
    n = page.evaluate("window.__ref.state.items.length")
    check(f"{tag} typed text reaches the page model", n == len(TEXT), f"{n} vs {len(TEXT)}")
    check(f"{tag} counter text", page.inner_text("#counter") == f"{len(TEXT)} / 3,000", page.inner_text("#counter"))
    check(f"{tag} glyphs drawn", page.evaluate("document.querySelectorAll('#glyphs .g').length") >= len(TEXT))
    if has_audio:
        check(f"{tag} sound buffers loaded", page.evaluate("Object.keys(window.__ref.sound.buf).length") == 6, str(page.evaluate("Object.keys(window.__ref.sound.buf)")))
    vh = h - KEYBOARD
    parts = {s: rect(page, s) for s in ("#header", "#paper", "#rail", "#carriage", "#toolbar")}
    inside = all(r and r["l"] >= -1 and r["r"] <= w + 1 and r["t"] >= -1 and r["b"] <= vh + 1 for k, r in parts.items() if k != "#carriage")
    check(f"{tag} header/paper/rail/toolbar inside the visible area above the keyboard", inside, json.dumps({k: (round(v['t']), round(v['b'])) for k, v in parts.items() if v}))
    check(f"{tag} toolbar does not overlap rail", parts["#toolbar"]["t"] >= parts["#rail"]["b"] + 4, f"{parts['#toolbar']['t']:.0f} vs {parts['#rail']['b']:.0f}")
    check(f"{tag} paper starts below header", parts["#paper"]["t"] >= parts["#header"]["b"] - 4, f"{parts['#paper']['t']:.0f} vs {parts['#header']['b']:.0f}")
    lines_visible = page.evaluate("""() => { const p = document.querySelector('#paper').getBoundingClientRect(); const ys = new Set();
        document.querySelectorAll('#glyphs .g').forEach(g => { const r = g.getBoundingClientRect(); if (g.style.display !== 'none' && r.top >= p.top - 1 && r.bottom <= p.bottom + 1) ys.add(Math.round(r.top / 10)); });
        return ys.size; }""")
    check(f"{tag} >=3 text lines visible above the rail with the keyboard up", lines_visible >= 3, str(lines_visible))
    check(f"{tag} no horizontal overflow (editor)", page.evaluate("document.documentElement.scrollWidth <= innerWidth && window.scrollX === 0"))
    check(f"{tag} page not scrolled / not zoomed", page.evaluate("window.scrollY === 0 && (!visualViewport || visualViewport.scale === 1)"))
    page.screenshot(path=str(SHOTS / f"{tag}_2-editor-keyboard-up.png"))

    # --- lamp mode ---
    page.tap(".t[data-id=lamp]")
    page.wait_for_timeout(500)
    check(f"{tag} lamp mode toggles dark", page.evaluate("document.querySelector('#screen').classList.contains('dark')"))
    cone = page.evaluate("(() => { const b = document.querySelector('#heart').getBBox(); return {w: b.width, h: b.height}; })()")
    check(f"{tag} lamp cone has geometry", cone["w"] > 50 and cone["h"] > 50, str(cone))
    page.screenshot(path=str(SHOTS / f"{tag}_3-lamp.png"))
    page.tap(".t[data-id=lamp]")
    page.wait_for_timeout(200)
    focus_kept = page.evaluate("document.activeElement && document.activeElement.id === 'ti' && window.__ref.state.kb === true")

    # --- keyboard dismissed -> full-height editor, then back home ---
    page.set_viewport_size({"width": w, "height": h})
    page.tap(".t[data-id=collapse]")
    page.wait_for_timeout(500)
    check(f"{tag} toolbar taps keep the input focused (keyboard stays open)", focus_kept, str(focus_kept))
    check(f"{tag} collapse hides keyboard state", page.evaluate("window.__ref.state.kb") is False)
    page.screenshot(path=str(SHOTS / f"{tag}_4-editor-no-keyboard.png"))
    page.tap("#back")
    page.wait_for_timeout(300)
    check(f"{tag} back returns home", page.evaluate("window.__ref.state.view") == "home")

    cls = page.evaluate("window.__cls")
    check(f"{tag} cumulative layout shift < 0.1", cls < 0.1, f"{cls:.4f}")
    real = [e for e in errors if "favicon" not in e]
    check(f"{tag} no console errors / failed requests", not real, "; ".join(real[:4]))
    ctx.close(); browser.close()


with sync_playwright() as pw:
    for engine in ("chromium", "webkit"):
        for (w, h) in VIEWPORTS:
            try:
                run(pw, engine, w, h)
            except Exception as e:                      # keep going; report as a failure
                check(f"{engine}-{w}x{h} test run completed", False, repr(e)[:300])

passed = sum(r["ok"] for r in results)
print(f"{passed}/{len(results)} checks passed")
for f in failures:
    print("FAIL", f)
(ROOT / ".work" / "mobile-test-results.json").write_text(json.dumps(results, indent=1), encoding="utf-8")
sys.exit(1 if failures else 0)
