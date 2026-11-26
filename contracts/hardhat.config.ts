import { fileURLToPath } from "node:url";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    version: "0.8.24",
    path: fileURLToPath(import.meta.resolve("solc/soljson.js")),
  },
  networks: {
    node: {
      type: "edr-simulated",
      chainType: "l1",
      mining: { interval: 1000 }, // Keep block time moving between seal and reveal.
    },
    local: {
      type: "edr-simulated",
      chainType: "l1",
    },
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
      chainId: 31337,
      accounts: "remote",
    },
    fuji: {
      type: "http",
      chainType: "l1",
      url: "https://api.avax-test.network/ext/bc/C/rpc",
      chainId: 43113,
      accounts: [], // scripts/deploy.ts reads the signing key from .env.
    },
  },
});
