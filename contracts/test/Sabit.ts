import { expect } from "chai";
import { network } from "hardhat";

const { ethers, networkHelpers } = await network.create("local");
const { time } = networkHelpers;

const REVEAL_WINDOW = 180;
const SECONDS_PER_DAY = 86_400;
const STOCK = "OGDC";
const DOWN = 1;
const TARGET_BPS = 500;
const SALT = ethers.id("Sabit test salt");

async function deploySabit() {
  const [tipster, other] = await ethers.getSigners();
  const sabit = await ethers.deployContract("Sabit", [REVEAL_WINDOW], tipster);
  await sabit.waitForDeployment();

  // Place the deadline just after the next UTC midnight for the day-slot tests.
  const today = Math.floor((await time.latest()) / SECONDS_PER_DAY);
  const deadline = (today + 1) * SECONDS_PER_DAY + 120;
  const commitHash = ethers.keccak256(
    ethers.AbiCoder.defaultAbiCoder().encode(
      ["string", "uint8", "uint16", "bytes32", "address"],
      [STOCK, DOWN, TARGET_BPS, SALT, tipster.address],
    ),
  );
  return { sabit, tipster, other, deadline, commitHash };
}

async function sealPrediction() {
  const fixture = await deploySabit();
  await fixture.sabit.register("Ayesha", false);
  await fixture.sabit.sealCall(STOCK, fixture.commitHash, fixture.deadline);
  return fixture;
}

describe("Sabit", function () {
  it("registers a tipster and records their seal and event", async function () {
    const { sabit, tipster, deadline, commitHash } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Ayesha", false);
    expect(await sabit.tipsters(tipster.address)).to.deep.equal(["Ayesha", false, true]);
    expect(await sabit.computeCommitHash(STOCK, DOWN, TARGET_BPS, SALT, tipster.address)).to.equal(commitHash);
    expect(await sabit.sealCall.staticCall(STOCK, commitHash, deadline)).to.equal(0n);

    await expect(sabit.sealCall(STOCK, commitHash, deadline))
      .to.emit(sabit, "CallSealed")
      .withArgs(0n, tipster.address, STOCK, commitHash, deadline, deadline + REVEAL_WINDOW);

    const call = await sabit.getCall(0n);
    expect(call.tipster).to.equal(tipster.address);
    expect(call.stock).to.equal(STOCK);
    expect(call.commitHash).to.equal(commitHash);
    expect(call.sealedAt).to.equal(BigInt(await time.latest()));
    expect(call.deadline).to.equal(BigInt(deadline));
    expect(call.revealDeadline).to.equal(BigInt(deadline + REVEAL_WINDOW));
    expect(call.revealed).to.equal(false);
    expect(await sabit.callCount()).to.equal(1n);
    expect(await sabit.getCallsByTipster(tipster.address)).to.deep.equal([0n]);
  });

  it("allows one seal per tipster, stock and UTC deadline day", async function () {
    const { sabit, tipster, other, deadline, commitHash } = await networkHelpers.loadFixture(sealPrediction);
    await expect(sabit.sealCall(STOCK, commitHash, deadline + 60)).to.be.revertedWithCustomError(sabit, "SlotTaken");

    await sabit.sealCall(STOCK, commitHash, deadline + SECONDS_PER_DAY);
    const otherStockHash = await sabit.computeCommitHash("HBL", DOWN, TARGET_BPS, SALT, tipster.address);
    await sabit.sealCall("HBL", otherStockHash, deadline);
    await sabit.connect(other).register("Bilal", false);
    const otherTipsterHash = await sabit.computeCommitHash(STOCK, DOWN, TARGET_BPS, SALT, other.address);
    await sabit.connect(other).sealCall(STOCK, otherTipsterHash, deadline);

    expect(await sabit.getCallsByTipster(tipster.address)).to.deep.equal([0n, 1n, 2n]);
    expect(await sabit.getCallsByTipster(other.address)).to.deep.equal([3n]);
  });

  it("rejects a reveal one second before the deadline", async function () {
    const { sabit, deadline } = await networkHelpers.loadFixture(sealPrediction);
    await time.setNextBlockTimestamp(deadline - 1);
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, SALT)).to.be.revertedWithCustomError(sabit, "TooEarly");
  });

  it("rejects a reveal with a different salt", async function () {
    const { sabit, deadline } = await networkHelpers.loadFixture(sealPrediction);
    await time.setNextBlockTimestamp(deadline);
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, ethers.id("different salt")))
      .to.be.revertedWithCustomError(sabit, "HashMismatch");
    expect((await sabit.getCall(0n)).revealed).to.equal(false);
  });

  it("opens the original prediction at the deadline and allows only one reveal", async function () {
    const { sabit, tipster, deadline } = await networkHelpers.loadFixture(sealPrediction);
    await time.setNextBlockTimestamp(deadline);
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, SALT))
      .to.emit(sabit, "CallRevealed")
      .withArgs(0n, tipster.address, DOWN, TARGET_BPS);

    const call = await sabit.getCall(0n);
    expect(call.revealed).to.equal(true);
    expect(call.direction).to.equal(BigInt(DOWN));
    expect(call.targetBps).to.equal(BigInt(TARGET_BPS));
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, SALT))
      .to.be.revertedWithCustomError(sabit, "AlreadyRevealed");
    await time.increaseTo(deadline + REVEAL_WINDOW + 1);
    expect(await sabit.isExpired(0n)).to.equal(false);
  });

  it("lets only the tipster reveal, including at the last allowed second", async function () {
    const { sabit, other, deadline } = await networkHelpers.loadFixture(sealPrediction);
    await time.setNextBlockTimestamp(deadline);
    await expect(sabit.connect(other).revealCall(0n, DOWN, TARGET_BPS, SALT))
      .to.be.revertedWithCustomError(sabit, "NotTipster");

    await time.setNextBlockTimestamp(deadline + REVEAL_WINDOW);
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, SALT)).to.emit(sabit, "CallRevealed");
  });

  it("expires an unrevealed call one second after the window", async function () {
    const { sabit, deadline } = await networkHelpers.loadFixture(sealPrediction);
    await time.increaseTo(deadline + REVEAL_WINDOW);
    expect(await sabit.isExpired(0n)).to.equal(false);

    await time.increaseTo(deadline + REVEAL_WINDOW + 1);
    expect(await sabit.isExpired(0n)).to.equal(true);
    await expect(sabit.revealCall(0n, DOWN, TARGET_BPS, SALT))
      .to.be.revertedWithCustomError(sabit, "WindowClosed");
  });

  it("rejects seals from an unregistered wallet", async function () {
    const { sabit, deadline, commitHash } = await networkHelpers.loadFixture(deploySabit);
    await expect(sabit.sealCall(STOCK, commitHash, deadline)).to.be.revertedWithCustomError(sabit, "NotRegistered");
  });

  it("lets a tipster rename their profile within the character limit", async function () {
    const { sabit, tipster } = await networkHelpers.loadFixture(sealPrediction);
    const name = "PSX Guru-_.123".padEnd(32, "x");
    await sabit.register(name, true);
    expect(await sabit.tipsters(tipster.address)).to.deep.equal([name, true, true]);
    expect(await sabit.getCallsByTipster(tipster.address)).to.deep.equal([0n]);
    await expect(sabit.register("", false)).to.be.revertedWithCustomError(sabit, "BadName");
    await expect(sabit.register(`${name}x`, false)).to.be.revertedWithCustomError(sabit, "BadName");
  });

  it("requires a short ticker and a deadline at least 60 seconds away", async function () {
    const { sabit, deadline, commitHash } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Ayesha", false);
    await expect(sabit.sealCall("", commitHash, deadline)).to.be.revertedWithCustomError(sabit, "BadStock");
    await expect(sabit.sealCall("X".repeat(11), commitHash, deadline)).to.be.revertedWithCustomError(sabit, "BadStock");
    await expect(sabit.sealCall(STOCK, commitHash, 2n ** 64n - 1n))
      .to.be.revertedWithCustomError(sabit, "BadDeadline");

    const nextBlock = (await time.latest()) + 1;
    await time.setNextBlockTimestamp(nextBlock);
    await expect(sabit.sealCall(STOCK, commitHash, nextBlock + 59)).to.be.revertedWithCustomError(sabit, "BadInput");
    await time.setNextBlockTimestamp(nextBlock + 1);
    await expect(sabit.sealCall(STOCK, commitHash, nextBlock + 61)).to.emit(sabit, "CallSealed");
  });

  it("rejects alternate forms of a ticker and accepts uppercase letters and digits", async function () {
    const { sabit, deadline, commitHash } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Ayesha", false);
    for (const stock of ["ogdc", "OGDC ", "ＯGDC", "OG-DC"]) {
      await expect(sabit.sealCall(stock, commitHash, deadline)).to.be.revertedWithCustomError(sabit, "BadStock");
    }
    await expect(sabit.sealCall(STOCK, commitHash, deadline)).to.emit(sabit, "CallSealed");
    await expect(sabit.sealCall("A123456789", commitHash, deadline)).to.emit(sabit, "CallSealed");
  });

  it("rejects names with disallowed characters or spaces at either end", async function () {
    const { sabit } = await networkHelpers.loadFixture(deploySabit);
    for (const name of ["PSX@Guru", " PSX Guru", "PSX Guru ", "Sabіt AI", "PSX\tGuru"]) {
      await expect(sabit.register(name, false)).to.be.revertedWithCustomError(sabit, "BadName");
    }
  });

  it("reserves a name across all letter cases and leaves an existing profile intact on conflict", async function () {
    const { sabit, tipster, other } = await networkHelpers.loadFixture(deploySabit);
    await expect(sabit.register("Sabit AI", true)).to.emit(sabit, "TipsterRegistered")
      .withArgs(tipster.address, "Sabit AI", true);
    await sabit.connect(other).register("Bilal", false);
    await expect(sabit.connect(other).register("sabit ai", true)).to.be.revertedWithCustomError(sabit, "NameTaken");
    expect(await sabit.ownerOfName("SABIT AI")).to.equal(tipster.address);
    expect(await sabit.ownerOfName("Bilal")).to.equal(other.address);
  });

  it("releases the old name when its owner renames their profile", async function () {
    const { sabit, tipster, other } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Sabit AI", true);
    await expect(sabit.register("PSX Guru", true)).to.emit(sabit, "TipsterRegistered")
      .withArgs(tipster.address, "PSX Guru", true);
    expect(await sabit.isNameAvailable("sabit ai")).to.equal(true);
    await sabit.connect(other).register("Sabit AI", false);
    expect(await sabit.ownerOfName("sabit ai")).to.equal(other.address);
    expect(await sabit.ownerOfName("psx guru")).to.equal(tipster.address);
  });

  it("allows the owner to re-register their name with different casing", async function () {
    const { sabit, tipster, other } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Sabit AI", false);
    await expect(sabit.register("sabit AI", true)).to.emit(sabit, "TipsterRegistered")
      .withArgs(tipster.address, "sabit AI", true);
    expect(await sabit.tipsters(tipster.address)).to.deep.equal(["sabit AI", true, true]);
    expect(await sabit.ownerOfName("SABIT AI")).to.equal(tipster.address);
    await expect(sabit.connect(other).register("Sabit AI", false)).to.be.revertedWithCustomError(sabit, "NameTaken");
  });

  it("accepts exactly seven days ahead and rejects one second more", async function () {
    const { sabit, commitHash } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Ayesha", false);
    const sevenDays = 7 * SECONDS_PER_DAY;
    expect(await sabit.MAX_DEADLINE_AHEAD()).to.equal(BigInt(sevenDays));
    const nextBlock = (await time.latest()) + 1;
    await time.setNextBlockTimestamp(nextBlock);
    await expect(sabit.sealCall(STOCK, commitHash, nextBlock + sevenDays + 1))
      .to.be.revertedWithCustomError(sabit, "BadDeadline");
    await time.setNextBlockTimestamp(nextBlock + 1);
    await expect(sabit.sealCall(STOCK, commitHash, nextBlock + 1 + sevenDays)).to.emit(sabit, "CallSealed");
  });

  it("reports availability and owners for taken, invalid, and free names", async function () {
    const { sabit, tipster } = await networkHelpers.loadFixture(deploySabit);
    await sabit.register("Sabit AI", true);
    for (const name of ["Sabit AI", "sABIT ai", "PSX@Guru", " Sabit AI", ""]) {
      expect(await sabit.isNameAvailable(name)).to.equal(false);
    }
    expect(await sabit.isNameAvailable("PSX Guru-_.9")).to.equal(true);
    expect(await sabit.ownerOfName("SaBiT aI")).to.equal(tipster.address);
    expect(await sabit.ownerOfName("PSX@Guru")).to.equal(ethers.ZeroAddress);
    expect(await sabit.ownerOfName("PSX Guru-_.9")).to.equal(ethers.ZeroAddress);
  });
});
