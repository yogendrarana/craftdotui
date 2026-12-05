"use client";

import { useState } from "react";
import { FolderGit2, Sparkles } from "lucide-react";
import {
	CollapsibleRoot,
	CollapsiblePanel,
	CollapsibleTrigger,
	CollapsibleIcon,
} from "@craftdotui/baseui/components/collapsible";
import { Button } from "@craftdotui/baseui/components/button";

export default function Particle() {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<div className="flex w-full max-w-sm flex-col gap-3">
			<div className="flex items-center justify-between gap-2">
				<span className="text-xs text-muted-foreground">
					State: {isOpen ? "Open" : "Closed"}
				</span>
				<Button
					onClick={() => setIsOpen((prev) => !prev)}
					variant="outline"
					size="xs"
				>
					{isOpen ? "Collapse" : "Expand"}
				</Button>
			</div>

			<CollapsibleRoot open={isOpen} onOpenChange={setIsOpen}>
				<CollapsibleTrigger className="rounded-md border border-border bg-card px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted/50">
					<span className="flex items-center gap-2">
						<FolderGit2 className="size-4 text-muted-foreground" />
						<span>Repository Branches</span>
					</span>
					<CollapsibleIcon rotation={90} />
				</CollapsibleTrigger>
				<CollapsiblePanel>
					<div className="mt-2 flex flex-col gap-1 rounded-md border border-border bg-muted/30 p-1.5 text-xs">
						<div className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-muted/60">
							<span className="font-medium text-foreground">
								main
							</span>
							<span className="text-muted-foreground">
								Default
							</span>
						</div>
						<div className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-muted/60">
							<span className="font-medium text-foreground">
								feature/collapsible
							</span>
							<span className="flex items-center gap-1 text-primary">
								<Sparkles className="size-3" /> Active
							</span>
						</div>
						<div className="flex items-center justify-between rounded px-2 py-1.5 hover:bg-muted/60">
							<span className="font-medium text-foreground">
								v0.1-release
							</span>
							<span className="text-muted-foreground">
								2d ago
							</span>
						</div>
					</div>
				</CollapsiblePanel>
			</CollapsibleRoot>
		</div>
	);
}
