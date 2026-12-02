#!/usr/bin/env python3
"""Publish ./dist to the `gh-pages` branch WITHOUT touching the working repository, its branches or its index.

How: build dist (whitelist only) -> create a throw-away git repo in a temp dir -> (if origin already has gh-pages,
base the new commit on it so history is preserved) -> commit -> normal (never forced) push of gh-pages.

Usage: python tools/deploy_pages.py [--dry-run]
Requires: a clean tree for the files that feed dist (so the deployed SHA really is the deployed source), working git push auth.
"""
import pathlib, shutil, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DRY = "--dry-run" in sys.argv


def git(*args, cwd=ROOT, check=True):
    r = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if check and r.returncode:
        sys.exit(f"git {' '.join(args)} failed:\n{r.stderr or r.stdout}")
    return r.stdout.strip()


def main() -> None:
    sources = ["preview/reference", "Typewriter/Resources/Sounds", "tools/build_preview.py"]
    dirty = git("status", "--porcelain", "--", *sources)
    if dirty:
        sys.exit("Uncommitted changes in files that feed dist; commit first:\n" + dirty)
    src_sha, src_branch = git("rev-parse", "HEAD"), git("rev-parse", "--abbrev-ref", "HEAD")
    url = git("remote", "get-url", "origin")
    subprocess.run([sys.executable, str(ROOT / "tools" / "build_preview.py")], check=True, stdout=subprocess.DEVNULL)
    dist = ROOT / "dist"

    with tempfile.TemporaryDirectory(prefix="pages-") as tmp:
        t = pathlib.Path(tmp)
        git("init", "-q", "-b", "gh-pages", cwd=t)
        git("remote", "add", "origin", url, cwd=t)
        has_remote = bool(git("ls-remote", "--heads", "origin", "gh-pages", cwd=t))
        if has_remote:
            git("fetch", "-q", "origin", "gh-pages", cwd=t)
            git("reset", "-q", "--soft", "FETCH_HEAD", cwd=t)
            git("reset", "-q", cwd=t)
        for item in t.iterdir():
            if item.name != ".git":
                shutil.rmtree(item) if item.is_dir() else item.unlink()
        shutil.copytree(dist, t, dirs_exist_ok=True)
        git("add", "-A", cwd=t)
        if not git("status", "--porcelain", cwd=t):
            print("gh-pages already up to date; nothing to deploy.")
            return
        git("commit", "-q", "-m", f"Deploy mobile preview from {src_sha[:10]} ({src_branch})\n\nStandalone static build only (index.html, css, js, synthesised sounds).", cwd=t)
        print("gh-pages commit:", git("rev-parse", "HEAD", cwd=t), "| source:", src_sha, f"({src_branch})")
        print(git("ls-tree", "-r", "--name-only", "HEAD", cwd=t))
        if DRY:
            print("--dry-run: not pushing.")
            return
        out = subprocess.run(["git", "push", "origin", "gh-pages"], cwd=t, capture_output=True, text=True)   # no --force
        print(out.stdout, out.stderr)
        if out.returncode:
            sys.exit("push failed")


if __name__ == "__main__":
    main()
