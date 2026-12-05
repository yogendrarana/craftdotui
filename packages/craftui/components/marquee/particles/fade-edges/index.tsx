"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const ITEMS = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta"];

export default function Particle() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-4">
			<Marquee fade fadeSize="20%" duration={16}>
				{ITEMS.map((item) => (
					<div
						key={item}
						className="rounded-md border border-border bg-card px-4 py-2 text-sm text-foreground"
					>
						{item}
					</div>
				))}
			</Marquee>
			<Marquee fade={false} duration={16}>
				{ITEMS.map((item) => (
					<div
						key={item}
						className="rounded-md border border-border bg-card px-4 py-2 text-sm text-foreground"
					>
						{item}
					</div>
				))}
			</Marquee>
		</div>
	);
}
