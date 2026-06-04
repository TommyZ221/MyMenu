import { useState } from 'react';
import type { MenuConfig, DishType, Difficulty, MealType, ConfigRule, CreateMenuConfigInput, UpdateMenuConfigInput } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';

export const ALL_DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
export const ALL_MEAL_TYPES: (MealType | '')[] = ['', 'BREAKFAST', 'LUNCH', 'DINNER'];
export const ALL_DIFFICULTIES: (Difficulty | '')[] = ['', 'EASY', 'MEDIUM', 'HARD'];

export function defaultRules(): ConfigRule[] {
  return [
    { type: 'MEAT', mealType: 'LUNCH' },
    { type: 'VEG', mealType: 'LUNCH' },
    { type: 'SMALL_MEAT', mealType: 'DINNER' },
    { type: 'SOUP', mealType: 'DINNER' },
  ];
}

interface ConfigFormModalProps {
  initial: MenuConfig | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function ConfigFormModal({ initial, onClose, onSaved }: ConfigFormModalProps) {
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
