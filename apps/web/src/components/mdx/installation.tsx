"use client";

import { ExternalLinkIcon } from "lucide-react";
import {
	TabsRoot,
	TabsList,
	TabsPanel,
	Tab,
} from "@craftdotui/baseui/components/tabs";
import { cn } from "@/lib/utils";
import { Registry } from "@/__registry__";
import { ComponentSource } from "./component-source";
import { InstallCommandTabs } from "./install-command";

type RegistryFile = { path: string; target?: string };

const GITHUB_REPO_URL = "https://github.com/yogendrarana/craftdotui";

function getCommonDirectory(paths: string[]): string | null {
	if (paths.length === 0) return null;
	const parts = paths.map((p) => p.split("/").slice(0, -1));
	const first = parts[0] ?? [];
	const common: string[] = [];
	for (let i = 0; i < first.length; i++) {
		const segment = first[i];
		if (segment && parts.every((p) => p[i] === segment)) {
			common.push(segment);
		} else {
			break;
		}
	}
	return common.length > 0 ? common.join("/") : null;
}

interface PropType {
	name: string;
	className?: string;
}

export function Installation({ name, className }: PropType) {
	const registryItem = Registry[name];

	if (!registryItem) {
		return (
			<div className="py-10 text-center text-sm text-muted-foreground border border-border rounded-md">
				Component <code className="mx-1 font-mono text-xs">{name}</code>{" "}
				not found (404 NOT FOUND)
			</div>
		);
	}

	return (
		<TabsRoot
			defaultValue="cli"
			className={cn("w-full flex flex-col gap-4", className)}
		>
			<TabsList variant={"outlined"}>
				<Tab value="cli">CLI</Tab>
				<Tab value="manual">Manual</Tab>
			</TabsList>

			<TabsPanel value="cli">
				<InstallCommandTabs
					type="registry"
					pkg={registryItem.command}
				/>
			</TabsPanel>

			<TabsPanel value="manual">
				<div className="flex flex-col gap-4 text-sm">
					{registryItem.dependencies.length > 0 && (
						<div>
							<h3 className="font-medium mb-1">
								Install Required Packages
							</h3>
							<InstallCommandTabs
								type="package"
								pkg={(registryItem.dependencies || []).join(
									" ",
								)}
							/>
						</div>
					)}

					{registryItem.registryDependencies.length > 0 && (
						<div>
							<h3 className="font-medium mb-1">
								Install Registry Dependencies
							</h3>
							<InstallCommandTabs
								type="registry"
								pkg={(
									registryItem.registryDependencies || []
								).join(" ")}
							/>
						</div>
					)}

					<div>
						<h3 className="font-medium mb-1">
							Copy Component Code
						</h3>

						{(() => {
							const baseFiles = (registryItem.files ??
								[]) as RegistryFile[];
							const addonFiles = Object.entries(Registry)
								.filter(
									([key]) =>
										key.startsWith(`${name}-`) &&
										!key.includes("particle"),
								)
								.flatMap(
									([, item]) =>
										(item?.files ?? []) as RegistryFile[],
								);
							const allFiles = Array.from(
								new Map(
									[...baseFiles, ...addonFiles].map((f) => [
										f.path,
										f,
									]),
								).values(),
							);

							if (allFiles.length <= 1) {
								return (
									<ComponentSource name={registryItem.name} />
								);
							}

							const dir = getCommonDirectory(
								allFiles.map((f) => f.path),
							);
							const href = dir
								? `${GITHUB_REPO_URL}/tree/master/${dir}`
								: GITHUB_REPO_URL;

							return (
								<div className="flex flex-col gap-3 rounded-md border border-border bg-muted/30 p-4">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<p className="text-xs text-muted-foreground">
											This component consists of{" "}
											{allFiles.length} files (including
											optional add-ons). Copy the source
											files from GitHub:
										</p>
										<a
											href={href}
											target="_blank"
											rel="noreferrer"
											className="inline-flex items-center gap-1.5 rounded-md border border-border bg-background px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted"
										>
											<span>View on GitHub</span>
											<ExternalLinkIcon className="size-3" />
										</a>
									</div>
									<ul className="flex flex-col gap-1.5">
										{allFiles.map((file) => (
											<li key={file.path}>
												<a
													href={`${GITHUB_REPO_URL}/blob/master/${file.path}`}
													target="_blank"
													rel="noreferrer"
													className="inline-flex max-w-full items-center gap-1 truncate font-mono text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
												>
													<span className="truncate">
														{file.target ||
															file.path}
													</span>
												</a>
											</li>
										))}
									</ul>
								</div>
							);
						})()}
					</div>
				</div>
			</TabsPanel>
		</TabsRoot>
	);
}
