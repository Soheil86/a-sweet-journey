// Checks that every messages/*.json file has the same keys as messages/en.json,
// that no translation is empty, and that placeholders like {year} match.
// Run with: npm run i18n:check
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MESSAGES_DIR = join(import.meta.dirname, '..', 'messages')
const SOURCE = 'en'

// { Header: { cart: 'Cart' } } -> { 'Header.cart': 'Cart' }
function flatten(obj, prefix = '') {
	const out = {}
	for (const [key, value] of Object.entries(obj)) {
		const path = prefix ? `${prefix}.${key}` : key
		if (value && typeof value === 'object') Object.assign(out, flatten(value, path))
		else out[path] = value
	}
	return out
}

// Top-level ICU arguments: "{year} {appName}" -> year, appName
// ("{locale, select, en {English} ...}" -> locale; the option texts are ignored)
function placeholders(text) {
	const names = new Set()
	let depth = 0
	for (let i = 0; i < text.length; i++) {
		if (text[i] === '{') {
			if (depth === 0) {
				const match = /^\{\s*(\w+)/.exec(text.slice(i))
				if (match) names.add(match[1])
			}
			depth++
		} else if (text[i] === '}') depth--
	}
	return [...names].sort().join(', ')
}

function load(locale) {
	const file = join(MESSAGES_DIR, `${locale}.json`)
	try {
		return flatten(JSON.parse(readFileSync(file, 'utf8')))
	} catch (err) {
		console.error(`✖ messages/${locale}.json: ${err.message}`)
		process.exit(1)
	}
}

const source = load(SOURCE)
const locales = readdirSync(MESSAGES_DIR)
	.filter((f) => f.endsWith('.json'))
	.map((f) => f.replace(/\.json$/, ''))

let problems = 0
const report = (locale, msg) => {
	console.error(`  ${locale}: ${msg}`)
	problems++
}

for (const locale of locales) {
	const target = locale === SOURCE ? source : load(locale)

	for (const [key, value] of Object.entries(target)) {
		if (typeof value !== 'string' || value.trim() === '')
			report(locale, `empty translation   ${key}`)
	}
	if (locale === SOURCE) continue

	for (const key of Object.keys(source)) {
		if (!(key in target)) report(locale, `missing key         ${key}`)
		else if (placeholders(source[key]) !== placeholders(String(target[key])))
			report(
				locale,
				`placeholder mismatch ${key}  (${SOURCE}: {${placeholders(source[key])}}  ${locale}: {${placeholders(String(target[key]))}})`,
			)
	}
	for (const key of Object.keys(target)) {
		if (!(key in source)) report(locale, `extra key (not in ${SOURCE}.json)  ${key}`)
	}
}

if (problems > 0) {
	console.error(`\n✖ ${problems} translation problem(s) found`)
	process.exit(1)
}
console.log(`✔ Translations OK (${locales.join(', ')}: ${Object.keys(source).length} keys each)`)
