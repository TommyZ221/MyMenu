SELECT mi."mealType", mi."dishType", r.name
FROM "Menu" m
JOIN "MenuItem" mi ON mi."menuId" = m.id
JOIN "Recipe" r ON r.id = mi."recipeId"
WHERE m."userId" = (SELECT id FROM "User" LIMIT 1)
ORDER BY m."createdAt" DESC
LIMIT 40;
