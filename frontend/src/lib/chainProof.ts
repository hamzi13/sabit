import { decodeFunctionData, isAddress, isHash, parseAbi, parseAbiItem } from 'viem'
import type { CallProofDetails, CallTransactions, PublicCall } from '../types'
import { chainClient, getSabitAddress } from './chain'
import { commitHash } from './commitment'

const sealEvent = parseAbiItem('event CallSealed(uint256 indexed callId, address indexed tipster, string stock, bytes32 commitHash, uint64 deadline, uint64 revealDeadline)')
const revealEvent = parseAbiItem('event CallRevealed(uint256 indexed callId, address indexed tipster, uint8 direction, uint16 targetBps)')
const revealAbi = parseAbi(['function revealCall(uint256 callId, uint8 direction, uint16 targetBps, bytes32 salt)'])
const chunkSize = 2_000n
const deployBlock = import.meta.env.VITE_DEPLOY_BLOCK ?? ''
const scanStart = /^\d+$/.test(deployBlock) ? BigInt(deployBlock) : 0n

async function firstBlockAtOrAfter(start: bigint, end: bigint, timestamp: bigint) {
  while (start < end) {
    const middle = (start + end) / 2n
    const block = await chainClient.getBlock({ blockNumber: middle })
    if (block.timestamp < timestamp) start = middle + 1n
    else end = middle
  }
  return start
}

async function findTransaction(event: typeof sealEvent | typeof revealEvent, id: string, from: string, until: string) {
  const address = getSabitAddress()
  const latest = await chainClient.getBlockNumber({ cacheTime: 0 })
  const endTime = BigInt(Date.parse(until) / 1000)
  let start = scanStart
  if (latest - scanStart >= 8n * chunkSize) {
    // Keep ranges anchored at the deployment block, skipping whole chunks that predate the event.
    const first = await firstBlockAtOrAfter(scanStart, latest, BigInt(Date.parse(from) / 1000))
    start += ((first - scanStart) / chunkSize) * chunkSize
  }

  for (let fromBlock = start; fromBlock <= latest; fromBlock += chunkSize) {
    const chunkEnd = fromBlock + chunkSize - 1n
    const toBlock = chunkEnd < latest ? chunkEnd : latest
    const [log] = await chainClient.getLogs({ address, event, args: { callId: BigInt(id) }, fromBlock, toBlock, strict: true })
    if (log) return log.transactionHash
    if (toBlock < latest && (await chainClient.getBlock({ blockNumber: toBlock })).timestamp > endTime) break
  }
}

export async function getCallTransactions({ call, revealBy }: CallProofDetails): Promise<CallTransactions> {
  const revealed = call.status !== 'SEALED' && call.status !== 'EXPIRED'
  const [seal, reveal] = await Promise.all([
    findTransaction(sealEvent, call.id, call.createdAt, call.createdAt).catch(() => undefined),
    revealed ? findTransaction(revealEvent, call.id, call.deadline, revealBy).catch(() => undefined) : undefined,
  ])
  return { seal, reveal }
}

export async function verifyCall(call: PublicCall, revealTx?: string) {
  if (!revealTx || !isHash(revealTx) || !isAddress(call.tipsterAddress)) return 'contract'
  try {
    const tx = await chainClient.getTransaction({ hash: revealTx })
    if (tx.to?.toLowerCase() !== getSabitAddress().toLowerCase() || tx.from.toLowerCase() !== call.tipsterAddress.toLowerCase()) return 'contract'
    const { args: [id, direction, targetBps, salt] } = decodeFunctionData({ abi: revealAbi, data: tx.input })
    if (id !== BigInt(call.id) || !call.stock) return 'contract'
    const hash = commitHash(call.stock, direction, targetBps, salt, call.tipsterAddress)
    return hash.toLowerCase() === call.commitHash.toLowerCase() ? 'match' : 'mismatch'
  } catch {
    return 'contract'
  }
}
