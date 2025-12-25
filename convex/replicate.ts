"use node";

import { v } from "convex/values";
import { action } from "./_generated/server";
import Replicate from "replicate";

export const processImage = action({
  args: {
    imageId: v.id("images"),
    originalImageUrl: v.string(),
    prompt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    try {
      // Update status to processing
      await ctx.runMutation("images:updateImageStatus" as any, {
        imageId: args.imageId,
        status: "processing",
      });

      // Check if Replicate API token is configured
      if (!process.env.REPLICATE_API_TOKEN) {
        throw new Error("REPLICATE_API_TOKEN environment variable is not set");
      }

      const replicate = new Replicate({
        auth: process.env.REPLICATE_API_TOKEN,
      });

      // Default prompt for life path visualization
      const defaultPrompt = "Transform this portrait into an inspirational life journey visualization showing growth, success, and positive transformation. Include symbolic elements like ascending paths, golden light, achievement symbols, and a sense of upward movement and progress. Make it artistic and motivational.";
      
      const finalPrompt = args.prompt || defaultPrompt;

      console.log("Starting Replicate prediction with prompt:", finalPrompt);

      // Use a face-to-many model for artistic transformations
      const output = await replicate.run(
        "tencentarc/photomaker:ddfc2b08d209f9fa8c1eca692712918bd449f695dabb4a958da31802a9570fe4",
        {
          input: {
            input_image: args.originalImageUrl,
            prompt: finalPrompt,
            negative_prompt: "blurry, low quality, distorted, ugly, dark, depressing, sad, negative",
            num_steps: 50,
            style_strength_ratio: 20,
            num_outputs: 1,
            guidance_scale: 5,
            seed: Math.floor(Math.random() * 1000000),
          }
        }
      );

      console.log("Replicate output:", output);

      if (!output || !Array.isArray(output) || output.length === 0) {
        throw new Error("No output received from Replicate");
      }

      const generatedImageUrl = output[0];
      
      // Download the generated image and store it in Convex storage
      const response = await fetch(generatedImageUrl);
      if (!response.ok) {
        throw new Error(`Failed to download generated image: ${response.statusText}`);
      }

      const imageBlob = await response.blob();
      
      // Get upload URL for the generated image
      const uploadUrl = await ctx.runMutation("images:generateInternalUploadUrl" as any);
      
      // Upload the generated image to Convex storage
      const uploadResponse = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": imageBlob.type },
        body: imageBlob,
      });

      if (!uploadResponse.ok) {
        throw new Error("Failed to upload generated image to storage");
      }

      const { storageId } = await uploadResponse.json();

      // Update the image record with the generated image
      await ctx.runMutation("images:updateImageStatus" as any, {
        imageId: args.imageId,
        status: "completed",
        generatedImageId: storageId,
      });

      console.log("Image processing completed successfully");
      
    } catch (error) {
      console.error("Error processing image:", error);
      
      await ctx.runMutation("images:updateImageStatus" as any, {
        imageId: args.imageId,
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Unknown error occurred",
      });
    }
  },
});
