import readline from 'readline';
import { CryptoManager } from '../crypto/manager.js';
import { WorldGenerator } from '../world/generator.js';
import { CRDTManager } from '../crdt/manager.js';
import { NetworkManager } from '../network/manager.js';

/**
 * Main Game Client for P2P MUD
 * Integrates all subsystems and provides interactive CLI
 */

export class GameClient {
  constructor() {
    this.crypto = new CryptoManager();
    this.worldGen = new WorldGenerator();
    this.network = new NetworkManager();
    this.crdt = null;
    this.currentLocation = null;
    this.isRunning = false;
    this.rl = null;
  }

  /**
   * Initialize the game client
   */
  async initialize() {
    console.log('=== P2P MUD Client ===\n');
    
    // Generate or load keys
    const keyPair = this.crypto.generateKeyPair();
    console.log('Generated new player identity');
    console.log('Public Key (ID):', keyPair.publicKey.substring(0, 20) + '...\n');
    
    // Initialize CRDT with player ID
    this.crdt = new CRDTManager(keyPair.publicKey);
    
    // Start network
    console.log('Connecting to P2P network...');
    await this.network.start();
    
    // Setup message handlers
    this.network.onMessage((message) => this.handleNetworkMessage(message));
    this.network.onPeerEvent((event, peerId) => this.handlePeerEvent(event, peerId));
    
    // Request initial state from peers
    await this.network.requestState();
    
    // Generate starting location
    const seed = this.crypto.deriveSeed();
    const startLoc = this.worldGen.generateStartingLocation(seed);
    this.currentLocation = startLoc;
    
    // Initialize player state
    this.crdt.initializePlayer(`Player-${keyPair.publicKey.substring(0, 8)}`, startLoc.x, startLoc.y);
    
    console.log('\nWelcome to P2P MUD!');
    console.log(`You find yourself in a ${startLoc.biome}.`);
    console.log(startLoc.description);
    console.log('\nType "help" for available commands.\n');
    
    this.displayLocation();
    
    return true;
  }

  /**
   * Handle incoming network message
   * @param {Object} message - Received message
   */
  handleNetworkMessage(message) {
    switch (message.type) {
      case 'state-update':
        this.handleStateUpdate(message.state);
        break;
      case 'state-request':
        this.sendMyState();
        break;
      case 'state-response':
        this.handleStateUpdate(message.state);
        break;
      case 'player-action':
        this.handlePlayerAction(message);
        break;
    }
  }

  /**
   * Handle peer connection/disconnection
   * @param {string} event - Event type
   * @param {string} peerId - Peer ID
   */
  handlePeerEvent(event, peerId) {
    if (event === 'connect') {
      console.log(`\n[Peer connected: ${peerId.substring(0, 10)}...]`);
      // Request state from new peer
      this.network.requestState();
    } else if (event === 'disconnect') {
      console.log(`\n[Peer disconnected: ${peerId.substring(0, 10)}...]`);
    }
  }

  /**
   * Handle state update from peer
   * @param {string} base64State - Base64 encoded state
   */
  handleStateUpdate(base64State) {
    try {
      const binary = Buffer.from(base64State, 'base64');
      this.crdt.merge(binary);
      console.log('[World state updated from peer]');
    } catch (error) {
      console.error('Failed to merge state:', error);
    }
  }

  /**
   * Send current state to network
   */
  sendMyState() {
    const binary = this.crdt.getBinary();
    this.network.sendStateUpdate(binary);
  }

  /**
   * Handle player action from network
   * @param {Object} message - Action message
   */
  handlePlayerAction(message) {
    // Verify signature
    const isValid = this.crypto.verify(message.signedAction);
    if (!isValid) {
      console.log('[Invalid action signature - ignored]');
      return;
    }
    
    // Apply action to local state
    const action = message.signedAction.data;
    console.log(`[Player ${action.playerId.substring(0, 10)}... performed: ${action.action}]`);
  }

  /**
   * Display current location
   */
  displayLocation() {
    const loc = this.currentLocation;
    console.log('\n' + '='.repeat(50));
    console.log(`Location: [${loc.x}, ${loc.y}] - ${loc.biome}`);
    console.log(loc.description);
    
    if (loc.monster) {
      console.log(`\n⚠️  A ${loc.monster.name} blocks your path! (HP: ${loc.monster.health}/${loc.monster.maxHealth})`);
    }
    
    if (loc.item) {
      console.log(`\n📦 You see: ${loc.item.name} (${loc.item.type})`);
    }
    
    console.log('\nExits:', Object.keys(loc.exits).join(', '));
    console.log('='.repeat(50) + '\n');
  }

  /**
   * Display player status
   */
  displayStatus() {
    const player = this.crdt.getPlayer();
    if (!player) return;
    
    console.log('\n--- Player Status ---');
    console.log(`Name: ${player.name}`);
    console.log(`Level: ${player.level} (XP: ${player.xp})`);
    console.log(`Health: ${player.health}/${player.maxHealth}`);
    console.log(`Gold: ${player.gold}`);
    console.log(`Position: [${player.x}, ${player.y}]`);
    
    if (player.inventory.length > 0) {
      console.log('Inventory:', player.inventory.map(i => i.name).join(', '));
    } else {
      console.log('Inventory: empty');
    }
    console.log('---------------------\n');
  }

  /**
   * Process player command
   * @param {string} input - Command input
   */
  processCommand(input) {
    const parts = input.trim().toLowerCase().split(' ');
    const cmd = parts[0];
    const args = parts.slice(1);
    
    switch (cmd) {
      case 'help':
        this.showHelp();
        break;
        
      case 'look':
      case 'l':
        this.displayLocation();
        break;
        
      case 'status':
      case 'stat':
      case 's':
        this.displayStatus();
        break;
        
      case 'go':
      case 'move':
      case 'm':
        this.move(args[0]);
        break;
        
      case 'north':
      case 'n':
        this.move('north');
        break;
      case 'south':
      case 's':
        this.move('south');
        break;
      case 'east':
      case 'e':
        this.move('east');
        break;
      case 'west':
      case 'w':
        this.move('west');
        break;
        
      case 'take':
      case 'get':
        this.takeItem();
        break;
        
      case 'drop':
        this.dropItem(args.join(' '));
        break;
        
      case 'attack':
      case 'kill':
        this.attackMonster();
        break;
        
      case 'use':
        this.useItem(args.join(' '));
        break;
        
      case 'inventory':
      case 'inv':
      case 'i':
        this.displayStatus();
        break;
        
      case 'peers':
        this.showPeers();
        break;
        
      case 'quit':
      case 'exit':
        this.shutdown();
        break;
        
      default:
        console.log('Unknown command. Type "help" for available commands.');
    }
  }

  /**
   * Move in direction
   * @param {string} direction - Direction to move
   */
  move(direction) {
    if (!direction) {
      console.log('Move where? Available exits:', Object.keys(this.currentLocation.exits).join(', '));
      return;
    }
    
    const exit = this.currentLocation.exits[direction];
    if (!exit) {
      console.log(`You can't go ${direction} from here.`);
      return;
    }
    
    // Check for monster blocking
    if (this.currentLocation.monster) {
      console.log(`The ${this.currentLocation.monster.name} blocks your way! Attack it first.`);
      return;
    }
    
    // Move to new location
    const newX = exit.x;
    const newY = exit.y;
    
    // Update CRDT state
    this.crdt.movePlayer(newX, newY);
    this.sendMyState();
    
    // Generate new location
    this.currentLocation = this.worldGen.generateLocation(newX, newY);
    
    console.log(`You travel ${direction}...`);
    this.displayLocation();
  }

  /**
   * Pick up item
   */
  takeItem() {
    if (!this.currentLocation.item) {
      console.log('There is nothing to take here.');
      return;
    }
    
    const item = this.currentLocation.item;
    this.crdt.pickupItem(item);
    this.sendMyState();
    
    // Remove item from location
    this.currentLocation.item = null;
    
    console.log(`You picked up the ${item.name}.`);
  }

  /**
   * Drop item
   * @param {string} itemName - Item name to drop
   */
  dropItem(itemName) {
    if (!itemName) {
      console.log('Drop what?');
      return;
    }
    
    const player = this.crdt.getPlayer();
    const item = player.inventory.find(i => i.name.toLowerCase().includes(itemName.toLowerCase()));
    
    if (!item) {
      console.log('You don\'t have that item.');
      return;
    }
    
    if (this.currentLocation.item) {
      console.log('There is already an item here.');
      return;
    }
    
    this.crdt.dropItem(item.id);
    this.sendMyState();
    
    // Place item in location
    this.currentLocation.item = item;
    
    console.log(`You dropped the ${item.name}.`);
  }

  /**
   * Attack monster
   */
  attackMonster() {
    if (!this.currentLocation.monster) {
      console.log('There is nothing to attack here.');
      return;
    }
    
    const monster = this.currentLocation.monster;
    const player = this.crdt.getPlayer();
    
    // Calculate damage (simple formula)
    const weaponDamage = player.equipment.weapon ? player.equipment.weapon.damage : 2;
    const damage = Math.floor(Math.random() * 5) + weaponDamage + player.level;
    
    // Record attack
    this.crdt.attackMonster(monster.id, damage);
    this.sendMyState();
    
    console.log(`You attack the ${monster.name} for ${damage} damage!`);
    
    // Update monster health
    monster.health -= damage;
    
    if (monster.health <= 0) {
      console.log(`You defeated the ${monster.name}!`);
      console.log(`You gained ${monster.xp} XP.`);
      
      this.crdt.gainXP(monster.xp);
      this.sendMyState();
      
      // Remove monster
      this.currentLocation.monster = null;
    } else {
      // Monster counter-attacks
      const monsterDamage = Math.max(0, monster.damage - (player.equipment.armor ? player.equipment.armor.defense : 0));
      this.crdt.takeDamage(monsterDamage);
      this.sendMyState();
      
      console.log(`The ${monster.name} attacks back for ${monsterDamage} damage!`);
      
      if (player.health <= 0) {
        console.log('You have been defeated! Respawning...');
        // Simple respawn logic
        const seed = this.crypto.deriveSeed();
        this.currentLocation = this.worldGen.generateStartingLocation(seed);
        this.crdt.heal(100);
        this.sendMyState();
        this.displayLocation();
      }
    }
  }

  /**
   * Use item
   * @param {string} itemName - Item to use
   */
  useItem(itemName) {
    if (!itemName) {
      console.log('Use what?');
      return;
    }
    
    const player = this.crdt.getPlayer();
    const item = player.inventory.find(i => i.name.toLowerCase().includes(itemName.toLowerCase()));
    
    if (!item) {
      console.log('You don\'t have that item.');
      return;
    }
    
    if (item.type === 'consumable' && item.heal) {
      this.crdt.heal(item.heal);
      this.sendMyState();
      console.log(`You used the ${item.name} and recovered ${item.heal} HP.`);
      
      // Remove from inventory (simplified - should properly remove)
    } else if (item.type === 'weapon') {
      player.equipment.weapon = item;
      console.log(`You equipped the ${item.name}.`);
    } else if (item.type === 'armor') {
      player.equipment.armor = item;
      console.log(`You equipped the ${item.name}.`);
    } else {
      console.log(`You can't use the ${item.name}.`);
    }
  }

  /**
   * Show help
   */
  showHelp() {
    console.log('\n--- Available Commands ---');
    console.log('Movement: north(n), south(s), east(e), west(w), go <direction>');
    console.log('Actions: look(l), status(s), inventory(i)');
    console.log('Items: take, drop <item>, use <item>');
    console.log('Combat: attack');
    console.log('Network: peers');
    console.log('System: help, quit');
    console.log('-------------------------\n');
  }

  /**
   * Show connected peers
   */
  showPeers() {
    const count = this.network.getPeerCount();
    console.log(`\nConnected peers: ${count}`);
    
    if (count > 0) {
      const peers = this.network.getPeers();
      Object.keys(peers).forEach((id, i) => {
        console.log(`  ${i + 1}. ${id.substring(0, 20)}...`);
      });
    }
    console.log('');
  }

  /**
   * Start interactive mode
   */
  startInteractive() {
    this.isRunning = true;
    
    this.rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout
    });
    
    const prompt = () => {
      if (!this.isRunning) return;
      
      this.rl.question('> ', (input) => {
        this.processCommand(input);
        prompt();
      });
    };
    
    prompt();
  }

  /**
   * Shutdown client
   */
  async shutdown() {
    console.log('\nSaving state and disconnecting...');
    this.isRunning = false;
    
    // Send final state
    this.sendMyState();
    
    // Close network
    await this.network.stop();
    
    // Close readline
    if (this.rl) {
      this.rl.close();
    }
    
    console.log('Goodbye!');
    process.exit(0);
  }
}

// Main entry point
async function main() {
  const client = new GameClient();
  
  try {
    await client.initialize();
    client.startInteractive();
  } catch (error) {
    console.error('Failed to start client:', error);
    process.exit(1);
  }
}

// Run if executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export default GameClient;
