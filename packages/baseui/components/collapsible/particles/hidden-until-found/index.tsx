import { Search, ShieldAlert } from "lucide-react";
import {
	CollapsiblePanel,
	CollapsibleRoot,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";

export default function Particle() {
	return (
		<div className="flex w-full max-w-sm flex-col gap-3">
			<p className="text-xs leading-relaxed text-muted-foreground">
				Press{" "}
				<kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
					Cmd+F
				</kbd>{" "}
				or{" "}
				<kbd className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
					Ctrl+F
				</kbd>{" "}
				and search for{" "}
				<strong className="font-medium text-foreground">
					&quot;quantum-encryption-key&quot;
				</strong>{" "}
				to reveal the hidden panel.
			</p>

			<CollapsibleRoot>
				<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
					<span className="flex items-center gap-2">
						<Search className="size-4 text-muted-foreground" />
						<span>Searchable Security Policies</span>
					</span>
					<CollapsibleIcon rotation={90} />
				</CollapsibleTrigger>
				<CollapsiblePanel hiddenUntilFound>
					<div className="mt-2 flex flex-col gap-2 rounded-md border border-border bg-muted/30 p-3 text-xs leading-relaxed text-muted-foreground">
						<div className="flex items-center gap-1.5 font-medium text-foreground">
							<ShieldAlert className="size-4 text-amber-500" />
							<span>Zero-Trust Architecture Spec</span>
						</div>
						<p>
							All data payloads in transit must be signed with{" "}
							<code className="font-mono font-medium text-foreground">
								quantum-encryption-key
							</code>{" "}
							prior to network egress.
						</p>
					</div>
				</CollapsiblePanel>
			</CollapsibleRoot>
		</div>
	);
}
