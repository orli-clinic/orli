"""A made-up clinic's website for the tour's booking clip (site-desktop), with
the real widget embedded, all on one origin so the recording script can
reach into the widget's frame. "/" and the site's own files are served from
this folder; the API's paths go to the tour stack's API (127.0.0.1:8000);
everything else (embed.js, /widget/, Vite's modules) to the widget's dev
server (127.0.0.1:5175). Local only: binds 127.0.0.1. The photo is a free Unsplash
photo (photo-1629909613654); the clinic, its doctor and its number are made up.

    python -I tools/tour-demo-site/proxy.py 8898
"""

import http.client
import mimetypes
import pathlib
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HERE = pathlib.Path(__file__).resolve().parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8898
API = ("127.0.0.1", 8000)
WIDGET = ("127.0.0.1", 5175)
API_PREFIXES = ("/clinics", "/health", "/manage", "/f/", "/o/", "/c/")
LOCAL = {"/": "index.html", "/index.html": "index.html", "/heebo-hebrew.woff2": "../../assets/fonts/heebo-v28-hebrew.woff2", "/heebo-latin.woff2": "../../assets/fonts/heebo-v28-latin.woff2", "/clinic.jpg": "clinic.jpg"}
HOP = {"connection", "keep-alive", "transfer-encoding", "upgrade", "proxy-connection", "te", "trailer"}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):  # quiet
        pass

    def _local(self, name):
        data = (HERE / name).read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mimetypes.guess_type(name)[0] or "application/octet-stream")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(data)

    def _forward(self):
        path_only = self.path.split("?", 1)[0]
        if self.command == "GET" and path_only in LOCAL:
            return self._local(LOCAL[path_only])
        host, port = API if path_only.startswith(API_PREFIXES) else WIDGET
        length = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(length) if length else None
        headers = {k: v for k, v in self.headers.items() if k.lower() not in HOP and k.lower() != "host"}
        headers["Host"] = f"{host}:{port}"
        for k in ("If-None-Match", "If-Modified-Since", "Accept-Encoding"):
            headers.pop(k, None)
        conn = http.client.HTTPConnection(host, port, timeout=60)
        try:
            conn.request(self.command, self.path, body=body, headers=headers)
            reply = conn.getresponse()
            data = reply.read()
        except OSError as error:
            self.send_error(502, str(error))
            return
        finally:
            conn.close()
        if (host, port) == WIDGET and b"127.0.0.1:8000" in data:
            # The widget's build names the API's own address; through here it
            # is this origin, so the calls stay same-origin (no CORS).
            data = data.replace(b"http://127.0.0.1:8000", f"http://127.0.0.1:{PORT}".encode())
        self.send_response(reply.status, reply.reason)
        for key, value in reply.getheaders():
            if key.lower() not in HOP and key.lower() != "content-length":
                self.send_header(key, value)
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    do_GET = do_POST = do_PUT = do_PATCH = do_DELETE = do_HEAD = do_OPTIONS = _forward


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
