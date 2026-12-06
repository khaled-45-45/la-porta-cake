/**
 * Turns the checks reported by @la-porta/db (zod paths and messages in English, or
 * content-consistency sentences) into Arabic the shop can act on.
 */

const FIELDS: Record<string, string> = {
  name: 'الاسم',
  title: 'العنوان',
  description: 'الوصف',
  label: 'اسم الحجم',
  slug: 'الرابط (slug)',
  id: 'المعرّف',
  categoryId: 'القسم',
  availability: 'التوفّر',
  prepLeadHours: 'ساعات التحضير',
  sort: 'الترتيب',
  isActive: 'ظاهر بالموقع',
  images: 'الصور',
  variants: 'الأحجام',
  image: 'الصورة',
  priceJod: 'السعر',
  unit: 'السعر لـ',
  servings: 'عدد الأشخاص',
  source: 'مصدر السعر',
  isDefault: 'الحجم الافتراضي',
  decoration: 'نوع التزيين',
  occasionIds: 'المناسبات',
  isPublished: 'منشور بالمعرض',
  question: 'السؤال',
  answer: 'الجواب',
  layout: 'طريقة العرض',
  phone: 'رقم الهاتف',
  display: '',
  e164: '(الدولي)',
  whatsapp: 'رقم الواتساب',
  number: '',
  instagram: 'حساب إنستغرام',
  handle: '',
  facebook: 'رابط فيسبوك',
  messenger: 'رابط ماسنجر',
  url: '',
  address: 'العنوان',
  aboutIntro: 'نص صفحة «من نحن»',
  mapsUrl: 'رابط الخريطة',
  mapEmbedUrl: 'الخريطة بصفحة التواصل',
  hours: 'ساعات الدوام',
  opens: 'من',
  closes: 'لـ',
  delivery: 'التوصيل',
  areas: 'المناطق',
  fees: 'الأجور',
  defaultLeadHours: 'مدة التحضير الافتراضية',
  ar: '(عربي)',
  en: '(English)',
};

const LISTS: Record<string, string> = {
  variants: 'الحجم',
  items: 'السؤال',
  hours: 'الفترة',
};

function fieldName(path: string): string {
  if (path === '(record)') return '';
  const parts = path.split('.');
  const words: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const next = parts[i + 1];
    const isIndex = (value: string | undefined) => value !== undefined && /^\d+$/.test(value);
    if (LISTS[part] && isIndex(next)) {
      // "variants.0" → "الحجم 1:"
      words.push(`${LISTS[part]} ${Number(next) + 1}:`);
      i++;
    } else if (isIndex(part)) {
      // A top-level index is a FAQ group.
      words.push(`المجموعة ${Number(part) + 1}:`);
    } else {
      const word = FIELDS[part];
      if (word === undefined) words.push(part);
      else if (word) words.push(word);
    }
  }
  return words.join(' ');
}

const MESSAGES: [RegExp, string][] = [
  [/expected string to have >=1 characters/, 'فاضي، لازم يتعبّى'],
  [
    /lowercase letters, digits and single hyphens/,
    'لازم يكون بالإنجليزي: أحرف صغيرة وأرقام وشرطات (-) بس',
  ],
  [/expected array to have >=1 items/, 'لازم تختار وحدة على الأقل'],
  [/needs a recorded source/, 'إذا في سعر أو عدد أشخاص، اكتب مين أكّده ومتى'],
  [/three decimal places/, 'لحد 3 خانات بعد الفاصلة'],
  [/expected number, received NaN/, 'لازم يكون رقم'],
  [
    /expected number to be >0|too_small.*number|expected number to be >=0/,
    'لازم يكون رقم أكبر من صفر',
  ],
  [/expected int/, 'لازم يكون رقم صحيح بدون فاصلة'],
  [/at most one default variant/, 'اختار حجم افتراضي واحد بس'],
  [/A price unit needs a price/, 'اختار وحدة السعر بس إذا في سعر'],
  [/each needs a label or a serving count/, 'لما يكون في أكثر من حجم، كل حجم بدو اسم أو عدد أشخاص'],
  [/src of Google Maps' embed code/, 'الصق كود Embed a map من Google Maps'],
  [/Invalid URL/, 'الرابط مش صحيح، لازم يبدأ بـ https://'],
  [/Use 24-hour HH:MM/, 'الوقت مش صحيح'],
  [/must match pattern|Invalid string/, 'الصيغة مش صحيحة'],
  [/only be published when its photo is approved/, 'ما بنقدر ننشره لأنه صورته بانتظار الموافقة'],
  [/may only use approved images/, 'المنتج الظاهر لازم كل صوره تكون موافق عليها'],
];

const CONTENT_ISSUES: [RegExp, (m: RegExpExecArray) => string][] = [
  [/^Duplicate (\w+) slug: (.+)$/, (m) => `الرابط «${m[2]}» مستخدم من قبل`],
  [/^Duplicate (.+) id: (.+)$/, (m) => `المعرّف «${m[2]}» مكرر`],
  [/^Duplicate variant id in .+: (.+)$/, (m) => `في حجمين بنفس المعرّف «${m[1]}»`],
  [/^Duplicate image used more than once: (.+)$/, () => 'نفس الصورة مستخدمة لعنصرين'],
  [/refers to unknown category/, () => 'القسم المختار مش موجود'],
  [/refers to unknown occasion/, () => 'وحدة من المناسبات المختارة مش موجودة'],
];

export function translateIssue(issue: string): string {
  for (const [pattern, text] of CONTENT_ISSUES) {
    const match = pattern.exec(issue);
    if (match) return text(match);
  }
  const split = issue.indexOf(': ');
  if (split < 0) return issue;
  const path = issue.slice(0, split);
  const message = issue.slice(split + 2);
  const text = MESSAGES.find(([pattern]) => pattern.test(message))?.[1] ?? message;
  const field = fieldName(path);
  return field ? `${field}: ${text}` : text;
}
