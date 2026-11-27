import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { encodeAbiParameters, keccak256, type Address, type Hash } from 'viem';
import { computeCommitHash, directionId, targetPctToBps } from '../src/server/commitment.js';

// Mirrors frontend/src/lib/commitment.ts verbatim so any drift is caught immediately.
const FRONTEND_COMMIT_PARAMETERS = [
  { type: 'string' },
  { type: 'uint8' },
  { type: 'uint16' },
  { type: 'bytes32' },
  { type: 'address' },
] as const;

function frontendCommitHash(
  stock: string,
  direction: 'UP' | 'DOWN',
  targetBps: number,
  salt: Hash,
  tipster: Address,
): Hash {
  const dir = direction === 'UP' ? 0 : 1;
  return keccak256(
    encodeAbiParameters(FRONTEND_COMMIT_PARAMETERS, [stock, dir, targetBps, salt, tipster]),
  );
}

describe('Commitment hash parity with frontend & Sabit.sol (commitment.ts)', () => {
  const FIXED_STOCK = 'OGDC';
  const FIXED_SALT: Hash =
    '0x1111111111111111111111111111111111111111111111111111111111111111';
  const FIXED_TIPSTER: Address = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8';

  it('matches frontend/src/lib/commitment.ts byte-for-byte for UP and DOWN calls', () => {
    const upBps = targetPctToBps(5); // 500 bps
    assert.equal(upBps, 500);
    assert.equal(directionId('UP'), 0);

    const aiUpHash = computeCommitHash(FIXED_STOCK, 'UP', upBps, FIXED_SALT, FIXED_TIPSTER);
    const feUpHash = frontendCommitHash(FIXED_STOCK, 'UP', upBps, FIXED_SALT, FIXED_TIPSTER);
    assert.equal(aiUpHash, feUpHash);
    // Pinned expected keccak256(abi.encode("OGDC", uint8(0), uint16(500), 0x11..11, 0x7099..79C8))
    // Verified identically against frontend/src/lib/commitment.ts and Sabit.sol#computeCommitHash
    assert.equal(
      aiUpHash,
      '0x41bb4f5c203fc431a67681f225a3af32ee9c9b594e14f140779c39649632e3df',
    );

    const downBps = targetPctToBps(2.5); // 250 bps
    assert.equal(downBps, 250);
    assert.equal(directionId('DOWN'), 1);

    const aiDownHash = computeCommitHash('HBL', 'DOWN', downBps, FIXED_SALT, FIXED_TIPSTER);
    const feDownHash = frontendCommitHash('HBL', 'DOWN', downBps, FIXED_SALT, FIXED_TIPSTER);
    assert.equal(aiDownHash, feDownHash);
    assert.notEqual(aiDownHash, aiUpHash);
  });

  it('rejects out-of-range or non-bps target percentages', () => {
    assert.throws(() => targetPctToBps(0), /Invalid targetPct/);
    assert.throws(() => targetPctToBps(-1), /Invalid targetPct/);
    assert.throws(() => targetPctToBps(1.234), /Invalid targetPct/);
    assert.throws(() => targetPctToBps(700), /Invalid targetPct/);
  });
});
