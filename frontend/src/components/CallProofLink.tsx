import { Link } from 'react-router-dom'
import { callProofPath } from '../lib/proof'

export function CallProofLink({ id, button = false, newTab = false }: { id: string; button?: boolean; newTab?: boolean }) {
  return <Link to={callProofPath(id)} target={newTab ? '_blank' : undefined} rel={newTab ? 'noopener' : undefined}
    className={button ? 'button button-outline' : 'text-button proof-page-link'}>View proof</Link>
}
