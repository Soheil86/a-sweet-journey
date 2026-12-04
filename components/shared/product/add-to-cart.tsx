'use client'

import { useTransition } from 'react'
import { Loader, Plus } from 'lucide-react'
import { CartItem } from '@/types'
import { addItemToCart } from '@/lib/actions/cart.actions'
import { useRouter } from '@/i18n/navigation'
import { toast } from '@/components/ui/toast'
import { Button } from '@/components/ui/button'

const AddToCart = ({ item }: { item: CartItem }) => {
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

	return (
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
