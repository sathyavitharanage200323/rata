import { execSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

try {
  const result = execSync('npx tsc --noEmit --project tsconfig.json', {
    cwd: path.resolve(__dirname, '..'),
    encoding: 'utf8',
    stdio: 'inherit'
  });
  process.exit(0);
} catch (err) {
  // tsc exits with 1 if there are errors
  process.exit(1);
}