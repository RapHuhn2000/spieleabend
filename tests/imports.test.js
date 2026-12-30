import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

// Jede Regeldatei muss auch als erste geladen werden können; ein Import-Kreis legt sonst die ganze Seite lahm.
const files = ['js/core', 'js/games/logic', 'js/games/kniffel', 'js/games/uno', 'js/games/maedn']
  .flatMap((dir) => readdirSync(dir).filter((f) => f.endsWith('.js') && !f.startsWith('view')).map((f) => `./${dir}/${f}`))
  .concat('./js/games/registry.js');

test('Jede Datei lädt für sich allein', () => {
  assert.ok(files.includes('./js/core/stats.js'));
  for (const file of files) {
    execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(file)})`], { stdio: 'pipe' });
  }
});
