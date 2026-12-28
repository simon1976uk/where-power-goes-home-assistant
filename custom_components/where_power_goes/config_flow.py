"""Setup on screen: which region, and where the site is. Both can be changed later with Reconfigure."""
from __future__ import annotations

import voluptuous as vol
from homeassistant.config_entries import ConfigFlow
from homeassistant.const import CONF_URL
from homeassistant.helpers.aiohttp_client import async_get_clientsession

from . import fetch
from .const import CONF_REGION, DEFAULT_URL, DOMAIN, REGIONS


class WherePowerGoesFlow(ConfigFlow, domain=DOMAIN):
    """One form, checked before it's accepted."""

    VERSION = 1

    async def _ask(self, step, user_input, now, save):
        """Show the form, then try the address before saving."""
        errors, now = {}, user_input or now
        if user_input is not None:
            url = user_input[CONF_URL].strip().rstrip("/")
            try:
                await fetch(async_get_clientsession(self.hass), url, "summary")
            except Exception:  # noqa: BLE001 - any failure means the same thing here
                errors["base"] = "cannot_connect"
            else:
                return save({**user_input, CONF_URL: url})
        form = vol.Schema({vol.Required(CONF_REGION, default=now.get(CONF_REGION, "none")): vol.In(REGIONS), vol.Required(CONF_URL, default=now.get(CONF_URL, DEFAULT_URL)): str})
        return self.async_show_form(step_id=step, data_schema=form, errors=errors)

    async def async_step_user(self, user_input=None):
        """The first time."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        return await self._ask("user", user_input, {}, lambda data: self.async_create_entry(title="Where Power Goes", data=data))

    async def async_step_reconfigure(self, user_input=None):
        """Changing the region or address later."""
        entry = self._get_reconfigure_entry()
        return await self._ask("reconfigure", user_input, entry.data, lambda data: self.async_update_reload_and_abort(entry, data_updates=data))
