'use client'

import type { ComponentProps } from 'react'
import { Trash2 } from 'lucide-react'
import ConfirmActionButton from './confirm-action-button'

// A small red "Delete" button that asks "Are you sure?" in a dialog first.
// Used by the admin lists (orders, products).
const ConfirmDeleteButton = (
	props: Omit<ComponentProps<typeof ConfirmActionButton>, 'icon' | 'variant'>,
) => <ConfirmActionButton {...props} icon={Trash2} variant='destructive' />

export default ConfirmDeleteButton
