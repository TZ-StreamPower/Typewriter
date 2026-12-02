#!/usr/bin/env python3
"""Serve ./dist (ONLY) on the LAN so an iPhone on the same Wi-Fi can open the preview.

Usage: python tools/build_preview.py && python tools/serve_preview.py [port]   (default port 8001)
Prints the URL, an ASCII QR code, and writes .work/qr-local.png. Nothing outside dist/ is reachable.
"""
import functools, http.server, pathlib, socket, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIST = ROOT / "dist"
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8001
HOST = sys.argv[2] if len(sys.argv) > 2 else "0.0.0.0"      # pass 127.0.0.1 for local-only testing


def lan_ip() -> str:
    """IPv4 of the interface that owns the default route (connecting a UDP socket sends no packets)."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    finally:
        s.close()


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")          # always serve the latest build while iterating
        super().end_headers()

    def list_directory(self, path):                             # no directory listings
        self.send_error(404)


def main() -> None:
    if not (DIST / "index.html").exists():
        sys.exit("dist/ missing: run python tools/build_preview.py first")
    ip = lan_ip()
    url = f"http://{ip}:{PORT}/"
    try:
        import qrcode
        qr = qrcode.QRCode(border=2); qr.add_data(url); qr.make(fit=True)
        out = ROOT / ".work"; out.mkdir(exist_ok=True)
        qr.make_image(fill_color="black", back_color="white").save(out / "qr-local.png")
        m = qr.get_matrix()                                  # plain ASCII: Windows consoles (gbk) cannot print block glyphs
        print(chr(10).join("".join("##" if c else "  " for c in row) for row in m))
    except ImportError:
        print("(pip install qrcode to print a QR code)")
    print(f"Serving {DIST} on {HOST}:{PORT}\nOpen on the iPhone (same Wi-Fi): {url}\nCtrl+C to stop.", flush=True)
    handler = functools.partial(Handler, directory=str(DIST))
    with http.server.ThreadingHTTPServer((HOST, PORT), handler) as srv:
        srv.serve_forever()


if __name__ == "__main__":
    main()
