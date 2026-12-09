// The Instagram glyph (lucide-react no longer ships brand icons).
// Drawn with currentColor, so it takes the text color like the other icons.
const InstagramIcon = ({ className }: { className?: string }) => (
	<svg
		viewBox='0 0 24 24'
		fill='none'
		stroke='currentColor'
		strokeWidth='2'
		strokeLinecap='round'
		strokeLinejoin='round'
		aria-hidden
		className={className}
	>
		<rect x='2' y='2' width='20' height='20' rx='5' />
		<circle cx='12' cy='12' r='4' />
		<circle cx='17.5' cy='6.5' r='0.5' fill='currentColor' />
	</svg>
)

export default InstagramIcon
