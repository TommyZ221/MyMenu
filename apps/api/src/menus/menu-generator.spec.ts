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

describe('generateMenu', () => {
  describe('basic generation', () => {
    it('generates one day per rule', () => {
      const input: GeneratorInput = {
        recipes: [
          makeRecipe({ id: 'a', dishType: DishType.MEAT }),
          makeRecipe({ id: 'b', dishType: DishType.VEG }),
        ],
        rules: [
          { type: DishType.MEAT },
          { type: DishType.VEG },
        ],
      };
      const result = generateMenu(input);
      expect(result.days).toHaveLength(2);
      expect(result.days[0].items[0].dishType).toBe(DishType.MEAT);
      expect(result.days[1].items[0].dishType).toBe(DishType.VEG);
    });

    it('returns empty days array for empty rules', () => {
      const result = generateMenu({ recipes: [makeRecipe()], rules: [] });
      expect(result.days).toEqual([]);
    });
  });

  describe('rule filtering', () => {
    it('only picks recipes matching the dish type', () => {
      const recipes = [
        makeRecipe({ id: 'meat', dishType: DishType.MEAT }),
        makeRecipe({ id: 'veg', dishType: DishType.VEG }),
      ];
      const result = generateMenu({ recipes, rules: [{ type: DishType.MEAT }] });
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
      });
      expect(result.days[0].items[0].recipeId).toBe('fast');
    });
  });

  describe('deduplication', () => {
    it('does not repeat a recipe within the same menu', () => {
      const recipes = [
        makeRecipe({ id: 'only', dishType: DishType.MEAT }),
      ];
      const result = generateMenu({
        recipes,
        rules: [{ type: DishType.MEAT }, { type: DishType.MEAT }],
      });
      expect(result.days[0].items[0].recipeId).toBe('only');
      expect(result.days[1].items).toEqual([]);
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
      });
      const ids = result.days.map(d => d.items[0]?.recipeId);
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
        random: () => 0.5,
      });
      expect(result.days[0].items[0].recipeId).toBe('never');
    });

    it('handles single eligible recipe deterministically', () => {
      const recipes = [makeRecipe({ id: 'only', dishType: DishType.MEAT, lastUsedDaysAgo: 0 })];
      const result = generateMenu({ recipes, rules: [{ type: DishType.MEAT }], random: () => 0.5 });
      expect(result.days[0].items[0].recipeId).toBe('only');
    });
  });

  describe('warnings', () => {
    it('warns when no recipe matches a rule', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.VEG })],
        rules: [{ type: DishType.MEAT }],
      });
      expect(result.warnings).toHaveLength(1);
      expect(result.warnings[0]).toContain('MEAT');
      expect(result.days[0].items).toEqual([]);
    });

    it('returns no warnings when generation succeeds', () => {
      const result = generateMenu({
        recipes: [makeRecipe({ dishType: DishType.MEAT })],
        rules: [{ type: DishType.MEAT }],
      });
      expect(result.warnings).toEqual([]);
    });
  });
});
