"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const CARDS = [
	{ title: "Hover me", desc: "Scrolling pauses while hovered." },
	{ title: "Smooth loop", desc: "Zero-jump CSS keyframe track." },
	{ title: "Accessible", desc: "Respects reduced motion." },
	{ title: "Composable", desc: "Render any JSX inside." },
];

export default function Particle() {
	return (
		<Marquee
			pauseOnHover
			fade
			duration={18}
			className="w-full max-w-lg"
			trackClassName="items-stretch"
		>
			{CARDS.map((card) => (
				<div
					key={card.title}
					className="flex h-20 w-48 flex-col justify-between rounded-lg border border-border bg-card p-3 shadow-xs transition-colors hover:border-foreground/30"
				>
					<p className="text-sm font-medium text-foreground">
						{card.title}
					</p>
					<p className="text-xs text-muted-foreground">{card.desc}</p>
				</div>
			))}
		</Marquee>
	);
}
