import { getTwoStepStatus, mustSetUpTwoStep, otpauthUri } from '@la-porta/db';
import type { Metadata } from 'next';

import { QrCode } from '@/components/QrCode';
import { TwoStepPanel } from '@/components/TwoStepPanel';
import { getDb } from '@/lib/db';
import { requireSignedIn } from '@/lib/session';

export const metadata: Metadata = { title: 'حماية الحساب' };

/** The name the authenticator app shows; test databases get their own, to tell them apart. */
const ISSUER = process.env.NODE_ENV === 'production' ? 'La Porta Cake' : 'La Porta Cake (test)';

export default async function SecurityPage() {
  const user = await requireSignedIn();
  const status = await getTwoStepStatus(getDb(), user);
  const secret = status.pendingSecret;
  return (
    <div className="flex flex-col gap-4">
      <h1 className="font-display text-2xl">حماية الحساب</h1>
      <TwoStepPanel
        enabledAt={status.enabledAt?.toISOString() ?? null}
        recoveryCodesLeft={status.recoveryCodesLeft}
        required={mustSetUpTwoStep({ role: user.role, twoStep: false })}
        setup={
          secret
            ? {
                qr: (
                  <QrCode
                    text={otpauthUri(secret, user.email, ISSUER)}
                    label="رمز QR لتطبيق المصادقة"
                  />
                ),
                key: secret.match(/.{1,4}/g)!.join(' '),
              }
            : null
        }
      />
    </div>
  );
}
