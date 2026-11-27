import { mkdir, writeFile } from "node:fs/promises";
import { artifacts, network } from "hardhat";

const { ethers, networkName } = await network.create();
if (networkName !== "localhost" || (await ethers.provider.getNetwork()).chainId !== 31337n) {
  throw new Error("Run npm run deploy:local against the Hardhat node at http://127.0.0.1:8545.");
}

const [deployer] = await ethers.getSigners();
if (!deployer) throw new Error("The local Hardhat node must have an unlocked account.");

const sabit = await ethers.deployContract("Sabit", [300], deployer);
await sabit.waitForDeployment();
const address = await sabit.getAddress();
const { abi } = await artifacts.readArtifact("Sabit");

const deploymentFile = new URL("../deployments/localhost.json", import.meta.url);
const abiFile = new URL("../../frontend/src/lib/abi/Sabit.json", import.meta.url);
await mkdir(new URL(".", deploymentFile), { recursive: true });
await mkdir(new URL(".", abiFile), { recursive: true });
await writeFile(deploymentFile, `${JSON.stringify({ address, abi }, null, 2)}\n`);
await writeFile(abiFile, `${JSON.stringify(abi, null, 2)}\n`);
if (process.env.SABIT_NO_ENV_FILES !== "1") {
  const envFile = new URL("../../frontend/.env.local", import.meta.url);
  await writeFile(envFile, `VITE_CHAIN=local\nVITE_DATA_MODE=chain\nVITE_SABIT_ADDRESS=${address}\n`);
}

console.log(`Sabit deployed locally to ${address} with a 5-minute reveal window.`);
