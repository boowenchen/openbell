// Stage only the upstream deploy tool and bondingV1 data. Never load the upstream .env.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const developer=path.resolve('../../verify/openfour/upstream/developer');
const {ethers}=require(developer+'/node_modules/ethers');
const src=developer+'/fork-deploy', dir=path.resolve('.local/deploy');
async function main(){
  const live=process.argv[2]==='--testnet';
  if(live && process.env.CONFIRM_CHAIN_97!=='DEPLOY') throw Error('testnet guard');
  const rpc=live?process.env.RPC97:(process.env.FORK_RPC||'http://127.0.0.1:8551');
  if(!rpc) throw Error('missing RPC97');
  const provider=new ethers.JsonRpcProvider(rpc);
  if((await provider.getNetwork()).chainId!==97n) throw Error('wrong chain');
  const wallet=live?new ethers.Wallet(process.env.DEPLOYER_PRIVATE_KEY):ethers.Wallet.createRandom();
  if(!live){
    if(!(await provider.send('web3_clientVersion',[])).includes('anvil')) throw Error('expected Anvil');
    await provider.send('anvil_setBalance',[wallet.address,ethers.toBeHex(100n*10n**18n)]);
  }
  fs.mkdirSync(dir+'/source',{recursive:true});
  for(const f of ['lib','fork-from-chain.js']) fs.cpSync(src+'/'+f,dir+'/'+f,{recursive:true});
  // The upstream tool iterates the full tax/Stock4 list independently of presets.
  const tool=dir+'/fork-from-chain.js';
  const source=fs.readFileSync(tool,'utf8');
  if(!source.includes('for (const [name, expectedKind] of MODULES)')) throw Error('unexpected upstream tool');
  fs.writeFileSync(tool,source.replace('of MODULES)', 'of MODULES.slice(0,5))')
    .replace('50_000_000n',live?'100_000_000n':'100_000_000n, gasLimit: 12000000n')
    .replace('new ethers.JsonRpcProvider(rpc)',live?'new ethers.JsonRpcProvider(rpc)':'new ethers.JsonRpcProvider(rpc, 97, { staticNetwork: true, cacheTimeout: -1 })')
    .replace('const network = await provider.getNetwork();',live?'const network = await provider.getNetwork();':
      `provider.pollingInterval=100;
       provider.on('debug',d=>{if(d.action==='sendRpcPayload')fs.writeFileSync('progress',JSON.stringify([].concat(d.payload).map(x=>x.method)))});
       const network = await provider.getNetwork();`));
  const spec=JSON.parse(fs.readFileSync(src+'/source/bsctestnet.json'));
  spec.presets={bondingV1:spec.presets.bondingV1};
  delete spec.stock4Sih;
  fs.writeFileSync(dir+'/source/bsctestnet.json',JSON.stringify(spec));
  const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,NODE_PATH:developer+'/node_modules',
    RPC_URL:rpc,DEPLOYER_PRIVATE_KEY:wallet.privateKey,DRY_RUN:'0'};
  const run=spawnSync(process.execPath,['fork-from-chain.js'],{cwd:dir,env,encoding:'utf8',maxBuffer:5000000});
  if(run.status!==0){
    if(!live) console.error(run.stderr?.replace(/https?:\S+|0x[a-fA-F0-9]{64,}/g,"...").slice(0,1800)); console.error('fork-deploy failed',run.status,run.stdout?.split('\n').slice(-4).map(x=>x.replace(/https?:\S+/g,'[rpc]')),
      run.stderr?.match(/(execution reverted|insufficient funds|nonce|timeout|could not coalesce|network|MODULE_NOT_FOUND|invalid|fee too low|missing revert data|underpriced|CALL_EXCEPTION|SERVER_ERROR|ECONNREFUSED)/gi));
    process.exitCode=1;return;
  }
  const d=JSON.parse(fs.readFileSync(dir+'/out/fork-deployment.json'));
  const meta={core:d.addresses.core,registry:d.addresses.registry,owner:wallet.address,block:await provider.send('eth_blockNumber',[])};
  if(!live) fs.writeFileSync('.local/signer',wallet.privateKey,{mode:0o600});
  fs.writeFileSync(live?'.local/testnet.json':'.local/fork.json',JSON.stringify(meta));
  console.log(meta);
}
main().catch(()=>{console.error('Core setup failed. Check chain, local node and deployment inputs.');process.exitCode=1});

