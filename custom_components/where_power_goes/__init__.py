"""Where Power Goes: Great Britain's live energy figures."""
from __future__ import annotations

import logging

from homeassistant.config_entries import ConfigEntry
from homeassistant.const import CONF_URL, Platform
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator, UpdateFailed

from .const import CONF_REGION, DOMAIN, EVERY
from .frontend import async_register

_LOGGER = logging.getLogger(__name__)
PLATFORMS = [Platform.SENSOR]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Offer the panel and cards to dashboards."""
    await async_register(hass)
    return True


async def fetch(session, base: str, path: str) -> dict:
    """One reply from the API."""
    async with session.get(f"{base}/api/v1/{path}", timeout=30) as reply:
        reply.raise_for_status()
        return await reply.json()


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Fetch everything in one go every five minutes, however many sensors are switched on."""
    session, base, region = async_get_clientsession(hass), entry.data[CONF_URL], entry.data.get(CONF_REGION, "none")

    async def update() -> dict:
        try:
            data = {"figures": {f["id"]: f for f in (await fetch(session, base, "figures"))["figures"]}, "region": None}
            if region != "none":
                rows = (await fetch(session, base, f"tables/regions?region={region}"))["data"]
                data["region"] = rows[0] if rows else None
        except Exception as err:
            raise UpdateFailed(f"Where Power Goes isn't answering: {err}") from err
        return data

    coordinator = DataUpdateCoordinator(hass, _LOGGER, name=DOMAIN, update_method=update, update_interval=EVERY)
    await coordinator.async_config_entry_first_refresh()
    hass.data.setdefault(DOMAIN, {})[entry.entry_id] = coordinator
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Take the sensors away."""
    done = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if done:
        hass.data[DOMAIN].pop(entry.entry_id)
    return done
