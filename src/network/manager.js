import { createLibp2p } from 'libp2p';
import { gossipsub } from '@chainsafe/libp2p-gossipsub';
import { noise } from '@chainsafe/libp2p-noise';
import { yamux } from '@chainsafe/libp2p-yamux';
import { multiaddr } from '@multiformats/multiaddr';

/**
 * P2P Network Manager for MUD
 * Handles peer discovery, messaging, and state synchronization
 */

export class NetworkManager {
  constructor(options = {}) {
    this.node = null;
    this.topic = 'mud-world-state';
    this.peers = new Map();
    this.messageHandlers = [];
    this.peerHandlers = [];
    this.bootstrapNodes = options.bootstrapNodes || [];
  }

  /**
   * Initialize and start the libp2p node
   */
  async start() {
    try {
      this.node = await createLibp2p({
        addresses: {
          listen: ['/ip4/0.0.0.0/tcp/0']
        },
        transports: [],
        streamMuxers: [yamux()],
        connectionEncryption: [noise()],
        services: {
          pubsub: gossipsub({
            emitSelf: false,
            allowPublishToZeroPeers: true
          })
        }
      });

      console.log('P2P node started');
      console.log('Peer ID:', this.node.peerId.toString());
      console.log('Listening on:', this.node.getMultiaddrs().map(ma => ma.toString()));

      // Subscribe to world state topic
      this.node.services.pubsub.subscribe(this.topic);
      
      // Listen for messages
      this.node.services.pubsub.addEventListener('message', (event) => {
        this.handleMessage(event.detail);
      });

      // Listen for peer connections
      this.node.addEventListener('peer:connect', (event) => {
        this.handlePeerConnect(event.detail);
      });

      this.node.addEventListener('peer:disconnect', (event) => {
        this.handlePeerDisconnect(event.detail);
      });

      // Connect to bootstrap nodes
      await this.connectToBootstrap();

      return true;
    } catch (error) {
      console.error('Failed to start P2P node:', error);
      return false;
    }
  }

  /**
   * Connect to bootstrap nodes
   */
  async connectToBootstrap() {
    for (const addr of this.bootstrapNodes) {
      try {
        const ma = multiaddr(addr);
        await this.node.dial(ma);
        console.log('Connected to bootstrap node:', addr);
      } catch (error) {
        console.log('Failed to connect to bootstrap node:', addr, error.message);
      }
    }
  }

  /**
   * Handle incoming message
   * @param {Object} message - Received message
   */
  handleMessage(message) {
    if (message.topic !== this.topic) return;
    
    try {
      const data = JSON.parse(new TextDecoder().decode(message.data));
      
      // Skip own messages
      if (data.sender === this.node.peerId.toString()) return;

      this.messageHandlers.forEach(handler => handler(data));
    } catch (error) {
      console.error('Failed to parse message:', error);
    }
  }

  /**
   * Handle peer connection
   * @param {PeerId} peerId - Connected peer ID
   */
  handlePeerConnect(peerId) {
    const peerIdStr = peerId.toString();
    console.log('Connected to peer:', peerIdStr);
    this.peers.set(peerIdStr, { connected: true, lastSeen: Date.now() });
    
    this.peerHandlers.forEach(handler => handler('connect', peerIdStr));
  }

  /**
   * Handle peer disconnection
   * @param {PeerId} peerId - Disconnected peer ID
   */
  handlePeerDisconnect(peerId) {
    const peerIdStr = peerId.toString();
    console.log('Disconnected from peer:', peerIdStr);
    
    if (this.peers.has(peerIdStr)) {
      this.peers.delete(peerIdStr);
    }
    
    this.peerHandlers.forEach(handler => handler('disconnect', peerIdStr));
  }

  /**
   * Broadcast message to all peers
   * @param {Object} data - Message data
   */
  async broadcast(data) {
    if (!this.node) {
      throw new Error('Node not initialized');
    }

    const message = {
      ...data,
      sender: this.node.peerId.toString(),
      timestamp: Date.now()
    };

    const encoded = new TextEncoder().encode(JSON.stringify(message));
    await this.node.services.pubsub.publish(this.topic, encoded);
  }

  /**
   * Send state update
   * @param {Uint8Array} stateBinary - CRDT binary state
   */
  async sendStateUpdate(stateBinary) {
    const base64State = Buffer.from(stateBinary).toString('base64');
    await this.broadcast({
      type: 'state-update',
      state: base64State
    });
  }

  /**
   * Request full state from peers
   */
  async requestState() {
    await this.broadcast({
      type: 'state-request'
    });
  }

  /**
   * Respond with full state
   * @param {Uint8Array} stateBinary - Full binary state
   */
  async sendFullState(stateBinary) {
    const base64State = Buffer.from(stateBinary).toString('base64');
    await this.broadcast({
      type: 'state-response',
      state: base64State
    });
  }

  /**
   * Register message handler
   * @param {Function} handler - Message handler function
   */
  onMessage(handler) {
    this.messageHandlers.push(handler);
  }

  /**
   * Register peer event handler
   * @param {Function} handler - Peer event handler function
   */
  onPeerEvent(handler) {
    this.peerHandlers.push(handler);
  }

  /**
   * Get connected peers count
   * @returns {number} Number of connected peers
   */
  getPeerCount() {
    return this.peers.size;
  }

  /**
   * Get peer info
   * @returns {Object} Peer information
   */
  getPeers() {
    return Object.fromEntries(this.peers);
  }

  /**
   * Get node multiaddrs for sharing
   * @returns {Array<string>} Multiaddrs
   */
  getMultiaddrs() {
    if (!this.node) return [];
    return this.node.getMultiaddrs().map(ma => ma.toString());
  }

  /**
   * Get peer ID
   * @returns {string|null} Peer ID string
   */
  getPeerId() {
    if (!this.node) return null;
    return this.node.peerId.toString();
  }

  /**
   * Stop the node
   */
  async stop() {
    if (this.node) {
      await this.node.stop();
      this.node = null;
      this.peers.clear();
      console.log('P2P node stopped');
    }
  }
}

export default NetworkManager;
