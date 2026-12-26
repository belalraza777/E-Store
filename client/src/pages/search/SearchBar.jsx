
import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { FiSearch } from 'react-icons/fi';
import './SearchBar.css';

export default function SearchBar() {
  const [query, setQuery] = useState('');
  const navigate = useNavigate();
  const location = useLocation();

  const searchNavigate = useCallback((searchQuery) => {
    const trimmed = searchQuery.trim();

    if (!trimmed) return;

    navigate(`/search?q=${encodeURIComponent(trimmed)}`);
  }, [navigate]);

  // Debounced search
  useEffect(() => {
    if (!query.trim()) return;

    const timer = setTimeout(() => {
      const params = new URLSearchParams(location.search);
      const currentQuery = params.get('q');

      if (location.pathname === '/search' && currentQuery === query.trim()) {
        return;
      }

      searchNavigate(query);
    }, 600);

    return () => clearTimeout(timer);
  }, [query, searchNavigate, location.pathname, location.search]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      searchNavigate(query);
    }
  };

  return (
    <div className="search-bar">
      <FiSearch className="search-bar__icon" aria-hidden="true" />

      <input
        type="search"
        className="search-bar__input"
        placeholder="Search products..."
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={handleKeyDown}
        aria-label="Search products"
      />
    </div>
  );
}
