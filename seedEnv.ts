/**
 * Credentials for the local maintenance scripts (seed_*.ts, update_sell_prices.ts).
 *
 * Never hard-code passwords in this repo. Put them in a local `.env` file
 * (git-ignored, see .env.example) or export them in your shell:
 *   SEED_ADMIN_EMAIL=you@example.com
 *   SEED_ADMIN_PASSWORD=...
 */
import 'dotenv/config';

export function requireSeedCredentials(): { email: string; password: string } {
  const email = process.env.SEED_ADMIN_EMAIL || 'ahmedkhadher202@gmail.com';
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) {
    console.error(
      '✖ SEED_ADMIN_PASSWORD is not set. Add it to a local .env file (see .env.example) ' +
        'or export it in your shell before running this script.'
    );
    process.exit(1);
  }
  return { email, password };
}
