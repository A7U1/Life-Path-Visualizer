import { useState, useRef } from "react";
import { useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { toast } from "sonner";

export function ImageUpload() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

  const generateUploadUrl = useMutation(api.images.generateUploadUrl);
  const createImageRecord = useMutation(api.images.createImageRecord);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error("Please select an image file");
        return;
      }
      
      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Image must be smaller than 10MB");
        return;
      }
      
      setSelectedFile(file);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    try {
      // Step 1: Get upload URL
      const uploadUrl = await generateUploadUrl();
      
      // Step 2: Upload file to Convex storage
      const result = await fetch(uploadUrl, {
        method: "POST",
        headers: { "Content-Type": selectedFile.type },
        body: selectedFile,
      });
      
      if (!result.ok) {
        throw new Error("Upload failed");
      }
      
      const { storageId } = await result.json();
      
      // Step 3: Create database record and start processing
      await createImageRecord({ 
        originalImageId: storageId,
        prompt: customPrompt.trim() || undefined
      });
      
      toast.success("Image uploaded successfully! AI transformation is starting...");
      
      // Reset form
      setSelectedFile(null);
      setCustomPrompt("");
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (error) {
      console.error("Upload error:", error);
      toast.error("Failed to upload image. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounter.current = 0;
    setIsDragging(false);

    // Check if it's a file from the computer
    const file = event.dataTransfer.files[0];
    if (file) {
      // Validate file type
      if (!file.type.startsWith('image/')) {
        toast.error("Please drop an image file");
        return;
      }

      // Validate file size (max 10MB)
      if (file.size > 10 * 1024 * 1024) {
        toast.error("Image must be smaller than 10MB");
        return;
      }

      setSelectedFile(file);
      toast.success("Image ready to upload!");
      return;
    }

    // Check if it's an image URL from a webpage (e.g., dragged from Google)
    const html = event.dataTransfer.getData('text/html');
    const urlText = event.dataTransfer.getData('text/uri-list') || event.dataTransfer.getData('text/plain');

    let imageUrl = '';

    // Try to extract image URL from HTML
    if (html) {
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const img = doc.querySelector('img');
      if (img?.src) {
        imageUrl = img.src;
      }
    }

    // Fallback to direct URL
    if (!imageUrl && urlText) {
      imageUrl = urlText;
    }

    if (imageUrl) {
      try {
        toast.loading("Downloading image...");

        // Fetch the image from the URL
        const response = await fetch(imageUrl);
        if (!response.ok) {
          throw new Error('Failed to download image');
        }

        const blob = await response.blob();

        // Validate it's an image
        if (!blob.type.startsWith('image/')) {
          toast.error("The URL doesn't point to a valid image");
          return;
        }

        // Validate file size (max 10MB)
        if (blob.size > 10 * 1024 * 1024) {
          toast.error("Image must be smaller than 10MB");
          return;
        }

        // Convert blob to File
        const fileName = imageUrl.split('/').pop()?.split('?')[0] || 'downloaded-image.jpg';
        const imageFile = new File([blob], fileName, { type: blob.type });

        setSelectedFile(imageFile);
        toast.success("Image ready to upload!");
      } catch (error) {
        console.error('Error downloading image:', error);
        toast.error("Failed to download image. Try saving it to your computer first.");
      }
    } else {
      toast.error("Please drop an image file or drag an image from a webpage");
    }
  };

  const handleDragOver = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
  };

  const handleDragEnter = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounter.current++;
    if (event.dataTransfer.items && event.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();

    dragCounter.current--;
    if (dragCounter.current === 0) {
      setIsDragging(false);
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <h2 className="text-2xl font-semibold mb-4">Upload Your Portrait</h2>
      
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-all ${
          isDragging
            ? "border-primary bg-blue-50 scale-105"
            : "border-gray-300 hover:border-primary"
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
      >
        {selectedFile ? (
          <div className="space-y-4">
            <div className="flex items-center justify-center">
              <img
                src={URL.createObjectURL(selectedFile)}
                alt="Preview"
                className="max-w-xs max-h-48 rounded-lg shadow-sm"
              />
            </div>
            <div>
              <p className="font-medium">{selectedFile.name}</p>
              <p className="text-sm text-gray-500">
                {(selectedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className={`text-6xl transition-transform ${isDragging ? "scale-125" : ""}`}>
              {isDragging ? "⬇️" : "📸"}
            </div>
            <div>
              <p className={`text-lg font-medium ${isDragging ? "text-primary" : "text-gray-700"}`}>
                {isDragging ? "Drop your image here!" : "Drop your portrait here or click to browse"}
              </p>
              <p className="text-sm text-gray-500 mt-2">
                Supports JPG, PNG, WebP up to 10MB
              </p>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-6 py-2 bg-primary text-white rounded hover:bg-primary-hover transition-colors"
            >
              Choose File
            </button>
          </div>
        )}
      </div>

      {/* Custom Prompt Section */}
      <div className="mt-6 space-y-3">
        <label className="block text-sm font-medium text-gray-700">
          Custom Transformation Prompt (Optional)
        </label>
        <textarea
          value={customPrompt}
          onChange={(e) => setCustomPrompt(e.target.value)}
          placeholder="Describe the type of life path visualization you'd like... (e.g., 'Show a journey from student to successful entrepreneur with symbols of growth and achievement')"
          className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-transparent resize-none"
          rows={3}
          maxLength={500}
        />
        <p className="text-xs text-gray-500">
          Leave blank for our default inspirational transformation. {customPrompt.length}/500 characters
        </p>
      </div>

      {/* Action Buttons */}
      {selectedFile && (
        <div className="flex gap-4 justify-center mt-6">
          <button
            onClick={() => {
              setSelectedFile(null);
              setCustomPrompt("");
              if (fileInputRef.current) fileInputRef.current.value = "";
            }}
            className="px-4 py-2 text-gray-600 border border-gray-300 rounded hover:bg-gray-50 transition-colors"
            disabled={isUploading}
          >
            Remove
          </button>
          <button
            onClick={handleUpload}
            disabled={isUploading}
            className="px-6 py-2 bg-primary text-white rounded hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {isUploading ? (
              <>
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                Uploading...
              </>
            ) : (
              "🚀 Upload & Generate"
            )}
          </button>
        </div>
      )}
      
      <div className="mt-6 text-sm text-gray-600">
        <p className="font-medium mb-2">Tips for best results:</p>
        <ul className="list-disc list-inside space-y-1">
          <li>Use a clear portrait photo with good lighting</li>
          <li>Face should be clearly visible and centered</li>
          <li>Higher resolution images work better</li>
          <li>Be specific in your custom prompt for better results</li>
        </ul>
      </div>
    </div>
  );
}
