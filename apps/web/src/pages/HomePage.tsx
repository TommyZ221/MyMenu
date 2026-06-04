import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Menu, ShoppingList as ShoppingListType } from '@mymenu/shared-types';
import { menusApi } from '../lib/menus.api';
import { menuConfigsApi } from '../lib/menu-configs.api';
import { useUIStore } from '../stores/ui.store';
import HeroButton from '../components/HeroButton';
import TodayMenu from '../components/TodayMenu';

type PageState = 'initial' | 'loading' | 'success' | 'empty' | 'error';

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export default function HomePage() {
  const [state, setState] = useState<PageState>('initial');
  const [menu, setMenu] = useState<Menu | null>(null);
  const [shoppingItems, setShoppingItems] = useState<ShoppingListType['items']>([]);
  const showToast = useUIStore((s) => s.showToast);
  const homeMenu = useUIStore((s) => s.homeMenu);
  const homeShoppingItems = useUIStore((s) => s.homeShoppingItems);
  const setHomeMenu = useUIStore((s) => s.setHomeMenu);

  useEffect(() => {
    if (homeMenu) {
      setMenu(homeMenu);
      setShoppingItems(homeShoppingItems);
      setState('success');
      return;
    }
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

  async function handleGenerate() {
    setState('loading');
    try {
      const configs = await menuConfigsApi.list();
      const defaultCfg = configs.find((c) => c.isDefault) || configs[0];
      if (!defaultCfg) {
        setState('error');
        return;
      }
      const res = await menusApi.generate({
        configId: defaultCfg.id,
        startDate: today(),
        endDate: today(),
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
      <h1 className="text-[40px] md:text-[48px] font-bold text-primary-800 leading-tight text-center">
        今天吃什么？
      </h1>
      <p className="text-primary-400 mt-2 mb-8 text-center text-[17px]">
        让 MyMenu 帮你决定
      </p>

      {state === 'error' && (
        <p className="text-sm text-red-500 mb-4">
          还没有菜单配置，请先<Link to="/menu-configs" className="text-[#0071e3] hover:underline">创建一个</Link>
        </p>
      )}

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
        <TodayMenu menu={menu} shoppingItems={shoppingItems} />
      )}

      {menu && (
        <Link
          to={`/menus/${menu.id}`}
          className="mt-6 text-sm text-[#0071e3] hover:underline"
        >
          查看完整周菜单 →
        </Link>
      )}
    </div>
  );
}
