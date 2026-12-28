"""Constants for Where Power Goes."""
from datetime import timedelta

DOMAIN = "where_power_goes"
CONF_REGION = "region"
DEFAULT_URL = "https://wherepowergoes.co.uk"
EVERY = timedelta(minutes=5)
REGIONS = {
    "none": "No region", "A": "A: East England", "B": "B: East Midlands", "C": "C: London", "D": "D: North Wales, Merseyside and Cheshire", "E": "E: West Midlands", "F": "F: North East England",
    "G": "G: North West England", "H": "H: Southern England", "J": "J: South East England", "K": "K: South Wales", "L": "L: South West England", "M": "M: Yorkshire", "N": "N: South and Central Scotland", "P": "P: North Scotland",
}
