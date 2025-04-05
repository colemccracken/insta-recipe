import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
	variable: "--font-geist-sans",
	subsets: ["latin"],
});

const geistMono = Geist_Mono({
	variable: "--font-geist-mono",
	subsets: ["latin"],
});

export const metadata: Metadata = {
	title: "Insta Recipe - Generate recipes from food photos",
	description:
		"Upload a photo of your food and get a recipe back instantly using AI powered by Llama 4 on Groq",
	applicationName: "Insta Recipe",
	authors: [{ name: "Insta Recipe Team" }],
	keywords: [
		"recipe",
		"food",
		"AI",
		"image recognition",
		"cooking",
		"Llama 4",
		"Groq",
	],
	openGraph: {
		type: "website",
		title: "Insta Recipe - Turn your food photos into recipes instantly",
		description:
			"Upload a photo of your food and get a delicious recipe back instantly with AI",
		siteName: "Insta Recipe",
		images: [
			{
				url: "/og-image.png", // This image path should be replaced with your actual OpenGraph image
				width: 1200,
				height: 630,
				alt: "Insta Recipe - AI-powered recipe generation",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Insta Recipe - AI Recipe Generator",
		description: "Upload a food photo, get a recipe instantly",
		images: ["/og-image.png"], // This image path should be replaced with your actual Twitter card image
	},
	viewport: {
		width: "device-width",
		initialScale: 1,
	},
	robots: {
		index: true,
		follow: true,
	},
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="en">
			<body
				className={`${geistSans.variable} ${geistMono.variable} antialiased`}
			>
				{children}
			</body>
		</html>
	);
}
