"use client";

import { Marquee } from "@craftdotui/craftui/components/marquee";

const REVIEWS = [
	{ name: "Ava", handle: "@ava_dev", body: "Super clean primitives." },
	{ name: "Liam", handle: "@liam_ui", body: "Zero-effort theming." },
	{ name: "Maya", handle: "@maya_ts", body: "Accessible out of the box." },
	{ name: "Noah", handle: "@noah_css", body: "Copy-paste workflow is fast." },
];

export default function Particle() {
	return (
		<div className="flex h-64 w-full max-w-md gap-4 overflow-hidden">
			<Marquee
				orientation="vertical"
				fade
				duration={18}
				className="h-full flex-1"
			>
				{REVIEWS.map((review) => (
					<div
						key={review.handle}
						className="w-full rounded-lg border border-border bg-card p-3 text-xs shadow-xs"
					>
						<p className="font-medium text-foreground">
							{review.name}
						</p>
						<p className="text-muted-foreground">{review.body}</p>
					</div>
				))}
			</Marquee>
			<Marquee
				orientation="vertical"
				reverse
				fade
				duration={18}
				className="h-full flex-1"
			>
				{REVIEWS.map((review) => (
					<div
						key={review.handle}
						className="w-full rounded-lg border border-border bg-card p-3 text-xs shadow-xs"
					>
						<p className="font-medium text-foreground">
							{review.name}
						</p>
						<p className="text-muted-foreground">{review.body}</p>
					</div>
				))}
			</Marquee>
		</div>
	);
}
