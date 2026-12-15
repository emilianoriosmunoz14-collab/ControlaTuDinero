import { env } from '../config/env.js';

export async function sendPasswordResetEmail(
  email: string,
  token: string,
): Promise<void> {
  const resetUrl = new URL(env.passwordResetUrl);

  resetUrl.searchParams.set('token', token);

  if (!env.resendApiKey) {
    if (
      env.nodeEnv !== 'development' &&
      env.nodeEnv !== 'test'
    ) {
      throw new Error(
        'RESEND_API_KEY es obligatorio fuera de desarrollo',
      );
    }

    console.info(
      `[password-reset] Enlace local para ${email}: ${resetUrl.toString()}`,
    );

    return;
  }

  const response = await fetch(
    'https://api.resend.com/emails',
    {
      method: 'POST',

      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        'Content-Type': 'application/json',
      },

      body: JSON.stringify({
        from: env.emailFrom,
        to: [email],

        subject:
          'Recuperación de contraseña - ControlaTuDinero',

        text: `Solicitaste cambiar tu contraseña.
Abre este enlace (válido durante 15 minutos):
${resetUrl.toString()}

Si no solicitaste este cambio, ignora este correo.`,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(
      `No se pudo enviar el correo de recuperación (HTTP ${response.status})`,
    );
  }
}
