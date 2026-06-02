import { FormEvent, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { MenuConfig } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';
import { menusApi } from '../lib/menus.api';

function today(): string {
  const d = new Date();
  return d.toISOString().slice(0, 10);
}

function ruleSummary(cfg: MenuConfig): string {
  return cfg.rules
    .map(r => `${r.mealType ? MEAL_TYPE_LABELS[r.mealType] : '未指定'}: ${DISH_TYPE_LABELS[r.type]}`)
    .join('、');
}

function daysBetween(a: string, b: string): number {
  const da = new Date(`${a}T00:00:00Z`).getTime();
  const db = new Date(`${b}T00:00:00Z`).getTime();
  return Math.floor((db - da) / (24 * 60 * 60 * 1000)) + 1;
}

export default function GenerateMenuPage() {
  const navigate = useNavigate();
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [configId, setConfigId] = useState<string>('');
  const [startDate, setStartDate] = useState<string>(today());
  const [endDate, setEndDate] = useState<string>(today());
  const [name, setName] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);

  useEffect(() => {
    menuConfigsApi
      .list()
      .then(items => {
        setConfigs(items);
        const def = items.find(c => c.isDefault);
        if (def) setConfigId(def.id);
        else if (items.length > 0) setConfigId(items[0].id);
      })
      .catch(e => setError(e.message || '加载配置失败'))
      .finally(() => setLoading(false));
  }, []);

  const dayCount = useMemo(() => Math.max(1, daysBetween(startDate, endDate)), [startDate, endDate]);
  const selectedConfig = configs.find(c => c.id === configId);
  const totalItems = (selectedConfig?.rules.length ?? 0) * dayCount;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setWarnings([]);
    if (!configId) {
      setError('请先创建菜单配置');
      return;
    }
    setSubmitting(true);
    try {
      const res = await menusApi.generate({
        configId,
        startDate,
        endDate: dayCount > 1 ? endDate : undefined,
        name: name || undefined,
      });
      if (res.warnings && res.warnings.length > 0) setWarnings(res.warnings);
      navigate(`/menus/${res.menu.id}`);
    } catch (e) {
      setError((e as Error).message || '生成失败');
      setSubmitting(false);
    }
  }

  if (loading) return <div className="min-h-screen flex items-center justify-center text-gray-500">加载中...</div>;

  return (
    <div className="min-h-screen bg-primary-50 p-4 md:p-8">
      <div className="max-w-2xl mx-auto">
        <Link to="/menus" className="text-sm text-primary-600 hover:underline">← 返回菜单列表</Link>
        <h1 className="text-2xl font-bold text-primary-800 mt-4 mb-4">生成菜单</h1>

        {configs.length === 0 ? (
          <div className="bg-white rounded-lg p-6 text-center">
            <p className="text-gray-600 mb-3">还没有菜单配置，请先创建一个</p>
            <Link to="/menu-configs" className="inline-block bg-primary-500 hover:bg-primary-600 text-white text-sm font-medium px-4 py-2 rounded-md">去创建配置</Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="bg-white rounded-lg p-4 shadow-sm space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">选择配置 *</label>
              <select
                value={configId}
                onChange={e => setConfigId(e.target.value)}
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                required
              >
                {configs.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.isDefault ? '★' : ''} ({c.rules.length} 顿)
                  </option>
                ))}
              </select>
              {selectedConfig && <p className="text-xs text-gray-500 mt-1">{ruleSummary(selectedConfig)}</p>}
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">开始日期 *</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={e => setStartDate(e.target.value)}
                  required
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
                <input
                  type="date"
                  value={endDate}
                  min={startDate}
                  onChange={e => setEndDate(e.target.value)}
                  className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
            </div>
            <p className="text-xs text-gray-500">
              将生成 {dayCount} 天 × {selectedConfig?.rules.length ?? 0} 顿 = <span className="font-semibold">{totalItems} 道菜</span>
            </p>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">菜单名称 (可选)</label>
              <input
                value={name}
                onChange={e => setName(e.target.value)}
                maxLength={50}
                placeholder="例如：本周菜单"
                className="w-full border border-gray-300 rounded-md px-3 py-2 text-sm"
              />
            </div>
            {error && <div className="text-sm text-red-600 bg-red-50 rounded-md p-2">{error}</div>}
            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-primary-500 hover:bg-primary-600 text-white font-medium py-2 rounded-md disabled:opacity-50"
            >{submitting ? '生成中...' : '生成菜单'}</button>
          </form>
        )}

        {warnings.length > 0 && (
          <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-md p-3 text-sm text-yellow-800">
            <p className="font-medium mb-1">部分菜品未能生成：</p>
            <ul className="list-disc list-inside text-xs space-y-1">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
