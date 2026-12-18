// Runs targeted mutations against src/ contracts and verifies the Foundry test suite catches every mutant.
// Always restores all mutated files to their exact original bytes via finally.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const FORGE = process.env.FORGE_BIN || 'forge';
const ROOT = path.resolve(__dirname, '..');

const MUTANTS = [
  {
    id: 'M1_fail_open_gate_on_error',
    description: 'Trade gate fails open when auction phase staticcall reverts or returns malformed data',
    file: 'src/SealedOpenTradeModule.sol',
    target: 'if (!ok || data.length != 32) return false;',
    replacement: 'if (!ok || data.length != 32) return true;',
    testArgs: ['test', '--match-contract', 'GateTest'],
  },
  {
    id: 'M2_fail_open_gate_during_window',
    description: 'Trade gate allows direct buys/sells while auction is still in OPEN window',
    file: 'src/SealedOpenTradeModule.sol',
    target: 'if (state == uint8(Phase.EXECUTED) || state == uint8(Phase.REFUNDING)) return true;',
    replacement: 'if (state == uint8(Phase.OPEN) || state == uint8(Phase.EXECUTED) || state == uint8(Phase.REFUNDING)) return true;',
    testArgs: ['test', '--match-contract', 'GateTest'],
  },
  {
    id: 'M3_payment_rounding_floor',
    description: 'Charged curve quote rounds down (floor) instead of up (ceil), undercharging by up to 1 quote unit',
    file: 'src/OpeningBook.sol',
    target: 'uint64 charged=uint64((gross+Policy.UNIT-1)/Policy.UNIT);\n        batches[1].cost=charged;\n        spentWei=gross;\n        _rewrap(ceiling-charged);\n        uint256 dust=charged*Policy.UNIT-gross;',
    replacement: 'uint64 charged=uint64(gross/Policy.UNIT);\n        batches[1].cost=charged;\n        spentWei=gross;\n        _rewrap(ceiling-charged);\n        uint256 dust=charged*Policy.UNIT>gross?charged*Policy.UNIT-gross:0;',
    testArgs: ['test', '--match-contract', 'OpeningTest', '--match-test', 'test_fullOpening'],
  },
  {
    id: 'M4_cost_recheck_removed',
    description: 'Removes execution-time cost re-check so execute proceeds even if gross cost exceeds ceiling',
    file: 'src/OpeningBook.sol',
    target: 'if(gross==0 || gross>ceiling*Policy.UNIT) return 0;\n            return ceiling;',
    replacement: 'gross; return ceiling;',
    testArgs: ['test', '--match-contract', 'OpeningTest', '--match-test', 'test_costRecheck|test_quoteUnavailableBeforeBurn'],
  },
  {
    id: 'M5_wrong_tier_upper_bound_removed',
    description: 'Removes N_k+1 optimality check in _verifyLevel, accepting understated supply table tiers',
    file: 'src/OpeningBook.sol',
    target: 'if(n>Policy.CAP || _quote(n)>uint256(n)*price ||\n           (n<Policy.CAP && _quote(n+1)<=uint256(n+1)*price)) revert InvalidConfig();',
    replacement: 'if(n>Policy.CAP || _quote(n)>uint256(n)*price) revert InvalidConfig();',
    testArgs: ['test', '--match-contract', 'OpeningTest', '--match-test', 'test_registrationBoundaries'],
  },
];

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function main() {
  const results = [];
  let allKilled = true;

  for (const m of MUTANTS) {
    const filePath = path.join(ROOT, m.file);
    const originalBuf = fs.readFileSync(filePath);
    const originalHash = sha256(originalBuf);
    const original = originalBuf.toString('utf8');
    // Match across mixed LF/CRLF without altering untouched lines
    const escaped = m.target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\\r?\\n|\r?\n/g, '\\r?\\n');
    const re = new RegExp(escaped);
    if (!re.test(original)) {
      throw new Error(`Mutant ${m.id}: target snippet not found in ${m.file}`);
    }

    const mutated = original.replace(re, () => m.replacement);
    let killed = false;
    let failingTests = [];
    let exitCode = 0;

    try {
      fs.writeFileSync(filePath, mutated, 'utf8');
      const run = spawnSync(FORGE, m.testArgs, {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 10 * 1024 * 1024,
      });
      exitCode = run.status;
      const combined = (run.stdout || '') + '\n' + (run.stderr || '');
      killed = run.status !== 0;
      failingTests = [...new Set(combined
        .split(/\r?\n/)
        .filter((l) => l.includes('[FAIL'))
        .map((l) => l.trim()))];
    } finally {
      fs.writeFileSync(filePath, originalBuf);
      const restoredHash = sha256(fs.readFileSync(filePath));
      if (restoredHash !== originalHash) {
        throw new Error(`Restore integrity failure on ${m.file}`);
      }
    }

    if (!killed) allKilled = false;
    results.push({
      id: m.id,
      file: m.file,
      description: m.description,
      killed,
      exitCode,
      failingTests,
    });
    console.log(`[${killed ? 'KILLED' : 'SURVIVED'}] ${m.id} (${m.file}) -> ${failingTests.length} failing test(s)`);
    for (const f of failingTests) console.log(`    ${f}`);
  }

  fs.mkdirSync(path.join(ROOT, '.local'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, '.local', 'mutation-results.json'), JSON.stringify(results, null, 2));
  console.log(`\nSummary: ${results.filter((r) => r.killed).length}/${results.length} mutants killed.`);
  if (!allKilled) process.exitCode = 1;
}

main();
