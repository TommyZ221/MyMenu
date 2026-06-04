import { useEffect, useState } from 'react';
import type { MenuConfig } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, MEAL_TYPE_LABELS } from '@mymenu/shared-types';
import { menuConfigsApi } from '../lib/menu-configs.api';
import ConfigFormModal from '../components/ConfigFormModal';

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
