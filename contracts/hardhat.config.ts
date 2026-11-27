import { fileURLToPath } from "node:url";
import hardhatToolboxMochaEthers from "@nomicfoundation/hardhat-toolbox-mocha-ethers";
import { defineConfig } from "hardhat/config";

export default defineConfig({
  plugins: [hardhatToolboxMochaEthers],
  solidity: {
    version: "0.8.24",
    path: fileURLToPath(import.meta.resolve("solc/soljson.js")),
  },
  chainDescriptors: {
    43113: {
      name: "Avalanche Fuji",
      blockExplorers: {
        etherscan: {
          name: "Snowtrace (Routescan)",
          url: "https://testnet.snowtrace.io",
          apiUrl: "https://api.routescan.io/v2/network/testnet/evm/43113/etherscan/api",
        },
      },
    },
  },
  verify: {
    // Hardhat requires a nonempty token for its Etherscan-compatible provider.
    etherscan: { apiKey: "verifyContract" },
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
