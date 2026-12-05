"use client";

import * as React from "react";
import { DateInput } from "@craftdotui/craftui/components/date-input";

export default function Particle() {
	const [value, setValue] = React.useState<string | undefined>();

	return (
		<div className="flex flex-col items-center gap-2">
			<DateInput value={value} onValueChange={setValue} />
			<p className="text-xs text-muted-foreground">
				Value: {value ?? "—"}
			</p>
		</div>
	);
}
