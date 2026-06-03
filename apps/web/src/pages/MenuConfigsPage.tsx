import { useEffect, useState } from 'react';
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
      await onSaved();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-primary-800 mb-4">{isEdit ? '编辑菜单配置' : '新建菜单配置'}</h3>
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-primary-700 mb-1">名称 *</label>
            <input
              type="text"
              value={name}
              onChange={e => setName(e.target.value)}
              maxLength={30}
              className="w-full bg-primary-50 rounded-xl px-4 py-3 text-sm text-primary-800 placeholder-primary-400 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-primary-700">菜谱 (一顿对应一条规则) *</label>
              <button type="button" onClick={addRule} className="text-sm text-[#0071e3] hover:underline">+ 添加规则</button>
            </div>
            <div className="space-y-2">
              {rules.map((r, idx) => (
                <div key={idx} className="bg-primary-50 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xs text-primary-400 w-16">第 {idx + 1} 顿</span>
                    <select
                      value={r.mealType ?? ''}
                      onChange={e => updateRule(idx, { mealType: (e.target.value || undefined) as MealType | undefined })}
                      className="bg-white rounded-lg px-3 py-1.5 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                    >
                      {ALL_MEAL_TYPES.map(m => <option key={m} value={m}>{m ? MEAL_TYPE_LABELS[m] : '不指定'}</option>)}
                    </select>
                    <select
                      value={r.type}
                      onChange={e => updateRule(idx, { type: e.target.value as DishType })}
                      className="bg-white rounded-lg px-3 py-1.5 text-sm text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                    >
                      {ALL_DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
                    </select>
                    <button type="button" onClick={() => moveRule(idx, -1)} className="text-primary-400 hover:text-primary-600 px-1 text-sm" disabled={idx === 0}>↑</button>
                    <button type="button" onClick={() => moveRule(idx, 1)} className="text-primary-400 hover:text-primary-600 px-1 text-sm" disabled={idx === rules.length - 1}>↓</button>
                    <button type="button" onClick={() => removeRule(idx)} className="text-red-500 hover:text-red-600 text-sm">删除</button>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-primary-400">
                    <span>难度 ≤</span>
                    <select
                      value={r.difficultyMax ?? ''}
                      onChange={e => updateRule(idx, { difficultyMax: (e.target.value || undefined) as Difficulty | undefined })}
                      className="bg-white rounded-lg px-2 py-1 text-xs text-primary-700 outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                    >
                      {ALL_DIFFICULTIES.map(d => <option key={d} value={d}>{d ? DIFFICULTY_LABELS[d] : '不限'}</option>)}
                    </select>
                    <span>时间 ≤</span>
                    <input
                      type="number"
                      value={r.durationMax ?? ''}
                      onChange={e => updateRule(idx, { durationMax: e.target.value ? Number(e.target.value) : undefined })}
                      placeholder="不限"
                      className="bg-white rounded-lg px-2 py-1 text-xs text-primary-700 w-20 outline-none focus:ring-2 focus:ring-[#0071e3]/30"
                    />
                    <span>分钟</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-sm text-primary-700 cursor-pointer">
            <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} className="rounded" />
            设为默认配置
          </label>
          {error && <div className="text-red-500 text-sm">{error}</div>}
        </div>
        <div className="flex justify-end gap-3 mt-6">
          <button onClick={onClose} className="px-5 py-2.5 text-sm text-primary-600 bg-primary-50 rounded-full hover:bg-primary-100 transition-colors">取消</button>
          <button onClick={onSave} disabled={saving || !name || rules.length === 0} className="px-5 py-2.5 text-sm bg-[#0071e3] text-white rounded-full hover:bg-[#0077ed] transition-colors disabled:opacity-50">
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

  if (loading) return <div className="pt-16 text-center text-primary-400">加载中...</div>;
  if (error) return <div className="pt-16 text-center text-red-500">{error}</div>;

  return (
    <div className="px-4 py-6 max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold text-primary-800">菜单配置</h1>
        <button
          onClick={() => setModal({ mode: 'create' })}
          className="bg-[#0071e3] hover:bg-[#0077ed] text-white text-sm font-medium px-5 py-2.5 rounded-full transition-colors"
        >+ 新建配置</button>
      </div>

      <div className="space-y-2">
        {configs.map(cfg => (
          <div key={cfg.id} className="bg-primary-50 rounded-xl px-4 py-3.5">
            <div className="flex items-start justify-between mb-2">
              <div>
                <h3 className="font-semibold text-primary-800">
                  {cfg.name}
                  {cfg.isDefault && <span className="text-xs bg-primary-200 text-primary-600 rounded-full px-2.5 py-0.5 ml-2">默认</span>}
                </h3>
                <p className="text-xs text-primary-400 mt-0.5">{cfg.rules.length} 顿</p>
              </div>
              <div className="flex gap-3 text-sm">
                <button onClick={() => setModal({ mode: 'edit', config: cfg })} className="text-[#0071e3] hover:text-[#0077ed] transition-colors">编辑</button>
                {!cfg.isDefault && (
                  <button onClick={() => onSetDefault(cfg)} className="text-[#0071e3] hover:text-[#0077ed] transition-colors">设为默认</button>
                )}
                <button onClick={() => onDelete(cfg.id)} className="text-red-500 hover:text-red-600 transition-colors">删除</button>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cfg.rules.map((r, idx) => (
                <span key={idx} className="text-xs bg-white text-primary-500 rounded-full px-2.5 py-1">
                  {r.mealType ? MEAL_TYPE_LABELS[r.mealType] : '未指定'}: {DISH_TYPE_LABELS[r.type]}
                </span>
              ))}
            </div>
          </div>
        ))}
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
