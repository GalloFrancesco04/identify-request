# Identify Request

A Foundry VTT module for the D&D 5e system. By default a player can identify any item they own. With this module, the same buttons ask the GM instead.

- The player uses **Identify** as usual, from the item sheet or the inventory menu
- The GM sees who is asking, the item and its real name, and approves or refuses
- Only the GM can identify an item, or make it unidentified again

Requires Foundry VTT 14 and D&D 5e.

## Limits

Foundry sends an item's full data to the players who own it, so someone using the browser console can still read or change it. Keep real secrets out of the item.

## Installation

The repository is private. Clone it into the Foundry modules folder and update it with `git pull`:

```
git clone https://github.com/GalloFrancesco04/identify-request.git
```

## Tests

```
node --test
```
