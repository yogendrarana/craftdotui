"use client";

import * as React from "react";
import { DateInput } from "@craftdotui/craftui/components/date-input";

export default function Particle() {
	const [value, setValue] = React.useState<string | undefined>("2026-06-15");

	return (
		<div className="flex flex-col items-center gap-2">
			<DateInput
				value={value}
				onValueChange={setValue}
				min="2026-01-01"
				max="2026-12-31"
			/>
			<p className="text-xs text-muted-foreground">
				Allowed range: 2026-01-01 to 2026-12-31
			</p>
		</div>
	);
}
