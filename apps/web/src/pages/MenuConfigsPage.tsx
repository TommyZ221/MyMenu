import { FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { MenuConfig, DishType, Difficulty } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi, ConfigRuleInput, CreateMenuConfigInput } from '../lib/menu-configs.api';

const DISH_TYPES: DishType[] = ['MEAT', 'SMALL_MEAT', 'VEG', 'SOUP', 'COLD'];
const DIFFICULTIES: Difficulty[] = ['EASY', 'MEDIUM', 'HARD'];

function defaultRules(): ConfigRuleInput[] {
  return [
    { type: 'MEAT' as DishType },
    { type: 'SMALL_MEAT' as DishType },
    { type: 'VEG' as DishType },
  ];
}

function ruleLabel(r: ConfigRuleInput): string {
  const parts = [DISH_TYPE_LABELS[r.type]];
  if (r.difficultyMax) parts.push(`≤${DIFFICULTY_LABELS[r.difficultyMax]}`);
  if (r.durationMax) parts.push(`≤${r.durationMax}分钟`);
  return parts.join(' · ');
}

export default function MenuConfigsPage() {
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState('3 菜一荤一小荤一素');
  const [isDefault, setIsDefault] = useState(false);
  const [rules, setRules] = useState<ConfigRuleInput[]>(defaultRules());
  const [submitting, setSubmitting] = useState(false);

  function load() {
    setLoading(true);
    menuConfigsApi
      .list()
      .then(setConfigs)
      .catch(e => setError(e.message || '加载失败'))
      .finally(() => setLoading(false));
  }
  useEffect(load, []);

  function addRule() {
    setRules([...rules, { type: 'VEG' as DishType }]);
  }
  function updateRule(idx: number, patch: Partial<ConfigRuleInput>) {
    setRules(rules.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  }
  function removeRule(idx: number) {
    setRules(rules.filter((_, i) => i !== idx));
  }
  function moveRule(idx: number, delta: number) {
    const next = [...rules];
    const target = idx + delta;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setRules(next);
  }

  async function onCreate(e: FormEvent) {
    e.preventDefault();
    if (rules.length === 0) {
      setError('请至少添加一条规则');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const payload: CreateMenuConfigInput = { name, rules, isDefault };
      await menuConfigsApi.create(payload);
      setShowForm(false);
      setName('3 菜一荤一小荤一素');
      setIsDefault(false);
      setRules(defaultRules());
      load();
    } catch (e) {
      setError((e as Error).message || '创建失败');
    } finally {
      setSubmitting(false);
    }
  }

  async function onDelete(id: string) {
    if (!confirm('确定要删除这个菜单配置吗？')) return;
    try {
      await menuConfigsApi.remove(id);
      load();
    } catch (e) {
      setError((e as Error).message || '删除失败');
    }
  }

  async function onSetDefault(cfg: MenuConfig) {
    if (cfg.isDefault) return;
    try {
      await menuConfigsApi.update(cfg.id, { isDefault: true });
      load();
    } catch (e) {
      setError((e as Error).message || '设置失败');
    }
  }

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <Link to="/" className="text-sm text-primary-600 hover:underline">← 返回首页</Link>
          <button
            onClick={() => setShowForm(!showForm)}
            className="bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium px-4 py-2 rounded-md"
          >{showForm ? '取消' : '+ 新建配置'}</button>
        </div>
        <h1 className="text-2xl font-bold text-primary-800 mb-4">菜单配置</h1>

        {showForm && (
          <form onSubmit={onCreate} className="bg-white rounded-lg p-4 shadow-sm mb-4 space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">配置名 *</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                required
                maxLength={30}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-sm font-medium text-gray-700">菜谱 (一道菜对应一条规则) *</label>
                <button type="button" onClick={addRule} className="text-sm text-primary-600 hover:underline">+ 添加规则</button>
              </div>
              <div className="space-y-2">
                {rules.map((r, idx) => (
                  <div key={idx} className="border border-gray-200 rounded-md p-2 space-y-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-500 w-16">第 {idx + 1} 道菜</span>
                      <select
                        value={r.type}
                        onChange={e => updateRule(idx, { type: e.target.value as DishType })}
                        className="flex-1 border border-gray-300 rounded-md px-2 py-1 text-sm"
                      >
                        {DISH_TYPES.map(t => <option key={t} value={t}>{DISH_TYPE_LABELS[t]}</option>)}
                      </select>
                      <button type="button" onClick={() => moveRule(idx, -1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === 0}>↑</button>
                      <button type="button" onClick={() => moveRule(idx, 1)} className="text-gray-500 hover:text-gray-700 px-1" disabled={idx === rules.length - 1}>↓</button>
                      <button type="button" onClick={() => removeRule(idx)} className="text-red-500 hover:text-red-700 text-sm">删除</button>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-gray-500">难度 ≤</span>
                      <select
                        value={r.difficultyMax || ''}
                        onChange={e => updateRule(idx, { difficultyMax: (e.target.value || undefined) as Difficulty | undefined })}
                        className="border border-gray-300 rounded-md px-2 py-0.5"
                      >
                        <option value="">不限</option>
                        {DIFFICULTIES.map(d => <option key={d} value={d}>{DIFFICULTY_LABELS[d]}</option>)}
                      </select>
                      <span className="text-gray-500 ml-2">时长 ≤</span>
                      <input
                        type="number"
                        min={1}
                        max={600}
                        value={r.durationMax || ''}
                        onChange={e => updateRule(idx, { durationMax: e.target.value ? Number(e.target.value) : undefined })}
                        className="w-20 border border-gray-300 rounded-md px-2 py-0.5"
                        placeholder="不限"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={isDefault} onChange={e => setIsDefault(e.target.checked)} />
              设为默认配置
            </label>
            {error && <div className="text-sm text-red-600 bg-red-50 rounded-md p-2">{error}</div>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white font-medium py-2 rounded-md disabled:opacity-50"
            >{submitting ? '创建中...' : '创建配置'}</button>
          </form>
        )}

        {loading ? (
          <div className="text-center text-gray-500 py-8">加载中...</div>
        ) : configs.length === 0 ? (
          <div className="text-center text-gray-500 py-8">还没有菜单配置</div>
        ) : (
          <div className="space-y-3">
            {configs.map(cfg => (
              <div key={cfg.id} className="bg-white rounded-lg p-4 shadow-sm">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-primary-800">{cfg.name}</h3>
                    {cfg.isDefault && <span className="text-xs bg-primary-100 text-primary-700 rounded-full px-2 py-0.5">默认</span>}
                  </div>
                  <div className="flex gap-2 text-sm">
                    {!cfg.isDefault && (
                      <button onClick={() => onSetDefault(cfg)} className="text-primary-600 hover:underline">设为默认</button>
                    )}
                    <button onClick={() => onDelete(cfg.id)} className="text-red-500 hover:underline">删除</button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {cfg.rules.map((r, idx) => (
                    <span key={idx} className="text-xs bg-gray-100 text-gray-700 rounded-full px-2 py-0.5">
                      第 {idx + 1} 道菜: {ruleLabel(r)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
