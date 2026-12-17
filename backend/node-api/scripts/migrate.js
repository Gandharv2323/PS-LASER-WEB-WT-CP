// CLI:  npm run migrate         apply pending migrations
//       npm run migrate:status  list applied / pending
import { applyMigrations, migrationStatus } from '../src/db/migrate.js';
import { config } from '../src/config/index.js';

const command = process.argv[2] ?? 'up';
try {
  if (command === 'status') {
    const { applied, pending } = await migrationStatus();
    console.log(`migrations dir: ${config.paths.migrations}`);
    for (const f of applied) console.log(`  applied  ${f}`);
    for (const f of pending) console.log(`  PENDING  ${f}`);
    if (!applied.length && !pending.length) console.log('  (none found)');
  } else if (command === 'up') {
    const { applied, skipped } = await applyMigrations({ onApply: (f) => console.log(`applying ${f} ...`) });
    console.log(applied.length ? `done: applied ${applied.length}, already applied ${skipped.length}` : `up to date (${skipped.length} already applied)`);
  } else {
    console.error(`unknown command "${command}" (use: up | status)`);
    process.exitCode = 2;
  }
} catch (err) {
  console.error(`migrate failed: ${err.message}`);
  process.exitCode = 1;
}
