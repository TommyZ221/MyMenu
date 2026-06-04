import { useState } from 'react';
import type { MenuConfig, DishType, MealType } from '@mymenu/shared-types';
import { MEAL_TYPE_LABELS, DISH_TYPE_LABELS } from '@mymenu/shared-types';

interface ConfigSelectorProps {
  configs: MenuConfig[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onEdit: (config: MenuConfig) => void;
  onCreate: () => void;
  loading: boolean;
}

function groupRules(config: MenuConfig): string[] {
  const groups = new Map<string, string[]>();
  for (const r of config.rules) {
    const key = r.mealType ?? '通用';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(DISH_TYPE_LABELS[r.type as DishType]);
  }
  return Array.from(groups.entries()).map(([mealType, dishes]) => {
    const label = mealType === '通用' ? '通用' : (MEAL_TYPE_LABELS[mealType as MealType] || mealType);
    return `${label}：${dishes.join(' + ')}`;
  });
}

export default function ConfigSelector({ configs, selectedId, onSelect, onEdit, onCreate, loading }: ConfigSelectorProps) {
  const [open, setOpen] = useState(false);
  const selected = configs.find(c => c.id === selectedId) ?? configs.find(c => c.isDefault) ?? configs[0];

  return (
    <div className="w-full max-w-lg">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <button
            type="button"
            onClick={() => setOpen(!open)}
            className="w-full flex items-center justify-between bg-primary-50 rounded-xl px-4 py-2.5 text-sm text-primary-800 outline-none focus:ring-2 focus:ring-[#0071e3]/30 transition-all"
          >
            <span>{loading ? '加载中...' : (selected?.name || '暂无配置')}</span>
            <svg className={`w-4 h-4 text-primary-400 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
            </svg>
          </button>

          {open && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
              <div className="absolute z-20 mt-1 w-full bg-white rounded-xl shadow-lg border border-primary-100 py-1 max-h-60 overflow-y-auto">
                {configs.map(cfg => (
                  <button
                    key={cfg.id}
                    type="button"
                    onClick={() => { onSelect(cfg.id); setOpen(false); }}
                    className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-primary-50 ${
                      cfg.id === selected?.id ? 'text-[#0071e3] font-medium bg-primary-50' : 'text-primary-800'
                    }`}
                  >
                    {cfg.name}
                    {cfg.isDefault && <span className="text-xs text-primary-400 ml-2">默认</span>}
                  </button>
                ))}
                <div className="border-t border-primary-100 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => { onCreate(); setOpen(false); }}
                    className="w-full text-left px-4 py-2.5 text-sm text-[#0071e3] hover:bg-primary-50 transition-colors"
                  >
                    + 新建搭配
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {selected && (
          <button
            type="button"
            onClick={() => onEdit(selected)}
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-lg text-primary-400 hover:text-[#0071e3] hover:bg-primary-50 transition-all"
            title="编辑此搭配"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
          </button>
        )}
      </div>

      {selected && (
        <div className="mt-1.5 text-xs text-primary-400 leading-relaxed px-1">
          {groupRules(selected).map((line, i) => <div key={i}>{line}</div>)}
        </div>
      )}
    </div>
  );
}
