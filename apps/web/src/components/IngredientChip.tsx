import { Link } from 'react-router-dom';

export function IngredientChip({ name, category }: { name: string; category: string }) {
  return (
    <span className="inline-flex items-center gap-1 bg-primary-50 text-primary-700 text-xs rounded-full px-2 py-1 border border-primary-100">
      <span className="font-medium">{name}</span>
      <span className="text-primary-400">·</span>
      <span className="text-primary-500">{category}</span>
    </span>
  );
}
