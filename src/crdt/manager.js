import * as Automerge from 'automerge';

/**
 * CRDT State Manager for P2P MUD
 * Uses Automerge for conflict-free replicated data types
 */

export class CRDTManager {
  constructor(playerId) {
    this.playerId = playerId;
    this.doc = Automerge.init();
    this.callbacks = [];
  }

  /**
   * Initialize player state
   * @param {string} name - Player name
   * @param {number} x - Starting X coordinate
   * @param {number} y - Starting Y coordinate
   */
  initializePlayer(name, x, y) {
    this.doc = Automerge.change(this.doc, doc => {
      doc.players = doc.players || {};
      doc.players[this.playerId] = {
        name,
        x,
        y,
        health: 100,
        maxHealth: 100,
        inventory: [],
        gold: 0,
        xp: 0,
        level: 1,
        equipment: {
          weapon: null,
          armor: null
        },
        lastAction: Date.now()
      };
      doc.locations = doc.locations || {};
      doc.events = doc.events || [];
    });
    
    return this.doc;
  }

  /**
   * Move player to new location
   * @param {number} newX - New X coordinate
   * @param {number} newY - New Y coordinate
   */
  movePlayer(newX, newY) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        player.x = newX;
        player.y = newY;
        player.lastAction = Date.now();
        
        // Record movement event
        doc.events.push({
          type: 'move',
          playerId: this.playerId,
          from: { x: player.x, y: player.y },
          to: { x: newX, y: newY },
          timestamp: Date.now()
        });
      }
    });
    
    return this.doc;
  }

  /**
   * Pick up an item
   * @param {Object} item - Item to pick up
   */
  pickupItem(item) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player && item) {
        player.inventory.push(item);
        player.lastAction = Date.now();
        
        doc.events.push({
          type: 'pickup',
          playerId: this.playerId,
          item: item,
          timestamp: Date.now()
        });
      }
    });
    
    return this.doc;
  }

  /**
   * Drop an item
   * @param {string} itemId - ID of item to drop
   */
  dropItem(itemId) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        const itemIndex = player.inventory.findIndex(i => i.id === itemId);
        if (itemIndex !== -1) {
          const item = player.inventory.splice(itemIndex, 1)[0];
          player.lastAction = Date.now();
          
          doc.events.push({
            type: 'drop',
            playerId: this.playerId,
            item: item,
            timestamp: Date.now()
          });
        }
      }
    });
    
    return this.doc;
  }

  /**
   * Attack a monster
   * @param {string} monsterId - Monster ID
   * @param {number} damage - Damage dealt
   */
  attackMonster(monsterId, damage) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        player.lastAction = Date.now();
        
        doc.events.push({
          type: 'attack',
          playerId: this.playerId,
          target: monsterId,
          damage: damage,
          timestamp: Date.now()
        });
      }
    });
    
    return this.doc;
  }

  /**
   * Update monster state
   * @param {string} monsterId - Monster ID
   * @param {Object} updates - Monster updates
   */
  updateMonster(monsterId, updates) {
    this.doc = Automerge.change(this.doc, doc => {
      doc.locations = doc.locations || {};
      if (!doc.locations[monsterId]) {
        doc.locations[monsterId] = {};
      }
      Object.assign(doc.locations[monsterId], updates);
    });
    
    return this.doc;
  }

  /**
   * Apply damage to player
   * @param {number} amount - Damage amount
   */
  takeDamage(amount) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        player.health = Math.max(0, player.health - amount);
        player.lastAction = Date.now();
        
        doc.events.push({
          type: 'damage',
          playerId: this.playerId,
          amount: amount,
          timestamp: Date.now()
        });
      }
    });
    
    return this.doc;
  }

  /**
   * Heal player
   * @param {number} amount - Healing amount
   */
  heal(amount) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        player.health = Math.min(player.maxHealth, player.health + amount);
        player.lastAction = Date.now();
      }
    });
    
    return this.doc;
  }

  /**
   * Gain experience points
   * @param {number} xp - XP amount
   */
  gainXP(xp) {
    this.doc = Automerge.change(this.doc, doc => {
      const player = doc.players[this.playerId];
      if (player) {
        player.xp += xp;
        
        // Simple leveling system
        const xpNeeded = player.level * 100;
        if (player.xp >= xpNeeded) {
          player.level += 1;
          player.xp -= xpNeeded;
          player.maxHealth += 10;
          player.health = player.maxHealth;
        }
        
        player.lastAction = Date.now();
      }
    });
    
    return this.doc;
  }

  /**
   * Get current document state
   * @returns {Object} Current document state
   */
  getState() {
    return this.doc;
  }

  /**
   * Get binary representation for syncing
   * @returns {Uint8Array} Binary document
   */
  getBinary() {
    return Automerge.save(this.doc);
  }

  /**
   * Load from binary representation
   * @param {Uint8Array} binary - Binary document
   */
  loadBinary(binary) {
    try {
      this.doc = Automerge.load(binary);
      return true;
    } catch (error) {
      console.error('Failed to load binary state:', error);
      return false;
    }
  }

  /**
   * Merge with another document
   * @param {Uint8Array} otherBinary - Other document binary
   * @returns {boolean} Success status
   */
  merge(otherBinary) {
    try {
      const otherDoc = Automerge.load(otherBinary);
      this.doc = Automerge.merge(this.doc, otherDoc);
      return true;
    } catch (error) {
      console.error('Failed to merge documents:', error);
      return false;
    }
  }

  /**
   * Subscribe to changes
   * @param {Function} callback - Change callback
   */
  subscribe(callback) {
    this.callbacks.push(callback);
  }

  /**
   * Notify all subscribers of changes
   */
  notifyChange() {
    this.callbacks.forEach(cb => cb(this.doc));
  }

  /**
   * Get player state
   * @returns {Object|null} Player state
   */
  getPlayer() {
    return this.doc.players ? this.doc.players[this.playerId] : null;
  }

  /**
   * Get recent events
   * @param {number} limit - Max events to return
   * @returns {Array} Recent events
   */
  getRecentEvents(limit = 10) {
    if (!this.doc.events) return [];
    return this.doc.events.slice(-limit);
  }
}

export default CRDTManager;
