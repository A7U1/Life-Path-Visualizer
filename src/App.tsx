import { Toaster } from "sonner";
import { ImageUpload } from "./ImageUpload";
import { ImageGallery } from "./ImageGallery";

export default function App() {
  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur-sm h-16 flex justify-between items-center border-b shadow-sm px-4">
        <h2 className="text-xl font-semibold text-primary">Life Path Visualizer</h2>
      </header>
      <main className="flex-1 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold text-primary mb-4">
              Life Path Visualizer
            </h1>
            <p className="text-gray-600 max-w-2xl mx-auto">
              Upload a portrait photo and we'll create an inspirational, symbolic visualization
              of potential life paths and transformations. This is purely artistic and symbolic -
              not predictive of real outcomes.
            </p>
          </div>

          <div className="grid gap-8">
            <ImageUpload />
            <ImageGallery />
          </div>
        </div>
      </main>
      <Toaster />
    </div>
  );
}
