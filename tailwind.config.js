/** @type {import('tailwindcss').Config} */
module.exports = {
	content: [
		"./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
		"./src/components/**/*.{js,ts,jsx,tsx,mdx}",
		"./src/app/**/*.{js,ts,jsx,tsx,mdx}",
	],
	theme: {
		extend: {
			typography: {
				DEFAULT: {
					css: {
						strong: {
							fontWeight: "700",
							color: "var(--tw-prose-bold)",
						},
					},
				},
				invert: {
					css: {
						strong: {
							fontWeight: "700",
							color: "var(--tw-prose-invert-bold)",
						},
					},
				},
			},
		},
	},
	plugins: [require("@tailwindcss/typography")],
	future: {
		hoverOnlyWhenSupported: true,
	},
};
