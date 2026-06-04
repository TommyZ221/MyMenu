import { useEffect, useRef, useState } from 'react';
import type { Ingredient } from '@mymenu/shared-types';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';
import { ingredientsApi } from '../lib/ingredients.api';

export interface SelectedIngredient {
  ingredientId: string;
  name: string;
  category: string;
  defaultUnit: string;
}

interface Props {
  value: SelectedIngredient | null;
  onChange: (ing: SelectedIngredient | null) => void;
  placeholder?: string;
}

export function IngredientAutocomplete({ value, onChange, placeholder = '搜索食材...' }: Props) {
  const [query, setQuery] = useState(value?.name ?? '');
  const [results, setResults] = useState<Ingredient[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value?.name ?? '');
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (value && query === value.name) {
      setResults([]);
      return;
    }
    if (query.trim().length === 0) {
      setResults([]);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      ingredientsApi
        .list({ search: query.trim() })
        .then(items => {
          setResults(items);
          setShowDropdown(true);
        })
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
  }, [query, value]);

  function selectIngredient(ing: Ingredient) {
    onChange({
      ingredientId: ing.id,
      name: ing.name,
      category: ing.category,
      defaultUnit: ing.defaultUnit,
    });
    setQuery(ing.name);
    setShowDropdown(false);
  }

  async function createNew() {
    if (!query.trim()) return;
    setCreating(true);
    try {
      const ing = await ingredientsApi.create({
        name: query.trim(),
        category: INGREDIENT_CATEGORIES[0],
        defaultUnit: 'g',
      });
      selectIngredient(ing);
    } catch {
      try {
        const items = await ingredientsApi.list({ search: query.trim() });
        const match = items.find(i => i.name === query.trim());
        if (match) selectIngredient(match);
      } catch { /* ignore */ }
    } finally {
      setCreating(false);
    }
  }

  const exactMatch = results.some(r => r.name === query.trim());

  return (
    <div ref={containerRef} className="relative">
      <input
        type="text"
        value={query}
        onChange={e => {
          setQuery(e.target.value);
          if (value) onChange(null);
        }}
        onFocus={() => {
          if (results.length > 0 || query.trim()) setShowDropdown(true);
        }}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        autoComplete="off"
      />
      {showDropdown && (results.length > 0 || query.trim()) && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg max-h-60 overflow-y-auto">
          {results.map(ing => (
            <button
              key={ing.id}
              type="button"
              onClick={() => selectIngredient(ing)}
              className="w-full text-left px-3 py-2 hover:bg-primary-50 text-sm flex items-center justify-between"
            >
              <span className="font-medium">{ing.name}</span>
              <span className="text-xs text-gray-500">{ing.category} · {ing.defaultUnit}</span>
            </button>
          ))}
          {query.trim() && !exactMatch && (
            <button
              type="button"
              onClick={createNew}
              disabled={creating}
              className="w-full text-left px-3 py-2 hover:bg-primary-50 text-sm text-[#0071e3] border-t border-gray-100 disabled:opacity-50"
            >
              {creating ? '创建中...' : `+ 新增「${query.trim()}」`}
            </button>
          )}
        </div>
      )}
      {loading && !showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg p-2 text-xs text-gray-500">
          搜索中...
        </div>
      )}
    </div>
  );
}
