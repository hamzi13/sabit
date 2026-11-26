const percentFormatter = new Intl.NumberFormat('en', { maximumFractionDigits: 1 })

export function shortAddress(value: string) {
  return `${value.slice(0, 6)}…${value.slice(-4)}`
}

export function shortHash(value: string) {
  return `${value.slice(0, 10)}…${value.slice(-6)}`
}

export function formatAccuracy(value: number) {
  return `${percentFormatter.format(value)}%`
}

export function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Try again.'
}
