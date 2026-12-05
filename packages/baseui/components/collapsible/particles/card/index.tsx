import { GitBranch, GitCommit, Star, Tag } from "lucide-react";
import {
	CollapsibleRoot,
	CollapsiblePanel,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";

export default function Particle() {
	return (
		<CollapsibleRoot className="w-full max-w-md rounded-lg border border-border bg-card text-card-foreground shadow-xs">
			<div className="flex items-start justify-between gap-4 p-4">
				<div className="flex flex-col gap-1">
					<div className="flex items-center gap-2">
						<span className="text-sm font-semibold text-foreground">
							@craftdotui/baseui
						</span>
						<span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
							v0.1.0
						</span>
					</div>
					<p className="text-xs text-muted-foreground">
						Accessible React primitives styled with Tailwind CSS.
					</p>
				</div>

				<div className="flex items-center gap-1 text-xs text-muted-foreground">
					<Star className="size-3.5 fill-amber-400 text-amber-400" />
					<span>1.2k</span>
				</div>
			</div>

			<div className="flex items-center justify-between border-t border-border px-4 py-2.5">
				<div className="flex items-center gap-3 text-xs text-muted-foreground">
					<span className="flex items-center gap-1">
						<GitBranch className="size-3.5" /> main
					</span>
					<span className="flex items-center gap-1">
						<Tag className="size-3.5" /> latest
					</span>
				</div>

				<CollapsibleTrigger className="text-xs font-medium text-muted-foreground hover:text-foreground">
					<span>Recent commits</span>
					<CollapsibleIcon rotation={90} className="size-3.5" />
				</CollapsibleTrigger>
			</div>

			<CollapsiblePanel>
				<div className="border-t border-border bg-muted/30 p-3">
					<div className="flex flex-col gap-2 text-xs text-muted-foreground">
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-2 truncate">
								<GitCommit className="size-3.5 shrink-0 text-primary" />
								<span className="truncate font-mono text-foreground">
									feat(collapsible): add rotation prop
								</span>
							</div>
							<span className="shrink-0 text-muted-foreground">
								just now
							</span>
						</div>
						<div className="flex items-center justify-between gap-2">
							<div className="flex items-center gap-2 truncate">
								<GitCommit className="size-3.5 shrink-0 text-muted-foreground" />
								<span className="truncate font-mono">
									docs(collapsible): update demos
								</span>
							</div>
							<span className="shrink-0 text-muted-foreground">
								1h ago
							</span>
						</div>
					</div>
				</div>
			</CollapsiblePanel>
		</CollapsibleRoot>
	);
}
