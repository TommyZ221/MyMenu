import { FormEvent, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { DishType, Difficulty, Recipe, RecipeIngredient } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { recipesApi, RecipeIngredientInput, RecipeStepInput } from '../lib/recipes.api';
import { IngredientAutocomplete, SelectedIngredient } from '../components/IngredientAutocomplete';

const DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

interface IngredientRow {
  tempId: string;
  selected: SelectedIngredient | null;
  quantity: string;
  unit: string;
  note: string;
}
interface StepRow {
  tempId: string;
  order: number;
  description: string;
}

function genId() {
  return Math.random().toString(36).slice(2, 10);
}

export default function RecipeFormPage() {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState('');
  const [dishType, setDishType] = useState<DishType>('SMALL_MEAT');
  const [cuisine, setCuisine] = useState('');
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [durationMin, setDurationMin] = useState('15');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState('');

  const [ingredients, setIngredients] = useState<IngredientRow[]>([{ tempId: genId(), selected: null, quantity: '', unit: 'g', note: '' }]);
  const [steps, setSteps] = useState<StepRow[]>([{ tempId: genId(), order: 1, description: '' }]);

  useEffect(() => {
    if (!isEdit || !id) return;
    setLoading(true);
    recipesApi
      .get(id)
      .then((r) => {
        setName(r.name);
        setDishType(r.dishType);
        setCuisine(r.cuisine ?? '');
        setDifficulty(r.difficulty);
        setDurationMin(String(r.durationMin));
        setDescription(r.description ?? '');
        setCoverImage(r.coverImage ?? '');
        setIngredients(
          r.ingredients?.map((ing: RecipeIngredient, idx) => ({
            tempId: genId(),
            selected: {
              ingredientId: ing.ingredientId,
              name: ing.ingredientName,
              category: ing.category,
              defaultUnit: ing.unit,
            },
            quantity: String(ing.quantity),
            unit: ing.unit,
            note: ing.note ?? '',
          })) ?? [],
        );
        setSteps(
          r.steps?.map((s) => ({ tempId: genId(), order: s.order, description: s.description })) ?? [],
        );
      })
      .catch((e) => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  function addIngredient() {
    setIngredients([...ingredients, { tempId: genId(), selected: null, quantity: '', unit: 'g', note: '' }]);
  }
  function removeIngredient(tempId: string) {
    setIngredients(ingredients.filter(i => i.tempId !== tempId));
  }
  function updateIngredient(tempId: string, patch: Partial<IngredientRow>) {
    setIngredients(ingredients.map(i => (i.tempId === tempId ? { ...i, ...patch } : i)));
  }

  function addStep() {
    setSteps([...steps, { tempId: genId(), order: steps.length + 1, description: '' }]);
  }
  function removeStep(tempId: string) {
    const filtered = steps.filter(s => s.tempId !== tempId);
    setSteps(filtered.map((s, idx) => ({ ...s, order: idx + 1 })));
  }
  function updateStep(tempId: string, patch: Partial<StepRow>) {
    setSteps(steps.map(s => (s.tempId === tempId ? { ...s, ...patch } : s)));
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const validIngredients = ingredients.filter(i => i.selected && i.quantity && i.unit);
    if (validIngredients.length === 0) {
      setError('请至少添加一个有效食材（已选食材 + 数量 + 单位）');
      return;
    }
    const validSteps = steps.filter(s => s.description.trim());
    if (validSteps.length === 0) {
      setError('请至少添加一个有效步骤');
      return;
    }
    const ingredientsPayload: RecipeIngredientInput[] = validIngredients.map((i, idx) => ({
      ingredientId: i.selected!.ingredientId,
      quantity: Number(i.quantity),
      unit: i.unit,
      note: i.note || undefined,
      order: idx + 1,
    }));
    const stepsPayload: RecipeStepInput[] = validSteps.map((s) => ({ order: s.order, description: s.description }));
    const payload = {
      name: name.trim(),
      dishType,
      cuisine: cuisine || undefined,
      difficulty,
      durationMin: Number(durationMin),
      description: description || undefined,
      coverImage: coverImage || undefined,
      ingredients: ingredientsPayload,
      steps: stepsPayload,
    };
    setSubmitting(true);
    try {
      if (isEdit && id) {
        await recipesApi.update(id, payload);
        navigate(`/recipes/${id}`);
      } else {
        const created = await recipesApi.create(payload);
        navigate(`/recipes/${created.id}`);
      }
    } catch (e) {
      setError((e as Error).message || '保存失败');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;
  }

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/recipes" className="text-sm text-primary-600 hover:underline">← 返回菜谱库</Link>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">{isEdit ? '编辑菜谱' : '新建菜谱'}</h1>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="bg-white rounded-lg p-4 shadow-sm space-y-3">
            <h2 className="font-semibold text-primary-800">基本信息</h2>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">菜名 *</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                required
                maxLength={50}
                className="w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary-400"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">类型 *</label>
                <select value={dishType} onChange={e => setDishType(e.target.value as DishType)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                  {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">难度 *</label>
                <select value={difficulty} onChange={e => setDifficulty(e.target.value as Difficulty)} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm">
                  {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">菜系</label>
                <input value={cuisine} onChange={e => setCuisine(e.target.value)} maxLength={20} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">预计耗时 (分钟) *</label>
                <input type="number" min={1} max={600} value={durationMin} onChange={e => setDurationMin(e.target.value)} required className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} maxLength={1000} rows={2} className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm" />
            </div>
          </div>

          <div className="bg-white rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-primary-800">食材 *</h2>
              <button type="button" onClick={addIngredient} className="text-sm text-primary-600 hover:underline">+ 添加</button>
            </div>
            {ingredients.map((ing) => (
              <div key={ing.tempId} className="border border-gray-200 rounded-md p-3 space-y-2">
                <div className="grid grid-cols-12 gap-2">
                  <div className="col-span-6">
                    <IngredientAutocomplete
                      value={ing.selected}
                      onChange={(v) => updateIngredient(ing.tempId, { selected: v, unit: v?.defaultUnit || ing.unit })}
                    />
                  </div>
                  <div className="col-span-2">
                    <input type="number" min="0.01" step="0.01" placeholder="数量" value={ing.quantity} onChange={e => updateIngredient(ing.tempId, { quantity: e.target.value })} className="w-full border border-gray-300 rounded-md px-2 py-2 text-sm" />
                  </div>
                  <div className="col-span-2">
                    <input placeholder="单位" value={ing.unit} onChange={e => updateIngredient(ing.tempId, { unit: e.target.value })} className="w-full border border-gray-300 rounded-md px-2 py-2 text-sm" />
                  </div>
                  <div className="col-span-2">
                    <button type="button" onClick={() => removeIngredient(ing.tempId)} className="w-full text-sm text-red-600 hover:underline">删除</button>
                  </div>
                </div>
                <input placeholder="备注（可选）" value={ing.note} onChange={e => updateIngredient(ing.tempId, { note: e.target.value })} className="w-full border border-gray-300 rounded-md px-2 py-1.5 text-xs" />
              </div>
            ))}
          </div>

          <div className="bg-white rounded-lg p-4 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-primary-800">步骤 *</h2>
              <button type="button" onClick={addStep} className="text-sm text-primary-600 hover:underline">+ 添加步骤</button>
            </div>
            {steps.map((s) => (
              <div key={s.tempId} className="flex gap-2 items-start">
                <span className="bg-primary-100 text-primary-700 rounded-full w-6 h-6 flex items-center justify-center text-sm flex-shrink-0 mt-1">{s.order}</span>
                <textarea
                  value={s.description}
                  onChange={e => updateStep(s.tempId, { description: e.target.value })}
                  rows={2}
                  maxLength={500}
                  placeholder="详细描述这个步骤..."
                  className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
                <button type="button" onClick={() => removeStep(s.tempId)} className="text-sm text-red-600 hover:underline mt-2">删除</button>
              </div>
            ))}
          </div>

          {error && <div className="bg-red-50 text-red-600 rounded-md p-3 text-sm">{error}</div>}

          <div className="flex gap-3">
            <button type="submit" disabled={submitting} className="bg-primary-500 hover:bg-primary-600 text-white font-medium px-6 py-2 rounded-md disabled:opacity-50">
              {submitting ? '保存中...' : isEdit ? '保存修改' : '创建菜谱'}
            </button>
            <Link to="/recipes" className="bg-gray-100 hover:bg-gray-200 text-gray-700 font-medium px-6 py-2 rounded-md">取消</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
