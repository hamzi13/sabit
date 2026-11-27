import { encodeAbiParameters, keccak256, type Address, type Hash } from 'viem'
import type { Prediction } from '../types'

const commitParameters = [{ type: 'string' }, { type: 'uint8' }, { type: 'uint16' }, { type: 'bytes32' }, { type: 'address' }] as const

export function directionId(direction: Prediction['direction']) {
  return direction === 'UP' ? 0 : 1
}

export function commitHash(stock: string, direction: number, targetBps: number, salt: Hash, tipster: Address) {
  return keccak256(encodeAbiParameters(commitParameters, [stock, direction, targetBps, salt, tipster]))
}
