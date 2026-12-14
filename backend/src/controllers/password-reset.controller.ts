import { randomBytes } from 'node:crypto';
import { type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';

import { findUserByEmail } from '../repositories/user.repository.js';

import {
  completePasswordReset,
  savePasswordResetToken,
} from '../repositories/password-reset.repository.js';

import { hashToken } from '../services/token.service.js';

import {
  sendPasswordResetEmail,
} from '../services/password-reset-email.service.js';

const requestSchema = z.object({
  email: z.string().trim().email().max(190),
});

const resetSchema = z.object({
  token: z.string().min(40).max(200),
  password: z.string().min(8).max(72),
});

const GENERIC_MESSAGE =
  'Si el correo está registrado, recibirás instrucciones para recuperar tu contraseña.';

export async function requestPasswordReset(
  req: Request,
  res: Response,
): Promise<void> {
  const validation = requestSchema.safeParse(req.body);

  if (!validation.success) {
    res.status(400).json({
      message: 'Escribe un correo electrónico válido',
    });
    return;
  }

  const email = validation.data.email.toLowerCase();

  const user = await findUserByEmail(email);

  // Evita revelar si una cuenta existe.
  if (!user) {
    res.set('Cache-Control', 'no-store')
      .status(200)
      .json({ message: GENERIC_MESSAGE });

    return;
  }

  // Genera un token aleatorio de 32 bytes.
  const token = randomBytes(32).toString('hex');

  // Guarda únicamente el hash del token.
  await savePasswordResetToken(
    user.id,
    hashToken(token),
    15,
  );

  try {
    await sendPasswordResetEmail(user.email, token);
  } catch (error) {
    console.error(
      '[password-reset] Falló el envío del correo:',
      error,
    );
  }

  res.set('Cache-Control', 'no-store')
    .status(200)
    .json({ message: GENERIC_MESSAGE });
}

export async function resetPassword(
  req: Request,
  res: Response,
): Promise<void> {
  const validation = resetSchema.safeParse(req.body);

  if (
    !validation.success ||
    (
      validation.success &&
      Buffer.byteLength(validation.data.password, 'utf8') > 72
    )
  ) {
    res.status(400).json({
      message: 'Token o contraseña inválidos',
    });
    return;
  }

  // Genera el hash de la nueva contraseña.
  const passwordHash = await bcrypt.hash(
    validation.data.password,
    12,
  );

  // Comprueba el token y actualiza la contraseña.
  const completed = await completePasswordReset(
    hashToken(validation.data.token),
    passwordHash,
  );

  if (!completed) {
    res.status(400).json({
      message: 'El enlace es inválido, expiró o ya fue utilizado',
    });
    return;
  }

  res.set('Cache-Control', 'no-store')
    .status(200)
    .json({
      message: 'Contraseña actualizada. Inicia sesión nuevamente.',
    });
}
