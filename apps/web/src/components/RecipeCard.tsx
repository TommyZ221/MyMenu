import { Link } from 'react-router-dom';
import type { Recipe } from '@mymenu/shared-types';
import { DISH_TYPE_LABELS, DIFFICULTY_LABELS } from '@mymenu/shared-types';
import { IngredientChip } from './IngredientChip';

export function RecipeCard({ recipe }: { recipe: Recipe }) {
  return (
    <Link
      to={`/recipes/${recipe.id}`}
      className="block bg-white rounded-lg p-4 shadow-sm hover:shadow-md transition border border-gray-100"
    >
      <div className="flex items-start justify-between mb-2">
        <h3 className="text-lg font-semibold text-primary-800">{recipe.name}</h3>
        <span className="text-xs bg-primary-100 text-primary-700 rounded-full px-2 py-0.5">
          {DISH_TYPE_LABELS[recipe.dishType]}
        </span>
      </div>
      <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
        <span>⏱ {recipe.durationMin} 分钟</span>
        <span>📊 {DIFFICULTY_LABELS[recipe.difficulty]}</span>
        {recipe.cuisine && <span>🍜 {recipe.cuisine}</span>}
      </div>
      {recipe.description && <p className="text-sm text-gray-600 mb-3 line-clamp-2">{recipe.description}</p>}
      {recipe.ingredients && recipe.ingredients.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {recipe.ingredients.slice(0, 5).map(ing => (
            <IngredientChip key={ing.id} name={ing.ingredientName} category={ing.category} />
          ))}
          {recipe.ingredients.length > 5 && (
            <span className="text-xs text-gray-500 self-center">+{recipe.ingredients.length - 5}</span>
          )}
        </div>
      )}
    </Link>
  );
}
