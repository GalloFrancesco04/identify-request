# Identify Request

**A module that expands the D&D 5e identify feature.**

Has it ever happened that a player (by total accident, of course, wink wink) identified an item that you meant to keep secret until they got it properly identified? Identify Request solves exactly this problem: it hides the item's capabilities and description until the item is identified, and sends an explicit request to the GM for it.

<img src="docs/gm-request.png" alt="The GM's window: Alex asks to identify Blackened Sword, with the real name Flame Tongue and the buttons Approve and Refuse" width="400">

## How it works

1. A player clicks **Identify** as usual, from the item sheet or the inventory menu.
2. The GM sees who is asking, the item's image and its real name. Clicking the image opens the item sheet.
3. The GM approves, and the item is identified. Or refuses, and it stays a mystery.

## Until an item is identified

| | |
|---|---|
| **Hidden** | The player's inventory shows no activities, bonuses, damage or charges |
| **Unusable** | The player cannot use the item, weapons included |
| **Dormant** | On player characters, its magical bonus, effects and spells do nothing. Armor keeps its normal AC, and monsters keep the bonuses of their gear |

Only the GM can identify an item, or make it unidentified again.

## Installation

In Foundry, open **Add-on Modules**, choose **Install Module** and paste this manifest URL:

```
https://github.com/GalloFrancesco04/identify-request/releases/latest/download/module.json
```

Requires Foundry VTT 14 and D&D 5e 6.1.2 or later.

## Settings

| Setting | Default | |
|---|---|---|
| Unidentified magic does nothing | On | Turn it off if unidentified items should keep their magical bonus, effects and spells |

## Limits

Foundry sends an item's full data to the players who own it, so someone using the browser console can still read or change it. Keep real secrets out of the item.

## Development

There is no build step. Run the tests with `node --test`.

Publishing a GitHub release with `module.json` and `identify-request.zip` attached also publishes it on foundryvtt.com.

Found a bug? [Open an issue](https://github.com/GalloFrancesco04/identify-request/issues) with your Foundry and D&D 5e versions.

## License

[MIT](LICENSE)
