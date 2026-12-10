"use client";

import { cn } from "cn";
import { useRender } from "@base-ui/react/use-render";
import { mergeProps } from "@base-ui/react/merge-props";

/* -------------------------------------------------------------------------- */
/* Frame Root                                                                 */
/* -------------------------------------------------------------------------- */

export interface FrameRootProps extends useRender.ComponentProps<"div"> {}

function FrameRoot({ className, render, ...props }: FrameRootProps) {
	const defaultProps = {
		"data-slot": "frame",
		className: cn(
			"relative flex flex-col gap-1 rounded-2xl border border-border/60 bg-muted/50 p-1",
			className,
		),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Frame Panel                                                                */
/* -------------------------------------------------------------------------- */

export interface FramePanelProps extends useRender.ComponentProps<"div"> {}

function FramePanel({ className, render, ...props }: FramePanelProps) {
	const defaultProps = {
		"data-slot": "frame-panel",
		className: cn(
			"relative rounded-xl border border-border bg-card p-5 text-card-foreground shadow-xs",
			className,
		),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Frame Header                                                               */
/* -------------------------------------------------------------------------- */

export interface FrameHeaderProps extends useRender.ComponentProps<"div"> {}

function FrameHeader({ className, render, ...props }: FrameHeaderProps) {
	const defaultProps = {
		"data-slot": "frame-header",
		className: cn("flex flex-col gap-1 px-4 py-3", className),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Frame Title                                                                */
/* -------------------------------------------------------------------------- */

export interface FrameTitleProps extends useRender.ComponentProps<"div"> {}

function FrameTitle({ className, render, ...props }: FrameTitleProps) {
	const defaultProps = {
		"data-slot": "frame-title",
		className: cn(
			"text-sm leading-none font-semibold text-foreground",
			className,
		),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Frame Description                                                          */
/* -------------------------------------------------------------------------- */

export interface FrameDescriptionProps
	extends useRender.ComponentProps<"div"> {}

function FrameDescription({
	className,
	render,
	...props
}: FrameDescriptionProps) {
	const defaultProps = {
		"data-slot": "frame-description",
		className: cn("text-sm text-muted-foreground", className),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Frame Footer                                                               */
/* -------------------------------------------------------------------------- */

export interface FrameFooterProps extends useRender.ComponentProps<"div"> {}

function FrameFooter({ className, render, ...props }: FrameFooterProps) {
	const defaultProps = {
		"data-slot": "frame-footer",
		className: cn("flex items-center px-4 py-3", className),
	};

	return useRender({
		defaultTagName: "div",
		props: mergeProps<"div">(defaultProps, props),
		render,
	});
}

/* -------------------------------------------------------------------------- */
/* Exports                                                                    */
/* -------------------------------------------------------------------------- */

export const Frame = Object.assign(FrameRoot, {
	Root: FrameRoot,
	Panel: FramePanel,
	Header: FrameHeader,
	Title: FrameTitle,
	Description: FrameDescription,
	Footer: FrameFooter,
});

export {
	FrameRoot,
	FramePanel,
	FrameHeader,
	FrameTitle,
	FrameDescription,
	FrameFooter,
};
