"""python3 -m unittest dev/test_cards.py. Runs the cards' Python with a stand-in for Home Assistant."""
import asyncio
import importlib
import sys
import types
import unittest
from pathlib import Path
from unittest.mock import MagicMock

for name in ("voluptuous", "homeassistant", "homeassistant.components", "homeassistant.components.websocket_api", "homeassistant.components.frontend", "homeassistant.components.http",
             "homeassistant.const", "homeassistant.core", "homeassistant.helpers", "homeassistant.helpers.aiohttp_client", "homeassistant.loader"):
    sys.modules.setdefault(name, MagicMock())
ws = sys.modules["homeassistant.components"].websocket_api
ws.websocket_command = lambda schema: lambda f: f
ws.async_response = lambda f: f
sys.modules["homeassistant.const"].CONF_URL = "url"
package = types.ModuleType("wpg")
package.__path__ = [str(Path(__file__).parent.parent / "custom_components" / "where_power_goes")]
sys.modules["wpg"] = package
display, frontend = importlib.import_module("wpg.display"), importlib.import_module("wpg.frontend")
run = asyncio.run


class Gather(unittest.TestCase):
    def test_one_source_down(self):
        async def get(path):
            if path == "tables/regions":
                return {"credit": "A. B", "data": [{"region": "A", "name": "East", "properties_off": None}, {"region": "B", "name": "West", "properties_off": 5}]}
            raise OSError("down")
        d = run(display.gather(get, {"wind": {"value": None}}, "B"))
        self.assertEqual(d["regions"], [["West", 5], ["East", 0]])
        self.assertEqual((d["region"]["name"], d["mix"], d["best"], d["credits"]), ("West", [], None, ["A", "B"]))

    def test_all_down(self):
        async def get(path):
            raise OSError("down")
        with self.assertRaises(OSError):
            run(display.gather(get, {}, "none"))

    def test_mix_ends_with_the_latest(self):
        for n in range(1, 9):
            async def get(path, n=n):
                return {"data": [{"time": i, "wind_mw": i} for i in range(n)]} if path == "tables/generation" else {}
            times = [r[0] for r in run(display.gather(get, {}, "none"))["mix"]]
            self.assertEqual((times[-1], len(times)), (n - 1, len(set(times))))


class Commands(unittest.TestCase):
    def hass(self, entries):
        h = MagicMock()
        h.data = {frontend.STORE: {"lock": asyncio.Lock()}, "where_power_goes": {e.entry_id: MagicMock(data={"figures": {}}) for e in entries}}
        h.config_entries.async_entries.return_value = entries
        return h

    def test_not_set_up(self):
        async def go():
            c = MagicMock()
            await frontend.ws_display(self.hass([]), c, {"id": 1})
            c.send_error.assert_called_once()
        run(go())

    def test_two_screens_ask_once_and_errors_are_told(self):
        async def go():
            entry, asked = types.SimpleNamespace(entry_id="x", data={"url": "http://s", "region": "A"}), []

            async def get(hass, url):
                asked.append(url)
                return {}
            frontend._get = get
            h, c = self.hass([entry]), MagicMock()
            await asyncio.gather(*(frontend.ws_display(h, c, {"id": i}) for i in (1, 2)))
            self.assertEqual((len(asked), c.send_result.call_count), (len(display.PATHS), 2))

            async def broken(hass, url):
                raise OSError("down")
            frontend._get, c = broken, MagicMock()
            await frontend.ws_outline(self.hass([entry]), c, {"id": 3})
            c.send_error.assert_called_once()
        run(go())


if __name__ == "__main__":
    unittest.main()
