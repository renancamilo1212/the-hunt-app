/* Game data, from TibiaWiki (CC-BY-SA). Prices are defaults you can edit in the app. */
window.DATA = {
  // Imbuements: [name, what it does, [tier1 effect, tier2, tier3], [[qty, item] for tier 1], [... added at tier 2], [... added at tier 3], token tradable with Yana]
  imbues: [
    ['Vampirism', 'Life leech', ['5%', '10%', '25%'], [[25, 'Vampire Teeth']], [[15, 'Bloody Pincers']], [[5, 'Piece of Dead Brain']], true],
    ['Void', 'Mana leech', ['3%', '5%', '8%'], [[25, 'Rope Belt']], [[25, 'Silencer Claws']], [[5, 'Some Grimeleech Wings']], true],
    ['Strike', 'Critical hit', ['+5% chance, +5% dmg', '+5% chance, +15% dmg', '+5% chance, +40% dmg'], [[20, 'Protective Charm']], [[25, 'Sabretooth']], [[5, 'Vexclaw Talon']], true],
    ['Scorch', 'Fire damage', ['10%', '25%', '50%'], [[25, 'Fiery Heart']], [[5, 'Green Dragon Scale']], [[5, 'Demon Horn']]],
    ['Venom', 'Earth damage', ['10%', '25%', '50%'], [[25, 'Swamp Grass']], [[20, 'Poisonous Slime']], [[2, 'Slime Heart']]],
    ['Frost', 'Ice damage', ['10%', '25%', '50%'], [[25, 'Frosty Heart']], [[10, 'Seacrest Hair']], [[5, 'Polar Bear Paw']]],
    ['Electrify', 'Energy damage', ['10%', '25%', '50%'], [[25, 'Rorc Feather']], [[5, 'Peacock Feather Fan']], [[1, 'Energy Vein']]],
    ['Reap', 'Death damage', ['10%', '25%', '50%'], [[25, 'Pile of Grave Earth']], [[20, 'Demonic Skeletal Hand']], [[5, 'Petrified Scream']]],
    ['Lich Shroud', 'Death protection', ['2%', '5%', '10%'], [[25, 'Flask of Embalming Fluid']], [[20, 'Gloom Wolf Fur']], [[5, 'Mystical Hourglass']]],
    ['Snake Skin', 'Earth protection', ['3%', '8%', '15%'], [[25, 'Piece of Swampling Wood']], [[20, 'Snake Skin']], [[10, 'Brimstone Fangs']]],
    ['Dragon Hide', 'Fire protection', ['3%', '8%', '15%'], [[20, 'Green Dragon Leather']], [[10, 'Blazing Bone']], [[5, 'Draken Sulphur']]],
    ['Quara Scale', 'Ice protection', ['3%', '8%', '15%'], [[25, 'Winter Wolf Fur']], [[15, 'Thick Fur']], [[10, 'Deepling Warts']]],
    ['Cloud Fabric', 'Energy protection', ['3%', '8%', '15%'], [[20, 'Wyvern Talisman']], [[15, 'Crawler Head Plating']], [[10, 'Wyrm Scale']]],
    ['Demon Presence', 'Holy protection', ['3%', '8%', '15%'], [[25, 'Cultish Robe']], [[25, 'Cultish Mask']], [[20, 'Hellspawn Tail']]],
    ['Vibrancy', 'Paralysis deflection', ['15%', '25%', '50%'], [[20, 'Wereboar Hooves']], [[15, 'Crystallized Anger']], [[5, 'Quill']]],
    ['Swiftness', 'Speed', ['+10', '+15', '+30'], [[15, 'Damselfly Wing']], [[25, 'Compass']], [[20, 'Waspoid Wing']]],
    ['Featherweight', 'Capacity', ['+3%', '+8%', '+15%'], [[20, 'Fairy Wings']], [[10, 'Little Bowl of Myrrh']], [[5, 'Goosebump Leather']]],
    ['Epiphany', 'Magic level', ['+1', '+2', '+4'], [[25, 'Elvish Talisman']], [[15, 'Broken Shamanic Staff']], [[15, 'Strand of Medusa Hair']]],
    ['Punch', 'Fist fighting', ['+1', '+2', '+4'], [[25, 'Tarantula Egg']], [[20, 'Mantassin Tail']], [[15, 'Gold-Brocaded Cloth']]],
    ['Bash', 'Club fighting', ['+1', '+2', '+4'], [[20, 'Cyclops Toe']], [[15, 'Ogre Nose Ring']], [[10, "Warmaster's Wristguards"]]],
    ['Slash', 'Sword fighting', ['+1', '+2', '+4'], [[25, "Lion's Mane"]], [[25, "Mooh'tah Shell"]], [[5, 'War Crystal']]],
    ['Chop', 'Axe fighting', ['+1', '+2', '+4'], [[20, 'Orc Tooth']], [[25, 'Battle Stone']], [[20, 'Moohtant Horn']]],
    ['Precision', 'Distance fighting', ['+1', '+2', '+4'], [[25, 'Elven Scouting Glass']], [[20, 'Elven Hoof']], [[10, 'Metal Spike']]],
    ['Blockade', 'Shielding', ['+1', '+2', '+4'], [[20, 'Piece of Scarab Shell']], [[25, 'Brimstone Shell']], [[25, 'Frazzle Skin']]],
  ],
  imbueFee: [7500, 60000, 250000],
  tierNames: ['Basic', 'Intricate', 'Powerful'],

  // Charms: [name, type, effect with {v} for the stage value, [stage values], [stage costs, each stage on top of the last], kind for the damage calculator]
  charms: [
    ['Wound', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as physical', ['5%', '10%', '11%'], [240, 360, 1200], 'physical'],
    ['Enflame', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as fire', ['5%', '10%', '11%'], [400, 600, 2000], 'fire'],
    ['Poison', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as earth', ['5%', '10%', '11%'], [240, 360, 1200], 'earth'],
    ['Freeze', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as ice', ['5%', '10%', '11%'], [320, 480, 1600], 'ice'],
    ['Zap', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as energy', ['5%', '10%', '11%'], [320, 480, 1600], 'energy'],
    ['Curse', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as death', ['5%', '10%', '11%'], [360, 540, 1800], 'death'],
    ['Divine Wrath', 'Major', '{v} chance per attack to deal 5% of the creature\'s max HP as holy', ['5%', '10%', '11%'], [600, 900, 3000], 'holy'],
    ['Overpower', 'Major', '{v} chance per attack to deal 5% of YOUR max HP as physical', ['5%', '10%', '11%'], [600, 900, 3000], 'overpower'],
    ['Overflux', 'Major', '{v} chance per attack to deal 2.5% of YOUR max mana as physical', ['5%', '10%', '11%'], [600, 900, 3000], 'overflux'],
    ['Low Blow', 'Major', '+{v} critical hit chance (needs a crit weapon)', ['4%', '8%', '9%'], [800, 1200, 4000], 'lowblow'],
    ['Savage Blow', 'Major', '+{v} critical extra damage (needs a crit weapon)', ['20%', '40%', '44%'], [800, 1200, 4000], 'savage'],
    ['Carnage', 'Major', '{v} chance on kill to deal 15% of its max HP to nearby monsters', ['10%', '20%', '22%'], [600, 900, 3000], 'carnage'],
    ['Dodge', 'Major', '{v} chance to take no damage from an attack', ['5%', '10%', '11%'], [240, 360, 1200], ''],
    ['Parry', 'Major', '{v} chance to reflect damage taken as physical', ['5%', '10%', '11%'], [400, 600, 2000], ''],
    ['Adrenaline Burst', 'Minor', '{v} chance after being hit to move faster for 10 s', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Bless', 'Minor', 'Reduces skill and XP loss by {v} when killed by it', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Cleanse', 'Minor', '{v} chance after being hit to remove a negative status', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Cripple', 'Minor', '{v} chance to paralyse the creature for 10 s', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Fatal Hold', 'Minor', '{v} chance to stop creatures fleeing for 30 s', ['30%', '45%', '60%'], [100, 150, 225], ''],
    ['Gut', 'Minor', '{v} more creature products', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Numb', 'Minor', '{v} chance after its attack to paralyse it for 10 s', ['6%', '9%', '12%'], [100, 150, 225], ''],
    ['Scavenge', 'Minor', '+{v} skinning / dusting success', ['60%', '90%', '120%'], [100, 150, 225], ''],
    ['Vampiric Embrace', 'Minor', '+{v} life leech (needs life leech gear)', ['1.6%', '2.4%', '3.2%'], [100, 150, 225], ''],
    ["Void's Call", 'Minor', '+{v} mana leech (needs mana leech gear)', ['0.8%', '1.2%', '1.6%'], [100, 150, 225], ''],
    ['Void Inversion', 'Minor', '{v} chance to gain mana instead of losing it to mana drain', ['20%', '30%', '40%'], [100, 150, 225], ''],
  ],

  // Skill constants (Formulae page): points to next level = A * b^(skill - c)
  skillA: { ml: 1600, melee: 50, fist: 50, dist: 30, shield: 100 },
  skillC: { ml: 0, melee: 10, fist: 10, dist: 10, shield: 10 },
  vocB: {
    knight: { ml: 3, melee: 1.1, fist: 1.1, dist: 1.4, shield: 1.1 },
    paladin: { ml: 1.4, melee: 1.2, fist: 1.2, dist: 1.1, shield: 1.1 },
    sorcerer: { ml: 1.1, melee: 2, fist: 1.5, dist: 2, shield: 1.5 },
    druid: { ml: 1.1, melee: 1.8, fist: 1.5, dist: 1.8, shield: 1.5 },
    monk: { ml: 1.25, melee: 1.4, fist: 1.1, dist: 1.5, shield: 1.15 },
  },
  // Exercise weapons: charges, gold price, Tibia Coin price
  exWeapons: { reg: ['Exercise', 500, 434028, 25], dur: ['Durable exercise', 1800, 1562500, 90], last: ['Lasting exercise', 14400, 12500000, 720] },
  // Skill points per exercise charge
  exPerCharge: { ml: 600, melee: 7.2, fist: 7.2, dist: 2.16, shield: 14.4 },
  // Offline training: skill points per minute (TibiaWiki "Training School" measured rates)
  offlinePerMin: { ml: 30, melee: 15, fist: 15, dist: 12, shield: 15 },

  // Wheel of Destiny. Slice perks from the official tibia.com planner (Winter Update 2026); unlock paths from the open-source Canary server; values from TibiaWiki.
  wheel: {
    // domains in clockwise order from the left; slices per ring listed clockwise; ring 0 = centre (50 pts) .. ring 4 = outer (200)
    domains: [
      { k: 'G', name: 'Green', col: '#5fae5a', from: 180, rings: [['G50'], ['GB75', 'GT75'], ['GB100', 'GM100', 'GT100'], ['GB150', 'GT150'], ['G200']] },
      { k: 'R', name: 'Red', col: '#d45a4c', from: 270, rings: [['R50'], ['RT75', 'RB75'], ['RT100', 'RM100', 'RB100'], ['RT150', 'RB150'], ['R200']] },
      { k: 'P', name: 'Purple', col: '#9b6dd6', from: 0, rings: [['P50'], ['PT75', 'PB75'], ['PT100', 'PM100', 'PB100'], ['PT150', 'PB150'], ['P200']] },
      { k: 'B', name: 'Blue', col: '#4f90d8', from: 90, rings: [['B50'], ['BB75', 'BT75'], ['BB100', 'BM100', 'BT100'], ['BB150', 'BT150'], ['B200']] },
    ],
    cap: [50, 75, 100, 150, 200],
    // slice: [dedication perk, conviction perk] (official tibia.com planner, Winter Update 2026)
    slice: {
      G200: ['hpmana', 'pass1'], GT150: ['mit', 'mleech'], GB150: ['mit', 'vessel'], GT100: ['hp', 'lleech'], GM100: ['hp', 'spC'], GB100: ['hp', 'spB'], GT75: ['mana', 'revm'], GB75: ['mana', 'skill'], G50: ['cap', 'vessel'],
      R200: ['hpmana', 'spA'], RT150: ['hp', 'vessel'], RB150: ['hp', 'mleech'], RT100: ['mana', 'skill'], RM100: ['mana', 'spD'], RB100: ['mana', 'lleech'], RT75: ['cap', 'vessel'], RB75: ['cap', 'revm'], R50: ['mit', 'spE'],
      P200: ['hpmana', 'pass2'], PT150: ['mana', 'vessel'], PB150: ['mana', 'lleech'], PT100: ['cap', 'spB'], PM100: ['cap', 'spC'], PB100: ['cap', 'mleech'], PT75: ['mit', 'skill'], PB75: ['mit', 'revm'], P50: ['hp', 'vessel'],
      B200: ['hpmana', 'spE'], BT150: ['cap', 'lleech'], BB150: ['cap', 'vessel'], BT100: ['mit', 'mleech'], BM100: ['mit', 'spD'], BB100: ['mit', 'skill'], BT75: ['hp', 'revm'], BB75: ['hp', 'vessel'], B50: ['mana', 'spA'],
    },
    // a slice opens when any of these is full; centre slices are always open
    adj: {'G200':['GT150','GB150'],'GT150':['GT100','GM100','GB150'],'GB150':['GM100','GB100','GT150'],'GT100':['RT100','GT75','GM100'],'GM100':['GT100','GT75','GB75','GB100'],'GB100':['GM100','GB75','BT100','GB150'],'GT75':['G50','RT75','GB75','GM100','GT100'],'GB75':['G50','BT75','GM100','GB100','GT75'],'G50':[],'R200':['RT150','RB150'],'RT150':['RT100','RM100','RB150'],'RB150':['RM100','RB100','RT150'],'RT100':['RT75','GT100','RM100','RT150'],'RM100':['RT75','RB75','RB100','RT100'],'RB100':['RB75','PT100','RM100','RB150'],'RT75':['R50','GT75','RT100','RM100','RB75'],'RB75':['R50','PT75','RB100','RM100','RT75'],'R50':[],'P200':['PT150','PB150'],'PT150':['PM100','PT100','PB150'],'PB150':['PM100','PB100','PT150'],'PT100':['PT75','RB100','PM100','PT150'],'PM100':['PT75','PB75','PB100','PT100'],'PB100':['PB75','BB100','PM100','PB150'],'PT75':['P50','RB75','PB75','PM100','PT100'],'PB75':['P50','BB75','PT75','PM100','PB100'],'P50':[],'B200':['BT150','BB150'],'BT150':['BM100','BT100','BB150'],'BB150':['BM100','BB100','BT150'],'BT100':['BT75','GB100','BM100','BT150'],'BM100':['BT75','BB75','BB100','BT100'],'BB100':['BB75','PB100','BM100','BB150'],'BT75':['B50','GB75','BB75','BM100','BT100'],'BB75':['B50','PB75','BT75','BM100','BB100'],'B50':[]},
    // dedication per point: hp, mana, cap by vocation; mitigation % per point
    ded: { knight: [3, 1, 5], paladin: [2, 3, 4], sorcerer: [1, 6, 2], druid: [1, 6, 2], monk: [2, 2, 5] },
    mitPerPt: 0.075,
    skill: { knight: 'Melee', paladin: 'Distance', sorcerer: 'Magic level', druid: 'Magic level', monk: 'Fist' },
    // per vocation: passives (pass1 green 200, pass2 purple 200), augmented spells [name, stage 1, stage 2], revelations [red, purple, blue]
    voc: {
      knight: { pass1: ['Battle Instinct', '+6 shielding and +1 melee with 5+ creatures adjacent, more for each extra up to 8'], pass2: ['Battle Healing', 'Healing spells +10%, doubled with a shield'],
        spA: ['Front Sweep', '+40% damage', 'Bigger area'], spB: ['Intense Wound Cleansing', '+125% healing', '−60 s cooldown'], spC: ['Shield Slam', '15% life leech on the spell', '−25% damage from the next hostile auto attack'], spD: ['Groundshaker', '−2 s cooldown', '+12.5% damage'], spE: ['Fierce Berserk', '−30 mana', '+10% damage'],
        rev: ["Executioner's Throw", 'Avatar of Steel', 'Combat Mastery'] },
      paladin: { pass1: ['Positional Tactics', '+3 distance with no monster adjacent, otherwise +3 holy and healing magic level'], pass2: ['Ballistic Mastery', '+10% crit damage with crossbows, +4% physical/holy pierce with bows'],
        spA: ['Ethereal Barrage', '+10% life leech', '+10% crit chance'], spB: ['Divine Barrage', '+8% damage', '+12% damage'], spC: ['Strong Ethereal Spear', '−2 s cooldown', '+380% damage'], spD: ['Divine Dazzle', '+2 targets', '+4 s duration, −8 s cooldown'], spE: ['Divine Caldera', '−20 mana', '+10% damage'],
        rev: ['Divine Grenade', 'Avatar of Light', 'Divine Empowerment'] },
      sorcerer: { pass1: ['Runic Mastery', 'Runes: 25% chance of +10% magic level (+20% for your own runes)'], pass2: ['Focus Mastery', 'Next damage spell +35% within 12 s of a focus spell, −2 s cooldown'],
        spA: ['Focus Spells', '+5% damage', '−4 s secondary cooldown'], spB: ['Energy Wave', 'Bigger area', '+10% damage'], spC: ['Special Spells', '−4 s cooldown', '+50% damage'], spD: ['Death Echo', '−2 s cooldown', '+12% damage'], spE: ['Great Fire Wave', '+10% crit chance, +15% crit damage', '+5% damage'],
        rev: ['Beam Mastery', 'Avatar of Storm', 'Lord of Destruction'] },
      druid: { pass1: ['Healing Link', "Heal Friend / Nature's Embrace also heal you for 25%"], pass2: ['Runic Mastery', 'Runes: 25% chance of +10% magic level (+20% for your own runes)'],
        spA: ['Forked Spells', '−2 s cooldown', '+1 target'], spB: ['Terra Wave', '+6.5% damage', '10% life leech'], spC: ['Mass Healing', '+4% healing', 'Bigger area'], spD: ['Heal Friend', '+4% healing', '+6% healing'], spE: ['Strong Ice Wave', '+6% damage', 'Bigger area'],
        rev: ['Blessing of the Grove', 'Avatar of Nature', 'Twin Bursts'] },
      monk: { pass1: ['Guiding Presence', 'Aura shares your mantra with your party, +33% passive party bonuses'], pass2: ['Sanctuary', '+10% damage and healing against adjacent targets'],
        spA: ['Chained Penance', '+1 target', '+18% damage'], spB: ['Flurry of Blows', 'Bigger area', '+15% damage'], spC: ['Mass Spirit Mend', '+8% healing', '−4 s cooldown'], spD: ['Mystic Repulse', '−6 s cooldown', '+40% damage'], spE: ['Thousand Fist Blows', '+40% crit damage', '−6 s cooldown'],
        rev: ['Spiritual Outburst', 'Avatar of Balance', 'Ascetic'] },
    },
    // revelation perk descriptions (stage values I / II / III), TibiaWiki
    revDesc: {
      gift: 'Saves you once from an otherwise fatal blow by healing you instead. Stronger and more often at higher stages.',
      avatar: 'Become an avatar for a short time: extra damage and crit, and less damage taken. Shorter cooldown at higher stages.',
      knight: ["Thrown axe jumps between 2 / 3 / 4 targets and deals 100 / 125 / 150% extra to targets under 30% HP. Cooldown 18 / 14 / 10 s.", '', 'Bonus damage for every 14 / 12 / 10% of hit points you are missing.'],
      paladin: ['Throws a holy grenade. Cooldown 26 / 20 / 14 s, +16% damage per stage.', '', '+8 / 10 / 12% damage from a holy surge. Cooldown 32 / 28 / 24 s.'],
      sorcerer: ['Beams: −1 s cooldown per target hit in the centre (max 3), +10 / 12 / 14% damage each (max 30 / 36 / 42%).', '', 'Fire, energy and death spells gain extra effects: 2 / 3 / 4% chances and up to +30% crit damage.'],
      druid: ['Healing +5 / 7.5 / 10% on targets at 30–60% HP and +10 / 15 / 20% below 30%.', '', 'Bursts deal +20 / 40 / 60% to targets over 60% HP. Cooldown 22 / 18 / 14 s.'],
      monk: ['Spells have a 37.5 / 50 / 62.5% chance to repeat. Cooldown 24 / 20 / 16 s.', '', '+1 / 2 / 3% harmony; auto attacks add +100 / 200 / 300% of your mantra.'],
    },
    // official sprite indices: icons-skillwheel-mediumperks.png (30 px each; 46 + revelation id = Revelation Mastery), largeperks (34 px), revelation id per domain [G, R, P, B]
    icon: { mleech: 5, lleech: 6, vessel: 37, revm: 46,
      knight: { skill: 7, pass1: 8, pass2: 9, spA: 12, spB: 11, spC: 14, spD: 13, spE: 10, rev: [0, 1, 3, 2] },
      paladin: { skill: 15, pass1: 17, pass2: 16, spA: 22, spB: 19, spC: 21, spD: 20, spE: 18, rev: [0, 4, 6, 5] },
      sorcerer: { skill: 34, pass1: 35, pass2: 23, spA: 27, spB: 25, spC: 26, spD: 36, spE: 24, rev: [0, 7, 9, 8] },
      druid: { skill: 34, pass1: 28, pass2: 35, spA: 29, spB: 30, spC: 32, spD: 33, spE: 31, rev: [0, 11, 12, 10] },
      monk: { skill: 40, pass1: 39, pass2: 38, spA: 44, spB: 45, spC: 42, spD: 43, spE: 41, rev: [0, 13, 15, 14] } },
    frontArt: { knight: 'knight', paladin: 'paladin', sorcerer: 'sorc', druid: 'druid', monk: 'monk' },
    revMastery: 125, vesselsPerDomain: 2,
    limits: ["Spell cooldowns can't drop below 50% of base", 'Gem resistances cap at 30%', 'Spell range caps at 10', 'Chain targets cap at 12'],
    revAt: [250, 500, 1000], revBonus: [4, 9, 20],
  },
};
