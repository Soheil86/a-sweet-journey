import type { ReactNode } from 'react'
import { Loader } from 'lucide-react'

// The icon of a button: a spinner while its action runs, its own icon (children) otherwise.
//   <PendingIcon pending={isPending}><Check /></PendingIcon>
const PendingIcon = ({ pending, children }: { pending: boolean; children: ReactNode }) =>
	pending ? <Loader className='animate-spin' /> : children

export default PendingIcon
