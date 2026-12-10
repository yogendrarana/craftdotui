import {
	FrameDescription,
	FrameHeader,
	FramePanel,
	FrameRoot,
	FrameTitle,
} from "@craftdotui/craftui/components/frame";

export default function Particle() {
	return (
		<FrameRoot className="w-full max-w-md">
			<FrameHeader>
				<FrameTitle>Section header</FrameTitle>
				<FrameDescription>
					Brief description about the section
				</FrameDescription>
			</FrameHeader>
			<FramePanel>
				<h2 className="text-sm font-semibold text-foreground">
					Section title
				</h2>
				<p className="mt-1 text-sm text-muted-foreground">
					Section description
				</p>
			</FramePanel>
		</FrameRoot>
	);
}
