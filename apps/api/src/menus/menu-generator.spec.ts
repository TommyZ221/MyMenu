import { generateMenu, GeneratorInput, GeneratorRecipe, GeneratorRule } from './menu-generator';
import { DishType, Difficulty } from '@prisma/client';

function makeRecipe(overrides: Partial<GeneratorRecipe> = {}): GeneratorRecipe {
  return {
    id: 'r-' + Math.random().toString(36).slice(2, 8),
    name: 'Test Recipe',
    dishType: DishType.MEAT,
    difficulty: Difficulty.EASY,
    durationMin: 20,
    lastUsedDaysAgo: null,
    ...overrides,
  };
}

const START = '2026-06-02';

describe('generateMenu (date range + mealType + global dedup)', () => {
  describe('basic single-day', () => {
    it('generates 1 day with N items from N rules', () => {
      const input: GeneratorInput = {
        recipes: [
          makeRecipe({ id: 'a', dishType: DishType.MEAT }),
          makeRecipe({ id: 'b', dishType: DishType.VEG }),
          makeRecipe({ id: 'c', dishType: DishType.SOUP }),
        ],
        rules: [
          { type: DishType.MEAT },
          { type: DishType.VEG },
          { type: DishType.SOUP },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(1);
      expect(result.days[0].date).toBe(START);
      expect(result.days[0].items).toHaveLength(3);
    });

    it('returns empty days and warning for empty rules', () => {
      const result = generateMenu({ recipes: [makeRecipe()], rules: [], startDate: START });
      expect(result.days).toEqual([]);
      expect(result.warnings).toContain('没有配置任何菜');
    });
  });

  describe('date range', () => {
    it('generates N days for N-day range with same rules', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe({ id: 'a', dishType: DishType.MEAT }), makeRecipe({ id: 'b', dishType: DishType.MEAT })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-04',
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(3);
      expect(result.days.map(d => d.date)).toEqual(['2026-06-02', '2026-06-03', '2026-06-04']);
    });

    it('defaults endDate to startDate when omitted', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe()],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(1);
    });

    it('warns when endDate < startDate', () => {
      const result = generateMenu({
        recipes: [makeRecipe()],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-01',
      });
      expect(result.days).toEqual([]);
      expect(result.warnings).toContain('endDate 必须 >= startDate');
    });
  });

  describe('mealType ordering', () => {
    it('sorts items within a day by mealType: BREAKFAST → LUNCH → DINNER', () => {
      const input: GeneratorInput = {
        recipes: [
          makeRecipe({ id: 'a', dishType: DishType.VEG }),
          makeRecipe({ id: 'b', dishType: DishType.MEAT }),
        ],
        rules: [
          { type: DishType.MEAT, mealType: 'DINNER' },
          { type: DishType.VEG, mealType: 'BREAKFAST' },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days[0].items[0].mealType).toBe('BREAKFAST');
      expect(result.days[0].items[1].mealType).toBe('DINNER');
    });

    it('groups rules without mealType at the end', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b', dishType: DishType.VEG })],
        rules: [
          { type: DishType.VEG },
          { type: DishType.MEAT, mealType: 'LUNCH' },
        ],
        startDate: START,
      };
      const result = generateMenu(input);
      expect(result.days[0].items[0].mealType).toBe('LUNCH');
      expect(result.days[0].items[1].mealType).toBeNull();
    });
  });

  describe('rule filtering', () => {
    it('only picks recipes matching the dish type', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'meat', dishType: DishType.MEAT }), makeRecipe({ id: 'veg', dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      });
      expect(result.days[0].items[0].recipeId).toBe('meat');
    });

    it('respects difficultyMax', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'easy', difficulty: Difficulty.EASY }),
          makeRecipe({ id: 'hard', dishType: DishType.MEAT, difficulty: Difficulty.HARD }),
        ],
        rules: [{ type: DishType.MEAT, difficultyMax: Difficulty.MEDIUM }],
        startDate: START,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('easy');
    });

    it('respects durationMax', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'fast', durationMin: 10 }),
          makeRecipe({ id: 'slow', dishType: DishType.MEAT, durationMin: 60 }),
        ],
        rules: [{ type: DishType.MEAT, durationMax: 30 }],
        startDate: START,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('fast');
    });
  });

  describe('global deduplication', () => {
    it('does not repeat a recipe within the same menu (2 days, 2 recipes, 1 rule each)', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-03',
      });
      const ids = result.days.flatMap(d => d.items.map(i => i.recipeId));
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
    });

    it('warns and allows repeat when not enough recipes', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        endDate: '2026-06-04',
      });
      expect(result.warnings.some(w => w.includes('菜谱不足'))).toBe(true);
      expect(result.days.flatMap(d => d.items)).toHaveLength(3);
    });
  });

  describe('excludeRecipeIds (regenerate single item)', () => {
    it('skips excluded recipes when picking', () => {
      const result = generateMenu({
        recipes: [
          makeRecipe({ id: 'a' }),
          makeRecipe({ id: 'b' }),
          makeRecipe({ id: 'c' }),
        ],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        excludeRecipeIds: new Set(['a', 'b']),
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('c');
    });

    it('returns empty if all recipes are excluded', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
        excludeRecipeIds: new Set(['a']),
      });
      expect(result.days[0].items).toHaveLength(0);
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('warnings', () => {
    it('warns when no recipe matches a rule', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
        startDate: START,
      });
      expect(result.warnings).toHaveLength(1);
    });

    it('returns no warnings when generation succeeds without repeats', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ id: 'a' }), makeRecipe({ id: 'b', dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }, { type: DishType.VEG }],
        startDate: START,
      });
      expect(result.warnings).toEqual([]);
    });
  });
});
