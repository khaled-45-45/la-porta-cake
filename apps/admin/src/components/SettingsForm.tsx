'use client';

import type { OpeningHours, StoreSettings } from '@la-porta/domain';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { saveSettingsAction } from '@/app/actions';
import { DAYS } from '@/lib/labels';

import {
  bilingualProblem,
  Button,
  Card,
  Checkbox,
  EMPTY_TEXT,
  Field,
  Input,
  LocalizedFields,
  Notice,
  problemsResult,
  Select,
  toOptional,
  useAction,
} from './ui';

/**
 * Google Maps gives a whole <iframe> under Share → Embed a map. Pasting it all is fine:
 * only its src is kept (decision 0015). Empty means no map, just the link.
 */
function mapEmbedSrc(pasted: string): string | null {
  const value = pasted.trim();
  return (value.match(/ssrc="([^"]+)"/)?.[1] ?? value) || null;
}

/** 0788890049 → +962788890049 and 962788890049 (Jordanian mobile numbers). */
function jordanNumbers(local: string) {
  const digits = local.replace(/\D/g, '');
  const national = digits.startsWith('0') ? digits.slice(1) : digits;
  return { e164: `+962${national}`, whatsapp: `962${national}` };
}

export function SettingsForm({ settings }: { settings: StoreSettings }) {
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [areas, setAreas] = useState(settings.delivery.areas ?? EMPTY_TEXT);
  const [fees, setFees] = useState(settings.delivery.fees ?? EMPTY_TEXT);
  const { pending, result, run, setResult } = useAction();
  const set = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) =>
    setS((current) => ({ ...current, [key]: value }));
  const setHours = (index: number, change: Partial<OpeningHours>) =>
    set(
      'hours',
      s.hours.map((h, i) => (i === index ? { ...h, ...change } : h)),
    );

  const save = () => {
    const problem = problemsResult([
      bilingualProblem('العنوان', s.address),
      bilingualProblem('نص صفحة «من نحن»', s.aboutIntro),
      bilingualProblem('مناطق التوصيل', areas, true),
      bilingualProblem('أجور التوصيل', fees, true),
    ]);
    if (problem) {
      setResult(problem);
      return;
    }
    const record: StoreSettings = {
      ...s,
      delivery: { ...s.delivery, areas: toOptional(areas), fees: toOptional(fees) },
    };
    run(
      () => saveSettingsAction(record),
      () => router.refresh(),
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <Card title="التواصل">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="رقم الهاتف" hint="مثل 0788890049. منه بنحسب الرقم الدولي ورابط الواتساب.">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                inputMode="tel"
                value={s.phone.display}
                onChange={(e) => {
                  const display = e.target.value.replace(/\s/g, '');
                  const n = jordanNumbers(display);
                  setS((current) => ({
                    ...current,
                    phone: { display, e164: n.e164 },
                  }));
                }}
              />
            )}
          </Field>
          <Field label="رقم الواتساب" hint="بدون + أو أصفار بالبداية، مثل 962788890049.">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                inputMode="numeric"
                value={s.whatsapp.number}
                onChange={(e) => {
                  const number = e.target.value.replace(/\D/g, '');
                  set('whatsapp', { number, url: `https://wa.me/${number}` });
                }}
              />
            )}
          </Field>
          <Field label="حساب إنستغرام" hint="بدون @">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={s.instagram.handle}
                onChange={(e) => {
                  const handle = e.target.value.replace(/^@/, '').trim().toLowerCase();
                  set('instagram', { handle, url: `https://www.instagram.com/${handle}/` });
                }}
              />
            )}
          </Field>
          <Field label="رابط فيسبوك">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={s.facebook.url}
                onChange={(e) => set('facebook', { url: e.target.value.trim() })}
              />
            )}
          </Field>
          <Field label="رابط ماسنجر" hint="اختياري، مثل https://m.me/username">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={s.messenger.url ?? ''}
                onChange={(e) => set('messenger', { url: e.target.value.trim() || null })}
              />
            )}
          </Field>
          <Field label="رابط الموقع على الخريطة">
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={s.mapsUrl}
                onChange={(e) => set('mapsUrl', e.target.value.trim())}
              />
            )}
          </Field>
          <Field
            label="الخريطة بصفحة التواصل"
            hint="من Google Maps: Share ثم Embed a map، والصق الكود. فاضي = رابط الخريطة بس."
          >
            {(id) => (
              <Input
                id={id}
                dir="ltr"
                value={s.mapEmbedUrl ?? ''}
                onChange={(e) => set('mapEmbedUrl', mapEmbedSrc(e.target.value))}
              />
            )}
          </Field>
        </div>
        <LocalizedFields label="العنوان" value={s.address} onChange={(v) => set('address', v)} />
      </Card>

      <Card title="صفحة «من نحن»">
        <p className="m-0 text-xs text-muted">
          أول فقرة بصفحة «من نحن». اكتب فيها قصة المحل بكلامك. السطر الجديد بيظهر سطر جديد بالموقع.
        </p>
        <LocalizedFields
          label="نص الصفحة"
          value={s.aboutIntro}
          onChange={(v) => set('aboutIntro', v)}
          multiline
        />
      </Card>

      <Card
        title="ساعات الدوام"
        actions={
          <Button
            variant="secondary"
            onClick={() =>
              set('hours', [...s.hours, { days: 'fri', opens: '14:00', closes: '23:00' }])
            }
          >
            + فترة
          </Button>
        }
      >
        {s.hours.map((h, index) => (
          <div key={index} className="grid items-end gap-3 sm:grid-cols-4">
            <Field label="الأيام">
              {(id) => (
                <Select
                  id={id}
                  value={h.days}
                  onChange={(e) =>
                    setHours(index, { days: e.target.value as OpeningHours['days'] })
                  }
                  options={DAYS}
                />
              )}
            </Field>
            <Field label="من">
              {(id) => (
                <Input
                  id={id}
                  type="time"
                  dir="ltr"
                  value={h.opens}
                  onChange={(e) => setHours(index, { opens: e.target.value })}
                />
              )}
            </Field>
            <Field label="لـ">
              {(id) => (
                <Input
                  id={id}
                  type="time"
                  dir="ltr"
                  value={h.closes}
                  onChange={(e) => setHours(index, { closes: e.target.value })}
                />
              )}
            </Field>
            <Button
              variant="danger"
              disabled={s.hours.length === 1}
              onClick={() =>
                set(
                  'hours',
                  s.hours.filter((_, i) => i !== index),
                )
              }
            >
              حذف
            </Button>
          </div>
        ))}
      </Card>

      <Card title="التوصيل والطلبات">
        <Checkbox
          label="في توصيل"
          checked={s.delivery.available}
          onChange={(available) => set('delivery', { ...s.delivery, available })}
        />
        <LocalizedFields label="مناطق التوصيل" value={areas} onChange={setAreas} optional />
        <LocalizedFields label="أجور التوصيل" value={fees} onChange={setFees} optional />
        <Field
          label="مدة التحضير الافتراضية (ساعات)"
          hint="للطلبات اللي مش جاهزة بالمحل، إذا المنتج ما إله مدة خاصة."
          className="sm:w-1/3"
        >
          {(id) => (
            <Input
              id={id}
              type="number"
              min={1}
              dir="ltr"
              value={s.defaultLeadHours}
              onChange={(e) => set('defaultLeadHours', Number(e.target.value))}
            />
          )}
        </Field>
      </Card>

      <div className="sticky bottom-0 flex flex-col gap-2 border-t border-line bg-cream py-3">
        <Notice result={result} />
        <div>
          <Button onClick={save} disabled={pending}>
            {pending ? 'عم يحفظ…' : 'حفظ الإعدادات'}
          </Button>
        </div>
      </div>
    </div>
  );
}
