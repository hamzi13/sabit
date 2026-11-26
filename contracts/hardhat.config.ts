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
    local: {
      type: "edr-simulated",
      chainType: "l1",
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
