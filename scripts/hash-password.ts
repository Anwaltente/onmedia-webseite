import { hashPassword } from "../src/lib/auth-hash";

/** Aufruf: npm run hash-password -- "dein starkes Passwort" */
const pw = process.argv[2];
if (!pw || pw.length < 12) {
  console.error('Bitte ein Passwort mit mindestens 12 Zeichen angeben: npm run hash-password -- "dein Passwort"');
  process.exit(1);
}
console.log("\nTrage das in .env.local und in Vercel ein (Environment Variables):\n");
console.log(`ADMIN_PASSWORD_HASH=${hashPassword(pw)}\n`);
