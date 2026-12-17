const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawnSync } = require('node:child_process');
const version = fs.readFileSync(path.join(__dirname, '../.nvmrc'), 'utf8').trim();
const bin = path.join(process.env.NVM_DIR || path.join(os.homedir(), '.nvm'), 'versions/node', 'v' + version, 'bin');
if (fs.existsSync(path.join(bin, 'node'))) {
  process.env.PATH = bin + path.delimiter + process.env.PATH;
}
const result = spawnSync('node', [require.resolve('expo/bin/cli'), 'start', ...process.argv.slice(2)], {stdio:'inherit'});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
