'use client'

// Connects a checkout page's form with the links that leave the page (the steps at the
// top and the Back button), which are outside the form:
// - while the form saves or the order is placed, those links are locked
// - unsaved entries are saved before going back, or the customer is asked first
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	useTransition,
	type ReactNode,
	type TransitionStartFunction,
} from 'react'
import { useTranslations } from 'next-intl'
import { useRouter } from '@/i18n/navigation'
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Decides what happens when the customer wants to leave for `href`
type LeaveHandler = (href: string) => void

type Checkout = {
	isPending: boolean
	startTransition: TransitionStartFunction
	// A page without a form (place order) has no handler: its links simply work.
	// Returns false then, true if the form takes care of it.
	leave: (href: string) => boolean
	setLeaveHandler: (handler: LeaveHandler | null) => void
	// Opens "Leave without saving?"
	askToLeave: (href: string) => void
}

const CheckoutContext = createContext<Checkout | null>(null)

export const CheckoutProvider = ({ children }: { children: ReactNode }) => {
	const t = useTranslations('CheckoutSteps')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()
	const leaveHandler = useRef<LeaveHandler | null>(null)
	const [isAsking, setIsAsking] = useState(false)
	const [leaveTo, setLeaveTo] = useState('')

	const leave = useCallback((href: string) => {
		leaveHandler.current?.(href)
		return leaveHandler.current !== null
	}, [])
	const setLeaveHandler = useCallback((handler: LeaveHandler | null) => {
		leaveHandler.current = handler
	}, [])
	const askToLeave = useCallback((href: string) => {
		setLeaveTo(href)
		setIsAsking(true)
	}, [])

	const checkout = useMemo(
		() => ({ isPending, startTransition, leave, setLeaveHandler, askToLeave }),
		[isPending, startTransition, leave, setLeaveHandler, askToLeave],
	)

	return (
		<CheckoutContext value={checkout}>
			{children}
			<AlertDialog open={isAsking} onOpenChange={setIsAsking}>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>{t('leaveTitle')}</AlertDialogTitle>
						<AlertDialogDescription>{t('leaveText')}</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>{t('stay')}</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								setIsAsking(false)
								router.push(leaveTo)
							}}
						>
							{t('leave')}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</CheckoutContext>
	)
}

// null outside the checkout (the same forms are used on the profile page)
export const useCheckout = () => useContext(CheckoutContext)

// Like useTransition, but in the checkout the steps and the Back button are locked too
export function useCheckoutTransition(): [boolean, TransitionStartFunction] {
	const own = useTransition()
	const checkout = useCheckout()
	return checkout ? [checkout.isPending, checkout.startTransition] : own
}

// Lets a form decide what happens when the customer goes back
export function useLeaveHandler(handler: LeaveHandler) {
	const setLeaveHandler = useCheckout()?.setLeaveHandler

	// After every render, so it always sees the form's current values
	useEffect(() => {
		setLeaveHandler?.(handler)
		return () => setLeaveHandler?.(null)
	})
}
