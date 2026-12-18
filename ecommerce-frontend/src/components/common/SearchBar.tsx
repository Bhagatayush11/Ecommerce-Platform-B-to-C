import { Search } from "lucide-react";
import { useId, useState, type FormEvent } from "react";

interface SearchBarProps {
  onSearch: (query: string) => void;
  className?: string;
}

export function SearchBar({ className = "", onSearch }: SearchBarProps) {
  const searchId = useId();
  const [query, setQuery] = useState("");

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const searchTerm = query.trim();
    if (searchTerm) onSearch(searchTerm);
  }

  return (
    <form
      className={`flex h-11 w-full items-center rounded-full border border-slate-200 bg-slate-50 pl-4 pr-1.5 transition focus-within:border-emerald-800 focus-within:bg-white focus-within:ring-4 focus-within:ring-emerald-900/10 ${className}`}
      onSubmit={handleSubmit}
      role="search"
    >
      <label className="sr-only" htmlFor={searchId}>
        Search products
      </label>
      <input
        className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
        id={searchId}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search products"
        type="search"
        value={query}
      />
      <button
        aria-label="Submit product search"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-emerald-900 text-white transition hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
        type="submit"
      >
        <Search aria-hidden="true" className="size-4" />
      </button>
    </form>
  );
}
