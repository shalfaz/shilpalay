export default function ProductLoading() {
  return (
    <div className="min-h-screen bg-white py-10">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-4 w-48 bg-gray-100 animate-pulse mb-8" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
          <div className="aspect-[3/4] bg-gray-100 animate-pulse" />
          <div className="space-y-4">
            <div className="h-7 w-3/4 bg-gray-100 animate-pulse" />
            <div className="h-5 w-1/4 bg-gray-100 animate-pulse" />
            <div className="h-24 w-full bg-gray-100 animate-pulse mt-6" />
            <div className="h-12 w-full bg-gray-100 animate-pulse mt-6" />
          </div>
        </div>
      </div>
    </div>
  );
}
