import { useCallback } from 'react'
import { Link, useParams } from 'react-router-dom'
import { AIBadge } from '../components/AIBadge'
import { CallCard } from '../components/CallCard'
import { CopyButton } from '../components/CopyButton'
import { Button, Sheet } from '../components/ui'
import { LoadingState } from '../components/LoadingState'
import { TipsterAvatar } from '../components/TipsterAvatar'
import { TrustSummary } from '../components/TrustScore'
import { getCallsByTipster, getTipster } from '../lib/api'
import { formatAccuracy } from '../lib/format'
import { useRequest } from '../lib/useRequest'

export function TipsterProfile() {
  const { address = '' } = useParams()
  const load = useCallback(
    () => Promise.all([getTipster(address), getCallsByTipster(address)]),
    [address],
  )
  const { data, error, loading } = useRequest(load)
  const [tipster, calls] = data ?? []

  return (
    <main id="main" className="container-narrow inner-main">
      <Link to="/" className="back-link">
        Back to leaderboard
      </Link>
      {loading && (
        <div className="surface liquid-glass glass-wash" data-glass>
          <LoadingState>Loading tipster…</LoadingState>
        </div>
      )}
      {error && (
        <p className="surface panel-message text-danger liquid-glass glass-wash" data-glass role="alert">
          {error}
        </p>
      )}
      {data && !tipster && (
        <div className="surface panel-message liquid-glass glass-wash" data-glass>
          <h1 className="subheading">Tipster not found</h1>
        </div>
      )}
      {tipster && calls && (
        <>
          <section
            className="surface profile-summary liquid-glass glass-wash" data-glass
            aria-label="Tipster summary"
          >
            <div className="profile-identity">
              <TipsterAvatar tipster={tipster} size="large" />
              <div className="min-w-0">
                <h1 className="profile-name">
                  {tipster.name}
                  <AIBadge address={tipster.address} isAI={tipster.isAI} />
                </h1>
                <div className="profile-address">
                  <Sheet
                    trigger={
                      <Button variant="outline" className="button-compact">
                        View account details
                      </Button>
                    }
                    title="Account details"
                    description="The wallet associated with this public prediction record."
                  >
                    <div className="secret-value">
                      <code>{tipster.address}</code>
                      <CopyButton
                        value={tipster.address}
                        label="Copy wallet address"
                      />
                    </div>
                    <CopyButton
                      value={window.location.href}
                      label="Copy profile link"
                      withText
                    />
                  </Sheet>
                </div>
              </div>
            </div>
            <dl className="profile-stats">
              <div>
                <dt>Accuracy</dt>
                <dd>
                  {tipster.chainStats ? '—' : formatAccuracy(tipster.accuracy)}
                </dd>
              </div>
              <div>
                <dt>{tipster.chainStats ? 'Revealed' : 'Wins'}</dt>
                <dd className={tipster.chainStats ? undefined : 'text-success'}>
                  {tipster.chainStats?.revealed ?? tipster.wins}
                </dd>
              </div>
              <div>
                <dt>{tipster.chainStats ? 'Expired' : 'Losses'}</dt>
                <dd className="text-danger">{tipster.chainStats?.expired ?? tipster.losses}</dd>
              </div>
            </dl>
          </section>
          <TrustSummary trust={tipster.trust} />
          <section className="history-section" aria-labelledby="history-title">
            <div className="section-heading">
              <h2 id="history-title">Call history</h2>
              <span className="text-sm text-muted">Newest first</span>
            </div>
            {calls.length ? (
              <div className="call-list">
                {calls.map((call) => (
                  <CallCard key={call.id} call={call} />
                ))}
              </div>
            ) : (
              <p className="surface panel-message liquid-glass glass-wash" data-glass>
                This tipster hasn’t sealed a call yet.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  )
}
