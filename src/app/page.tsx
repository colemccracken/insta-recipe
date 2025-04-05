"use client";

import { useState } from "react";
import Image from "next/image";
import { useDropzone } from "react-dropzone";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function Home() {
	const [image, setImage] = useState<File | null>(null);
	const [imagePreview, setImagePreview] = useState<string | null>(null);
	const [recipe, setRecipe] = useState<string | null>(null);
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const { getRootProps, getInputProps, isDragActive } = useDropzone({
		accept: {
			"image/*": [".jpeg", ".jpg", ".png", ".webp"],
		},
		maxFiles: 1,
		onDrop: (acceptedFiles) => {
			const file = acceptedFiles[0];
			if (file) {
				setImage(file);
				const preview = URL.createObjectURL(file);
				setImagePreview(preview);
				setRecipe(null);
				setError(null);
			}
		},
	});

	const generateRecipe = async () => {
		if (!image) {
			setError("Please upload an image first");
			return;
		}

		setLoading(true);
		setError(null);
		setRecipe(""); // Initialize with empty string to show loading state

		try {
			// Convert image to base64
			const base64Image = await fileToBase64(image);

			// Call our server API route instead of directly using Groq
			const response = await fetch("/api/generate-recipe", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ imageBase64: base64Image }),
			});

			if (!response.ok) {
				const errorData = await response.json();
				throw new Error(errorData.error || "Failed to generate recipe");
			}

			// Handle the streaming response
			const reader = response.body?.getReader();
			if (!reader) {
				throw new Error("Failed to get response stream");
			}

			const decoder = new TextDecoder();
			let recipeText = "";

			while (true) {
				const { done, value } = await reader.read();
				if (done) break;

				// Decode the chunk
				const chunk = decoder.decode(value, { stream: true });

				// Process each SSE line
				const lines = chunk.split("\n\n");
				for (const line of lines) {
					if (line.startsWith("data: ")) {
						const eventData = line.substring(6); // Remove "data: " prefix

						if (eventData === "[DONE]") {
							// Stream completed
							break;
						}
						try {
							const parsedData = JSON.parse(eventData);
							if (parsedData.content) {
								recipeText += parsedData.content;

								// Format the recipe to ensure instructions are properly numbered
								const formattedRecipe = formatRecipeForMarkdown(recipeText);
								setRecipe(formattedRecipe);
							}
						} catch (e) {
							console.error("Error parsing event data:", e, eventData);
						}
					}
				}
			}
		} catch (err) {
			console.error("Error generating recipe:", err);
			setError(
				err instanceof Error
					? err.message
					: "Failed to generate recipe. Please try again.",
			);
		} finally {
			setLoading(false);
		}
	};

	// Function to format recipe text to ensure proper Markdown formatting for lists
	const formatRecipeForMarkdown = (text: string): string => {
		// If there are no headers in the text, handle it as a plain list
		if (!text.match(/^#+\s/m)) {
			// Check if there's a section labeled "Instructions" or similar
			const instructionsMatch = text.match(
				/(?:instructions|steps|directions|method|preparation)(?:\s*:\s*|\n+)([\s\S]+)/i,
			);

			if (instructionsMatch) {
				// Extract the instructions part
				const instructionsPart = instructionsMatch[1].trim();
				// Format as a numbered list if not already
				if (!instructionsPart.match(/^\d+\.\s/m)) {
					const steps = instructionsPart
						.split(/\n\n+|\n(?=\S)/g)
						.filter((step: string) => step.trim().length > 0);

					const formattedInstructions = steps
						.map(
							(step: string, index: number) => `${index + 1}. ${step.trim()}`,
						)
						.join("\n\n");

					// Replace the instructions part with the formatted version
					return text.replace(instructionsPart, formattedInstructions);
				}
			} else {
				// If no "Instructions" label is found but there are multiple paragraphs,
				// try to identify and format what looks like instructions
				// This handles cases where recipes are just a list of steps without headers

				// Look for paragraphs that might be instructions (short lines, action verbs at beginning)
				const paragraphs = text
					.split(/\n\n+|\n(?=\S)/g)
					.filter((p: string) => p.trim().length > 0);

				// If we have multiple paragraphs that look like instructions
				if (paragraphs.length > 3 && !text.match(/^\d+\.\s/m)) {
					// Check if these look like instructions (starting with action verbs common in recipes)
					const instructionPattern =
						/^(mix|stir|add|place|heat|cook|bake|preheat|combine|pour|set|let|allow|fold|whisk|beat|chop|dice|slice|grate|mince|prepare|arrange|serve|garnish|season|sprinkle|drizzle)/i;

					// Count how many paragraphs look like instructions
					const instructionLikeParagraphs = paragraphs.filter((p: string) =>
						instructionPattern.test(p.trim()),
					).length;

					// If more than half the paragraphs look like instructions, format as a list
					if (instructionLikeParagraphs > paragraphs.length / 2) {
						return paragraphs
							.map(
								(para: string, index: number) => `${index + 1}. ${para.trim()}`,
							)
							.join("\n\n");
					}
				}
			}
		}

		// Original header-based processing
		const sections = text.split(/(?=#+\s)/);

		return sections
			.map((section: string) => {
				// Check if this section is an instructions/steps/directions section
				if (
					/^#+\s*(instructions|steps|directions|method|preparation|how to|procedure)/i.test(
						section,
					)
				) {
					// Split into lines
					const lines = section.split("\n");
					const header = lines[0];
					let content = lines.slice(1).join("\n").trim();

					// If it's not already formatted as a numbered list
					if (!content.match(/^\d+\.\s/m)) {
						// Split content into paragraphs
						const steps = content
							.split(/\n\n+|\n(?=\S)/g)
							.filter((step: string) => step.trim().length > 0);

						// Number each step
						content = steps
							.map(
								(step: string, index: number) => `${index + 1}. ${step.trim()}`,
							)
							.join("\n\n");
					}

					return `${header}\n\n${content}`;
				}
				return section;
			})
			.join("");
	};

	const fileToBase64 = (file: File): Promise<string> => {
		return new Promise((resolve, reject) => {
			const reader = new FileReader();
			reader.readAsDataURL(file);
			reader.onload = () => resolve(reader.result as string);
			reader.onerror = (error) => reject(error);
		});
	};

	const resetApp = () => {
		setImage(null);
		setImagePreview(null);
		setRecipe(null);
		setError(null);
	};

	return (
		<div className="flex flex-col min-h-screen p-8 max-w-4xl mx-auto">
			<header className="py-6 text-center">
				<h1 className="text-3xl md:text-4xl font-bold mb-2">Insta Recipe</h1>
				<p className="text-lg text-gray-600 dark:text-gray-300">
					Upload a photo of your food and get a recipe back instantly
					<br />
					Llama 4 on Groq ⚡️
				</p>
			</header>

			<main className="flex-1 flex flex-col items-center gap-8">
				<div
					{...getRootProps()}
					className={`border-2 border-dashed rounded-lg p-8 w-full max-w-md text-center cursor-pointer transition-colors ${
						isDragActive
							? "border-blue-500 bg-blue-50 dark:bg-blue-900/20"
							: "border-gray-300 hover:border-gray-400 dark:border-gray-700 dark:hover:border-gray-600"
					}`}
				>
					<input {...getInputProps()} />
					{imagePreview ? (
						<div className="relative aspect-square w-full max-w-sm mx-auto">
							<Image
								src={imagePreview}
								alt="Food preview"
								fill
								className="object-cover rounded-md"
							/>
						</div>
					) : (
						<div className="py-8">
							<svg
								className="mx-auto h-12 w-12 text-gray-400"
								stroke="currentColor"
								fill="none"
								viewBox="0 0 48 48"
								aria-hidden="true"
							>
								<path
									d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4h-6m-12 0H9.33m-6.08-10.46L12 8m10.93 9.54L30 21m-7.5-7.5l-6.5 7.5"
									strokeWidth="2"
									strokeLinecap="round"
								/>
							</svg>
							<p className="mt-4 text-sm text-gray-600 dark:text-gray-300">
								{isDragActive
									? "Drop your food image here"
									: "Drag and drop a food image, or click to select a file"}
							</p>
						</div>
					)}
				</div>

				{image && (
					<div className="flex flex-wrap gap-4 justify-center">
						<button
							type="button"
							onClick={generateRecipe}
							disabled={loading}
							className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
						>
							{loading ? "Generating..." : "Generate Recipe"}
						</button>
						<button
							type="button"
							onClick={resetApp}
							className="px-4 py-2 bg-gray-200 text-gray-800 dark:bg-gray-700 dark:text-gray-200 rounded-md hover:bg-gray-300 dark:hover:bg-gray-600"
						>
							Upload New Image
						</button>
					</div>
				)}

				{error && (
					<div className="p-4 bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 rounded-md w-full max-w-2xl">
						{error}
					</div>
				)}

				{recipe && (
					<div className="w-full max-w-2xl bg-white dark:bg-gray-800 p-6 rounded-lg shadow-md">
						<h2 className="text-xl font-bold mb-4 border-b pb-2">
							Your Recipe
						</h2>
						<div className="prose prose-sm md:prose lg:prose-lg dark:prose-invert max-w-none prose-headings:font-bold prose-headings:text-gray-900 dark:prose-headings:text-white prose-strong:font-bold prose-strong:text-black dark:prose-strong:text-white prose-li:my-1">
							<ReactMarkdown remarkPlugins={[remarkGfm]}>
								{recipe}
							</ReactMarkdown>
						</div>
					</div>
				)}
			</main>

			<footer className="py-6 text-center text-sm text-gray-500 dark:text-gray-400">
				Insta Recipe • Powered by Groq and Llama 4
			</footer>
		</div>
	);
}
