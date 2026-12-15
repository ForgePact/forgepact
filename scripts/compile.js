const fs = require('fs');
let solc;
try { solc = require('solc'); }
catch { console.error('solc not found. Run: npm install   (installs solc 0.8.26 from package.json)'); process.exit(1); }
const target = process.argv[2] || 'ForgePact';
const source = fs.readFileSync(`contracts/${target}.sol`, 'utf8');
const input = {
  language: 'Solidity',
  sources: { [`${target}.sol`]: { content: source } },
  settings: {
    optimizer: { enabled: true, runs: 200 },
    evmVersion: 'shanghai', viaIR: true,
    outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object', 'evm.deployedBytecode.object'] } },
  },
};
const out = JSON.parse(solc.compile(JSON.stringify(input)));
if (out.errors) {
  for (const e of out.errors) console.error(e.severity, e.formattedMessage);
  if (out.errors.some(e => e.severity === 'error')) process.exit(1);
}
const c = out.contracts[`${target}.sol`][target];
fs.writeFileSync(target === 'ForgePact' ? 'build.json' : `build-${target.toLowerCase()}.json`, JSON.stringify({
  abi: c.abi,
  bytecode: '0x' + c.evm.bytecode.object,
  deployedBytecode: '0x' + c.evm.deployedBytecode.object,
}, null, 2));
console.log('compiled. bytecode bytes:', c.evm.bytecode.object.length / 2, 'deployed bytes:', c.evm.deployedBytecode.object.length / 2);
