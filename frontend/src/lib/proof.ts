import type { PublicCall } from '../types'

export function callProofPath(id: string) {
  return `/call/${encodeURIComponent(id)}`
}

export function callShareText(call: PublicCall, deadline: string, url: string) {
  if (call.status === 'SEALED') return `I just sealed a PSX call on ${call.stock} on Sabit. It reveals after ${deadline}. Check me: ${url}`
  if (call.status === 'EXPIRED') return `My ${call.stock} call on Sabit expired without a reveal. Check it: ${url}`
  return `My ${call.stock} call is revealed on Sabit. Proof it was sealed before the move: ${url}`
}
