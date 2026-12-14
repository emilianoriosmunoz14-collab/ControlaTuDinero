import { type ResultSetHeader, type RowDataPacket } from 'mysql2';
import { pool } from '../db/pool.js';

export async function savePasswordResetToken(
  userId: number,
  tokenHash: string,
  minutes = 15,
): Promise<void> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    await connection.execute(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE user_id = ? AND used_at IS NULL`,
      [userId],
    );

    await connection.execute(
      `INSERT INTO password_reset_tokens
       (user_id, token_hash, expires_at)
       VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))`,
      [userId, tokenHash, minutes],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

export async function completePasswordReset(
  tokenHash: string,
  passwordHash: string,
): Promise<boolean> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [rows] = await connection.execute<
      (RowDataPacket & { id: number; user_id: number })[]
    >(
      `SELECT id, user_id
       FROM password_reset_tokens
       WHERE token_hash = ?
       AND used_at IS NULL
       AND expires_at > NOW()
       LIMIT 1 FOR UPDATE`,
      [tokenHash],
    );

    const reset = rows[0];

    if (!reset) {
      await connection.rollback();
      return false;
    }

    await connection.execute<ResultSetHeader>(
      'UPDATE users SET password_hash = ? WHERE id = ?',
      [passwordHash, reset.user_id],
    );

    const [consumed] = await connection.execute<ResultSetHeader>(
      `UPDATE password_reset_tokens
       SET used_at = NOW()
       WHERE id = ? AND used_at IS NULL`,
      [reset.id],
    );

    if (consumed.affectedRows !== 1) {
      await connection.rollback();
      return false;
    }

    await connection.execute(
      `UPDATE sessions
       SET revoked_at = NOW()
       WHERE user_id = ? AND revoked_at IS NULL`,
      [reset.user_id],
    );

    await connection.commit();
    return true;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}