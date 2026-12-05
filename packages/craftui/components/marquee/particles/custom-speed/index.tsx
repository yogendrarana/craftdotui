"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const ITEMS = ["Fast", "Steady", "Smooth", "Linear", "Infinite"];

export default function Particle() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-4">
			<Marquee duration={8} fade>
				{ITEMS.map((item) => (
					<span
						key={item}
						className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
					>
						{item}
					</span>
				))}
			</Marquee>
			<Marquee duration={35} fade>
				{ITEMS.map((item) => (
					<span
						key={item}
						className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
					>
						{item}
					</span>
				))}
			</Marquee>
		</div>
	);
}
