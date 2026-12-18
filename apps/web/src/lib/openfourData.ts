export interface CurvePoint {
  readonly lots: number;
  readonly costWei: bigint;
  readonly costUnits: number; // ceil(costWei / 1e12) in cWBNB base units (6 decimals)
}

export interface SupplyTier {
  readonly k: number;
  readonly priceUnits: number; // p_k in cWBNB/lot
  readonly supplyLots: number; // N_k in lots (capped at Policy.CAP = 79)
}

export interface HcuRow {
  readonly operation: string;
  readonly txHcu: number;
  readonly maxDepth: number;
  readonly depthNote?: string;
  readonly status: 'Pass';
}

export interface MutantRow {
  readonly id: string;
  readonly file: string;
  readonly defect: string;
  readonly killedBy: string;
}

export interface OpenFourSlot {
  readonly slotIndex: string;
  readonly slotName: string;
  readonly implementation: string;
  readonly descriptorTag: string;
  readonly origin: 'Reused Official bondingV1' | 'New Custom Slot' | 'Empty Slot' | 'External FHE Engine';
  readonly summary: string;
  readonly verification: string;
}

export interface LiveContractRow {
  readonly name: string;
  readonly role: string;
  readonly address: string;
  readonly txHash: string;
  readonly block: number;
  readonly sourcify: 'exact_match' | 'match' | 'upstream-proxy';
}

export const POLICY = {
  chainId: 97,
  presetId: 9100002,
  referencePresetId: '1778027615722',
  wbnb: '0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd',
  maxSupplyTokens: 10_000_000_000,
  saleTokens: 8_000_000_000,
  raiseWbnb: 0.1,
  lotTokens: 100_000_000,
  unitWei: 1_000_000_000_000n, // 1e12 wei per 1 cWBNB base unit
  capLots: 79, // SALE / LOT - 1 (leaves 1 full lot unsold to prevent premature PCS V2 migration)
  maxOrders: 1024,
  minFundedOrders: 3,
  timeoutSeconds: 600,
  orderFeeBnb: '0.0001',
  launchBondBnb: '0.005',
  hcuTxCap: 20_000_000,
  hcuSafeDepthCap: 4_000_000,
  tradeModuleTag: 'module.trade.sealed_open',
  tradeModuleHash: '0x1b8db13878ac53f155468886640dbab36b6dbef24b9d4f9cdf02aeec6d672334',
  initialCurvePriceWeiPerToken: 3_188_775n,
  githubUrl: 'https://github.com/boowenchen/openbell',
  liveUrl: 'https://openbell.sidecoo.com',
  demoVideoUrl: 'https://youtu.be/90RRI1HwBp8',
} as const;

/**
 * Exact chain-97 OpenFour fork-measured curve cost table C(t) for t = 1..79 lots
 * (1 lot = 100,000,000e18 tokens; includes 1.00% FeeRouter: 50 bps protocol + 50 bps dev pool).
 * Source: docs/OPENFOUR-FACTS.md §4 (measured in test/Probe.fork.sol at block 149172326).
 */
export const FORK_CURVE_COSTS_WEI: readonly bigint[] = [
  0n, // index 0 = 0 lots
  325_093_343_633_318n,
  656_355_601_767_610n,
  993_964_046_713_028n,
  1_338_102_808_691_042n,
  1_688_963_210_702_339n,
  2_046_744_123_209_942n,
  2_411_652_340_019_100n,
  2_783_902_976_846_745n,
  3_163_719_894_194_624n,
  3_551_336_146_272_853n,
  3_946_994_457_865_565n,
  4_350_947_731_188_970n,
  4_763_459_584_965_896n,
  5_184_804_928_131_415n,
  5_615_270_570_793_179n,
  6_055_155_875_299_759n,
  6_504_773_450_522_805n,
  6_964_449_892_736_744n,
  7_434_526_576_785_990n,
  7_915_360_501_567_397n,
  8_407_325_194_228_634n,
  8_910_811_677_895_411n,
  9_426_229_508_196_720n,
  9_954_007_884_362_679n,
  10_494_596_841_230_256n,
  11_048_468_529_114_774n,
  11_616_118_589_197_477n,
  12_198_067_632_850_240n,
  12_794_862_834_177_877n,
  13_407_079_646_017_698n,
  14_035_323_650_708_265n,
  14_680_232_558_139_534n,
  15_342_478_364_941_999n,
  16_022_769_690_182_903n,
  16_721_854_304_635_760n,
  17_440_521_872_601_687n,
  18_179_606_927_417_784n,
  18_939_992_104_224_237n,
  19_722_611_656_318_845n,
  20_528_455_284_552_844n,
  21_358_572_312_770_785n,
  22_214_076_246_334_309n,
  23_096_149_755_371_197n,
  24_006_050_129_645_634n,
  24_945_115_257_958_285n,
  25_914_770_191_878_624n,
  26_916_534_361_533_226n,
  27_952_029_520_295_201n,
  29_022_988_505_747_125n,
  30_131_264_916_467_778n,
  31_278_843_818_314_305n,
  32_467_853_610_286_843n,
  33_700_579_199_194_156n,
  34_979_476_654_694_714n,
  36_307_189_542_483_659n,
  37_686_567_164_179_103n,
  39_120_684_968_741_504n,
  40_612_867_443_150_303n,
  42_166_713_840_928_387n,
  43_786_127_167_630_055n,
  45_475_346_914_673_750n,
  47_238_986_119_493_058n,
  49_082_073_434_125_268n,
  51_010_101_010_101_008n,
  53_029_079_159_935_378n,
  55_145_598_941_098_609n,
  57_366_904_035_266_189n,
  59_700_973_574_408_900n,
  62_156_617_909_382_802n,
  64_743_589_743_589_741n,
  67_472_713_586_751_974n,
  70_356_037_151_702_785n,
  73_407_009_159_697_330n,
  76_640_689_089_417_553n,
  80_073_995_771_670_188n,
  83_726_003_490_401_394n,
  87_618_296_529_968_451n,
  91_775_396_085_740_911n,
  96_225_277_375_783_885n,
];

export const CURVE_POINTS: readonly CurvePoint[] = FORK_CURVE_COSTS_WEI.map((costWei, lots) => ({
  lots,
  costWei,
  costUnits: lots === 0 ? 0 : Number((costWei + POLICY.unitWei - 1n) / POLICY.unitWei),
}));

/**
 * On-chain verified 32-level price grid (p_0 = 318, p_k = ceil(1.1 * p_{k-1}))
 * and exact maximum feasible supply table N_0..N_31 capped at Policy.CAP = 79.
 * Source: docs/OPENFOUR-FACTS.md §5 (verified in test/Fork.fork.sol).
 */
export const SUPPLY_TABLE: readonly SupplyTier[] = (() => {
  const prices: number[] = [318];
  for (let i = 1; i < 32; i++) {
    prices.push(Math.floor((prices[i - 1]! * 11 + 9) / 10));
  }
  return prices.map((priceUnits, k) => {
    let supplyLots = 0;
    for (let t = 1; t <= POLICY.capLots; t++) {
      if (CURVE_POINTS[t]!.costUnits <= t * priceUnits) {
        supplyLots = t;
      } else {
        break;
      }
    }
    return { k, priceUnits, supplyLots };
  });
})();

export const FORK_SPOTLIGHT_T = [1, 5, 20, 40, 79] as const;

export const HCU_PROFILE: readonly HcuRow[] = [
  { operation: 'submitBuy', txHcu: 12_712_152, maxDepth: 1_665_000, status: 'Pass' },
  { operation: 'clearStep · phase 0 (flags)', txHcu: 7_593_056, maxDepth: 592_032, status: 'Pass' },
  { operation: 'clearStep · phase 1 (edges)', txHcu: 14_339_096, maxDepth: 890_002, status: 'Pass' },
  { operation: 'clearStep · phase 2 (choose)', txHcu: 678_064, maxDepth: 404_000, status: 'Pass' },
  { operation: 'clearStep · phase 3 (slice 1)', txHcu: 14_065_032, maxDepth: 758_000, status: 'Pass' },
  { operation: 'clearStep · phase 3 (slice 2)', txHcu: 14_713_032, maxDepth: 920_000, status: 'Pass' },
  { operation: 'clearStep · phase 4 (publish)', txHcu: 220_064, maxDepth: 110_000, status: 'Pass' },
  { operation: 'requestUnwrap', txHcu: 586_064, maxDepth: 369_032, status: 'Pass' },
  { operation: 'finalizeUnwrap (success)', txHcu: 0, maxDepth: 0, status: 'Pass' },
  { operation: 'finalizeUnwrap (abort + rewrap)', txHcu: 586_064, maxDepth: 531_032, status: 'Pass' },
  { operation: 'execute (buy + wrap + rewrap)', txHcu: 803_192, maxDepth: 531_032, status: 'Pass' },
  { operation: 'abort (UNWRAPPED rewrap)', txHcu: 586_064, maxDepth: 531_032, status: 'Pass' },
  { operation: 'prepareClaim (step 1 of 2)', txHcu: 4_869_160, maxDepth: 2_407_096, depthNote: '2,407,064–2,407,096', status: 'Pass' },
  { operation: 'claim (step 2 of 2)', txHcu: 6_266_192, maxDepth: 2_884_064, status: 'Pass' },
  { operation: 'claimRefund', txHcu: 748_064, maxDepth: 369_000, status: 'Pass' },
];

export const MUTANTS: readonly MutantRow[] = [
  {
    id: 'M1_fail_open_gate_on_error',
    file: 'src/SealedOpenTradeModule.sol',
    defect: 'Trade gate fails open when auction.phase() staticcall reverts or returns malformed data',
    killedBy: 'GateTest::testUnavailablePhaseAndBookFailClosed & testMalformedViewResultsFailClosed',
  },
  {
    id: 'M2_fail_open_gate_during_window',
    file: 'src/SealedOpenTradeModule.sol',
    defect: 'Trade gate allows direct buys/sells while auction is still in OPEN window',
    killedBy: 'GateTest::testEveryPhaseBothDirectionsNoWritesOrFees',
  },
  {
    id: 'M3_payment_rounding_floor',
    file: 'src/OpeningBook.sol',
    defect: 'Charged curve quote rounds down (floor) instead of up (ceil), undercharging by up to 1 cWBNB unit',
    killedBy: 'OpeningTest::test_fullOpening',
  },
  {
    id: 'M4_cost_recheck_removed',
    file: 'src/OpeningBook.sol',
    defect: 'Removes execution-time cost re-check so execute proceeds even if gross cost exceeds escrow ceiling',
    killedBy: 'OpeningTest::test_costRecheck & test_quoteUnavailableBeforeBurn',
  },
  {
    id: 'M5_wrong_tier_upper_bound_removed',
    file: 'src/OpeningBook.sol',
    defect: 'Removes N_k + 1 optimality upper-bound check in _verifyLevel, admitting understated supply tiers',
    killedBy: 'OpeningTest::test_registrationBoundaries',
  },
];

export const OPENFOUR_SLOTS: readonly OpenFourSlot[] = [
  {
    slotIndex: 'ERC-20',
    slotName: 'Token Implementation',
    implementation: 'OpenFourToken',
    descriptorTag: 'token.standard',
    origin: 'Reused Official bondingV1',
    summary: 'Standard 18-decimal ERC-20 token created by OpenFour Core (10B MAX_SUPPLY, 8B SALE inventory).',
    verification: 'Verified on chain-97 fork in test/Probe.fork.sol',
  },
  {
    slotIndex: 'Slot 0',
    slotName: 'Token Module',
    implementation: 'StandardTokenModule',
    descriptorTag: 'module.token.standard',
    origin: 'Reused Official bondingV1',
    summary: 'Official OpenFour token lifecycle module inherited unmodified from reference preset 1778027615722.',
    verification: 'Zero custom params (0x) enforced by SealedOpenPresetValidator',
  },
  {
    slotIndex: 'Slot 1',
    slotName: 'Vault Module',
    implementation: 'StandardVault',
    descriptorTag: 'module.vault.standard',
    origin: 'Reused Official bondingV1',
    summary: 'Holds the 8B token sale inventory and WBNB quote reserve. OpeningBook checks remainingForSale > T * LOT.',
    verification: 'Exact vault inventory delta asserted in OpeningBook._execute()',
  },
  {
    slotIndex: 'Slot 2',
    slotName: 'Curve Module',
    implementation: 'BondingCurveModule',
    descriptorTag: 'module.curve.bonding',
    origin: 'Reused Official bondingV1',
    summary: 'Official bonding curve (initial price 3,188,775 wei/token; 1% FeeRouter = 50 bps protocol + 50 bps dev). C(t)/t proved non-decreasing across all t=1..79.',
    verification: 'Exhaustive t=1..79 exact-output & monotonicity check in test/Probe.fork.sol',
  },
  {
    slotIndex: 'Slot 3',
    slotName: 'Trade Module',
    implementation: 'SealedOpenTradeModule',
    descriptorTag: 'module.trade.sealed_open',
    origin: 'New Custom Slot',
    summary: 'Strictly view-only, fail-closed gate reading OpeningAuction.phase(token) via raw-word staticcall. Blocks all direct buys/sells until EXECUTED or REFUNDING; permits only OpeningBook.buy during EXECUTING.',
    verification: '11/11 checklist tests in test/Gate.t.sol + 20 fork tests in test/Fork.fork.sol + mutants M1 & M2 killed',
  },
  {
    slotIndex: 'Slot 4',
    slotName: 'Migrate Module',
    implementation: 'BondingPcsV2MigrateModule',
    descriptorTag: 'module.migrate.pcs_v2',
    origin: 'Reused Official bondingV1',
    summary: 'Official PancakeSwap V2 migration target. Policy.CAP = 79 lots leaves >= 1 full lot (100M tokens) unsold so opening settlement cannot trigger premature SoldOut migration.',
    verification: 'Verified in test/Flow.sol::test_safetyCap & test/Fork.fork.sol',
  },
  {
    slotIndex: 'Slot 5',
    slotName: 'Custom Data',
    implementation: 'Empty (bytes32(0))',
    descriptorTag: '0x0000000000000000',
    origin: 'Empty Slot',
    summary: 'No custom data payload permitted; SealedOpenPresetValidator reverts UnsupportedPreset() if non-empty.',
    verification: 'Verified in GateTest::testValidatorRejectsOtherSlotData',
  },
  {
    slotIndex: 'Validator',
    slotName: 'Preset Validator (#9100002)',
    implementation: 'SealedOpenPresetValidator',
    descriptorTag: 'preset.9100002',
    origin: 'New Custom Slot',
    summary: 'Pins presetId=9100002, WBNB quote, 10B/8B/0.1 WBNB bounds, empty sibling slot params, 96-byte trade params, and immutable expectedAuction.',
    verification: 'Verified across all parameter boundaries in test/Gate.t.sol',
  },
  {
    slotIndex: 'Auxiliary',
    slotName: 'Atomic Launcher + FHE Registry',
    implementation: 'OpeningLauncher + OpeningAuction + OpeningBook',
    descriptorTag: 'callbook.mode_curve',
    origin: 'External FHE Engine',
    summary: 'OpeningLauncher runs core.createToken + auction.register atomically (8.89M gas), deploying an isolated EIP-1167 OpeningBook clone and dedicated LotWrapper (rate = 1e26) with zero admin keys.',
    verification: '28/28 OpeningTest + 20/20 ForkTest + 3/3 DifferentialTest (200 fuzz runs)',
  },
];

export const LIVE_TESTNET_DEPLOY = {
  chainId: 97,
  network: 'BSC Testnet',
  explorerBase: 'https://testnet.bscscan.com',
  deployer: '0xC6135E0A4ccf4b2eD558ea201f59a61885B84B49',
  gasPriceGwei: '0.1',
  actualScriptGas: 17_983_000,
  estimatedScriptGas: 23_748_668,
  tradeBeacon: '0xA946A0055a8E387c14E8707c3E3905c28774A9fE',
  upsertModuleTx: '0x8edec0cfc451b8aa559a6bdeecb60d50e55f49314448ab2f23ba35e534b11856',
  upsertPresetTx: '0x16de3ea62907c3a323825b9d51761e5afa11a469829f78873eafc7afa1e11ee0',
  contracts: [
    {
      name: 'OpenFourRegistry (Developer Fork)',
      role: 'Developer-owned Registry hosting preset 9100002',
      address: '0x0AF7EF917FbD4af0359606Ee524befd1Ea947ed4',
      txHash: '0x4b291ca6407191aa92d2350470c9bc9aed4d4ce7a35f90133156cbc090fd387a',
      block: 149_224_332,
      sourcify: 'upstream-proxy',
    },
    {
      name: 'OpenFourCore (Developer Fork)',
      role: 'Developer-owned OpenFour Core proxy',
      address: '0xAA5591d2481aDf733C869231F524E8ad38cAC1FB',
      txHash: '0x79f5041d546e955c0471058aba43642ca8c3aa0c66ed69ae6719fb7bc0ddc916',
      block: 149_224_364,
      sourcify: 'upstream-proxy',
    },
    {
      name: 'ConfidentialWBNB (cWBNB)',
      role: 'ERC-7984 confidential WBNB wrapper (rate 1e12)',
      address: '0xfcB961e295F47D072f8CC7BD17236Eb7d3a3459E',
      txHash: '0x0f443d7ed3a0bc67fc199ba80f211e10e56f54dfe824d5254d2a3de5f64adfe1',
      block: 149_224_648,
      sourcify: 'exact_match',
    },
    {
      name: 'OpeningAuction',
      role: 'Public admin-free registry & EIP-1167 book factory',
      address: '0x9CcEB94Eff5859B29878A7074E94c8026778f376',
      txHash: '0x19ea4f5f7dcca7daf8e656b8ce83b80c5787b71e8759455c45ce1db0a5d985be',
      block: 149_224_657,
      sourcify: 'match',
    },
    {
      name: 'OpeningLauncher',
      role: 'Atomic Core.createToken + OpeningAuction.register',
      address: '0x1db3669C774b7Da8908fda6fD49BFA1c284C37C8',
      txHash: '0x19ea4f5f7dcca7daf8e656b8ce83b80c5787b71e8759455c45ce1db0a5d985be',
      block: 149_224_657,
      sourcify: 'match',
    },
    {
      name: 'OpeningBook (Impl)',
      role: 'Locked CurveBook clone template (32-tier N_k)',
      address: '0x393F604E4901CA7Afba849d225Ac0b2E409e1c90',
      txHash: '0x19ea4f5f7dcca7daf8e656b8ce83b80c5787b71e8759455c45ce1db0a5d985be',
      block: 149_224_657,
      sourcify: 'match',
    },
    {
      name: 'SealedOpenTradeModule',
      role: 'Slot 3 fail-closed view-only Trade module',
      address: '0xe2A1dC6AC46c9644e0941111650199D4F523BaB9',
      txHash: '0x5c5aa5b3964006826e88ebdf42a9165395ebc09df88cc257caa59667a67aa937',
      block: 149_224_663,
      sourcify: 'match',
    },
    {
      name: 'SealedOpenPresetValidator',
      role: 'Preset 9100002 validator (pins expectedAuction)',
      address: '0x3639238BE14f8293B2e53eb3F9B9eFF47b681e2f',
      txHash: '0x6f2c0cd953dd0ab9608a27ba7ce304ab0ee66dc5594ec9d0781fb98b10726a55',
      block: 149_224_678,
      sourcify: 'exact_match',
    },
    {
      name: 'Orders (callbook lib)',
      role: 'Shared callbook encrypted order accounting library',
      address: '0x169ABdF71d897cd634809A04f6d8F797E59DD0fF',
      txHash: '0xcf3f80fd4a6afb2dffc94b9685d184ff702bbd6000718d6f1bd12ac962ae18c5',
      block: 149_224_635,
      sourcify: 'match',
    },
    {
      name: 'Clearing (callbook lib)',
      role: 'Shared callbook 32-tier FHE clearing library',
      address: '0x708AD61C2d1f64d1F1ECFb99d5610eEEF409Eac1',
      txHash: '0xe4553e21906f297925cfc30907bdae58f46b4168e4108b17d9fcb540bc33956b',
      block: 149_224_641,
      sourcify: 'exact_match',
    },
  ] as readonly LiveContractRow[],
} as const;

export const BSC_TELEMETRY = {
  windowLabel: '72h BSC Mainnet · Blocks 139,445,529 → 140,021,132',
  tokensObserved: 9_367,
  creatorSelfBuyPct: '65.6%',
  externalSnipeB0Pct: '2.4%',
  externalSnipeB3Pct: '3.6%',
  externalSnipeB20Pct: '5.0%',
  block0ExternalPnlBnb: '+25.5 BNB',
  lateBuyerInflowBnb: '483 BNB',
  first3BlocksP99Wallets: 30,
  batchCapacity: 1_024,
  sameTxBundlingPct: '0.0%',
  sameFunderB0Pct: '0.6%',
  creatorFundedSnipeTokensPct: '5.3%',
} as const;

export function formatCwBnbAsBnb(units: number): string {
  const bnb = units / 1_000_000;
  return `${bnb.toFixed(6)} BNB`;
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}
