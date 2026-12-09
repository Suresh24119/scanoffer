const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const minimumMessage = 'ScanOffer requires Node.js 22.13+, 24.3+, 26+, or 27+. Add a supported Node version to PATH.';

function isSupported(version) {
  return (version.major === 22 && version.minor >= 13)
    || (version.major === 24 && version.minor >= 3)
    || version.major === 26
    || version.major >= 27;
}

function parseVersion(value) {
  const match = String(value).trim().replace(/^v/, '').match(/^(\d+)\.(\d+)\.(\d+)/);
  return match
    ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), text: `${match[1]}.${match[2]}.${match[3]}` }
    : null;
}

function compareVersions(left, right) {
  return left.major - right.major || left.minor - right.minor || left.patch - right.patch;
}

function resolveSupportedNode() {
  const windows = process.platform === 'win32';
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === 'path') || 'PATH';
  const pathEntries = String(process.env[pathKey] || '')
    .split(path.delimiter)
    .map((entry) => entry.trim().replace(/^"|"$/g, ''))
    .filter(Boolean);
  const executableName = windows ? 'node.exe' : 'node';
  const candidates = [process.execPath, ...pathEntries.map((entry) => path.join(entry, executableName))];
  const seen = new Set();
  const supported = [];

  for (const executable of candidates) {
    const key = windows ? executable.toLowerCase() : executable;
    if (seen.has(key)) continue;
    seen.add(key);
    if (!fs.existsSync(executable)) continue;

    const result = spawnSync(executable, ['-p', 'process.versions.node'], {
      encoding: 'utf8',
      windowsHide: true,
    });
    if (result.error || result.status !== 0) continue;

    const version = parseVersion(result.stdout);
    if (version && isSupported(version)) supported.push({ executable, version });
  }

  supported.sort((left, right) => compareVersions(right.version, left.version));
  return supported[0] || null;
}

function resolveNpmCli(tool) {
  const windows = process.platform === 'win32';
  const pathKey = Object.keys(process.env).find((key) => key.toLowerCase() === 'path') || 'PATH';
  const pathEntries = String(process.env[pathKey] || '').split(path.delimiter).filter(Boolean);
  const commandNames = windows ? [`${tool}.cmd`, `${tool}.exe`] : [tool];

  for (const entry of pathEntries) {
    for (const name of commandNames) {
      const commandPath = path.join(entry, name);
      if (!fs.existsSync(commandPath)) continue;
      const commandDir = path.dirname(commandPath);
      const cliName = tool === 'npm' ? 'npm-cli.js' : 'npx-cli.js';
      const candidates = [
        path.join(commandDir, 'node_modules', 'npm', 'bin', cliName),
        path.join(commandDir, '..', 'lib', 'node_modules', 'npm', 'bin', cliName),
      ];
      const cliPath = candidates.find((candidate) => fs.existsSync(candidate));
      if (cliPath) return cliPath;
    }
  }
  return null;
}

const [tool, ...args] = process.argv.slice(2);
if (!tool || !['node', 'npm', 'npx'].includes(tool)) {
  console.error('Usage: node scripts/with-supported-node.cjs <node|npm|npx> <arguments...>');
  process.exit(2);
}

const selectedNode = resolveSupportedNode();
if (!selectedNode) {
  console.error(minimumMessage);
  process.exit(1);
}

const env = { ...process.env };
const pathKey = Object.keys(env).find((key) => key.toLowerCase() === 'path') || 'PATH';
for (const key of Object.keys(env)) {
  if (key.toLowerCase() === 'path' && key !== pathKey) delete env[key];
}
env[pathKey] = [path.dirname(selectedNode.executable), env[pathKey] || '']
  .filter(Boolean)
  .join(path.delimiter);

console.log(`[ScanOffer] Using Node v${selectedNode.version.text}`);

let executable = selectedNode.executable;
let commandArgs = args;
if (tool === 'npm' || tool === 'npx') {
  const cliPath = resolveNpmCli(tool);
  if (cliPath) {
    commandArgs = [cliPath, ...args];
  } else if (process.platform === 'win32') {
    console.error(`Could not find the ${tool} JavaScript CLI next to the installed npm command.`);
    process.exit(1);
  } else {
    executable = tool;
  }
}

const result = spawnSync(executable, commandArgs, {
  env,
  stdio: 'inherit',
  windowsHide: true,
  shell: tool !== 'node' && process.platform === 'win32' && !commandArgs[0]?.endsWith('.js'),
});

if (result.error) {
  console.error(result.error.message);
  process.exit(1);
}
process.exit(result.status ?? 1);
