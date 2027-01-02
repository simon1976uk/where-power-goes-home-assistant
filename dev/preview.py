"""A look at the panel and cards without Home Assistant: python3 dev/preview.py, then http://localhost:8790

It runs the integration's own display.py against the live site, behind a small stand-in for Home Assistant.
"""
import asyncio
import importlib.util
import json
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Lock
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).parent
PART = HERE.parent / "custom_components" / "where_power_goes"
spec = importlib.util.spec_from_file_location("display", PART / "display.py")
display = importlib.util.module_from_spec(spec)
spec.loader.exec_module(display)
SITE, HAD, LOCK = "https://wherepowergoes.co.uk", {}, Lock()


def ask(path):
    with urllib.request.urlopen(urllib.request.Request(f"{SITE}/{path}", headers={"User-Agent": "where-power-goes-preview"}), timeout=30) as reply:
        return json.load(reply)


async def get(path):
    return await asyncio.get_running_loop().run_in_executor(None, ask, f"api/v1/{path}")


async def figures(region):
    return await display.gather(get, {f["id"]: f for f in (await get("figures"))["figures"]}, region)


def shared(name, seconds, make):
    with LOCK:
        if name not in HAD or time.time() - HAD[name][0] > seconds:
            HAD[name] = (time.time(), json.dumps(make()).encode())
        return HAD[name][1]


class Preview(SimpleHTTPRequestHandler):
    def do_GET(self):
        url = urlparse(self.path)
        if url.path == "/":
            return self.say((HERE / "preview.html").read_bytes(), "text/html; charset=utf-8")
        if url.path.startswith("/where_power_goes/"):
            name = url.path.rsplit("/", 1)[-1]
            file = next((f for f in (PART / "www").iterdir() if f.name == name and f.is_file()), None)
            if not file:
                return self.send_error(404)
            kind = {".js": "text/javascript", ".woff2": "font/woff2"}.get(file.suffix, "text/plain")
            return self.say(file.read_bytes(), kind)
        try:
            if url.path == "/ws/display":
                region = parse_qs(url.query).get("region", ["none"])[0]
                return self.say(shared(region, 280, lambda: asyncio.run(figures(region))), "application/json")
            if url.path == "/ws/outline":
                return self.say(shared("outline", 86400, lambda: display.outline(ask("api/regions"))), "application/json")
        except Exception as err:  # the page shows what a card shows when the site is down
            print("Preview:", repr(err))
            return self.send_error(502)
        self.send_error(404)

    def say(self, body, kind):
        self.send_response(200)
        self.send_header("Content-Type", kind)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", 8790), Preview).serve_forever()
