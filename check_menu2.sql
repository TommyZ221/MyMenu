SELECT m.id, m.name, m."startDate", m."endDate", mi."mealType", mi."dishType", r.name as "recipeName"
FROM "Menu" m
JOIN "MenuItem" mi ON mi."menuId" = m.id
JOIN "Recipe" r ON r.id = mi."recipeId"
WHERE m."userId" = (SELECT id FROM "User" WHERE email = 'demo@example.com')
ORDER BY m."createdAt" DESC, mi.date, mi."position"
LIMIT 50;
