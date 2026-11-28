import { Search } from 'lucide-react'
import type { RefObject } from 'react'
import { Link } from 'react-router-dom'
import type { Tipster } from '../types'

const hexAddress = /^0x[0-9a-f]{40}$/

export function matchesTipster(tipster: Tipster, query: string) {
  return tipster.name.toLowerCase().includes(query) || tipster.address.toLowerCase().includes(query)
}

export function TipsterSearch({ inputRef, value, onChange, showAddressLink }: {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  showAddressLink: boolean
}) {
  const address = value.trim().toLowerCase()
  return (
    <div className="tipster-search">
      <label>
        <span className="sr-only">Search tipsters by name or address</span>
        <Search size={17} aria-hidden="true" />
        <input ref={inputRef} type="search" className="field" value={value} onChange={(event) => onChange(event.target.value)} placeholder="Search by name or address" />
      </label>
      {showAddressLink && hexAddress.test(address) && <Link className="button button-outline button-compact" to={`/tipster/${address}`}>Open this address</Link>}
    </div>
  )
}
