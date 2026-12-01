const { existsSync, writeFileSync, mkdirSync } = require('node:fs');
const { randomBytes } = require('node:crypto');
const { generateVAPIDKeys } = require('web-push');

mkdirSync('data', { recursive: true });
if (!existsSync('.env')) {
  const { publicKey, privateKey } = generateVAPIDKeys();
  const secret = () => randomBytes(48).toString('hex');
  writeFileSync('.env', [
    'DATABASE_URL=file:../data/app.db',
    'JWT_SECRET=' + secret(),
    'JWT_REFRESH_SECRET=' + secret(),
    'VAPID_PUBLIC_KEY=' + publicKey,
    'VAPID_PRIVATE_KEY=' + privateKey,
    'VAPID_SUBJECT=mailto:task-tracker@example.com',
    'TZ=Europe/Istanbul',
  ].join('\n') + '\n', { mode: 0o600, flag: 'wx' });
}
