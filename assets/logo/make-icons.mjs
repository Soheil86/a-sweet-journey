import fs from 'node:fs'
import sharp from 'sharp'
// Run from the project root: node assets/logo/make-icons.mjs
const S = 'assets/logo'
const BG = [140, 74, 40],
	FG = [250, 236, 214]

// Copper rounded square with the cream flower. Small icons: bigger, bolder flower.
async function icon(N, { fill, boost, radius = 0.22 }) {
	const inner = Math.round(N * fill)
	const { data, info } = await sharp(`${S}/flower.png`)
		.resize(inner, inner, { kernel: 'lanczos3' })
		.raw()
		.toBuffer({ resolveWithObject: true })
	for (let i = 0; i < data.length; i += 4) {
		data[i] = FG[0]
		data[i + 1] = FG[1]
		data[i + 2] = FG[2]
		data[i + 3] = Math.min(255, Math.round(data[i + 3] * boost))
	}
	const flower = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
		.png()
		.toBuffer()
	const bg = Buffer.from(
		`<svg width="${N}" height="${N}"><rect width="${N}" height="${N}" rx="${N * radius}" fill="rgb(${BG.join(',')})"/></svg>`,
	)
	return sharp(bg)
		.composite([{ input: flower, gravity: 'center' }])
		.png()
		.toBuffer()
}

;(async () => {
	// app/icon.png (modern browsers) and app/apple-icon.png (iPhone home screen, no transparency, square)
	fs.writeFileSync('app/icon.png', await icon(512, { fill: 0.78, boost: 1.2 }))
	fs.writeFileSync(
		'app/apple-icon.png',
		await sharp(await icon(180, { fill: 0.74, boost: 1.3, radius: 0 }))
			.flatten({ background: { r: BG[0], g: BG[1], b: BG[2] } })
			.png()
			.toBuffer(),
	)

	// app/favicon.ico with 16, 32 and 48 px images (an ICO file can hold PNGs directly)
	const pngs = [
		await icon(16, { fill: 0.92, boost: 2.4 }),
		await icon(32, { fill: 0.88, boost: 1.9 }),
		await icon(48, { fill: 0.84, boost: 1.6 }),
	]
	const sizes = [16, 32, 48]
	const header = Buffer.alloc(6)
	header.writeUInt16LE(0, 0)
	header.writeUInt16LE(1, 2)
	header.writeUInt16LE(pngs.length, 4)
	let offset = 6 + 16 * pngs.length
	const entries = pngs.map((png, i) => {
		const e = Buffer.alloc(16)
		e.writeUInt8(sizes[i], 0)
		e.writeUInt8(sizes[i], 1)
		e.writeUInt8(0, 2)
		e.writeUInt8(0, 3)
		e.writeUInt16LE(1, 4)
		e.writeUInt16LE(32, 6)
		e.writeUInt32LE(png.length, 8)
		e.writeUInt32LE(offset, 12)
		offset += png.length
		return e
	})
	fs.writeFileSync('app/favicon.ico', Buffer.concat([header, ...entries, ...pngs]))
})()
