"use client";

import type * as React from "react";
import { cn } from "cn";

/* -------------------------------------------------------------------------- */
/* Types                                                                      */
/* -------------------------------------------------------------------------- */

export type MarqueeOrientation = "horizontal" | "vertical";
export type MarqueeDirection = "left" | "right" | "up" | "down";

export interface MarqueeProps extends React.HTMLAttributes<HTMLDivElement> {
	/** Content to scroll inside the marquee */
	children: React.ReactNode;
	/** Scroll axis orientation */
	orientation?: MarqueeOrientation;
	/** Reverses the scroll direction along the active orientation */
	reverse?: boolean;
	/** Explicit scroll direction (overrides `orientation` & `reverse` if provided) */
	direction?: MarqueeDirection;
	/** Duration of one full scroll cycle in seconds */
	duration?: number;
	/** Number of duplicated tracks rendered for seamless looping */
	repeat?: number;
	/** Spacing between items (number in px or CSS length string) */
	gap?: number | string;
	/** Pauses scrolling while hovering over the marquee */
	pauseOnHover?: boolean;
	/** Programmatically pauses or resumes the marquee */
	paused?: boolean;
	/** Applies a smooth gradient mask fade to the leading and trailing edges */
	fade?: boolean;
	/** Size of the edge fade mask (number in px or CSS length/percentage) */
	fadeSize?: number | string;
	/** Additional class name for each scrolling track */
	trackClassName?: string;
}

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function toCssLength(value: number | string): string {
	return typeof value === "number" ? `${value}px` : value;
}

/* -------------------------------------------------------------------------- */
/* Marquee Component                                                          */
/* -------------------------------------------------------------------------- */

export function Marquee({
	children,
	orientation = "horizontal",
	reverse = false,
	direction,
	duration = 20,
	repeat = 4,
	gap = 16,
	pauseOnHover = true,
	paused = false,
	fade = false,
	fadeSize = "10%",
	className,
	trackClassName,
	style,
	...props
}: MarqueeProps): React.ReactElement {
	const resolvedOrientation: MarqueeOrientation =
		direction === "up" || direction === "down"
			? "vertical"
			: direction === "left" || direction === "right"
				? "horizontal"
				: orientation;

	const isReverse =
		direction === "right" || direction === "down"
			? true
			: direction === "left" || direction === "up"
				? false
				: reverse;

	const isVertical = resolvedOrientation === "vertical";
	const fadeValue = toCssLength(fadeSize);
	const maskImage = fade
		? isVertical
			? `linear-gradient(to bottom, transparent, black ${fadeValue}, black calc(100% - ${fadeValue}), transparent)`
			: `linear-gradient(to right, transparent, black ${fadeValue}, black calc(100% - ${fadeValue}), transparent)`
		: undefined;

	return (
		<div
			{...props}
			data-slot="marquee"
			data-orientation={resolvedOrientation}
			data-paused={paused || undefined}
			style={
				{
					"--duration": `${duration}s`,
					"--gap": toCssLength(gap),
					...(maskImage
						? {
								maskImage,
								WebkitMaskImage: maskImage,
							}
						: {}),
					...style,
				} as React.CSSProperties
			}
			className={cn(
				"group relative flex overflow-hidden gap-(--gap)",
				isVertical ? "flex-col" : "flex-row",
				className,
			)}
		>
			{Array.from({ length: repeat }).map((_, index) => (
				<div
					key={index}
					aria-hidden={index > 0 || undefined}
					data-slot="marquee-track"
					style={{
						animationDirection: isReverse ? "reverse" : "normal",
						...(paused ? { animationPlayState: "paused" } : {}),
					}}
					className={cn(
						"flex shrink-0 items-center gap-(--gap) text-foreground motion-reduce:animate-none",
						isVertical
							? "flex-col h-max animate-[marquee-y_var(--duration)_linear_infinite]"
							: "flex-row w-max animate-[marquee-x_var(--duration)_linear_infinite]",
						pauseOnHover &&
							!paused &&
							"group-hover:[animation-play-state:paused]",
						trackClassName,
					)}
				>
					{children}
				</div>
			))}

			<style>
				{`
					@keyframes marquee-x {
						0% { transform: translateX(0); }
						100% { transform: translateX(calc(-100% - var(--gap))); }
					}

					@keyframes marquee-y {
						0% { transform: translateY(0); }
						100% { transform: translateY(calc(-100% - var(--gap))); }
					}
				`}
			</style>
		</div>
	);
}

export default Marquee;
