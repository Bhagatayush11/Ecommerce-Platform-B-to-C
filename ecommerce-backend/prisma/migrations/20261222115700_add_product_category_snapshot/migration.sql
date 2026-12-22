ALTER TABLE `products`
ADD COLUMN `category_snapshot` JSON NULL;

UPDATE `products` AS product
INNER JOIN `categories` AS category
  ON category.`id` = product.`category_id`
SET product.`category_snapshot` = JSON_OBJECT(
  'name', category.`name`,
  'slug', category.`slug`,
  'isActive', JSON_EXTRACT(
    IF(category.`is_active`, 'true', 'false'),
    '$'
  )
);

ALTER TABLE `products`
MODIFY COLUMN `category_snapshot` JSON NOT NULL;
