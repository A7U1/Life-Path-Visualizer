import { useQuery, useMutation } from "convex/react";
import { api } from "../convex/_generated/api";
import { toast } from "sonner";

export function ImageGallery() {
  const images = useQuery(api.images.getUserImages) || [];
  const deleteImage = useMutation(api.images.deleteImage);

  const handleDelete = async (imageId: string) => {
    if (confirm("Are you sure you want to delete this image and its transformation?")) {
      try {
        await deleteImage({ imageId: imageId as any });
        toast.success("Image deleted successfully");
      } catch (error) {
        console.error("Delete error:", error);
        toast.error("Failed to delete image");
      }
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "text-green-600 bg-green-100";
      case "processing":
        return "text-blue-600 bg-blue-100";
      case "failed":
        return "text-red-600 bg-red-100";
      default:
        return "text-gray-600 bg-gray-100";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "uploading":
        return "Uploading...";
      case "processing":
        return "Generating transformation...";
      case "completed":
        return "Complete";
      case "failed":
        return "Failed";
      default:
        return status;
    }
  };

  if (images.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow-sm border p-8 text-center">
        <div className="text-6xl text-gray-400 mb-4">🖼️</div>
        <h3 className="text-xl font-medium text-gray-700 mb-2">No images yet</h3>
        <p className="text-gray-500">
          Upload your first portrait to see your life path visualizations here
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-sm border p-6">
      <h2 className="text-2xl font-semibold mb-6">Your Transformations</h2>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {images.map((image) => (
          <div key={image._id} className="border rounded-lg overflow-hidden">
            <div className="aspect-square bg-gray-100 relative">
              {image.originalImageUrl && (
                <img
                  src={image.originalImageUrl}
                  alt="Original"
                  className="w-full h-full object-cover"
                />
              )}
              <div className="absolute top-2 right-2">
                <span
                  className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(
                    image.status
                  )}`}
                >
                  {getStatusText(image.status)}
                </span>
              </div>
            </div>
            
            {image.generatedImageUrl && (
              <div className="aspect-square bg-gray-100">
                <img
                  src={image.generatedImageUrl}
                  alt="Generated transformation"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            
            <div className="p-4">
              <div className="flex justify-between items-center">
                <div className="text-sm text-gray-500">
                  {new Date(image._creationTime).toLocaleDateString()}
                </div>
                <button
                  onClick={() => handleDelete(image._id)}
                  className="text-red-600 hover:text-red-800 text-sm font-medium"
                >
                  Delete
                </button>
              </div>
              
              {image.status === "failed" && image.errorMessage && (
                <div className="mt-2 text-sm text-red-600 bg-red-50 p-2 rounded">
                  {image.errorMessage}
                </div>
              )}
              
              {image.status === "processing" && (
                <div className="mt-2">
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div className="bg-blue-600 h-2 rounded-full animate-pulse w-1/2"></div>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    This may take a few minutes...
                  </p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
