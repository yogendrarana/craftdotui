"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const ITEMS = ["One", "Two", "Three", "Four", "Five", "Six"];

export default function Particle() {
	return (
		<div className="flex w-full max-w-lg flex-col gap-4">
			<Marquee gap={5} fade duration={16}>
				{ITEMS.map((item) => (
					<span
						key={item}
						className="rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground"
					>
						{item}
					</span>
				))}
			</Marquee>
			<Marquee gap={32} fade duration={16}>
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
