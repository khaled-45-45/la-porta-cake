'use client';

import { useRouter } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import {
  confirmTwoStepAction,
  renewRecoveryCodesAction,
  restartTwoStepAction,
  startTwoStepAction,
  type CodesResult,
} from '@/app/actions';

import { Button, Card, Field, Input, Notice, useAction } from './ui';

export interface TwoStepPanelProps {
  /** ISO date when two-step sign-in was turned on, or null. */
  enabledAt: string | null;
  recoveryCodesLeft: number;
  /** Owners must use it. */
  required: boolean;
  /** While setup has started: the QR code and the same key as text. */
  setup: { qr: ReactNode; key: string } | null;
}

const dateFormat = new Intl.DateTimeFormat('ar-JO-u-nu-latn', {
  dateStyle: 'medium',
  timeZone: 'Asia/Amman',
});

function CodeInput({
  label,
  hint,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Field label={label} hint={hint} className="max-w-56">
      {(id) => (
        <Input
          id={id}
          dir="ltr"
          autoComplete="one-time-code"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </Field>
  );
}

/** The recovery codes, shown once, with ways to keep them. */
function RecoveryCodes({ codes, onDone }: { codes: string[]; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  const download = () => {
    const text = `La Porta Cake - رموز احتياطية للدخول\n${codes.join('\n')}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'la-porta-recovery-codes.txt';
    link.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card title="الرموز الاحتياطية">
      <p className="text-sm">
        إذا ضاع الجوال، بتقدر تدخل بواحد من هالرموز بدل رمز التطبيق. كل رمز بيشتغل مرة وحدة. احفظهم
        هسة بمكان آمن بعيد عن الجوال (ورقة، أو مدير كلمات سر):{' '}
        <strong>ما رح يظهروا مرة ثانية.</strong>
      </p>
      <ol className="grid grid-cols-2 gap-2 rounded-field bg-sand p-4 font-mono text-sm" dir="ltr">
        {codes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ol>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="secondary"
          onClick={() =>
            navigator.clipboard.writeText(codes.join('\n')).then(
              () => setCopied(true),
              () => setCopied(false),
            )
          }
        >
          {copied ? 'انتسخوا ✓' : 'نسخ'}
        </Button>
        <Button variant="secondary" onClick={download}>
          تنزيل كملف
        </Button>
        <Button onClick={onDone}>حفظتهم، كمّل</Button>
      </div>
    </Card>
  );
}

export function TwoStepPanel({ enabledAt, recoveryCodesLeft, required, setup }: TwoStepPanelProps) {
  const router = useRouter();
  const { pending, result, run, setResult } = useAction();
  const [code, setCode] = useState('');
  const [codes, setCodes] = useState<string[] | null>(null);
  /** After a step that changes the page: no "saved" message, just the new state. */
  const refresh = () => {
    setResult(null);
    router.refresh();
  };

  const withCodes = (action: () => Promise<CodesResult>) =>
    run(async () => {
      const r = await action();
      if (!r.ok) return r;
      setCodes(r.codes);
      setCode('');
      return { ok: true, warning: 'تم ✓' };
    });

  if (codes) {
    return (
      <RecoveryCodes
        codes={codes}
        onDone={() => {
          setCodes(null);
          setResult(null);
          router.refresh();
        }}
      />
    );
  }

  if (enabledAt) {
    return (
      <div className="flex flex-col gap-4">
        <Card title="التحقق بخطوتين مفعّل ✓">
          <p className="text-sm">
            مفعّل من {dateFormat.format(new Date(enabledAt))}. بكل دخول بنطلب رمز من التطبيق بعد كلمة
            السر.
          </p>
          <p className="text-sm text-muted">
            باقي {recoveryCodesLeft} من الرموز الاحتياطية.
            {recoveryCodesLeft <= 3 && ' جدّدهم قبل ما يخلصوا.'}
          </p>
        </Card>
        <Card title="رموز احتياطية جديدة، أو جوال جديد">
          <p className="text-sm text-muted">
            اكتب الرمز اللي ظاهر بالتطبيق هسة. للجوال الجديد بتقدر تكتب رمز احتياطي بداله.
          </p>
          <CodeInput label="الرمز" value={code} onChange={setCode} />
          <Notice result={result} />
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              disabled={pending || code.trim() === ''}
              onClick={() => withCodes(() => renewRecoveryCodesAction(code))}
            >
              رموز احتياطية جديدة
            </Button>
            <Button
              variant="secondary"
              disabled={pending || code.trim() === ''}
              onClick={() =>
                run(
                  () => restartTwoStepAction(code),
                  () => {
                    setCode('');
                    refresh();
                  },
                )
              }
            >
              نقل التحقق لجوال جديد
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {required && (
        <p role="alert" className="bg-danger-soft text-danger rounded-field px-3 py-2 text-sm">
          حساب المالك لازم يكون عليه تحقق بخطوتين قبل أي تعديل. بياخذ دقيقتين.
        </p>
      )}
      <Card title="تفعيل التحقق بخطوتين">
        <p className="text-sm">
          بعد التفعيل، الدخول بيحتاج كلمة السر ورمز من 6 أرقام بيتغيّر كل 30 ثانية على جوالك. لو حدا
          عرف كلمة السر، ما بيقدر يدخل بدون الجوال.
        </p>
        {!setup ? (
          <>
            <Notice result={result} />
            <div>
              <Button disabled={pending} onClick={() => run(startTwoStepAction, refresh)}>
                {pending ? 'لحظة…' : 'ابدأ التفعيل'}
              </Button>
            </div>
          </>
        ) : (
          <ol className="flex flex-col gap-4 text-sm">
            <li>
              1. نزّل تطبيق مصادقة على جوالك، مثل Google Authenticator أو Microsoft Authenticator.
            </li>
            <li className="flex flex-col gap-2">
              <span>2. من التطبيق اختار «إضافة حساب» وامسح هذا الرمز:</span>
              {setup.qr}
              <span className="text-muted">
                أو اكتب المفتاح يدوياً:{' '}
                <code dir="ltr" className="font-mono break-all text-ink select-all">
                  {setup.key}
                </code>
              </span>
            </li>
            <li className="flex flex-col gap-2">
              <span>3. اكتب الرمز اللي ظهر بالتطبيق:</span>
              <CodeInput label="الرمز (6 أرقام)" value={code} onChange={setCode} />
              <Notice result={result} />
              <div className="flex flex-wrap gap-2">
                <Button
                  disabled={pending || code.trim() === ''}
                  onClick={() => withCodes(() => confirmTwoStepAction(code))}
                >
                  {pending ? 'لحظة…' : 'تفعيل'}
                </Button>
                <Button
                  variant="secondary"
                  disabled={pending}
                  onClick={() => run(startTwoStepAction, refresh)}
                >
                  رمز QR جديد
                </Button>
              </div>
            </li>
          </ol>
        )}
      </Card>
    </div>
  );
}
