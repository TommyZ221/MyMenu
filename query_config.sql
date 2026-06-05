SELECT m.id as menu_id, m.name as menu_name, m."configId",
       mc.name as config_name, mc.rules
FROM "Menu" m
LEFT JOIN "MenuConfig" mc ON mc.id = m."configId"
WHERE m."userId" = (SELECT id FROM "User" LIMIT 1)
ORDER BY m."createdAt" DESC
LIMIT 5;
