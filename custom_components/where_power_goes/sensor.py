"""One sensor for each figure, built from the site's own catalogue."""
from __future__ import annotations

from datetime import datetime

from homeassistant.components.sensor import SensorDeviceClass, SensorEntity, SensorStateClass
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import CONF_REGION, DOMAIN, REGIONS

CLASSES = {"MW": SensorDeviceClass.POWER, "Hz": SensorDeviceClass.FREQUENCY, "time": SensorDeviceClass.TIMESTAMP}
REGION_SENSORS = {"carbon_g_per_kwh": ("Carbon in your region", "g/kWh", "mdi:molecule-co2"), "properties_off": ("Without power in your region", "properties", "mdi:home-alert"), "cuts": ("Power cuts in your region", "cuts", "mdi:flash-alert")}


async def async_setup_entry(hass, entry, async_add_entities) -> None:
    """Add the figures, and the region's own if one was chosen."""
    coordinator = hass.data[DOMAIN][entry.entry_id]
    sensors = [Figure(coordinator, f) for f in coordinator.data["figures"].values()]
    if entry.data.get(CONF_REGION, "none") != "none":
        sensors += [Region(coordinator, entry.data[CONF_REGION], key) for key in REGION_SENSORS]
    else:   # someone who changes to "No region" shouldn't be left with three dead sensors
        registry = er.async_get(hass)
        for key in REGION_SENSORS:
            if old := registry.async_get_entity_id("sensor", DOMAIN, f"{DOMAIN}_region_{key}"):
                registry.async_remove(old)
    async_add_entities(sensors)


class Base(CoordinatorEntity, SensorEntity):
    """What they share."""

    _attr_has_entity_name = True
    _attr_device_info = DeviceInfo(identifiers={(DOMAIN, "gb")}, name="Where Power Goes", entry_type=DeviceEntryType.SERVICE)


class Figure(Base):
    """A figure for the whole of Great Britain."""

    def __init__(self, coordinator, figure) -> None:
        super().__init__(coordinator)
        self._id, unit = figure["id"], figure["unit"]
        self._attr_unique_id = f"{DOMAIN}_{figure['id']}"
        self._attr_name = figure["name"]
        self._attr_icon = figure["icon"]
        self._attr_device_class = CLASSES.get(unit)
        self._attr_entity_registry_enabled_default = figure["starter"]
        if unit != "time":
            self._attr_native_unit_of_measurement = unit
            self._attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def _figure(self) -> dict:
        return self.coordinator.data["figures"].get(self._id) or {}

    @property
    def available(self) -> bool:
        """A figure whose source has gone quiet is unavailable, not zero."""
        return super().available and self._figure.get("value") is not None

    @property
    def native_value(self):
        """The value now."""
        value = self._figure.get("value")
        if value is not None and self._figure["unit"] == "time":
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        return value

    @property
    def extra_state_attributes(self) -> dict:
        """Whether it's a reading, an estimate or a forecast, and who to credit."""
        f = self._figure
        return {"status": f.get("status"), "reading_at": f.get("at"), "attribution": ". ".join(s["credit"] for s in f.get("sources", []))}


class Region(Base):
    """A figure for the chosen electricity region."""

    def __init__(self, coordinator, letter, key) -> None:
        super().__init__(coordinator)
        self._key = key
        self._attr_name, self._attr_native_unit_of_measurement, self._attr_icon = REGION_SENSORS[key]
        self._attr_unique_id = f"{DOMAIN}_region_{key}"   # no letter, so a change of region keeps the same sensors
        self._attr_extra_state_attributes = {"region": REGIONS.get(letter, letter)}
        self._attr_state_class = SensorStateClass.MEASUREMENT

    @property
    def available(self) -> bool:
        """Needs a row for the region."""
        return super().available and (self.coordinator.data["region"] or {}).get(self._key) is not None

    @property
    def native_value(self):
        """The value now."""
        return (self.coordinator.data["region"] or {}).get(self._key)
