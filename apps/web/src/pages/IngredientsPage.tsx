import { useEffect, useRef, useState } from 'react';
import { INGREDIENT_CATEGORIES } from '@mymenu/shared-types';
import type { Ingredient } from '@mymenu/shared-types';
import { ingredientsApi } from '../lib/ingredients.api';
import { useUIStore } from '../stores/ui.store';

export default function IngredientsPage() {
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<string>(INGREDIENT_CATEGORIES[0]);
  const [formUnit, setFormUnit] = useState('g');
  const [saving, setSaving] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const showToast = useUIStore(s => s.showToast);

  const cancelledRef = useRef(false);
  function load() {
    setLoading(true);
    ingredientsApi.list().then(items => {
      if (!cancelledRef.current) setIngredients(items);
    }).finally(() => {
      if (!cancelledRef.current) setLoading(false);
    });
  }
  useEffect(() => { cancelledRef.current = false; load(); return () => { cancelledRef.current = true; }; }, []);

  const filtered = ingredients.filter(ing =>
    !search.trim() || ing.name.includes(search.trim())
  );

  function resetForm() {
    setFormName('');
    setFormCategory(INGREDIENT_CATEGORIES[0]);
    setFormUnit('g');
    setEditId(null);
    setShowForm(false);
  }

  function openEdit(ing: Ingredient) {
    setFormName(ing.name);
    setFormCategory(ing.category);
    setFormUnit(ing.defaultUnit);
    setEditId(ing.id);
    setShowForm(true);
  }

  async function handleSave() {
    if (!formName.trim()) return;
    setSaving(true);
    try {
      if (editId) {
        await ingredientsApi.update(editId, { name: formName.trim(), category: formCategory, defaultUnit: formUnit.trim() || 'g' });
        showToast('食材已更新', 'info');
      } else {
        await ingredientsApi.create({ name: formName.trim(), category: formCategory, defaultUnit: formUnit.trim() || 'g' });
        showToast('食材已创建', 'info');
      }
      resetForm();
      load();
    } catch (e: any) {
      showToast(e.message || '操作失败', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string, name: string) {
    if (!confirm(`确定要删除「${name}」吗？`)) return;
    try {
      await ingredientsApi.remove(id);
      showToast('食材已删除', 'info');
      load();
    } catch (e: any) {
      showToast(e.message || '删除失败', 'error');
    }
  }

  return (
    <div className="px-4 py-6 max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-primary-800">食材库</h1>
          <p className="text-sm text-primary-400 mt-1">管理所有可用食材</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-4 py-2 rounded-full transition-colors"
        >+ 新建食材</button>
      </div>

      <input
        type="text"
        value={search}
        onChange={e => setSearch(e.target.value)}
        placeholder="搜索食材..."
        className="w-full bg-primary-50 rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all mb-4"
      />

      {showForm && (
        <div className="bg-primary-50 rounded-xl p-4 mb-4 space-y-3">
          <h2 className="font-semibold text-primary-800">{editId ? '编辑食材' : '新建食材'}</h2>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-primary-400 mb-1">名称</label>
              <input
                type="text"
                value={formName}
                onChange={e => setFormName(e.target.value)}
                maxLength={20}
                placeholder="食材名称"
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              />
            </div>
            <div>
              <label className="block text-xs text-primary-400 mb-1">分类</label>
              <select
                value={formCategory}
                onChange={e => setFormCategory(e.target.value)}
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              >
                {INGREDIENT_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-primary-400 mb-1">默认单位</label>
              <input
                type="text"
                value={formUnit}
                onChange={e => setFormUnit(e.target.value)}
                maxLength={10}
                placeholder="g"
                className="w-full bg-white rounded-lg px-3 py-2 text-sm border border-gray-200 focus:outline-none focus:ring-2 focus:ring-[#0071e3]/30"
              />
            </div>
          </div>
          <div className="flex gap-2 justify-end">
            <button
              onClick={resetForm}
              className="text-sm text-primary-400 hover:text-primary-600 px-4 py-1.5"
            >取消</button>
            <button
              onClick={handleSave}
              disabled={saving || !formName.trim()}
              className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm px-4 py-1.5 rounded-full disabled:opacity-50"
            >{saving ? '保存中...' : (editId ? '更新' : '创建')}</button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-primary-400">加载中...</p>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-primary-400">{search ? '未找到匹配食材' : '还没有食材，点击上方按钮新建'}</p>
        </div>
      ) : (
        <div className="space-y-1">
          {filtered.map(ing => (
            <div key={ing.id} className="py-3 flex items-center justify-between border-b border-primary-100 last:border-0">
              <div>
                <span className="font-medium text-sm text-primary-800">{ing.name}</span>
                <span className="text-xs text-primary-400 ml-2">· {ing.category} · {ing.defaultUnit}</span>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(ing)} className="text-xs text-[#0071e3] hover:underline">编辑</button>
                <button onClick={() => handleDelete(ing.id, ing.name)} className="text-xs text-red-400 hover:text-red-600">删除</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
