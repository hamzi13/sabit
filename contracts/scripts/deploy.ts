import { mkdir, readFile, writeFile } from "node:fs/promises";
import { parseEnv } from "node:util";
import { artifacts, network } from "hardhat";

const { ethers, networkName } = await network.create();
if (networkName !== "fuji") {
  throw new Error("Run npm run deploy:fuji during the hackathon.");
}

const invalidKey = new Error("Copy .env.example to .env and add a valid DEV wallet private key as PRIVATE_KEY.");
const envFile = new URL("../.env", import.meta.url);
const envText = await readFile(envFile, "utf8").catch((error: NodeJS.ErrnoException) => {
  if (error.code === "ENOENT") throw invalidKey;
  throw error;
});
const env = parseEnv(envText);
const privateKey = env.PRIVATE_KEY?.trim().replace(/^0x/i, "") ?? "";
if (!/^[0-9a-fA-F]{64}$/.test(privateKey)) throw invalidKey;

const windowText = env.REVEAL_WINDOW?.trim() || "86400";
const invalidWindow = new Error("REVEAL_WINDOW in .env must be a whole number of seconds that fits in uint64.");
if (!/^\d+$/.test(windowText)) throw invalidWindow;
const revealWindow = BigInt(windowText);
if (revealWindow > 2n ** 64n - 1n) throw invalidWindow;

let deployer;
try {
  deployer = new ethers.Wallet(`0x${privateKey}`, ethers.provider);
} catch {
  // Errors from wallet construction can include the supplied key.
  throw invalidKey;
}

const { abi } = await artifacts.readArtifact("Sabit");
const sabit = await ethers.deployContract("Sabit", [revealWindow], deployer);
await sabit.waitForDeployment();
const address = await sabit.getAddress();
const receipt = await sabit.deploymentTransaction()?.wait();
if (!receipt) throw new Error("Sabit deployment receipt is unavailable.");
const block = receipt.blockNumber;
console.log(`Sabit deployed to ${address}`);
console.log(`Deploy block: ${block}`);
console.log(`Explorer: https://testnet.snowtrace.io/address/${address}`);
console.log(`\nVITE_CHAIN=fuji\nVITE_DATA_MODE=chain\nVITE_SABIT_ADDRESS=${address}\nVITE_DEPLOY_BLOCK=${block}\n`);

const deploymentFile = new URL("../deployments/fuji.json", import.meta.url);
await mkdir(new URL(".", deploymentFile), { recursive: true });
await writeFile(deploymentFile, `${JSON.stringify({ address, abi }, null, 2)}\n`);

const frontendAbiFile = new URL("../../frontend/src/lib/abi/Sabit.json", import.meta.url);
await mkdir(new URL(".", frontendAbiFile), { recursive: true });
await writeFile(frontendAbiFile, `${JSON.stringify(abi, null, 2)}\n`);
