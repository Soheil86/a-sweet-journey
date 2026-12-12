'use client'

import { useTransition } from 'react'
import { useTranslations } from 'next-intl'
import { Ban, Loader, Minus, Plus } from 'lucide-react'
import { Cart, CartItem } from '@/types'
import {
	addItemToCart,
	removeItemFromCart,
	type CartActionResult,
} from '@/lib/actions/cart.actions'
import { useRouter } from '@/i18n/navigation'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'
import QuantityStepper, { stepperButton } from '@/components/shared/quantity-stepper'

// "Add to cart" on the product page. Once the product is in the cart it turns
// into − qty + buttons. `stock` limits how many can be added: sold out shows a
// disabled button, and "+" stops at the number in stock.
const AddToCart = ({ cart, item, stock }: { cart?: Cart; item: CartItem; stock: number }) => {
	const t = useTranslations('CartActions')
	const router = useRouter()
	const [isPending, startTransition] = useTransition()

	// The server answers with translation keys; turn them into a toast text
	const describe = (res: CartActionResult) =>
		res.success ? t(`toast.${res.message}`, { name: res.name }) : t(`errors.${res.message}`)

	const handleAddToCart = () => {
		startTransition(async () => {
			const res = await addItemToCart(item)

			if (!res.success) {
				toast.add({ type: 'error', description: describe(res) })
				return
			}

			toast.add({
				type: 'success',
				description: describe(res),
				actionProps: {
					children: t('goToCart'),
					onClick: () => router.push('/cart'),
				},
			})
		})
	}

	const handleRemoveFromCart = () => {
		startTransition(async () => {
			const res = await removeItemFromCart(item.productId)
			toast.add({ type: res.success ? 'success' : 'error', description: describe(res) })
		})
	}

	// Check if item is in cart
	const existItem = cart?.items.find((x) => x.productId === item.productId)

	// Sold out and not in the cart: nothing to do here
	if (!existItem && stock <= 0) {
		return (
			<Button className='w-full' type='button' disabled>
				<Ban className='size-4' />
				{t('outOfStock')}
			</Button>
		)
	}

	if (existItem) {
		// All available pieces are already in the cart
		const reachedStock = existItem.qty >= stock

		return (
			<div className='flex flex-col gap-2'>
				<QuantityStepper
					className='w-full justify-between'
					qty={existItem.qty}
					decrease={
						<Button
							type='button'
							variant='ghost'
							size='icon'
							className={stepperButton}
							onClick={handleRemoveFromCart}
							disabled={isPending}
							aria-label={t('removeOne')}
						>
							{isPending ? (
								<Loader className='size-4 animate-spin' />
							) : (
								<Minus className='size-4' />
							)}
						</Button>
					}
					increase={
						<Button
							type='button'
							variant='ghost'
							size='icon'
							className={stepperButton}
							onClick={handleAddToCart}
							disabled={isPending || reachedStock}
							aria-label={t('addOne')}
						>
							{isPending ? <Loader className='size-4 animate-spin' /> : <Plus className='size-4' />}
						</Button>
					}
				/>
				{reachedStock && (
					<p className='text-xs text-muted-foreground'>{t('maxReached', { stock })}</p>
				)}
			</div>
		)
	}

	return (
		<Button className='w-full' type='button' onClick={handleAddToCart} disabled={isPending}>
			{isPending ? <Loader className='size-4 animate-spin' /> : <Plus className='size-4' />}
			{t('addToCart')}
		</Button>
	)
}

export default AddToCart
