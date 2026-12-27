export default function AppLoading() {
  return (
    <div className="animate-fade-in" aria-busy="true" aria-label="Loading your workspace">
      <div className="mb-6 space-y-2.5">
        <div className="skeleton h-8 w-52 max-w-[70%]" />
        <div className="skeleton h-4 w-80 max-w-[90%]" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-[116px] rounded-3xl" />
        ))}
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="skeleton h-[300px] rounded-3xl lg:col-span-2" />
        <div className="skeleton h-[300px] rounded-3xl" />
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="skeleton h-[280px] rounded-3xl lg:col-span-2" />
        <div className="skeleton h-[280px] rounded-3xl" />
      </div>
    </div>
  );
}
