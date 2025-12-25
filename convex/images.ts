import { v } from "convex/values";
import { query, mutation, internalMutation } from "./_generated/server";
import { getAuthUserId } from "@convex-dev/auth/server";

export const generateUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }
    return await ctx.storage.generateUploadUrl();
  },
});

export const generateInternalUploadUrl = internalMutation({
  args: {},
  handler: async (ctx) => {
    return await ctx.storage.generateUploadUrl();
  },
});

export const createImageRecord = mutation({
  args: {
    originalImageId: v.id("_storage"),
    prompt: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const imageId = await ctx.db.insert("images", {
      userId,
      originalImageId: args.originalImageId,
      status: "uploading",
      prompt: args.prompt,
    });

    // Get the URL for the uploaded image and start processing
    const originalImageUrl = await ctx.storage.getUrl(args.originalImageId);
    if (originalImageUrl) {
      // Schedule the image processing
      await ctx.scheduler.runAfter(0, "replicate:processImage" as any, {
        imageId,
        originalImageUrl,
        prompt: args.prompt,
      });
      console.log("Image processing scheduled for:", originalImageUrl);
    }

    return imageId;
  },
});

export const getUserImages = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const images = await ctx.db
      .query("images")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();

    return Promise.all(
      images.map(async (image) => ({
        ...image,
        originalImageUrl: await ctx.storage.getUrl(image.originalImageId),
        generatedImageUrl: image.generatedImageId
          ? await ctx.storage.getUrl(image.generatedImageId)
          : null,
      }))
    );
  },
});

export const updateImageStatus = internalMutation({
  args: {
    imageId: v.id("images"),
    status: v.union(
      v.literal("processing"),
      v.literal("completed"),
      v.literal("failed")
    ),
    generatedImageId: v.optional(v.id("_storage")),
    errorMessage: v.optional(v.string()),
    replicateId: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const image = await ctx.db.get(args.imageId);
    if (!image) {
      throw new Error("Image not found");
    }

    const updates: any = {
      status: args.status,
    };

    if (args.generatedImageId) {
      updates.generatedImageId = args.generatedImageId;
    }
    if (args.errorMessage) {
      updates.errorMessage = args.errorMessage;
    }
    if (args.replicateId) {
      updates.replicateId = args.replicateId;
    }

    await ctx.db.patch(args.imageId, updates);
  },
});

export const deleteImage = mutation({
  args: {
    imageId: v.id("images"),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const image = await ctx.db.get(args.imageId);
    if (!image || image.userId !== userId) {
      throw new Error("Image not found or unauthorized");
    }

    // Delete the storage files
    await ctx.storage.delete(image.originalImageId);
    if (image.generatedImageId) {
      await ctx.storage.delete(image.generatedImageId);
    }

    // Delete the database record
    await ctx.db.delete(args.imageId);
  },
});
