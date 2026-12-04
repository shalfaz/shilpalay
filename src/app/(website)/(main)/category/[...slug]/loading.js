export default function CategoryLoading() {
  return (
    <div className="min-h-screen bg-white py-10">
      <div className="max-w-[1920px] mx-auto px-4 lg:px-8">
        <div className="h-4 w-52 bg-gray-100 animate-pulse mb-6" />
        <div className="h-10 w-full bg-gray-50 border border-gray-100 animate-pulse mb-8" />
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 md:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="space-y-3">
              <div className="aspect-[3/4] bg-gray-100 animate-pulse" />
              <div className="h-3.5 w-3/4 bg-gray-100 animate-pulse" />
              <div className="h-3 w-1/3 bg-gray-100 animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
