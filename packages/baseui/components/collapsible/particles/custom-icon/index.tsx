import { ArrowRight, Plus } from "lucide-react";
import {
	CollapsibleRoot,
	CollapsiblePanel,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";

export default function Particle() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-3">
			<CollapsibleRoot>
				<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
					<span>Rotate 45deg (Plus Icon)</span>
					<CollapsibleIcon rotation={45}>
						<Plus />
					</CollapsibleIcon>
				</CollapsibleTrigger>
				<CollapsiblePanel>
					<div className="mt-2 rounded-md border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
						Pass{" "}
						<code className="font-mono text-foreground">
							rotation=&#123;45&#125;
						</code>{" "}
						to turn a plus icon into a close indicator when open.
					</div>
				</CollapsiblePanel>
			</CollapsibleRoot>

			<CollapsibleRoot>
				<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
					<span>Rotate 90deg (Arrow Icon)</span>
					<CollapsibleIcon rotation={90}>
						<ArrowRight />
					</CollapsibleIcon>
				</CollapsibleTrigger>
				<CollapsiblePanel>
					<div className="mt-2 rounded-md border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
						Pass{" "}
						<code className="font-mono text-foreground">
							rotation=&#123;90&#125;
						</code>{" "}
						to rotate directional icons when open.
					</div>
				</CollapsiblePanel>
			</CollapsibleRoot>
		</div>
	);
}
