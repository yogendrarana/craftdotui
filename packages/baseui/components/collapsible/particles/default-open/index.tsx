import {
	CollapsibleRoot,
	CollapsiblePanel,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";

export default function Particle() {
	return (
		<CollapsibleRoot defaultOpen className="w-full max-w-sm">
			<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
				<span>API Configuration</span>
				<CollapsibleIcon rotation={90} />
			</CollapsibleTrigger>
			<CollapsiblePanel>
				<div className="mt-2 flex flex-col gap-2 rounded-md border border-border bg-card p-3 text-xs text-muted-foreground">
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-foreground">
							Endpoint
						</span>
						<code className="font-mono text-foreground">
							https://api.craftdotui.com/v1
						</code>
					</div>
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-foreground">
							Timeout
						</span>
						<span>5000ms</span>
					</div>
					<div className="flex items-center justify-between gap-2">
						<span className="font-medium text-foreground">
							Environment
						</span>
						<span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-medium text-emerald-600 dark:text-emerald-400">
							Production
						</span>
					</div>
				</div>
			</CollapsiblePanel>
		</CollapsibleRoot>
	);
}
