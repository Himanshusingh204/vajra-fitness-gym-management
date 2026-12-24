import argon2 from 'argon2';
import bcrypt from 'bcrypt';

// Old accounts still carry a bcrypt hash until their next sign in.
export const verifyPassword = (password: string, hash: string): Promise<boolean> =>
  hash.startsWith('$2') ? bcrypt.compare(password, hash) : argon2.verify(hash, password);
