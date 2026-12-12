import sharp from 'sharp'
const [, , input, outLight, outDark, outPreview] = process.argv
;(async () => {
	const { data, info } = await sharp(input)
		.removeAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true })
	const { width: W, height: H } = info
	const N = W * H
	const lum = new Float32Array(N)
	for (let p = 0; p < N; p++)
		lum[p] = 0.2126 * data[p * 3] + 0.7152 * data[p * 3 + 1] + 0.0722 * data[p * 3 + 2]

	// 1. Local paper colour: per 32px block take the 70th-percentile-bright pixel (ink is the dark minority)
	const B = 32,
		GW = Math.ceil(W / B),
		GH = Math.ceil(H / B)
	const grid = new Float32Array(GW * GH * 4) // r,g,b,L
	for (let gy = 0; gy < GH; gy++)
		for (let gx = 0; gx < GW; gx++) {
			const px = []
			for (let y = gy * B; y < Math.min(H, gy * B + B); y++)
				for (let x = gx * B; x < Math.min(W, gx * B + B); x++) px.push(y * W + x)
			px.sort((a, b) => lum[a] - lum[b])
			// average the 60-90th percentile pixels: robust paper estimate
			let r = 0,
				g = 0,
				b = 0,
				l = 0,
				n = 0
			for (let k = Math.floor(px.length * 0.6); k < Math.floor(px.length * 0.9); k++) {
				const p = px[k]
				r += data[p * 3]
				g += data[p * 3 + 1]
				b += data[p * 3 + 2]
				l += lum[p]
				n++
			}
			const o = (gy * GW + gx) * 4
			grid[o] = r / n
			grid[o + 1] = g / n
			grid[o + 2] = b / n
			grid[o + 3] = l / n
		}
	// smooth the grid a little (3x3 average, twice)
	for (let pass = 0; pass < 2; pass++) {
		const copy = grid.slice()
		for (let gy = 0; gy < GH; gy++)
			for (let gx = 0; gx < GW; gx++)
				for (let c = 0; c < 4; c++) {
					let s = 0,
						n = 0
					for (let dy = -1; dy <= 1; dy++)
						for (let dx = -1; dx <= 1; dx++) {
							const x = gx + dx,
								y = gy + dy
							if (x >= 0 && y >= 0 && x < GW && y < GH) {
								s += copy[(y * GW + x) * 4 + c]
								n++
							}
						}
					grid[(gy * GW + gx) * 4 + c] = s / n
				}
	}
	const bgAt = (x, y, c) => {
		// bilinear
		const fx = Math.min(Math.max(x / B - 0.5, 0), GW - 1),
			fy = Math.min(Math.max(y / B - 0.5, 0), GH - 1)
		const x0 = Math.floor(fx),
			y0 = Math.floor(fy),
			x1 = Math.min(x0 + 1, GW - 1),
			y1 = Math.min(y0 + 1, GH - 1),
			tx = fx - x0,
			ty = fy - y0
		const v = (gx, gy) => grid[(gy * GW + gx) * 4 + c]
		return (
			(v(x0, y0) * (1 - tx) + v(x1, y0) * tx) * (1 - ty) +
			(v(x0, y1) * (1 - tx) + v(x1, y1) * tx) * ty
		)
	}

	// 2. Alpha from how much darker than the local paper a pixel is
	const T0 = 18,
		T1 = 95 // below T0: paper texture; above T1: solid ink
	const alpha = new Float32Array(N)
	for (let y = 0; y < H; y++)
		for (let x = 0; x < W; x++) {
			const p = y * W + x,
				d = bgAt(x, y, 3) - lum[p]
			const a = Math.min(1, Math.max(0, (d - T0) / (T1 - T0)))
			alpha[p] = a * a * (3 - 2 * a) // smoothstep: soft, clean edges
		}

	// 3. Remove specks: small isolated blobs that are paper fibres, not lettering
	const seen = new Uint8Array(N),
		stack = []
	for (let s = 0; s < N; s++) {
		if (seen[s] || alpha[s] < 0.05) continue
		const comp = []
		stack.push(s)
		seen[s] = 1
		let maxA = 0
		while (stack.length) {
			const p = stack.pop()
			comp.push(p)
			maxA = Math.max(maxA, alpha[p])
			const x = p % W,
				y = (p - x) / W
			for (let dy = -1; dy <= 1; dy++)
				for (let dx = -1; dx <= 1; dx++) {
					const nx = x + dx,
						ny = y + dy
					if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue
					const q = ny * W + nx
					if (!seen[q] && alpha[q] >= 0.05) {
						seen[q] = 1
						stack.push(q)
					}
				}
		}
		if (comp.length < 12 || (comp.length < 40 && maxA < 0.5)) for (const p of comp) alpha[p] = 0
	}

	// 4. Colour: an even copper tone with a subtle light-to-dark gradient taken from the
	//    original shading, blurred so the paper texture doesn't show inside the letters
	const blurred = await sharp(Buffer.from(Uint8Array.from(lum, (v) => Math.round(v))), {
		raw: { width: W, height: H, channels: 1 },
	})
		.blur(2.5)
		.raw()
		.toBuffer()
	const light = Buffer.alloc(N * 4),
		dark = Buffer.alloc(N * 4)
	const mixRgb = (from, to, t) => from.map((v, c) => Math.round(v + (to[c] - v) * t))
	const DEEP = [104, 44, 18],
		COPPER = [150, 84, 50] // light mode: deep brown → copper
	const GOLD = [214, 170, 128],
		CREAM = [238, 212, 180] // dark mode: gold → cream
	for (let p = 0; p < N; p++) {
		const a = alpha[p]
		if (a === 0) continue
		// where the blurred original is lighter, use the lighter end of the gradient
		const t = Math.min(1, Math.max(0, (blurred[p] - 60) / 140))
		const l = mixRgb(DEEP, COPPER, t),
			d = mixRgb(GOLD, CREAM, t)
		for (let c = 0; c < 3; c++) {
			light[p * 4 + c] = l[c]
			dark[p * 4 + c] = d[c]
		}
		light[p * 4 + 3] = dark[p * 4 + 3] = Math.round(a * 255)
	}

	// 5. Crop tightly around the lettering, with a small margin
	let minX = W,
		minY = H,
		maxX = 0,
		maxY = 0
	for (let p = 0; p < N; p++)
		if (alpha[p] > 0.1) {
			const x = p % W,
				y = (p - x) / W
			minX = Math.min(minX, x)
			maxX = Math.max(maxX, x)
			minY = Math.min(minY, y)
			maxY = Math.max(maxY, y)
		}
	const M = 8
	const crop = { left: Math.max(0, minX - M), top: Math.max(0, minY - M) }
	crop.width = Math.min(W, maxX + M + 1) - crop.left
	crop.height = Math.min(H, maxY + M + 1) - crop.top
	console.log('crop', crop)
	const save = (buf, out) =>
		sharp(buf, { raw: { width: W, height: H, channels: 4 } })
			.extract(crop)
			.png({ compressionLevel: 9 })
			.toFile(out)
	await save(light, outLight)
	await save(dark, outDark)

	// Preview: light logo on white and dark logo on near-black, side by side
	const lw = await sharp(outLight).flatten({ background: '#ffffff' }).toBuffer()
	const dk = await sharp(outDark).flatten({ background: '#1a1a1a' }).toBuffer()
	await sharp({
		create: { width: crop.width, height: crop.height * 2, channels: 3, background: '#fff' },
	})
		.composite([
			{ input: lw, top: 0, left: 0 },
			{ input: dk, top: crop.height, left: 0 },
		])
		.png()
		.toFile(outPreview)
})()
