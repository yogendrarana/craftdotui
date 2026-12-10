import { Switch } from "@craftdotui/baseui/components/switch";
import {
	FrameDescription,
	FrameHeader,
	FramePanel,
	FrameRoot,
	FrameTitle,
} from "@craftdotui/craftui/components/frame";

const preferences = [
	{
		title: "Email notifications",
		description: "Receive weekly summaries and account activity alerts.",
		defaultChecked: true,
	},
	{
		title: "Two-factor authentication",
		description: "Require a verification code when signing in.",
		defaultChecked: false,
	},
];

export default function Particle() {
	return (
		<FrameRoot className="w-full max-w-md">
			<FrameHeader>
				<FrameTitle>Workspace Preferences</FrameTitle>
				<FrameDescription>
					Manage your notifications and security settings.
				</FrameDescription>
			</FrameHeader>
			{preferences.map((item) => (
				<FramePanel
					key={item.title}
					className="flex items-center justify-between gap-4"
				>
					<div className="space-y-0.5">
						<p className="text-sm font-medium text-foreground">
							{item.title}
						</p>
						<p className="text-xs text-muted-foreground">
							{item.description}
						</p>
					</div>
					<Switch defaultChecked={item.defaultChecked} />
				</FramePanel>
			))}
		</FrameRoot>
	);
}
