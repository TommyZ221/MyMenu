import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Menu, MenuConfig, ShoppingList as ShoppingListType } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';
import { menuConfigsApi } from '../lib/menu-configs.api';
import { useUIStore } from '../stores/ui.store';
import HeroButton from '../components/HeroButton';
import TodayMenu from '../components/TodayMenu';
import ConfigSelector from '../components/ConfigSelector';
import ConfigFormModal from '../components/ConfigFormModal';
import DatePicker from '../components/DatePicker';

type PageState = 'initial' | 'loading' | 'success' | 'empty' | 'error';

function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function dateLabel(range: { start: string; end: string }): string {
  const fmt = (iso: string) => {
    const d = new Date(iso + 'T00:00:00');
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  };
  if (range.start === range.end) return fmt(range.start);
  return `${fmt(range.start)} → ${fmt(range.end)}`;
}

export default function HomePage() {
  const homeMenu = useUIStore((s) => s.homeMenu);
  const homeShoppingItems = useUIStore((s) => s.homeShoppingItems);
  const setHomeMenu = useUIStore((s) => s.setHomeMenu);
  const homeConfigId = useUIStore((s) => s.homeConfigId);
  const setHomeConfigId = useUIStore((s) => s.setHomeConfigId);
  const homeDateRange = useUIStore((s) => s.homeDateRange);
  const setHomeDateRange = useUIStore((s) => s.setHomeDateRange);

  const [state, setState] = useState<PageState>(homeMenu ? 'success' : 'initial');
  const [menu, setMenu] = useState<Menu | null>(homeMenu);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListType['items']>(homeShoppingItems);
  const [configs, setConfigs] = useState<MenuConfig[]>([]);
  const [configsLoading, setConfigsLoading] = useState(true);
  const [configModal, setConfigModal] = useState<MenuConfig | null | 'new'>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const showToast = useUIStore((s) => s.showToast);

  useEffect(() => {
    if (homeMenu) return;
    let cancelled = false;
    setState('loading');
    menusApi.list().then((items) => {
      if (cancelled) return;
      const todayMenus = items.filter(
        (m) => m.startDate <= today() && m.endDate >= today()
      );
      if (todayMenus.length > 0) {
        const id = todayMenus[0].id;
        return Promise.all([
          menusApi.get(id),
          menusApi.shoppingList(id),
        ]).then(([menuData, listData]) => {
          if (cancelled) return;
          setMenu(menuData);
          setShoppingItems(listData.items);
          setHomeMenu(menuData, listData.items);
          setState('success');
        });
      }
      if (!cancelled) setState('empty');
    }).catch(() => {
      if (!cancelled) setState('empty');
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    menuConfigsApi.list().then((items) => {
      setConfigs(items);
      setConfigsLoading(false);
      if (!homeConfigId) {
        const def = items.find((c) => c.isDefault) || items[0];
        if (def) setHomeConfigId(def.id);
      }
    }).catch(() => {
      setConfigsLoading(false);
    });
  }, []);

  async function handleGenerate() {
    setState('loading');
    try {
      if (!homeConfigId) {
        setState('error');
        return;
      }
      const res = await menusApi.generate({
        configId: homeConfigId,
        startDate: homeDateRange.start,
        endDate: homeDateRange.end,
      });
      const fullMenu = await menusApi.get(res.menu.id);
      const listData = await menusApi.shoppingList(res.menu.id);
      setMenu(fullMenu);
      setShoppingItems(listData.items);
      setHomeMenu(fullMenu, listData.items);
      setState('success');
      if (res.warnings && res.warnings.length > 0) {
        showToast(res.warnings.join('；'), 'info');
      }
    } catch {
      setState('empty');
      showToast('生成失败，请重试', 'error');
    }
  }

  return (
    <div className="flex flex-col items-center pt-16 md:pt-24 px-4">
      <div className="relative text-center">
        <h1 className="text-[40px] md:text-[48px] font-bold text-primary-800 leading-tight">
          <button
            type="button"
            onClick={() => setDatePickerOpen(!datePickerOpen)}
            className="text-[#0071e3] hover:underline underline-offset-4 decoration-2 transition-all"
          >
            {homeDateRange.start === homeDateRange.end && homeDateRange.start === today() ? '今天' : dateLabel(homeDateRange)}
          </button>
          <span className="text-primary-800"> 吃什么</span>
        </h1>

        {datePickerOpen && (
          <>
            <div className="fixed inset-0 z-40" onClick={() => setDatePickerOpen(false)} aria-hidden="true" />
            <div className="absolute z-50 left-1/2 -translate-x-1/2 mt-2" style={{ top: '100%' }}>
              <DatePicker
                value={homeDateRange}
                onChange={(range) => {
                  setHomeDateRange(range);
                  setDatePickerOpen(false);
                }}
              />
            </div>
          </>
        )}
      </div>
      <p className="text-primary-400 mt-2 mb-6 text-center text-[17px]">
        让 MyMenu 帮你决定
      </p>

      {state === 'error' && (
        <p className="text-sm text-red-500 mb-4">
          还没有菜单配置，请先<Link to="/menu-configs" className="text-[#0071e3] hover:underline">创建一个</Link>
        </p>
      )}

      <div className="mb-6 w-full max-w-lg">
        <ConfigSelector
          configs={configs}
          selectedId={homeConfigId}
          onSelect={setHomeConfigId}
          onEdit={(cfg) => setConfigModal(cfg)}
          onCreate={() => setConfigModal('new')}
          loading={configsLoading}
        />
      </div>

      <HeroButton
        onClick={handleGenerate}
        loading={state === 'loading'}
        hasMenu={state === 'success'}
      />

      {state === 'loading' && (
        <div className="mt-8 w-full max-w-lg">
          <div className="bg-primary-50 rounded-xl h-16 animate-pulse" />
          <div className="bg-primary-50 rounded-xl h-16 mt-3 animate-pulse" />
          <div className="bg-primary-50 rounded-xl h-16 mt-3 animate-pulse" />
        </div>
      )}

      {menu && state === 'success' && (
        <TodayMenu
          menu={{ ...menu, items: menu.items.filter(i => i.date.substring(0, 10) === today()) }}
          shoppingItems={shoppingItems}
        />
      )}

      {menu && (
        <Link
          to={`/menus/${menu.id}`}
          className="mt-6 text-sm text-[#0071e3] hover:underline"
        >
          查看完整菜单 →
        </Link>
      )}

      {configModal && (
        <ConfigFormModal
          initial={configModal === 'new' ? null : configModal}
          onClose={() => setConfigModal(null)}
          onSaved={async () => {
            const items = await menuConfigsApi.list();
            setConfigs(items);
            if (configModal === 'new') {
              const newest = items[0];
              if (newest) setHomeConfigId(newest.id);
            }
          }}
        />
      )}
    </div>
  );
}
