import { ChevronsUpDown } from "lucide-react";
import {
	CollapsibleRoot,
	CollapsiblePanel,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";

const keys = ["alien-bean-pasta", "wild-irish-burrito", "horse-battery-staple"];

export default function Particle() {
	return (
		<CollapsibleRoot className="w-full max-w-xs">
			<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
				<span>Show Recovery Keys</span>
				<CollapsibleIcon className="text-muted-foreground">
					<ChevronsUpDown />
				</CollapsibleIcon>
			</CollapsibleTrigger>
			<CollapsiblePanel>
				<div className="mt-2 flex flex-col gap-1.5">
					{keys.map((key) => (
						<div
							key={key}
							className="rounded-md border border-border bg-muted/40 px-3 py-1.5 font-mono text-xs text-foreground"
						>
							{key}
						</div>
					))}
				</div>
			</CollapsiblePanel>
		</CollapsibleRoot>
	);
}
