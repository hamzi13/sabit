import { Link } from 'react-router-dom'
import { callProofPath } from '../lib/proof'

export function CallProofLink({ id, button = false }: { id: string; button?: boolean }) {
  return <Link to={callProofPath(id)} className={button ? 'button button-outline' : 'text-sm text-danger underline'}>View proof</Link>
}
