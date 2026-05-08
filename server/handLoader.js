import { readFileSync, readdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export function loadAllHands() {
  const handsDir = join(__dirname, 'hands');
  const files = readdirSync(handsDir).filter(f => f.endsWith('.json'));
  return files.map(file => {
    const data = JSON.parse(readFileSync(join(handsDir, file), 'utf-8'));
    return data;
  });
}

export function getHandById(id) {
  const hands = loadAllHands();
  return hands.find(h => h.id === id) || null;
}
