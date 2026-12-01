import { notFound } from 'next/navigation'

// Sends unknown URLs (e.g. /en/does-not-exist) to the translated not-found page
export default function CatchAllPage() {
	notFound()
}
