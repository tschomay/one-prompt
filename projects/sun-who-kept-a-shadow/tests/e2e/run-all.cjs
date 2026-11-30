// npm run test:e2e — build, serve, and run every phone-emulation suite in order.
//   playthrough (iPhone 13 and Pixel 7: the whole game via touch input, console must be clean)
//   menus (save/continue, settings persistence, handedness, captions, hints, pause)
//   scenes (screenshot every puzzle's opening state; no page errors)
//   budgets (payload, first playable frame on 4G, draw calls / triangles)
// Pass --quick to run the playthrough on one device only.
const { spawn, execSync } = require('child_process');
const path = require('path');
const root = path.resolve(__dirname, '../..');
const PORT = 4179;
const url = `http://localhost:${PORT}/`;
const quick = process.argv.includes('--quick');

function run(name, args) {
  return new Promise((res) => {
    const t0 = Date.now();
    console.log(`\n▶ ${name}`);
    const p = spawn(process.execPath, args, { cwd: root, stdio: 'inherit' });
    p.on('exit', (code) => { console.log(`${code === 0 ? '✓' : '✗'} ${name} (${((Date.now() - t0) / 1000).toFixed(0)} s)`); res(code === 0); });
  });
}

(async () => {
  execSync('npx vite build', { cwd: root, stdio: 'inherit' });
  const server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2500));
  const results = [];
  try {
    results.push(['playthrough iPhone 13', await run('playthrough (iPhone 13)', ['tests/e2e/playthrough.cjs', url, '--fast', '--shots', 'test-results/playthrough-iphone'])]);
    if (!quick) results.push(['playthrough Pixel 7', await run('playthrough (Pixel 7)', ['tests/e2e/playthrough.cjs', url, '--fast', '--device', 'Pixel 7', '--shots', 'test-results/playthrough-pixel'])]);
    results.push(['menus', await run('menus, save, settings, hints', ['tests/e2e/menus.cjs', url])]);
    results.push(['scenes', await run('scene screenshots', ['tests/e2e/scenes.cjs', url, 'test-results/scenes'])]);
    results.push(['budgets', await run('budgets', ['tests/e2e/budgets.cjs', url, 'dist'])]);
  } finally {
    server.kill();
  }
  console.log('\nSummary');
  for (const [n, ok] of results) console.log(`  ${ok ? '✓' : '✗'} ${n}`);
  process.exit(results.every(([, ok]) => ok) ? 0 : 1);
})();
