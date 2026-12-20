# Dungeon Squad (prototype)

Top-down dungeon crawler with RTS controls: you don't play a character, you command a squad of three heroes
(Warrior melee, Mage mid range, Healer ranged) from above. Heroes fight and cast their skills on their own.

C# .NET 8, Raylib-cs 8.1, Arch ECS 3.2. Start: `dotnet run -c Release` (or `DungeonSquad.exe` from the zip).

## Controls
| Input | Action |
|---|---|
| Left click / drag | select heroes (Shift adds) |
| 1 2 3 / 4 | select one hero / all (double tap centers) |
| Right click | move; on a monster: attack it |
| A + left click | attack-move |
| S | stop |
| Q W E | cast a skill of the selected heroes at the mouse |
| D / T | stance (Aggressive, Defensive, Passive) / auto skills on-off |
| Space / F | center camera / follow camera |
| P, F1, F5 | pause, controls, new dungeon |

## Skills
- Warrior: Cleave (basic), Leap Slam (Q), War Cry (W, taunt + damage reduction)
- Mage: Spark (basic), Meteor (Q), Chain Lightning (W), Frost Nova (E)
- Healer: Holy Bolt (basic), Mend (Q), Sanctuary (W), Revive (E)

## Test options
`--seed N --autoplay --fast N --frames N --log --screenshot x.png --shotframe N --shotevery N --zoom Z`

Values are prototype values. No sound.
