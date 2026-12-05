export default function MainCategoryLoading() {
  return (
    <div className="min-h-screen bg-white">
      <div className="w-full h-[250px] sm:h-[320px] md:h-[480px] bg-gray-100 animate-pulse" />
      <div className="max-w-[1920px] mx-auto px-4 lg:px-8 py-8">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[3/4] bg-gray-100 animate-pulse" />
          ))}
        </div>
      </div>
    </div>
  );
}
