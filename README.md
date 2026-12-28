# Where Power Goes for Home Assistant

Live energy figures for Great Britain as Home Assistant sensors, from [wherepowergoes.co.uk](https://wherepowergoes.co.uk). No account or key needed.

You get 50 national figures, including carbon intensity, wind being wasted, power cuts, prices and the cleanest time to use power. Choose your electricity region and you also get its carbon intensity and power cuts. The most useful sensors are switched on at the start, and the rest are there to switch on.

## Install with HACS

1. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Paste `https://github.com/simon1976uk/where-power-goes-home-assistant` and choose the type **Integration**.
3. Find **Where Power Goes** in HACS, download it and restart Home Assistant.
4. Go to **Settings > Devices & services > Add integration** and search for **Where Power Goes**.

It needs Home Assistant 2024.11 or newer.

## Change your region

Open **Where Power Goes** in **Devices & services**, press the three dots and choose **Reconfigure**. Your sensors keep their names.

## Run it when power is cleanest

`blueprints/automation/where_power_goes/cleanest_time.yaml` is an automation that waits for the cleanest hours in the next day, then turns on a plug. Only use it with a machine that starts by itself when its plug turns on, and that's safe to leave running.

## Good to know

- Figures refresh every five minutes. If a source stops, its sensor shows as unavailable, never as zero.
- Each sensor says whether its figure is live, estimated or a forecast, and who to credit.
- This is an independent project. It isn't made or approved by Home Assistant or any energy company.
