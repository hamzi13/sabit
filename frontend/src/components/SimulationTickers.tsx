import { ChevronDown } from 'lucide-react'
import { Popover } from 'radix-ui'
import { useState } from 'react'

export function SimulationTickers({ tickers, selected, disabled, onChange }: {
  tickers: string[]
  selected: string[]
  disabled: boolean
  onChange: (tickers: string[]) => void
}) {
  const [search, setSearch] = useState('')
  const visible = tickers.filter((ticker) => ticker.includes(search.trim().toUpperCase()))

  return (
    <div className="sim-ticker-setting">
      <label className="field-label" htmlFor="simulation-tickers">PSX tickers</label>
      <Popover.Root onOpenChange={(open) => { if (!open) setSearch('') }}>
        <Popover.Trigger id="simulation-tickers" type="button" disabled={disabled} aria-describedby="simulation-ticker-count"
          className="glass-select-trigger liquid-glass" data-glass>
          <span id="simulation-ticker-count">{selected.length} of {tickers.length} selected</span>
          <ChevronDown className="glass-select-chevron" size={16} aria-hidden="true" />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content align="start" sideOffset={8} collisionPadding={12} aria-label="Select PSX tickers"
            className="glass-select-menu simulation-ticker-menu liquid-glass glass-wash" data-glass>
            <input type="search" className="field" aria-label="Search tickers" placeholder="Search tickers"
              value={search} onChange={(event) => setSearch(event.target.value)} />
            <div className="form-actions">
              <button type="button" className="button button-outline button-compact" onClick={() => onChange(tickers)}>Select all</button>
              <button type="button" className="button button-outline button-compact" onClick={() => onChange([])}>Clear</button>
            </div>
            <div className="simulation-ticker-list" role="group" aria-label="Available tickers">
              {visible.length === 0 && <p className="form-hint">No tickers match.</p>}
              {visible.map((ticker) => (
                <label key={ticker} className="checkbox-label">
                  <input type="checkbox" checked={selected.includes(ticker)} onChange={(event) => {
                    onChange(event.target.checked ? [...selected, ticker] : selected.filter((value) => value !== ticker))
                  }} />
                  {ticker}
                </label>
              ))}
            </div>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
