import { customAlphabet } from 'nanoid';

export const customNanoid = (size?: number) =>
  customAlphabet('abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789', size || 6)();
