const fieldClass = "h-11 rounded-md border border-white/10 bg-black/50 px-3 text-base text-white focus:border-blue-400 focus:outline-none sm:h-[38px] sm:text-sm";

export default function FilterBar({
  filters,
  activeFilters,
  onFilterChange,
  searchValue,
  onSearchChange,
  searchPlaceholder,
}) {
  return (
    <div className="flex min-w-0 items-center gap-2">
      {onSearchChange && (
        <input
          type="search"
          aria-label={searchPlaceholder || "Search"}
          value={searchValue || ""}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder || "Search..."}
          className={fieldClass + " min-w-0 flex-1 placeholder:text-gray-100 md:w-56 lg:w-72"}
        />
      )}

      {filters.map((filter) => (
        <select
          key={filter.label}
          value={activeFilters[filter.label] || ""}
          onChange={(e) => onFilterChange(filter.label, e.target.value)}
          aria-label={filter.label}
          className={fieldClass + " max-w-[48%] [color-scheme:dark]"}
        >
          <option value="">{filter.label}</option>

          {filter.options.map((opt) => (
            <option key={opt} value={opt}>
              {filter.labels?.[opt] ?? opt}
            </option>
          ))}
        </select>
      ))}
    </div>
  );
}
