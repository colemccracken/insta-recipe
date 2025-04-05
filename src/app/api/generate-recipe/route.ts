import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import Groq from "groq-sdk";

export async function POST(request: NextRequest) {
	try {
		// Get image data from request
		const data = await request.json();
		const { imageBase64 } = data;

		if (!imageBase64) {
			return NextResponse.json(
				{ error: "Image data is required" },
				{ status: 400 },
			);
		}

		// Initialize Groq client with server-side API key
		const groq = new Groq({
			apiKey: process.env.GROQ_API_KEY, // Using server environment variable
		});

		// Create a stream response
		const stream = await groq.chat.completions.create({
			messages: [
				{
					role: "user",
					content: [
						{
							type: "text",
							text: "Generate a detailed recipe based on this food image. Format your response in markdown with these sections:\n\n1. # Recipe Name (use an appropriate name for the dish)\n2. ## Description (brief description of the dish)\n3. ## Ingredients (as a markdown list with quantities)\n4. ## Instructions (as a numbered list)\n5. ## Cooking Time (prep time, cooking time, total time)\n6. ## Tips (optional tips for best results)",
						},
						{ type: "image_url", image_url: { url: imageBase64 } },
					],
				},
			],
			model: "meta-llama/llama-4-scout-17b-16e-instruct",
			stream: true,
		});

		// Create a readable stream
		const readableStream = new ReadableStream({
			async start(controller) {
				// Process each chunk as it arrives
				for await (const chunk of stream) {
					const content = chunk.choices[0]?.delta?.content || "";
					if (content) {
						// Encode the content chunk to send to the client
						controller.enqueue(
							new TextEncoder().encode(
								`data: ${JSON.stringify({ content })}\n\n`,
							),
						);
					}
				}
				controller.enqueue(new TextEncoder().encode("data: [DONE]\n\n"));
				controller.close();
			},
		});

		// Return a streaming response
		return new Response(readableStream, {
			headers: {
				"Content-Type": "text/event-stream",
				"Cache-Control": "no-cache",
				Connection: "keep-alive",
			},
		});
	} catch (error) {
		console.error("Error generating recipe:", error);
		return NextResponse.json(
			{ error: "Failed to generate recipe" },
			{ status: 500 },
		);
	}
}
