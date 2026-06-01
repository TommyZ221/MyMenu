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
  const [showCreate, setShowCreate] = useState(false);
  const [newCategory, setNewCategory] = useState<string>(INGREDIENT_CATEGORIES[0]);
  const [newUnit, setNewUnit] = useState('g');
  const [creating, setCreating] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (value) {
      setQuery(value.name);
    } else {
      setQuery('');
    }
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowDropdown(false);
        setShowCreate(false);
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
      setShowCreate(false);
      return;
    }
    setLoading(true);
    debounceRef.current = setTimeout(() => {
      ingredientsApi
        .list({ search: query.trim() })
        .then(items => {
          setResults(items);
          setShowDropdown(true);
          setShowCreate(items.length === 0);
        })
        .catch(() => setResults([]))
        .finally(() => setLoading(false));
    }, 300);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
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
    setShowCreate(false);
  }

  async function createNew() {
    if (!query.trim()) return;
    setCreating(true);
    try {
      const ing = await ingredientsApi.create({
        name: query.trim(),
        category: newCategory,
        defaultUnit: newUnit.trim() || 'g',
      });
      selectIngredient(ing);
    } catch {
      // ignore
    } finally {
      setCreating(false);
    }
  }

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
          if (results.length > 0) setShowDropdown(true);
          else if (query.trim() && !value) setShowCreate(true);
        }}
        placeholder={placeholder}
        className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary-400"
        autoComplete="off"
      />
      {showDropdown && results.length > 0 && (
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
        </div>
      )}
      {showCreate && !showDropdown && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg p-3 space-y-2">
          <p className="text-xs text-gray-600">未找到 "{query}"，创建新食材：</p>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              className="border border-gray-300 rounded-md px-2 py-1 text-sm"
            >
              {INGREDIENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
            <input
              type="text"
              value={newUnit}
              onChange={e => setNewUnit(e.target.value)}
              placeholder="默认单位"
              className="border border-gray-300 rounded-md px-2 py-1 text-sm"
            />
          </div>
          <button
            type="button"
            onClick={createNew}
            disabled={creating}
            className="w-full bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium py-1.5 rounded-md disabled:opacity-50"
          >
            {creating ? '创建中...' : '创建并选择'}
          </button>
        </div>
      )}
      {loading && !showDropdown && !showCreate && (
        <div className="absolute z-10 w-full mt-1 bg-white border border-gray-200 rounded-md shadow-lg p-2 text-xs text-gray-500">
          搜索中...
        </div>
      )}
    </div>
  );
}
