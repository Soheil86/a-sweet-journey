'use server'

import { cookies } from 'next/headers'
import { CartItem } from '@/types'
import { auth } from '@/auth'
import { prisma } from '@/db/prisma'
import { cartItemSchema, insertCartSchema } from '../validators'

// Calculate cart prices

export async function addItemToCart(data: CartItem) {
	return {
		success: true,
		message: 'Item added to cart',
	}
}
