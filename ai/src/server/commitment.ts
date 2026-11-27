import { encodeAbiParameters, keccak256, type Address, type Hash } from 'viem';
import type { Direction } from '../core/parseRules.js';

const COMMIT_PARAMETERS = [
  { type: 'string' },
  { type: 'uint8' },
  { type: 'uint16' },
  { type: 'bytes32' },
  { type: 'address' },
] as const;

/**
 * Matches Sabit.sol `enum Direction { UP, DOWN }` and `frontend/src/lib/commitment.ts`.
 */
export function directionId(direction: Direction): 0 | 1 {
  return direction === 'UP' ? 0 : 1;
}

/**
 * Converts a target percentage (e.g. 2.5%) to basis points (250),
 * matching `frontend/src/lib/chainApi.ts`.
 */
export function targetPctToBps(targetPct: number): number {
  const bps = targetPct * 100;
  const rounded = Math.round(bps);
  if (!Number.isFinite(bps) || Math.abs(rounded - bps) > 1e-8 || rounded < 1 || rounded > 65535) {
    throw new Error(
      `Invalid targetPct ${targetPct}: must convert cleanly to integer basis points in [1, 65535].`,
    );
  }
  return rounded;
}

/**
 * Computes `keccak256(abi.encode(stock, direction, targetBps, salt, tipster))`
 * byte-for-byte identically to `Sabit.sol#computeCommitHash` and `frontend/src/lib/commitment.ts`.
 */
export function computeCommitHash(
  stock: string,
  direction: Direction | number,
  targetBps: number,
  salt: Hash,
  tipster: Address,
): Hash {
  const dirNum = typeof direction === 'number' ? direction : directionId(direction);
  return keccak256(
    encodeAbiParameters(COMMIT_PARAMETERS, [stock, dirNum, targetBps, salt, tipster]),
  );
}
