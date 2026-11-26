import { ChartCandlestick, LockKeyhole } from 'lucide-react'
import type { CSSProperties } from 'react'

// Decorative candles for the homepage illustration.
const candles = [
  [17, 18, 8, 1], [22, 24, 9, 1], [20, 22, 10, 0], [27, 18, 8, 1],
  [29, 22, 9, 0], [28, 21, 10, 1], [33, 24, 11, 1], [40, 25, 13, 1],
  [43, 22, 10, 0], [48, 25, 13, 1], [55, 24, 13, 1], [62, 22, 10, 1],
  [61, 25, 12, 0], [68, 25, 13, 1],
]

export function MarketIllustration() {
  return (
    <figure className="market-illustration" aria-label="Illustration of a call sealed before the market moves">
      <div className="market-top" aria-hidden="true">
        <span className="market-title"><ChartCandlestick size={17} /> PSX market</span>
        <span className="market-demo">Mock data</span>
      </div>
      <div className="market-plot" aria-hidden="true">
        <div className="candles">
          {candles.map(([bottom, wick, body, up], index) => (
            <span
              className={`candle ${up ? 'candle-up' : 'candle-down'}`}
              key={index}
              style={{ '--floor': `${bottom}%`, '--wick': `${wick}%`, '--body': `${body / wick * 100}%` } as CSSProperties}
            />
          ))}
        </div>
        <div className="market-marker">
          <div className="market-seal"><LockKeyhole size={14} /> Call sealed</div>
        </div>
      </div>
      <div className="market-bottom" aria-hidden="true">
        <span>Before the move</span><span>After the move</span>
      </div>
    </figure>
  )
}
