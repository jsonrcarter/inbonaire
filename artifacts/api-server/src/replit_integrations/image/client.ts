import fs from "node:fs";
import OpenAI, { toFile } from "openai";
import { Buffer } from "node:buffer";
import { logger } from '../../logger';

export const openai = new OpenAI({
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY,
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL,
});

// Direct OpenAI client for image generation (gpt-image-2 requires direct API access)
const openaiDirect = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

/**
 * Generate an image and return as Buffer.
 * Uses Flux model via Replicate API if configured, otherwise falls back to gpt-image-2.
 */
export async function generateImageBuffer(
  prompt: string,
  size: "1024x1024" | "512x512" | "256x256" | "1792x1024" | "1024x1792" = "1024x1024"
): Promise<Buffer> {
  // Try Flux via Replicate first if API token is configured
  if (process.env.REPLICATE_API_TOKEN) {
    try {
      return await generateWithFlux(prompt, size);
    } catch (error) {
      logger.warn("Flux generation failed, falling back to gpt-image-2", { error: String(error) });
      // Fall through to gpt-image-2 fallback
    }
  }

  // Fallback to gpt-image-2 via direct OpenAI API
  const response = await openaiDirect.images.generate({
    model: "gpt-image-2",
    prompt,
    size,
  });
  const base64 = response.data?.[0]?.b64_json ?? "";
  return Buffer.from(base64, "base64");
}

/**
 * Generate an image using Flux via Replicate API.
 * Converts the generated image to a Buffer.
 */
async function generateWithFlux(
  prompt: string,
  size: "1024x1024" | "512x512" | "256x256" | "1792x1024" | "1024x1792"
): Promise<Buffer> {
  const [width, height] = size.split("x").map(Number);
  
  // Replicate Flux API endpoint
  const response = await fetch("https://api.replicate.com/v1/predictions", {
    method: "POST",
    headers: {
      Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      version: "0a9710cbeb042c3abee9b1ee1b58f35b04f9b409239434b89a74250f03e562e1", // Flux Pro
      input: {
        prompt,
        width,
        height,
        num_outputs: 1,
        output_format: "png",
        aspect_ratio: size === "1792x1024" ? "16:9" : size === "1024x1792" ? "9:16" : "1:1",
      },
    }),
  } as any);

  const data = (await response.json()) as any;

  // Poll for completion if not done immediately
  let prediction = data;
  let attempts = 0;
  const maxAttempts = 120; // 2 minutes with 1-second intervals

  while (prediction.status === "processing" && attempts < maxAttempts) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const pollResponse = await fetch(
      `https://api.replicate.com/v1/predictions/${prediction.id}`,
      {
        headers: {
          Authorization: `Token ${process.env.REPLICATE_API_TOKEN}`,
        },
      }
    );
    prediction = (await pollResponse.json()) as any;
    attempts++;
  }

  if (prediction.status !== "succeeded") {
    throw new Error(
      `Flux generation failed: ${prediction.status}. Error: ${prediction.error || "Unknown"}`
    );
  }

  const imageUrl = prediction.output?.[0];
  if (!imageUrl) {
    throw new Error("No image URL in Flux response");
  }

  // Download the image and convert to Buffer
  const imageResponse = await fetch(imageUrl);
  const arrayBuffer = await imageResponse.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Edit/combine multiple images into a composite.
 * Uses gpt-image-2 model via direct OpenAI API.
 */
export async function editImages(
  imageFiles: string[],
  prompt: string,
  outputPath?: string
): Promise<Buffer> {
  const images = await Promise.all(
    imageFiles.map((file) =>
      toFile(fs.createReadStream(file), file, {
        type: "image/png",
      })
    )
  );

  const response = await openaiDirect.images.edit({
    model: "gpt-image-2",
    image: images,
    prompt,
  });

  const imageBase64 = response.data?.[0]?.b64_json ?? "";
  const imageBytes = Buffer.from(imageBase64, "base64");

  if (outputPath) {
    fs.writeFileSync(outputPath, imageBytes);
  }

  return imageBytes;
}

