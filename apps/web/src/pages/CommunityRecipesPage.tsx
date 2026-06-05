import { useEffect, useState, useRef } from 'react';
import { recipesApi } from '../lib/recipes.api';
import type { Recipe, DishType, Difficulty } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { RecipeCard } from '../components/RecipeCard';

type TabKey = 'all' | 'official' | 'community' | 'bookmark';

const DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'official', label: '官方' },
  { key: 'community', label: '社区' },
  { key: 'bookmark', label: '我的收藏' },
];

const SOURCE_BADGE: Record<string, { label: string; className: string }> = {
  SYSTEM: { label: '官方', className: 'bg-blue-100 text-blue-700' },
  COMMUNITY: { label: '社区', className: 'bg-green-100 text-green-700' },
  USER: { label: '社区', className: 'bg-green-100 text-green-700' },
};

export default function CommunityRecipesPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('all');
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>();
  const [dishType, setDishType] = useState<DishType | ''>('');
  const [difficulty, setDifficulty] = useState<Difficulty | ''>('');



  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setDebouncedSearch(search), 300);
    return () => { if (searchTimer.current) clearTimeout(searchTimer.current); };
  }, [search]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    if (activeTab === 'bookmark') {
      recipesApi
        .listBookmarked()
        .then(data => {
          if (cancelled) return;
          setRecipes(data);
          setTotal(data.length);
        })
        .catch(e => !cancelled && setError(e.message || '加载失败'))
        .finally(() => !cancelled && setLoading(false));
      return () => { cancelled = true; };
    }

    recipesApi
      .listCommunity({
        search: debouncedSearch || undefined,
        dishType: dishType || undefined,
        difficulty: difficulty || undefined,
        pageSize: 50,
      })
      .then(res => {
        if (cancelled) return;
        let filtered = res.items;
        if (activeTab === 'official') filtered = filtered.filter(r => r.source === 'SYSTEM');
        else if (activeTab === 'community') filtered = filtered.filter(r => r.source === 'COMMUNITY');
        setRecipes(filtered);
        setTotal(filtered.length);
      })
      .catch(e => !cancelled && setError(e.message || '加载失败'))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [activeTab, debouncedSearch, dishType, difficulty]);

  function handleLike(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    recipesApi.toggleLike(id).then(res => {
      setRecipes(prev => prev.map(r =>
        r.id === id ? { ...r, isLiked: res.liked, likeCount: (r.likeCount ?? 0) + (res.liked ? 1 : -1) } : r
      ));
    }).catch(() => {});
  }

  function handleBookmark(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    recipesApi.toggleBookmark(id).then(res => {
      setRecipes(prev => prev.map(r =>
        r.id === id ? { ...r, isBookmarked: res.bookmarked, bookmarkCount: (r.bookmarkCount ?? 0) + (res.bookmarked ? 1 : -1) } : r
      ));
    }).catch(() => {});
  }

  function handleFork(e: React.MouseEvent, id: string) {
    e.preventDefault();
    e.stopPropagation();
    recipesApi.fork(id).then(() => {
      setRecipes(prev => prev.filter(r => r.id !== id));
    }).catch(() => {});
  }

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-primary-800">社区菜谱 ({total})</h1>
      </div>

      <div className="flex gap-1 mb-4 border-b border-gray-200">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab.key
                ? 'border-[#0071e3] text-[#0071e3]'
                : 'border-transparent text-primary-500 hover:text-primary-700'
            }`}
          >{tab.label}</button>
        ))}
      </div>

      <div className="bg-primary-50 rounded-xl p-4 mb-6 space-y-3">
        <input
          type="text"
          placeholder="搜索菜名..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-white rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
        />
        <div className="grid grid-cols-2 gap-3">
          <select
            value={dishType}
            onChange={e => setDishType(e.target.value as DishType | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有类型</option>
            {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
          </select>
          <select
            value={difficulty}
            onChange={e => setDifficulty(e.target.value as Difficulty | '')}
            className="bg-white rounded-xl px-4 py-3 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <option value="">所有难度</option>
            {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="bg-red-50 text-red-600 rounded-xl p-3 mb-4 text-sm">{error}</div>}

      {loading ? (
        <div className="text-center text-primary-400 py-8">加载中...</div>
      ) : recipes.length === 0 ? (
        <div className="text-center text-primary-400 py-16">
          <p>还没有菜谱</p>
          {activeTab === 'bookmark' && <p className="text-sm mt-1">去社区发现更多菜谱吧</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recipes.map(r => (
            <div key={r.id} className="bg-white rounded-lg border border-gray-100 overflow-hidden">
              {r.source && (
                <div className="pt-3 px-4">
                  <span className={`inline-block text-xs font-medium rounded-full px-2 py-0.5 ${SOURCE_BADGE[r.source]?.className || ''}`}>
                    {SOURCE_BADGE[r.source]?.label || r.source}
                  </span>
                </div>
              )}
              <RecipeCard recipe={r} />
              <div className="flex items-center gap-3 px-4 pb-3 text-sm text-primary-500 border-t border-gray-100 pt-2">
                {r.contributedByName && <span className="text-xs text-primary-400 truncate">by {r.contributedByName}</span>}
                <button
                  onClick={(e) => handleLike(e, r.id)}
                  className={`flex items-center gap-1 text-xs transition-colors ${r.isLiked ? 'text-red-500' : 'hover:text-red-400'}`}
                >♥ {r.likeCount ?? 0}</button>
                <button
                  onClick={(e) => handleBookmark(e, r.id)}
                  className={`flex items-center gap-1 text-xs transition-colors ${r.isBookmarked ? 'text-yellow-500' : 'hover:text-yellow-400'}`}
                >★ {r.bookmarkCount ?? 0}</button>
                <button
                  onClick={(e) => handleFork(e, r.id)}
                  className="flex items-center gap-1 text-xs hover:text-[#0071e3] transition-colors ml-auto"
                >+ 复制</button>
              </div>
            </div>
          ))}
        </div>
      )}

    </div>
  );
}
