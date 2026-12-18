// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;
import {Script,console2} from "forge-std/Script.sol";
import {OpeningAuction,ConfidentialWBNB,IOpenFourCore,OF,Policy,SealedOpenTradeModule} from "../src/OpeningAuction.sol";
import {SealedOpenPresetValidator} from "../src/SealedOpenPresetValidator.sol";

interface IRegistryAdmin {
    function upsertModule(bytes32,address,uint8,OF.ModuleMetadata calldata,bool) external;
    function upsertPreset(OF.Preset calldata) external;
}

library Install {
    struct Deployed {
        OpeningAuction auction;
        ConfidentialWBNB currency;
        SealedOpenTradeModule tradeModule;
        SealedOpenPresetValidator validator;
    }

    function deploy(IOpenFourCore core,address author) internal returns(Deployed memory out){
        out.currency=new ConfidentialWBNB();
        out.auction=new OpeningAuction(core,out.currency);
        IRegistryAdmin registry=IRegistryAdmin(address(core.registry()));
        bytes32 key=keccak256("module.trade.sealed_open");
        out.tradeModule=new SealedOpenTradeModule();
        registry.upsertModule(key,address(out.tradeModule),3,
            OF.ModuleMetadata(key,"1.0.0","SealedOpenTradeModule","Encrypted opening call",author,0),true);
        OF.Preset memory p=core.registry().getPreset(1778027615722);
        require(p.id==1778027615722 && p.customDataId==bytes32(0));
        out.validator=new SealedOpenPresetValidator(address(out.auction));
        p.id=Policy.PID;
        p.name="SealedOpen";
        p.description="Encrypted opening call on bondingV1";
        p.version="1.0.0";
        p.validator=address(out.validator);
        p.tradeModuleId=key;
        p.author=author;
        p.active=true;
        p.createEnabled=true;
        registry.upsertPreset(p);
    }
}

contract Deploy is Script {
    function run() external {
        require(block.chainid==97);
        string memory metaPath=vm.envOr("DEPLOY_META",string(".local/testnet.json"));
        string memory data=vm.readFile(metaPath);
        address owner=vm.parseJsonAddress(data,".owner");
        IOpenFourCore core=IOpenFourCore(vm.parseJsonAddress(data,".core"));
        require(address(core.registry())==vm.parseJsonAddress(data,".registry"));
        vm.startBroadcast(owner);
        Install.Deployed memory d=Install.deploy(core,owner);
        vm.stopBroadcast();
        console2.log("auction",address(d.auction));
        console2.log("launcher",address(d.auction.launcher()));
        console2.log("implementation",address(d.auction.implementation()));
        console2.log("currency",address(d.currency));
        console2.log("tradeModule",address(d.tradeModule));
        console2.log("validator",address(d.validator));
    }
}
