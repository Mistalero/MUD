import nacl from 'tweetnacl';
import { encodeBase64, decodeBase64 } from '@multiformats/base-x';

/**
 * Crypto module for P2P MUD
 * Handles key generation, signing, and verification
 */

export class CryptoManager {
  constructor() {
    this.keyPair = null;
  }

  /**
   * Generate a new Ed25519 key pair
   * @returns {Object} Key pair with publicKey and secretKey
   */
  generateKeyPair() {
    this.keyPair = nacl.sign.keyPair();
    return {
      publicKey: encodeBase64(this.keyPair.publicKey),
      secretKey: encodeBase64(this.keyPair.secretKey)
    };
  }

  /**
   * Load existing key pair from base64 encoded keys
   * @param {string} publicKey - Base64 encoded public key
   * @param {string} secretKey - Base64 encoded secret key
   */
  loadKeyPair(publicKey, secretKey) {
    this.keyPair = {
      publicKey: decodeBase64(publicKey),
      secretKey: decodeBase64(secretKey)
    };
  }

  /**
   * Get the public key as identifier
   * @returns {string} Base64 encoded public key
   */
  getPublicKey() {
    if (!this.keyPair) {
      throw new Error('Key pair not initialized');
    }
    return encodeBase64(this.keyPair.publicKey);
  }

  /**
   * Sign a message with the secret key
   * @param {Uint8Array|Object} message - Message to sign
   * @returns {Object} Signed message with signature
   */
  sign(message) {
    if (!this.keyPair) {
      throw new Error('Key pair not initialized');
    }

    const messageBytes = typeof message === 'string' 
      ? new TextEncoder().encode(message)
      : new TextEncoder().encode(JSON.stringify(message));

    const signature = nacl.sign.detached(messageBytes, this.keyPair.secretKey);
    
    return {
      data: message,
      signature: encodeBase64(signature),
      publicKey: this.getPublicKey()
    };
  }

  /**
   * Verify a signed message
   * @param {Object} signedMessage - Message with signature and publicKey
   * @returns {boolean} True if signature is valid
   */
  verify(signedMessage) {
    try {
      const messageBytes = typeof signedMessage.data === 'string'
        ? new TextEncoder().encode(signedMessage.data)
        : new TextEncoder().encode(JSON.stringify(signedMessage.data));

      const signature = decodeBase64(signedMessage.signature);
      const publicKey = decodeBase64(signedMessage.publicKey);

      return nacl.sign.detached.verify(messageBytes, signature, publicKey);
    } catch (error) {
      console.error('Signature verification failed:', error);
      return false;
    }
  }

  /**
   * Derive a deterministic seed from public key for procedural generation
   * @returns {string} Hex string seed
   */
  deriveSeed() {
    if (!this.keyPair) {
      throw new Error('Key pair not initialized');
    }
    // Use first 16 bytes of public key hash as seed
    const hash = nacl.hash(this.keyPair.publicKey);
    return Array.from(hash.slice(0, 16))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
  }
}

export default CryptoManager;
