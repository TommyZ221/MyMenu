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

const START_DATE = '2026-06-02';

describe('generateMenu (1 day, N dishes from N rules)', () => {
  describe('basic generation', () => {
    it('generates 1 day with N dishes from N rules', () => {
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
        startDate: START_DATE,
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(1);
      expect(result.days[0].date).toBe(START_DATE);
      expect(result.days[0].items).toHaveLength(3);
      expect(result.days[0].items[0].dishType).toBe(DishType.MEAT);
      expect(result.days[0].items[1].dishType).toBe(DishType.VEG);
      expect(result.days[0].items[2].dishType).toBe(DishType.SOUP);
    });

    it('uses provided startDate', () => {
      const input: GeneratorInput = {
        recipes: [makeRecipe({ id: 'a' })],
        rules: [{ type: DishType.MEAT }],
        startDate: '2026-12-25',
      };
      const result = generateMenu(input);
      expect(result.days[0].date).toBe('2026-12-25');
    });

    it('returns empty days array and warning for empty rules', () => {
      const result = generateMenu({ recipes: [makeRecipe()], rules: [], startDate: START_DATE });
      expect(result.days).toEqual([]);
      expect(result.warnings).toContain('没有配置任何菜');
    });
  });

  describe('rule filtering', () => {
    it('only picks recipes matching the dish type', () => {
      const recipes = [
        makeRecipe({ id: 'meat', dishType: DishType.MEAT }),
        makeRecipe({ id: 'veg', dishType: DishType.VEG }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
      });
      expect(result.days[0].items).toHaveLength(1);
      expect(result.days[0].items[0].recipeId).toBe('meat');
    });

    it('respects difficultyMax constraint', () => {
      const recipes = [
        makeRecipe({ id: 'easy', dishType: DishType.MEAT, difficulty: Difficulty.EASY }),
        makeRecipe({ id: 'hard', dishType: DishType.MEAT, difficulty: Difficulty.HARD }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT, difficultyMax: Difficulty.MEDIUM }],
        startDate: START_DATE,
      });
      expect(result.days[0].items[0].recipeId).toBe('easy');
    });

    it('respects durationMax constraint', () => {
      const recipes = [
        makeRecipe({ id: 'fast', dishType: DishType.MEAT, durationMin: 10 }),
        makeRecipe({ id: 'slow', dishType: DishType.MEAT, durationMin: 60 }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT, durationMax: 30 }],
        startDate: START_DATE,
      });
      expect(result.days[0].items[0].recipeId).toBe('fast');
    });
  });

  describe('deduplication', () => {
    it('does not repeat a recipe within the same menu (warns for second occurrence)', () => {
      const recipes = [
        makeRecipe({ id: 'only', dishType: DishType.MEAT }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }, { type: DishType.MEAT }],
        startDate: START_DATE,
      });
      expect(result.days[0].items).toHaveLength(1);
      expect(result.days[0].items[0].recipeId).toBe('only');
      expect(result.warnings.length).toBeGreaterThan(0);
    });

    it('picks different recipes when multiple available', () => {
      const recipes = [
        makeRecipe({ id: 'a', dishType: DishType.MEAT }),
        makeRecipe({ id: 'b', dishType: DishType.MEAT }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }, { type: DishType.MEAT }],
        startDate: START_DATE,
      });
      const ids = result.days[0].items.map(i => i.recipeId);
      expect(ids).toHaveLength(2);
      expect(new Set(ids).size).toBe(2);
    });
  });

  describe('weighting', () => {
    it('favors never-used recipes over recently-used ones (deterministic with seeded random)', () => {
      const recipes = [
        makeRecipe({ id: 'recent', dishType: DishType.MEAT, lastUsedDaysAgo: 1 }),
        makeRecipe({ id: 'old', dishType: DishType.MEAT, lastUsedDaysAgo: 10 }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
        random: () => 0.1,
      });
      expect(result.days[0].items[0].recipeId).toBe('old');
    });

    it('favors never-used recipes over slightly-used ones (deterministic with seeded random)', () => {
      const recipes = [
        makeRecipe({ id: 'slight', dishType: DishType.MEAT, lastUsedDaysAgo: 5 }),
        makeRecipe({ id: 'never', dishType: DishType.MEAT, lastUsedDaysAgo: null }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('never');
    });

    it('handles single eligible recipe deterministically', () => {
      const recipes = [makeRecipe({ id: 'only', dishType: DishType.MEAT, lastUsedDaysAgo: 0 })];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('only');
    });
  });

  describe('warnings', () => {
    it('warns when no recipe matches a rule', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
      });
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('MEAT');
      expect(result.days[0].items).toEqual([]);
    });

    it('returns no warnings when generation succeeds', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.MEAT })],
        rules: [{ type: DishType.MEAT }],
        startDate: START_DATE,
      });
      expect(result.warnings).toEqual([]);
    });
  });
});
