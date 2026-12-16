import { execSync } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

try {
  const result = execSync('npx tsc --noEmit --project tsconfig.json', {
    cwd: resolve(__dirname, '..'),
    encoding: 'utf8',
    stdio: 'inherit'
  });
  process.exit(0);
} catch (err) {
  // tsc exits with 1 if there are errors
  process.exit(1);
}