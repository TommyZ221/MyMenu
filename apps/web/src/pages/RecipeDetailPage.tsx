import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { Recipe } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { recipesApi } from '../lib/recipes.api';

export default function RecipeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [bookmarkCount, setBookmarkCount] = useState(0);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    recipesApi
      .get(id)
      .then(setRecipe)
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (recipe) {
      setIsLiked(recipe.isLiked ?? false);
      setIsBookmarked(recipe.isBookmarked ?? false);
      setLikeCount(recipe.likeCount ?? 0);
      setBookmarkCount(recipe.bookmarkCount ?? 0);
    }
  }, [recipe]);

  async function onDelete() {
    if (!recipe || !id) return;
    if (!confirm(`确定要删除"${recipe.name}"吗？此操作不可撤销。`)) return;
    setDeleting(true);
    try {
      await recipesApi.remove(id);
      navigate('/recipes');
    } catch (e) {
      setError((e as Error).message || '删除失败');
      setDeleting(false);
    }
  }

  async function handleToggleLike() {
    if (!id) return;
    const { liked } = await recipesApi.toggleLike(id);
    setIsLiked(liked);
    setLikeCount(c => c + (liked ? 1 : -1));
  }

  async function handleToggleBookmark() {
    if (!id) return;
    const { bookmarked } = await recipesApi.toggleBookmark(id);
    setIsBookmarked(bookmarked);
    setBookmarkCount(c => c + (bookmarked ? 1 : -1));
  }

  async function handleFork() {
    if (!id) return;
    const forked = await recipesApi.fork(id);
    navigate(`/recipes/${forked.id}`);
  }

  async function handleShareToCommunity() {
    if (!id) return;
    try {
      await recipesApi.shareToCommunity(id);
      navigate('/community');
    } catch (e) {
      setError((e as Error).message || '分享失败');
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;
  if (error) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="bg-red-50 text-red-600 rounded-md p-4 text-sm">{error}</div>
    </div>
  );
  if (!recipe) return null;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <button onClick={() => navigate(-1)} className="text-sm text-primary-600 hover:underline">← 返回</button>
          <div className="flex gap-2">
            {(!recipe.source || recipe.source === 'USER') && (
              <>
                <Link
                  to={`/recipes/${recipe.id}/edit`}
                  className="text-sm bg-white border border-primary-200 text-primary-700 px-3 py-1.5 rounded-md hover:bg-primary-50"
                >编辑</Link>
                <button
                  onClick={handleShareToCommunity}
                  className="text-sm bg-white border border-green-200 text-green-600 px-3 py-1.5 rounded-md hover:bg-green-50"
                >分享到社区</button>
                <button
                  onClick={onDelete}
                  disabled={deleting}
                  className="text-sm bg-white border border-red-200 text-red-600 px-3 py-1.5 rounded-md hover:bg-red-50 disabled:opacity-50"
                >{deleting ? '删除中...' : '删除'}</button>
              </>
            )}
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <div className="flex items-start justify-between mb-2">
            <h1 className="text-3xl font-bold text-primary-800">{recipe.name}</h1>
            <span className="text-sm bg-primary-100 text-primary-700 rounded-full px-3 py-1">{DISH_TYPE_LABELS[recipe.dishType]}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-gray-600 mb-3">
            <span>⏱ {recipe.durationMin} 分钟</span>
            <span>📊 {DIFFICULTY_LABELS[recipe.difficulty]}</span>
            {recipe.cuisine && <span>🍜 {recipe.cuisine}</span>}
          </div>
          {recipe.description && <p className="text-gray-700 leading-relaxed">{recipe.description}</p>}
        </div>

        {/* community recipe actions */}
        {recipe.source && recipe.source !== 'USER' && (
          <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
            <div className="flex items-center gap-4">
              <button
                onClick={handleToggleLike}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm border transition-colors ${
                  isLiked ? 'border-red-200 bg-red-50 text-red-600' : 'border-gray-200 text-gray-600 hover:border-red-200'
                }`}
              >
                <span>{isLiked ? '❤️' : '🤍'}</span>
                <span>{likeCount}</span>
              </button>
              <button
                onClick={handleToggleBookmark}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm border transition-colors ${
                  isBookmarked ? 'border-yellow-200 bg-yellow-50 text-yellow-600' : 'border-gray-200 text-gray-600 hover:border-yellow-200'
                }`}
              >
                <span>{isBookmarked ? '🔖' : '🏷️'}</span>
                <span>{bookmarkCount}</span>
              </button>
              <button
                onClick={handleFork}
                className="ml-auto bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm px-5 py-2 rounded-full transition-colors"
              >复制到我的菜谱</button>
            </div>
          </div>
        )}

        <div className="bg-white rounded-lg shadow-sm p-6 mb-4">
          <h2 className="text-lg font-semibold text-primary-800 mb-3">食材</h2>
          <ul className="divide-y divide-gray-100">
            {recipe.ingredients?.map(ing => (
              <li key={ing.id} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-medium">{ing.ingredientName}</span>
                  <span className="text-xs text-gray-500 ml-2">· {ing.category}</span>
                </div>
                <span className="text-sm text-gray-700">
                  {ing.quantity} {ing.unit}
                  {ing.note && <span className="text-xs text-gray-500 ml-2">（{ing.note}）</span>}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-white rounded-lg shadow-sm p-6">
          <h2 className="text-lg font-semibold text-primary-800 mb-3">步骤</h2>
          <ol className="space-y-3">
            {recipe.steps?.map(s => (
              <li key={s.id} className="flex gap-3">
                <span className="bg-primary-500 text-white rounded-full w-7 h-7 flex items-center justify-center text-sm flex-shrink-0">{s.order}</span>
                <p className="text-gray-700 leading-relaxed pt-0.5">{s.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
