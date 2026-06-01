import { buildShoppingList, ShoppingRecipe } from './shopping-list-builder';

function recipe(id: string, name: string, ingredients: { ingredientId: string; name: string; category: string; quantity: number; unit: string }[]): ShoppingRecipe {
  return { id, name, ingredients: ingredients.map(i => ({ ...i, ingredientName: i.name })) };
}

describe('buildShoppingList', () => {
  it('returns empty list for no recipes', () => {
    const result = buildShoppingList([], new Set());
    expect(result.items).toEqual([]);
    expect(result.totalItems).toBe(0);
    expect(result.recipeCount).toBe(0);
  });

  it('aggregates a single recipe with multiple ingredients', () => {
    const result = buildShoppingList(
      [recipe('r1', '番茄炒蛋', [
        { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 2, unit: '个' },
        { ingredientId: 'ing-egg', name: '鸡蛋', category: '其他', quantity: 3, unit: '个' },
      ])],
      new Set(),
    );
    expect(result.items).toHaveLength(2);
    expect(result.items[0].name).toBe('番茄');
    expect(result.items[1].name).toBe('鸡蛋');
    expect(result.recipeCount).toBe(1);
  });

  describe('merging', () => {
    it('merges same ingredient+unit across recipes by summing quantity', () => {
      const result = buildShoppingList(
        [
          recipe('r1', '番茄炒蛋', [
            { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 2, unit: '个' },
          ]),
          recipe('r2', '番茄蛋汤', [
            { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 3, unit: '个' },
          ]),
        ],
        new Set(),
      );
      expect(result.items).toHaveLength(1);
      expect(result.items[0].totalQuantity).toBe(5);
      expect(result.items[0].fromRecipes).toEqual(['番茄炒蛋', '番茄蛋汤']);
    });

    it('keeps same ingredient with different units as separate rows', () => {
      const result = buildShoppingList(
        [recipe('r1', '测试', [
          { ingredientId: 'ing-beef', name: '牛肉', category: '肉禽', quantity: 200, unit: 'g' },
          { ingredientId: 'ing-beef', name: '牛肉', category: '肉禽', quantity: 1, unit: 'kg' },
        ])],
        new Set(),
      );
      expect(result.items).toHaveLength(2);
      const byUnit = Object.fromEntries(result.items.map(i => [i.unit, i.totalQuantity]));
      expect(byUnit.g).toBe(200);
      expect(byUnit.kg).toBe(1);
    });

    it('does not duplicate recipe names in fromRecipes', () => {
      const result = buildShoppingList(
        [recipe('r1', '番茄炒蛋', [
          { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 2, unit: '个' },
          { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 1, unit: '个' },
        ])],
        new Set(),
      );
      expect(result.items[0].fromRecipes).toEqual(['番茄炒蛋']);
      expect(result.items[0].totalQuantity).toBe(3);
    });
  });

  describe('pantry filtering', () => {
    it('excludes pantry items and counts them in filteredPantryCount', () => {
      const result = buildShoppingList(
        [recipe('r1', '番茄炒蛋', [
          { ingredientId: 'ing-salt', name: '盐', category: '调料', quantity: 5, unit: 'g' },
          { ingredientId: 'ing-tomato', name: '番茄', category: '蔬菜', quantity: 2, unit: '个' },
        ])],
        new Set(['ing-salt']),
      );
      expect(result.items).toHaveLength(1);
      expect(result.items[0].name).toBe('番茄');
      expect(result.filteredPantryCount).toBe(1);
    });

    it('counts multiple pantry items correctly', () => {
      const result = buildShoppingList(
        [recipe('r1', '测试', [
          { ingredientId: 'a', name: 'A', category: '调料', quantity: 1, unit: 'g' },
          { ingredientId: 'b', name: 'B', category: '调料', quantity: 2, unit: 'g' },
          { ingredientId: 'c', name: 'C', category: '蔬菜', quantity: 3, unit: '个' },
        ])],
        new Set(['a', 'b']),
      );
      expect(result.items).toHaveLength(1);
      expect(result.filteredPantryCount).toBe(2);
    });
  });

  describe('sorting', () => {
    it('sorts by category then name', () => {
      const result = buildShoppingList(
        [recipe('r1', '测试', [
          { ingredientId: '1', name: '猪肉', category: '肉禽', quantity: 100, unit: 'g' },
          { ingredientId: '2', name: '白菜', category: '蔬菜', quantity: 1, unit: '个' },
          { ingredientId: '3', name: '盐', category: '调料', quantity: 5, unit: 'g' },
        ])],
        new Set(),
      );
      expect(result.items.map(i => i.name)).toEqual(['猪肉', '白菜', '盐']);
    });

    it('sorts within same category by name', () => {
      const result = buildShoppingList(
        [recipe('r1', '测试', [
          { ingredientId: '1', name: '土豆', category: '蔬菜', quantity: 1, unit: '个' },
          { ingredientId: '2', name: '白菜', category: '蔬菜', quantity: 1, unit: '个' },
          { ingredientId: '3', name: '番茄', category: '蔬菜', quantity: 1, unit: '个' },
        ])],
        new Set(),
      );
      expect(result.items.map(i => i.name)).toEqual(['白菜', '番茄', '土豆']);
    });
  });

  describe('summary counts', () => {
    it('reports correct recipeCount and totalItems', () => {
      const result = buildShoppingList(
        [
          recipe('r1', '菜A', [{ ingredientId: 'x', name: 'X', category: '蔬菜', quantity: 1, unit: '个' }]),
          recipe('r2', '菜B', [{ ingredientId: 'y', name: 'Y', category: '蔬菜', quantity: 1, unit: '个' }]),
        ],
        new Set(),
      );
      expect(result.recipeCount).toBe(2);
      expect(result.totalItems).toBe(2);
    });
  });
});
