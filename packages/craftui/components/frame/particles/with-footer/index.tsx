import { Button } from "@craftdotui/baseui/components/button";
import {
	FieldControl,
	FieldLabel,
	FieldRoot,
} from "@craftdotui/baseui/components/field";
import {
	FrameDescription,
	FrameFooter,
	FrameHeader,
	FramePanel,
	FrameRoot,
	FrameTitle,
} from "@craftdotui/craftui/components/frame";

export default function Particle() {
	return (
		<FrameRoot className="w-full max-w-md">
			<FrameHeader>
				<FrameTitle>Project Name</FrameTitle>
				<FrameDescription>
					Used to identify your project across the dashboard.
				</FrameDescription>
			</FrameHeader>
			<FramePanel>
				<FieldRoot>
					<FieldLabel>Display name</FieldLabel>
					<FieldControl defaultValue="craftdotui" />
				</FieldRoot>
			</FramePanel>
			<FrameFooter className="justify-between gap-4">
				<span className="text-xs text-muted-foreground">
					Please use 32 characters at maximum.
				</span>
				<Button size="sm">Save</Button>
			</FrameFooter>
		</FrameRoot>
	);
}
