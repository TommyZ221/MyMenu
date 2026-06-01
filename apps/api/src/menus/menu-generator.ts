import { DishType, Difficulty } from '@prisma/client';

export interface GeneratorRecipe {
  id: string;
  name: string;
  dishType: DishType;
  difficulty: Difficulty;
  durationMin: number;
  lastUsedDaysAgo: number | null;
}

export interface GeneratorRule {
  type: DishType;
  difficultyMax?: Difficulty;
  durationMax?: number;
}

export interface GeneratorInput {
  recipes: GeneratorRecipe[];
  rules: GeneratorRule[];
  random?: () => number;
}

export interface GeneratedDay {
  date: string;
  items: { dishType: DishType; recipeId: string; recipeName: string }[];
}

export interface GeneratorOutput {
  days: GeneratedDay[];
  warnings: string[];
}

const DIFFICULTY_ORDER: Record<Difficulty, number> = { EASY: 1, MEDIUM: 2, HARD: 3 };

function difficultyAtMost(d: Difficulty, max: Difficulty): boolean {
  return DIFFICULTY_ORDER[d] <= DIFFICULTY_ORDER[max];
}

function dateToString(d: Date): string {
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function isEligible(recipe: GeneratorRecipe, rule: GeneratorRule, usedInMenu: Set<string>): boolean {
  if (recipe.dishType !== rule.type) return false;
  if (rule.difficultyMax && !difficultyAtMost(recipe.difficulty, rule.difficultyMax)) return false;
  if (rule.durationMax !== undefined && recipe.durationMin > rule.durationMax) return false;
  if (usedInMenu.has(recipe.id)) return false;
  return true;
}

function weightOf(recipe: GeneratorRecipe): number {
  if (recipe.lastUsedDaysAgo === null) return 10;
  if (recipe.lastUsedDaysAgo >= 7) return 10;
  if (recipe.lastUsedDaysAgo >= 3) return 5;
  return 1;
}

function weightedPick<T>(items: T[], weights: number[], random: () => number): T {
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return items[Math.floor(random() * items.length)];
  let r = random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export function generateMenu(input: GeneratorInput): GeneratorOutput {
  const random = input.random ?? Math.random;
  const warnings: string[] = [];
  const days: GeneratedDay[] = [];
  const usedInMenu = new Set<string>();

  input.rules.forEach((rule, dayIdx) => {
    const date = dateToString(new Date(Date.UTC(2000, 0, dayIdx + 1)));
    const eligible = input.recipes.filter(r => isEligible(r, rule, usedInMenu));
    if (eligible.length === 0) {
      warnings.push(`Day ${dayIdx + 1} (${date}): no eligible recipe for type ${rule.type}`);
      days.push({ date, items: [] });
      return;
    }
    const pick = eligible.length === 1
      ? eligible[0]
      : weightedPick(eligible, eligible.map(weightOf), random);
    usedInMenu.add(pick.id);
    days.push({
      date,
      items: [{ dishType: pick.dishType, recipeId: pick.id, recipeName: pick.name }],
    });
  });

  return { days, warnings };
}
