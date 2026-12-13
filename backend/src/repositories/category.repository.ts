
import { type RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';
import { type CategoryDTO } from '../contracts/category.contract.js';

type CategoryRow = RowDataPacket & CategoryDTO;

function toCategoryDTO(
  row: CategoryRow,
): CategoryDTO {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
  };
}

export async function listCategories(): Promise<CategoryDTO[]> {
  const [rows] = await pool.execute<CategoryRow[]>(
    'SELECT id, name, type FROM categories ORDER BY type, name',
  );

  return rows.map(toCategoryDTO);
}

export async function findCategoryById(
  categoryId: number,
): Promise<CategoryDTO | null> {
  const [rows] = await pool.execute<CategoryRow[]>(
    'SELECT id, name, type FROM categories WHERE id = ? LIMIT 1',
    [categoryId],
  );

  return rows[0]
    ? toCategoryDTO(rows[0])
    : null;
}
