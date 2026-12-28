"""Offers the panel and cards to dashboards, and answers when they ask for figures."""
from __future__ import annotations

import asyncio
import logging
from pathlib import Path
from time import monotonic

import voluptuous as vol
from homeassistant.components import websocket_api
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.const import CONF_URL
from homeassistant.core import HomeAssistant
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.loader import async_get_integration

from .const import CONF_REGION, DOMAIN, EVERY
from .display import gather, outline

_LOGGER = logging.getLogger(__name__)
FILES = f"/{DOMAIN}"
STORE = f"{DOMAIN}_display"


async def async_register(hass: HomeAssistant) -> None:
    """Once per start of Home Assistant."""
    hass.data[STORE] = {"lock": asyncio.Lock()}
    version = (await async_get_integration(hass, DOMAIN)).version
    await hass.http.async_register_static_paths([StaticPathConfig(FILES, str(Path(__file__).parent / "www"), True)])
    add_extra_js_url(hass, f"{FILES}/where-power-goes.js?v={version}")
    websocket_api.async_register_command(hass, ws_display)
    websocket_api.async_register_command(hass, ws_outline)


async def _get(hass: HomeAssistant, url: str) -> dict:
    async with async_get_clientsession(hass).get(url, timeout=30) as reply:
        reply.raise_for_status()
        return await reply.json()


async def _shared(hass: HomeAssistant, name: str, seconds: float, make):
    """However many screens are open, the site is asked once."""
    store = hass.data[STORE]
    async with store["lock"]:
        had = store.get(name)
        if not had or monotonic() - had[0] > seconds:
            had = store[name] = (monotonic(), await make())
        return had[1]


async def _answer(hass, connection, msg, work) -> None:
    entry = next((e for e in hass.config_entries.async_entries(DOMAIN) if e.entry_id in hass.data.get(DOMAIN, {})), None)
    if entry is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Where Power Goes isn't set up")
        return
    try:
        connection.send_result(msg["id"], await work(entry))
    except Exception as err:  # noqa: BLE001 - the card says it can't reach the site, whatever went wrong
        _LOGGER.debug("No figures for the cards: %s", err)
        connection.send_error(msg["id"], "unavailable", "Where Power Goes isn't answering")


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/display"})
@websocket_api.async_response
async def ws_display(hass: HomeAssistant, connection, msg) -> None:
    """Everything the cards draw, apart from the coastline."""
    async def work(entry):
        base, region = entry.data[CONF_URL], entry.data.get(CONF_REGION, "none")
        figures = hass.data[DOMAIN][entry.entry_id].data["figures"]
        return await _shared(hass, f"display {base} {region}", EVERY.total_seconds() - 20, lambda: gather(lambda p: _get(hass, f"{base}/api/v1/{p}"), figures, region))
    await _answer(hass, connection, msg, work)


@websocket_api.websocket_command({vol.Required("type"): f"{DOMAIN}/outline"})
@websocket_api.async_response
async def ws_outline(hass: HomeAssistant, connection, msg) -> None:
    """The coastline, which doesn't change."""
    async def work(entry):
        base = entry.data[CONF_URL]

        async def make():
            return outline(await _get(hass, f"{base}/api/regions"))
        return await _shared(hass, f"outline {base}", 7 * 86400, make)
    await _answer(hass, connection, msg, work)
