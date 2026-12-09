import { getTranslations } from 'next-intl/server'
import { ShoppingCart } from 'lucide-react'
import { Link } from '@/i18n/navigation'
import { Button } from '@/components/ui/button'
import { getMyCart } from '@/lib/actions/cart.actions'
import { cn } from '@/lib/utils'

// The cart link with a small badge showing how many items are in the cart.
// Server component: the count is read on the server, so it is right on first
// paint and updates whenever a cart action refreshes the page.
const CartButton = async () => {
	const t = await getTranslations('Header')

	// On a visitor's very first request the cart cookie doesn't exist yet
	// (the middleware only just created it), and getMyCart throws: no cart yet.
	const cart = await getMyCart().catch(() => undefined)
	const count = cart?.items.reduce((sum, item) => sum + item.qty, 0) ?? 0

	return (
		<Button
			variant='ghost'
			nativeButton={false}
			render={<Link href='/cart' aria-label={t('cartWithCount', { count })} />}
		>
			{/* mr: room for the badge, so it doesn't cover the word "Cart" */}
			<span className={cn('relative', count > 0 && 'mr-1.5')}>
				<ShoppingCart />
				{count > 0 && (
					<span
						aria-hidden
						className='absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-semibold text-primary-foreground tabular-nums'
					>
						{count > 99 ? '99+' : count}
					</span>
				)}
			</span>
			{/* The word "Cart" only on wider screens; on phones the icon is enough */}
			<span className='hidden md:inline'>{t('cart')}</span>
		</Button>
	)
}

export default CartButton
