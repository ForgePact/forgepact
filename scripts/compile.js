// Compile one contracts/<Name>.sol file with the exact deployment settings
// (solc 0.8.26, optimizer 200 runs, viaIR, Shanghai) and write
// build-<name>.json containing every contract in the file:
//   { contracts: { ContractName: { abi, bytecode, deployedBytecode } } }
// For backward compatibility ForgePact also writes build.json (single
// contract shape) and ForgeFaucet writes build-forgefaucet.json.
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
const contracts = {};
for (const [name, c] of Object.entries(out.contracts[`${target}.sol`])) {
  contracts[name] = {
    abi: c.abi,
    bytecode: '0x' + c.evm.bytecode.object,
    deployedBytecode: '0x' + c.evm.deployedBytecode.object,
  };
  console.log(name, 'bytecode bytes:', c.evm.bytecode.object.length / 2,
              'deployed bytes:', c.evm.deployedBytecode.object.length / 2);
}
fs.writeFileSync(`build-${target.toLowerCase()}.json`, JSON.stringify({ contracts }, null, 2));
if (contracts[target]) {
  const single = contracts[target];
  if (target === 'ForgePact') fs.writeFileSync('build.json', JSON.stringify(single, null, 2));
  if (target === 'ForgeFaucet') fs.writeFileSync('build-forgefaucet.json', JSON.stringify(single, null, 2));
}
