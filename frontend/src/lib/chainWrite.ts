import { BaseError, ContractFunctionRevertedError, UserRejectedRequestError, type Abi } from 'viem'
import { getWalletClient } from 'wagmi/actions'
import abiJson from './abi/Sabit.json'
import { callRuleMessages } from './callRules'
import { chainClient, chainId, getSabitAddress, isLocalChain, wagmiConfig } from './chain'
import { assertConnected, getContractIssue } from './chainSafety'

export const sabitAbi = abiJson as Abi
export const writeErrors: Record<string, string> = {
  ...callRuleMessages,
  SlotTaken: 'You already have a call on this stock for that day',
  TooEarly: 'Reveal opens after the deadline',
  WindowClosed: 'Reveal window closed — this call counts as a loss',
  HashMismatch: "Secret doesn't match this call",
  NotRegistered: 'Register a tipster name first',
  NotTipster: 'Connect the wallet that sealed this call.',
  AlreadyRevealed: 'This call is already revealed.',
  BadInput: 'Check the call details. The deadline must be at least 60 seconds away when the seal is recorded.',
}

function writeError(error: unknown, simulating: boolean) {
  if (!(error instanceof BaseError)) return error
  const reverted = error.walk((cause) => cause instanceof ContractFunctionRevertedError)
  if (reverted instanceof ContractFunctionRevertedError) {
    const name = reverted.data?.errorName
    if (name && Object.hasOwn(writeErrors, name)) return new Error(writeErrors[name])
    return new Error(reverted.reason || name || reverted.shortMessage)
  }
  if (error.walk((cause) => cause instanceof UserRejectedRequestError) instanceof UserRejectedRequestError) {
    return new Error('Transaction rejected in your wallet.')
  }
  if (simulating) return new Error(error.shortMessage)
  return new Error(isLocalChain
    ? 'Could not confirm the transaction. Check the Hardhat node and refresh your calls before retrying.'
    : 'Could not confirm the transaction. Check your wallet and refresh your calls before retrying.')
}

export async function simulateAndWrite(functionName: string, args: readonly unknown[], tipster: string, beforeSend?: () => void) {
  const account = assertConnected(tipster)
  const issue = await getContractIssue()
  if (issue) throw new Error(issue.message)
  let simulating = true
  try {
    const { request } = await chainClient.simulateContract({
      address: getSabitAddress(), abi: sabitAbi, functionName, args, account,
      blockTag: isLocalChain ? 'pending' : 'latest',
    })
    simulating = false
    assertConnected(tipster)
    const wallet = await getWalletClient(wagmiConfig, { account, chainId })
    beforeSend?.()
    const hash = await wallet.writeContract(request)
    let replaced = false
    const receipt = await chainClient.waitForTransactionReceipt({
      hash,
      onReplaced: ({ reason }) => { replaced = reason !== 'repriced' },
    })
    if (replaced) throw new Error('Transaction was replaced in your wallet. Check your calls before trying again.')
    if (receipt.status === 'reverted') throw new Error('Transaction reverted. Refresh your calls and try again.')
    return receipt
  } catch (error) {
    throw writeError(error, simulating)
  }
}
