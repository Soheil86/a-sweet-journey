'use client'

import { useFormatter, useTranslations } from 'next-intl'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CURRENCY } from '@/lib/constants'
import type { SalesByMonth } from '@/lib/actions/admin-order.actions'

// Revenue per month as bars (one series: no legend needed).
// Colours come from the theme (--chart-1: copper in light, a deeper gold in
// dark mode, both checked for contrast against the card), so dark mode works.
// Screen readers get a short summary and the full numbers as a hidden table.
const Charts = ({ salesByMonth }: { salesByMonth: SalesByMonth }) => {
	const t = useTranslations('Admin.dashboard')
	const format = useFormatter()

	// 'YYYY-MM' → "Dez. 26" / "Dec 26" in the current language
	const monthLabel = (month: string, style: 'short' | 'long' = 'short') =>
		format.dateTime(new Date(`${month}-01T00:00:00Z`), {
			month: style,
			year: style === 'short' ? '2-digit' : 'numeric',
			timeZone: 'UTC',
		})
	const euros = (value: number) =>
		format.number(value, { style: 'currency', currency: CURRENCY, maximumFractionDigits: 0 })
	const eurosExact = (value: number) =>
		format.number(value, { style: 'currency', currency: CURRENCY })

	const best = salesByMonth.reduce((a, b) => (b.total > a.total ? b : a))
	if (best.total === 0) {
		return <p className='py-16 text-center text-sm text-muted-foreground'>{t('noSales')}</p>
	}

	return (
		<figure>
			<div
				role='img'
				aria-label={t('chartSummary', {
					best: eurosExact(best.total),
					month: monthLabel(best.month, 'long'),
				})}
			>
				<ResponsiveContainer width='100%' height={300}>
					<BarChart data={salesByMonth} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
						{/* Recessive grid: horizontal lines only, in the border colour */}
						<CartesianGrid vertical={false} stroke='var(--border)' />
						<XAxis
							dataKey='month'
							tickFormatter={(month: string) => monthLabel(month)}
							tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
							tickLine={false}
							axisLine={false}
							interval='preserveStartEnd'
						/>
						<YAxis
							tickFormatter={euros}
							tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
							tickLine={false}
							axisLine={false}
							width={72}
						/>
						<Tooltip
							cursor={{ fill: 'var(--muted)', stroke: 'none' }}
							content={({ active, payload }) => {
								const row = payload?.[0]?.payload as SalesByMonth[number] | undefined
								if (!active || !row) return null
								return (
									<div className='rounded-lg border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md'>
										<p className='text-muted-foreground'>{monthLabel(row.month, 'long')}</p>
										<p className='font-semibold tabular-nums'>{eurosExact(row.total)}</p>
									</div>
								)
							}}
						/>
						{/* Thin bars with a 4px rounded top, anchored to the baseline */}
						<Bar dataKey='total' fill='var(--chart-1)' radius={[4, 4, 0, 0]} maxBarSize={40} />
					</BarChart>
				</ResponsiveContainer>
			</div>

			{/* The same numbers as a table, for screen readers */}
			<table className='sr-only'>
				<caption>{t('revenueByMonth')}</caption>
				<thead>
					<tr>
						<th scope='col'>{t('month')}</th>
						<th scope='col'>{t('revenue')}</th>
					</tr>
				</thead>
				<tbody>
					{salesByMonth.map((row) => (
						<tr key={row.month}>
							<td>{monthLabel(row.month, 'long')}</td>
							<td>{eurosExact(row.total)}</td>
						</tr>
					))}
				</tbody>
			</table>
		</figure>
	)
}

export default Charts
