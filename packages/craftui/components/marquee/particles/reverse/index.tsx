"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const TAGS = [
	"Design Systems",
	"Accessibility",
	"Tokens",
	"Motion",
	"Typography",
	"Primitives",
];

export default function Particle() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-3">
			<Marquee duration={22} fade>
				{TAGS.map((tag) => (
					<span
						key={tag}
						className="rounded-full border border-border bg-muted/50 px-3.5 py-1 text-xs font-medium text-foreground"
					>
						{tag}
					</span>
				))}
			</Marquee>
			<Marquee duration={22} reverse fade>
				{TAGS.map((tag) => (
					<span
						key={tag}
						className="rounded-full border border-border bg-muted/50 px-3.5 py-1 text-xs font-medium text-foreground"
					>
						{tag}
					</span>
				))}
			</Marquee>
		</div>
	);
}
