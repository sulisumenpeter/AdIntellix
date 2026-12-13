import crypto from 'crypto';
import { env } from './env';

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey(): Buffer {
  const rawKey = process.env.ENCRYPTION_KEY || env.ENCRYPTION_KEY;
  if (!rawKey) {
    throw new Error('Server encryption is not configured (missing ENCRYPTION_KEY).');
  }

  const keyBuffer = Buffer.from(rawKey, 'utf8');
  if (keyBuffer.length === 32) {
    return keyBuffer;
  }

  // Normalize arbitrary-length configured secrets to 32 bytes required by AES-256-GCM
  return crypto.createHash('sha256').update(rawKey, 'utf8').digest();
}

export function encrypt(text: string): string {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
  
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');
  
  return `${iv.toString('hex')}:${authTag}:${encrypted}`;
}

export function decrypt(hash: string): string {
  const parts = hash.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted text format');
  }
  
  const key = getEncryptionKey();
  const [ivHex, authTagHex, encryptedHex] = parts;
  const decipher = crypto.createDecipheriv(ALGORITHM, key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(authTagHex, 'hex'));
  
  let decrypted = decipher.update(encryptedHex, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  
  return decrypted;
}
