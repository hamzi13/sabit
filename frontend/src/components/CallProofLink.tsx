import { Link } from 'react-router-dom'
import { callProofPath } from '../lib/proof'

export function CallProofLink({ id, button = false }: { id: string; button?: boolean }) {
  return <Link to={callProofPath(id)} className={button ? 'button button-outline' : 'text-button proof-page-link'}>View proof</Link>
}
