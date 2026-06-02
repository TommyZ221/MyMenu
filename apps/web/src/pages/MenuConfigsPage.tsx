import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MenuConfig, DishType, Difficulty, MealType, ConfigRule, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';

const ALL_DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const ALL_MEAL_TYPES: (MealType | '')[] = ['', 'BREAKFAST', 'LUNCH', 'DINNER'];
const ALL_DIFFICULTIES: (Difficulty | '')[] = ['', 'EASY', 'MEDIUM', 'HARD'];

function defaultRules(): ConfigRule[] {
  return [
    { type: 'MEAT', mealType: 'LUNCH' },
    { type: 'VEG', mealType: 'LUNCH' },
    { type: 'SMALL_MEAT', mealType: 'DINNER' },
    { type: 'SOUP', mealType: 'DINNER' },
  ];
}

interface FormModalProps {
  initial: MenuConfig | null;
  onClose: () => void;
  onSaved: () => void;
}

function ConfigFormModal({ initial, onClose, onSaved }: FormModalProps) {
  const isEdit = initial !== null;
  const [name, setName] = useState(initial?.name ?? '');
  const [isDefault, setIsDefault] = useState(initial?.isDefault ?? false);
  const [rules, setRules] = useState<ConfigRule[]>(
    initial ? (initial.rules as ConfigRule[]) : defaultRules(),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function addRule() { setRules([...rules, { type: 'VEG' as DishType }]); }
  function updateRule(idx: number, patch: Partial<ConfigRule>) {
    setRules(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function removeRule(idx: number) { setRules(rules.filter((_, i) => i !== idx)); }
  function moveRule(idx: number, dir: -1 | 1) {
    const next = [...rules];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setRules(next);
  }

  async function onSave() {
    setSaving(true);
    setError(null);
    try {
      if (isEdit && initial) {
        const payload: UpdateMenuConfigInput = { name, rules, isDefault };
        await menuConfigsApi.update(initial.id, payload);
      } else {
        const payload: CreateMenuConfigInput = { name, rules, isDefault };
        await menuConfigsApi.create(payload);
      }
      onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6">
        <h3 className="text-lg font-semibold mb-4">{isEdit ? '编辑菜单配置' : '新建菜单配置'}</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">名称 *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={30}
              className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-sm font-medium text-gray-700">菜谱 (一顿对应一条规则) *</label>
              <button type="button" onClick={addRule} className="text-sm text-primary-600 hover:underline">+ 添加规则</button>
            </div>
            <div className="space-y-2">
              {rules.map((r, idx) => (
                <div key={idx} className="border border-gray-200 rounded-md p-2 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-gray-500 w-16">第 {idx + 1} 顿</span>
                    <select
                      value={r.mealType ?? ''}
                      onChange={e => updateRule(idx, { mealType: (e.target.value || undefined) as MealType | undefined })}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      {ALL_MEAL_TYPES.map(m => <option key={m} value={m}>{m ? MEAL_TYPE_LABELS[m] : '不指定'}</option>)}
                    </select>
                    <select
                      value={r.type}
                      onChange={e => updateRule(idx, { type: e.target.value as DishType })}
                      className="border border-gray-300 rounded-md px-2 py-1 text-sm"
                    >
                      {ALL_DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
                    </select>
                    <button type="button" onClick={() => moveRule(idx, -1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === 0}>↑</button>
                    <button type="button" onClick={() => moveRule(idx, 1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === rules.length - 1}>↓</button>
                    <button type="button" onClick={() => removeRule(idx)} className="text-red-500 hover:underline text-sm">删除</button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-gray-600">
                    <span>难度 ≤</span>
                    <select
                      value={r.difficultyMax ?? ''}
                      onChange={e => updateRule(idx, { difficultyMax: (e.target.value || undefined) as Difficulty | undefined })}
                      className="border border-gray-300 rounded-md px-2 py-0.5 text-xs"
                    >
                      {ALL_DIFFICULTIES.map(d => <option key={d} value={d}>{d ? DIFFICULTY_LABELS[d] : '不限'}</option>)}
                    </select>
                    <span>时间 ≤</span>
                    <input
                      type="number"
                      value={r.durationMax ?? ''}
                      onChange={e => updateRule(idx, { durationMax: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="不限"
                      className="border border-gray-300 rounded-md px-2 py-0.5 text-xs w-20"
                    />
                    <span>分钟</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} />
            设为默认配置
          </label>
          {error && <div className="text-red-600 text-sm">{error}</div>}
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button onClick={onClose} className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50">取消</button>
          <button onClick={onSave} disabled={saving || !name || rules.length === 0} className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50">
            {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function MenuConfigsPage() {
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<{ mode: 'create' } | { mode: 'edit'; config: MenuConfig } | null>(null);

  async function load() {
    setLoading(true);
    try {
      setConfigs(await menuConfigsApi.list());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function onSetDefault(cfg: MenuConfig) {
    try {
      await menuConfigsApi.setDefault(cfg.id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function onDelete(id: string) {
    if (!confirm('确定要删除此配置？')) return;
    try {
      await menuConfigsApi.remove(id);
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  if (loading) return <div className="p-8 text-gray-500">加载中...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
          <button onClick={() => setModal({ mode: 'create' })} className="bg-primary-600 text-white px-4 py-2 rounded-md text-sm hover:bg-primary-700">+ 新建配置</button>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">菜单配置</h1>
        <div className="space-y-3">
          {configs.map(cfg => (
            <div key={cfg.id} className="bg-white rounded-lg shadow-sm p-4">
              <div className="flex items-start justify-between mb-2">
                <div>
                  <h3 className="font-semibold text-primary-800">
                    {cfg.name} {cfg.isDefault && <span className="text-xs bg-primary-100 text-primary-700 rounded-full px-2 py-0.5 ml-2">默认</span>}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1">{cfg.rules.length} 顿</p>
                </div>
                <div className="flex gap-2 text-sm">
                  <button onClick={() => setModal({ mode: 'edit', config: cfg })} className="text-primary-600 hover:underline">编辑</button>
                  {!cfg.isDefault && (
                    <button onClick={() => onSetDefault(cfg)} className="text-primary-600 hover:underline">设为默认</button>
                  )}
                  <button onClick={() => onDelete(cfg.id)} className="text-red-500 hover:underline">删除</button>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {cfg.rules.map((r, idx) => (
                  <span key={idx} className="text-xs bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">
                    {r.mealType ? MEAL_TYPE_LABELS[r.mealType] : '未指定'}: {DISH_TYPE_LABELS[r.type]}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      {modal && (
        <ConfigFormModal
          initial={modal.mode === 'edit' ? modal.config : null}
          onClose={() => setModal(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}
