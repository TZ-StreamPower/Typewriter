#!/usr/bin/env python3
"""Publish ./dist-experimental to gh-pages under /experimental/ WITHOUT touching the stable preview at the root.

Isolated temp repo based on the existing origin/gh-pages (history preserved); only the `experimental/` directory is
replaced; every other path must be byte-identical afterwards or the script aborts. Normal push, never forced.
Usage: python tools/deploy_experimental.py [--dry-run]   (requires committed sources)
"""
import pathlib, shutil, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
DRY = "--dry-run" in sys.argv


def git(*a, cwd=ROOT):
    r = subprocess.run(["git", *a], cwd=cwd, capture_output=True, text=True)
    if r.returncode:
        sys.exit(f"git {' '.join(a)} failed:\n{r.stderr or r.stdout}")
    return r.stdout.strip()


def main():
    dirty = git("status", "--porcelain", "--", "preview", "tools/build_experimental.py", "Typewriter/Resources/Sounds")
    if dirty:
        sys.exit("Commit sources first:\n" + dirty)
    sha, branch = git("rev-parse", "HEAD"), git("rev-parse", "--abbrev-ref", "HEAD")
    subprocess.run([sys.executable, str(ROOT / "tools" / "build_experimental.py")], check=True, stdout=subprocess.DEVNULL)
    with tempfile.TemporaryDirectory(prefix="pages-exp-") as tmp:
        t = pathlib.Path(tmp)
        git("init", "-q", "-b", "gh-pages", cwd=t)
        git("remote", "add", "origin", git("remote", "get-url", "origin"), cwd=t)
        git("fetch", "-q", "origin", "gh-pages", cwd=t)
        git("reset", "-q", "--hard", "FETCH_HEAD", cwd=t)
        shutil.rmtree(t / "experimental", ignore_errors=True)
        shutil.copytree(ROOT / "dist-experimental", t / "experimental")
        git("add", "-A", cwd=t)
        changed = git("diff", "--cached", "--name-status", cwd=t).splitlines()
        bad = [c for c in changed if not c.split("\t", 1)[1].startswith("experimental/")]
        if bad:
            sys.exit("Refusing: change outside experimental/:\n" + "\n".join(bad))
        if not changed:
            print("experimental/ already up to date."); return
        git("commit", "-q", "-m", f"Deploy experimental preview to /experimental/ from {sha[:10]} ({branch})\n\nStable preview at the root is untouched.", cwd=t)
        print("gh-pages commit:", git("rev-parse", "HEAD", cwd=t), "| source:", sha)
        if DRY:
            print("--dry-run:", len(changed), "paths changed, none outside experimental/"); return
        r = subprocess.run(["git", "push", "origin", "gh-pages"], cwd=t, capture_output=True, text=True)
        print(r.stdout, r.stderr)
        sys.exit(r.returncode)


if __name__ == "__main__":
    main()
