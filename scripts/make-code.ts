/** `npm run make-code -- MYCODE` prints the hash to paste into src/config.ts. */
import { hashCode, normalizeCode } from '../src/core/codes.ts';

const code = process.argv.slice(2).join(' ');
if (!normalizeCode(code)) {
  console.error('Usage: npm run make-code -- MYCODE');
  process.exit(1);
}
console.log(`
Hash: ${hashCode(code)}

Paste this into SECRET_CODES in src/config.ts and pick a reward:

  {
    hash: '${hashCode(code)}',
    reward: { type: 'clout', amount: 1_000_000 },
    message: 'Nice one!',
    oneTime: true,
    // expires: '2030-12-31',
  },
`);
