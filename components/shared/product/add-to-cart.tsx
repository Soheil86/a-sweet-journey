'use client'

import { useTransition } from 'react'
import { Loader, Plus, Minus } from 'lucide-react'
import { Cart, CartItem } from '@/types'
import { addItemToCart, removeItemFromCart } from '@/lib/actions/cart.actions'
import { useRouter } from '@/i18n/navigation'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'

const AddToCart = ({ cart, item }: { cart?: Cart; item: CartItem }) => {
	const router = useRouter()
	const [isPending, startTransition] = useTransition()

	const handleAddToCart = () => {
		startTransition(async () => {
			const res = await addItemToCart(item)

			if (!res.success) {
				toast.add({ type: 'error', description: res.message })
				return
			}

			toast.add({
				type: 'success',
				description: res.message,
				actionProps: {
					children: 'Go To Cart',
					onClick: () => router.push('/cart'),
				},
			})
		})
	}

	// Handle remove from cart
	const handleRemoveFromCart = () => {
		startTransition(async () => {
			const res = await removeItemFromCart(item.productId)

			toast.add({
				type: res.success ? 'success' : 'error',
				description: res.message,
			})
		})
	}

	// Check if item is in cart
	const existItem = cart?.items.find((x) => x.productId === item.productId)

	return existItem ? (
		<div className='flex items-center gap-2'>
			<Button
				type='button'
				variant='outline'
				onClick={handleRemoveFromCart}
				disabled={isPending}
				aria-label='Remove one'
			>
				{isPending ? (
					<Loader className='size-4 animate-spin' />
				) : (
					<Minus className='size-4' />
				)}
			</Button>
			<span className='px-2'>{existItem.qty}</span>
			<Button
				type='button'
				variant='outline'
				onClick={handleAddToCart}
				disabled={isPending}
				aria-label='Add one'
			>
				{isPending ? (
					<Loader className='size-4 animate-spin' />
				) : (
					<Plus className='size-4' />
				)}
			</Button>
		</div>
	) : (
		<Button
			className='w-full'
			type='button'
			onClick={handleAddToCart}
			disabled={isPending}
		>
			{isPending ? (
				<Loader className='size-4 animate-spin' />
			) : (
				<Plus className='size-4' />
			)}
			Add To Cart
		</Button>
	)
}

export default AddToCart
