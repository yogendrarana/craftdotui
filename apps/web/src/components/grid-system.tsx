import type * as React from "react";
import { cn } from "@/lib/utils";

export function HatchSeparator({
	height = "md",
	className,
}: {
	height?: "sm" | "md";
	className?: string;
}) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"w-full border-b border-border bg-background",
				className,
			)}
		>
			<div
				className={cn(
					"max-w-8xl mx-auto border-x border-border bg-hatch relative",
					height === "sm" ? "h-6" : "h-8",
				)}
			/>
		</div>
	);
}

export function InlineHatchBar({
	height = "sm",
	className,
}: {
	height?: "sm" | "md";
	className?: string;
}) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"w-full border-b border-border bg-hatch relative",
				height === "sm" ? "h-6" : "h-8",
				className,
			)}
		/>
	);
}

export function RailSection({
	as: Component = "section",
	children,
	className,
	railClassName,
}: {
	as?: React.ElementType;
	children: React.ReactNode;
	className?: string;
	railClassName?: string;
}) {
	return (
		<Component
			className={cn(
				"w-full border-b border-border bg-background",
				className,
			)}
		>
			<div
				className={cn(
					"max-w-8xl mx-auto border-x border-border relative",
					railClassName,
				)}
			>
				{children}
			</div>
		</Component>
	);
}

export function SectionHeader({
	title,
	badge,
	description,
	className,
}: {
	title: string;
	badge?: string;
	description?: string;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"relative border-b border-border bg-muted/40 px-6 sm:px-8 py-4 flex items-center justify-between gap-4",
				className,
			)}
		>
			<div className="flex items-center gap-3">
				<h2 className="text-base font-semibold tracking-tight text-foreground">
					{title}
				</h2>
				{description && (
					<span className="hidden sm:inline-block text-xs text-muted-foreground">
						{description}
					</span>
				)}
			</div>
			{badge && (
				<span className="rounded-sm border border-border bg-background px-2 py-0.5 text-[11px] font-mono uppercase tracking-wider text-muted-foreground">
					{badge}
				</span>
			)}
		</div>
	);
}
