import { DishType, Difficulty } from '@prisma/client';
import { MealType } from '@mymenu/shared-types';

export interface GeneratorRecipe {
  id: string;
  name?: string;
  dishType: DishType;
  difficulty: Difficulty;
  durationMin: number;
  lastUsedDaysAgo: number | null;
}

export interface GeneratorRule {
  type: DishType;
  mealType?: MealType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];
  startDate: string;
  endDate?: string;
  random?: () => number;
  excludeRecipeIds?: Set<string>;
}

export interface GeneratorItem {
  dishType: DishType;
  mealType: MealType | null;
  position: number;
  recipeId: string;
}

export interface GeneratorDay {
  date: string;
  items: GeneratorItem[];
}

export interface GeneratorResult {
  days: GeneratorDay[];
  warnings: string[];
}

const MEAL_PRIORITY: Record<MealType, number> = { BREAKFAST: 1, LUNCH: 2, DINNER: 3 };

function eachDateInRange(start: string, end: string): string[] {
  const out: string[] = [];
  const s = new Date(`${start}T00:00:00Z`);
  const e = new Date(`${end}T00:00:00Z`);
  for (let d = new Date(s); d <= e; d.setUTCDate(d.getUTCDate() + 1)) {
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

function isEligible(r: GeneratorRecipe, rule: GeneratorRule): boolean {
  if (r.dishType !== rule.type) return false;
  if (rule.difficultyMax && difficultyRank(r.difficulty) > difficultyRank(rule.difficultyMax)) return false;
  if (rule.durationMax && r.durationMin > rule.durationMax) return false;
  return true;
}

function difficultyRank(d: Difficulty): number {
  return { EASY: 1, MEDIUM: 2, HARD: 3 }[d];
}

function weightScore(r: GeneratorRecipe): number {
  if (r.lastUsedDaysAgo === null) return 1_000_000;
  return 100 + Math.min(r.lastUsedDaysAgo, 365);
}

function pickWeighted(
  candidates: GeneratorRecipe[],
  random: () => number,
): GeneratorRecipe {
  const total = candidates.reduce((s, r) => s + weightScore(r), 0);
  let target = random() * total;
  for (const r of candidates) {
    target -= weightScore(r);
    if (target <= 0) return r;
  }
  return candidates[candidates.length - 1];
}

export function generateMenu(input: GeneratorInput): GeneratorResult {
  const { recipes, rules, startDate, endDate, excludeRecipeIds } = input;
  const rng = input.random ?? Math.random;

  if (rules.length === 0) {
    return { days: [], warnings: ['没有配置任何菜'] };
  }

  const end = endDate ?? startDate;
  if (new Date(end) < new Date(startDate)) {
    return { days: [], warnings: ['endDate 必须 >= startDate'] };
  }

  const dates = eachDateInRange(startDate, end);

  const used = new Set<string>(excludeRecipeIds ?? []);
  const warnings: string[] = [];
  const sortedRules = [...rules].sort((a, b) => {
    const ma = a.mealType ? MEAL_PRIORITY[a.mealType] : 99;
    const mb = b.mealType ? MEAL_PRIORITY[b.mealType] : 99;
    if (ma !== mb) return ma - mb;
    return 0;
  });

  const days: GeneratorDay[] = dates.map(date => ({ date, items: [] }));

  sortedRules.forEach((rule, ruleIdx) => {
    days.forEach((day, dayIdx) => {
      let candidates = recipes.filter(r => isEligible(r, rule) && !used.has(r.id));
      let eligibleCount = candidates.length;
      let allowRepeat = false;

      if (candidates.length === 0) {
        candidates = recipes.filter(r => isEligible(r, rule));
        eligibleCount = candidates.length;
        allowRepeat = true;
        if (candidates.length > 0) {
          warnings.push(`菜谱不足：第 ${dayIdx + 1} 天 ${rule.mealType ?? '该餐'} ${rule.type} 允许重复`);
        } else {
          warnings.push(`没有可用的 ${rule.type} 类型菜谱`);
        }
      }

      if (candidates.length === 0) return;

      const picked = pickWeighted(candidates, rng);
      if (!allowRepeat) {
        used.add(picked.id);
      }
      day.items.push({
        dishType: rule.type,
        mealType: rule.mealType ?? null,
        position: ruleIdx,
        recipeId: picked.id,
      });
    });
  });

  return { days, warnings };
}
