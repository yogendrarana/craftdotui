"use client";

import * as React from "react";
import { DateInput } from "@craftdotui/craftui/components/date-input";

const LOCALES = [
	{ locale: "en-US", label: "en-US (MM/DD/YYYY)" },
	{ locale: "en-GB", label: "en-GB (DD/MM/YYYY)" },
	{ locale: "de-DE", label: "de-DE (DD.MM.YYYY)" },
	{ locale: "ja-JP", label: "ja-JP (YYYY/MM/DD)" },
] as const;

export default function Particle() {
	const [value, setValue] = React.useState<string | undefined>("2026-12-05");

	return (
		<div className="flex flex-col gap-3">
			{LOCALES.map(({ locale, label }) => (
				<div
					key={locale}
					className="flex items-center justify-between gap-4"
				>
					<span className="text-xs text-muted-foreground">
						{label}
					</span>
					<DateInput
						locale={locale}
						value={value}
						onValueChange={setValue}
					/>
				</div>
			))}
		</div>
	);
}
