# Where Power Goes for Home Assistant

Great Britain's electricity, live on your dashboard, from [wherepowergoes.co.uk](https://wherepowergoes.co.uk). Free, with no account or key.

![The display panel: a live map of Britain, the cleanest time to use power, where power comes from, wasted wind, power cuts and prices](docs/panel-dark.png)

You get:

- **A display panel** that shows Britain's electricity on one screen, made for a wall tablet.
- **12 cards** to put on your own dashboards.
- **53 sensors** for automations, such as running the washing when power is cleanest.

## Install with HACS

1. In HACS, open the three-dot menu and choose **Custom repositories**.
2. Paste `https://github.com/simon1976uk/where-power-goes-home-assistant` and choose the type **Integration**.
3. Find **Where Power Goes**, download it and restart Home Assistant.
4. Go to **Settings > Devices & services > Add integration** and search for **Where Power Goes**.
5. Choose your electricity region, or leave it at **No region** for national figures only.

It needs Home Assistant 2024.11 or newer. The panel and cards come with it, so there's nothing else to download. If they don't appear, refresh your browser.

## The display panel

1. Add a view to a dashboard and set its type to **Panel (single card)**.
2. Add the card **Where Power Goes: display panel**.

It rearranges itself for a tablet or a phone. If you write dashboards in YAML:

```yaml
views:
  - title: Where Power Goes
    type: panel
    cards:
      - type: custom:where-power-goes-panel
```

| Option | What it does | If left out |
| --- | --- | --- |
| `theme` | `auto`, `light` or `dark` | `auto`, the same as Home Assistant |
| `menu_gap` | `true` leaves room at the top left, for kiosk set-ups with a floating menu button | `false` |

## The cards

![The 12 cards in light colours](docs/cards-light.png)

Add the card **Where Power Goes: card** and choose what it shows. In YAML:

```yaml
type: custom:where-power-goes-card
card: best-time
```

| `card` | What it shows |
| --- | --- |
| `best-time` | The cleanest three hours in the next day |
| `map` | Power stations by size, and power cuts |
| `mix` | Where power comes from now |
| `mix-day` | Where power came from over the last 24 hours |
| `region` | Your region's carbon, power cuts and sources |
| `wasted-wind` | Wind switched off today, and about what it cost |
| `wind` | Wind power over the last 24 hours |
| `power-cuts` | Properties without power, and the worst hit regions |
| `cables` | Power in and out through the undersea cables |
| `price` | The wholesale price over the last 24 hours. This isn't what you pay at home |
| `gas-storage` | How full Britain's gas stores are |
| `frequency` | How steady the grid is |

`theme` works here too. Press a card to open its page on the website, or the small **i** to see who the figures come from.

## The sensors

There are 50 national figures, and three more for your region if you choose one. The most useful are switched on at the start. To switch on others, open **Where Power Goes** in **Devices & services** and look through its entities.

Each sensor says whether its figure is live, estimated or a forecast, and who to credit.

### Run it when power is cleanest

There's a ready-made automation that waits for the cleanest hours in the next day, then turns on a plug. HACS doesn't install it, so add it yourself:

1. Go to **Settings > Automations & scenes > Blueprints** and press **Import blueprint**.
2. Paste `https://github.com/simon1976uk/where-power-goes-home-assistant/blob/main/blueprints/automation/where_power_goes/cleanest_time.yaml`.

Only use it with a machine that starts by itself when its plug turns on, and that's safe to leave running.

## Change your region

Open **Where Power Goes** in **Devices & services**, press the three dots and choose **Reconfigure**. Your sensors keep their names.

## Good to know

- **Refreshing:** figures refresh every five minutes. The panel and cards only ask for their extra figures while a dashboard is open.
- **If a source stops:** its sensor shows as unavailable, never as zero, and its picture is left blank. If the whole site stops answering, cards keep their last figures for up to half an hour, then say so.
- **Privacy:** Home Assistant asks wherepowergoes.co.uk for the figures. It sends your region letter if you chose one, and nothing else about your home.
- **Times** are always British time.
- **Problems:** [open an issue](https://github.com/simon1976uk/where-power-goes-home-assistant/issues).
- This is an independent project. It isn't made or approved by Home Assistant or any energy company.

## Licence

The code is under the [Apache License 2.0](LICENSE). You can use, change and share it, as long as you keep the licence and credit, and say which files you changed. It doesn't cover the Where Power Goes name or logo.

Two things have their own terms:

- **The figures** belong to their sources. Keep the credits shown with them.
- **The lettering**, Red Hat Display and Red Hat Text, is under the [SIL Open Font License](custom_components/where_power_goes/www/fonts-licence.txt).
