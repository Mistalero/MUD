import seedrandom from 'seedrandom';

/**
 * Procedural World Generator for P2P MUD
 * Generates deterministic world content based on seeds
 */

export class WorldGenerator {
  constructor(baseSeed = 'mud-world-seed') {
    this.baseSeed = baseSeed;
    this.biomes = ['forest', 'mountain', 'desert', 'swamp', 'plains', 'tundra'];
    this.monsterTypes = [
      { name: 'Goblin', health: 30, damage: 5, xp: 10 },
      { name: 'Orc', health: 50, damage: 8, xp: 20 },
      { name: 'Troll', health: 80, damage: 12, xp: 35 },
      { name: 'Dragon', health: 200, damage: 25, xp: 100 },
      { name: 'Skeleton', health: 25, damage: 6, xp: 15 },
      { name: 'Witch', health: 40, damage: 15, xp: 30 }
    ];
    this.itemTypes = [
      { name: 'Sword', type: 'weapon', value: 10, damage: 5 },
      { name: 'Shield', type: 'armor', value: 8, defense: 3 },
      { name: 'Potion', type: 'consumable', value: 5, heal: 20 },
      { name: 'Gold Coin', type: 'currency', value: 1 },
      { name: 'Magic Staff', type: 'weapon', value: 15, damage: 8 },
      { name: 'Helmet', type: 'armor', value: 6, defense: 2 }
    ];
  }

  /**
   * Get a seeded random number generator for specific coordinates
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   * @returns {Function} Seeded random function
   */
  getRNG(x, y) {
    const seed = `${this.baseSeed}-${x}-${y}`;
    return seedrandom(seed);
  }

  /**
   * Generate a location at given coordinates
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   * @returns {Object} Location object
   */
  generateLocation(x, y) {
    const rng = this.getRNG(x, y);
    
    const biome = this.biomes[Math.floor(rng() * this.biomes.length)];
    const hasMonster = rng() > 0.6;
    const hasItem = rng() > 0.7;
    
    let description = this.generateDescription(biome, rng);
    let exits = this.generateExits(x, y, rng);
    let monster = null;
    let item = null;

    if (hasMonster) {
      const monsterTemplate = this.monsterTypes[Math.floor(rng() * this.monsterTypes.length)];
      monster = {
        ...monsterTemplate,
        id: `monster-${x}-${y}-${Date.now()}`,
        maxHealth: monsterTemplate.health
      };
    }

    if (hasItem) {
      const itemTemplate = this.itemTypes[Math.floor(rng() * this.itemTypes.length)];
      item = {
        ...itemTemplate,
        id: `item-${x}-${y}-${Date.now()}`
      };
    }

    return {
      x,
      y,
      biome,
      description,
      exits,
      monster,
      item,
      visited: false
    };
  }

  /**
   * Generate description based on biome
   * @param {string} biome - Biome type
   * @param {Function} rng - Random function
   * @returns {string} Location description
   */
  generateDescription(biome, rng) {
    const descriptions = {
      forest: [
        'You stand in a dense forest. Tall trees surround you.',
        'Sunlight filters through the canopy. Birds chirp nearby.',
        'An ancient forest with moss-covered stones.'
      ],
      mountain: [
        'You are on a rocky mountain path. The air is thin.',
        'Steep cliffs rise on either side. Eagles circle above.',
        'A mountain cave entrance beckons in the distance.'
      ],
      desert: [
        'Endless sand dunes stretch to the horizon. Heat shimmers.',
        'An oasis appears in the distance. Palm trees provide shade.',
        'Ancient ruins half-buried in sand catch your eye.'
      ],
      swamp: [
        'Murky water surrounds you. Frogs croak in the distance.',
        'Twisted trees rise from the bog. Mist hangs low.',
        'You hear splashing in the dark waters nearby.'
      ],
      plains: [
        'Rolling grasslands extend in all directions.',
        'Wildflowers dot the meadow. A gentle breeze blows.',
        'A small stream runs through the open plain.'
      ],
      tundra: [
        'Frozen wasteland stretches before you. Cold wind bites.',
        'Ice formations glitter in the pale sunlight.',
        'Snow covers everything. Footprints mark the ground.'
      ]
    };

    const biomeDesc = descriptions[biome] || descriptions.plains;
    return biomeDesc[Math.floor(rng() * biomeDesc.length)];
  }

  /**
   * Generate available exits for a location
   * @param {number} x - Current X coordinate
   * @param {number} y - Current Y coordinate
   * @param {Function} rng - Random function
   * @returns {Object} Available directions
   */
  generateExits(x, y, rng) {
    const exits = {};
    
    // Always allow movement in cardinal directions (infinite world)
    exits.north = { x, y: y + 1 };
    exits.south = { x, y: y - 1 };
    exits.east = { x: x + 1, y };
    exits.west = { x: x - 1, y };

    // Occasionally add diagonal exits
    if (rng() > 0.8) {
      exits.northeast = { x: x + 1, y: y + 1 };
    }
    if (rng() > 0.8) {
      exits.northwest = { x: x - 1, y: y + 1 };
    }
    if (rng() > 0.8) {
      exits.southeast = { x: x + 1, y: y - 1 };
    }
    if (rng() > 0.8) {
      exits.southwest = { x: x - 1, y: y - 1 };
    }

    return exits;
  }

  /**
   * Generate a starting location for a player
   * @param {string} seed - Player-specific seed
   * @returns {Object} Starting location
   */
  generateStartingLocation(seed) {
    const rng = seedrandom(seed);
    const x = Math.floor(rng() * 10) - 5; // -5 to 5
    const y = Math.floor(rng() * 10) - 5;
    
    // Ensure starting location is safe (no monster)
    const location = this.generateLocation(x, y);
    location.monster = null;
    location.description = `You arrive at ${location.biome}. This feels like a good place to start your adventure.`;
    
    return location;
  }

  /**
   * Get location info without generating (for checking existence)
   * @param {number} x - X coordinate
   * @param {number} y - Y coordinate
   * @returns {Object} Basic location info
   */
  getLocationInfo(x, y) {
    const rng = this.getRNG(x, y);
    const biome = this.biomes[Math.floor(rng() * this.biomes.length)];
    
    return {
      x,
      y,
      biome,
      exists: true
    };
  }
}

export default WorldGenerator;
