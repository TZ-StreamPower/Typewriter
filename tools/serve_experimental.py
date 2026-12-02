#!/usr/bin/env python3
"""Serve ./dist-experimental under the SAME sub-path it will have on GitHub Pages (/Typewriter/experimental/), so
broken relative paths show up locally. Only dist-experimental is reachable.
Usage: python tools/build_experimental.py && python tools/serve_experimental.py [port] [host]   (default 8002, 0.0.0.0)
"""
import functools, http.server, pathlib, socket, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist-experimental"
PREFIX = "/Typewriter/experimental/"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8002
HOST = sys.argv[2] if len(sys.argv) > 2 else "0.0.0.0"


def lan_ip() -> str:
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1)); return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        path = path.split("?", 1)[0].split("#", 1)[0]
        if not path.startswith(PREFIX):
            return str(DIST / "__missing__")
        return super().translate_path("/" + path[len(PREFIX):])

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def log_message(self, *a):
        pass


if __name__ == "__main__":
    if not (DIST / "index.html").exists():
        sys.exit("dist-experimental missing: run python tools/build_experimental.py first")
    print(f"Serving {DIST}\n  local: http://127.0.0.1:{PORT}{PREFIX}\n  phone: http://{lan_ip()}:{PORT}{PREFIX}   (same Wi-Fi)\nCtrl+C to stop.", flush=True)
    with http.server.ThreadingHTTPServer((HOST, PORT), functools.partial(Handler, directory=str(DIST))) as srv:
        srv.serve_forever()
