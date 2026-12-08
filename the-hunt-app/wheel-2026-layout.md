# Wheel of Destiny — Winter Update 2026 layout (to apply next session)

Source: the official tibia.com planner. I hovered each slice centre and read the info box. Slice ids match `app/data.js` (`W.domains`).
Rings are 52 px each (50/75/100/150/200). The quadrants match the current geometry: Green top-left, Red top-right, Purple bottom-right, Blue bottom-left.

## The same for every vocation (dedication | conviction)
- **Green:**
  - G50 cap|vessel
  - GB75 mana|skill
  - GT75 mana|+125 Revelation Mastery (Gift of Life)
  - GB100 hp|spell X
  - GM100 hp|spell Y
  - GT100 hp|0.75% life leech
  - GB150 mit|vessel
  - GT150 mit|0.25% mana leech
  - G200 hpmana|pass1
- **Red:**
  - R50 mit|spell E
  - RT75 cap|vessel
  - RB75 cap|+125 Rev Mastery (red revelation)
  - RT100 mana|skill
  - RM100 mana|spell Z
  - RB100 mana|life leech
  - RT150 hp|vessel
  - RB150 hp|mana leech
  - R200 hpmana|spell A
- **Purple:**
  - P50 hp|vessel
  - PT75 mit|skill
  - PB75 mit|+125 Rev Mastery (Avatar)
  - PT100 cap|spell X
  - PM100 cap|spell Y
  - PB100 cap|mana leech
  - PT150 mana|vessel
  - PB150 mana|life leech
  - P200 hpmana|pass2
- **Blue:**
  - B50 mana|spell A
  - BB75 hp|vessel
  - BT75 hp|+125 Rev Mastery (blue revelation)
  - BB100 mit|skill
  - BM100 mit|spell Z
  - BT100 mit|mana leech
  - BB150 cap|vessel
  - BT150 cap|life leech
  - B200 hpmana|spell E

That gives **8 vessels** (2 per domain), 4 skill boosts, 4 life leech, 4 mana leech, and 4 Revelation Mastery slices (+125 points toward that domain's revelation).
Each vessel slice also gives +1 damage/healing.

## Spells and passives (the first slice of each pair is the inner one)
| Vocation | A (R200/B50) | E (R50/B200) | X (GB100/PT100) | Y (GM100/PM100) | Z (RM100/BM100) | pass1 G200 | pass2 P200 |
|---|---|---|---|---|---|---|---|
| Knight | Front Sweep | Fierce Berserk | Intense Wound Cleansing | Shield Slam | Groundshaker | Battle Instinct | Battle Healing |
| Paladin | Ethereal Barrage | Divine Caldera | Divine Barrage | Strong Ethereal Spear | Divine Dazzle | Positional Tactics | Ballistic Mastery |
| Sorcerer | Focus Spells | Great Fire Wave | Energy Wave | Special Spells | Death Echo | Runic Mastery | Focus Mastery |
| Druid | Forked Spells | Strong Ice Wave | Terra Wave | Mass Healing | Heal Friend | Healing Link | Runic Mastery |
| Monk | Chained Penance | Thousand Fist Blows | Flurry of Blows | Mass Spirit Mend | Mystic Repulse | Guiding Presence | Sanctuary |

The official passive texts, in short:
- **Battle Instinct:** +6 shielding and +1 melee with 5+ adjacent creatures, more per extra creature up to 8.
- **Battle Healing:** +10% healing, doubled with a shield.
- **Positional Tactics:** +3 distance with no monster adjacent, otherwise +3 holy/healing magic level.
- **Ballistic Mastery:** +10% crit damage with a crossbow; +4% physical/holy pierce with a bow.
- **Runic Mastery:** 25% chance for +10% magic level on rune use (+20% for your own vocation's runes).
- **Focus Mastery:** +35% to your next damage spell within 12 s of a focus spell; −2 s primary cooldown.
- **Healing Link:** you heal yourself for 25% of what you heal with Nature's Embrace or Heal Friend.
- **Guiding Presence:** an aura that shares your mantra with your party; +33% passive party bonuses.
- **Sanctuary:** +10% damage and healing against adjacent targets.

## Limits shown in the official planner
- Spell cooldowns can't go below 50% of base.
- Gem resistances are capped at 30%.
- Spell range is capped at 10.
- Chain targets are capped at 12.

## Changes to make in the app
1. Update `data.js`:
   - `slice` (the conviction column changes)
   - the spell slot mapping
   - add the 'revm' perk (+125 toward that domain's revelation)
   - make vessels 2 per domain
2. Planner UI (structure inspired by tibiapal, built our own way):
   - a selection box with −Max / −1 / +1 / +Max
   - right-click to fill or empty a slice
   - a separate hover info box
   - a 4-part summary: Dedication, Conviction (full list), Revelation, Vessels
   - the limits note
3. Optimizer: vessels up to 2 per domain, Revelation Mastery counts toward stages, tie-breaks after the main goal go mitigation, then mana, then capacity.
