"use client";

import * as React from "react";
import { DateInput } from "@craftdotui/craftui/components/date-input";

export default function Particle() {
	const [value, setValue] = React.useState<string | undefined>("2026-12-05");

	return (
		<div className="flex flex-col gap-3">
			<div className="flex items-center justify-between gap-4">
				<span className="text-xs text-muted-foreground">
					YYYY-MM-DD (dash)
				</span>
				<DateInput
					value={value}
					onValueChange={setValue}
					dateFormat={{
						order: ["year", "month", "day"],
						separator: "-",
					}}
				/>
			</div>
			<div className="flex items-center justify-between gap-4">
				<span className="text-xs text-muted-foreground">
					DD.MM.YYYY (dot)
				</span>
				<DateInput
					value={value}
					onValueChange={setValue}
					dateFormat={{
						order: "dmy",
						separator: ".",
					}}
				/>
			</div>
		</div>
	);
}
