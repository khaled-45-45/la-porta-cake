// Arabic labels for the values stored in the database. Shared by server pages and forms.

export const AVAILABILITY = [
  { value: 'ready', label: 'جاهز بالمحل' },
  { value: 'preorder', label: 'بالطلب المسبق' },
  { value: 'seasonal', label: 'موسمي' },
  { value: 'unavailable', label: 'غير متوفر حالياً' },
] as const;

/** What a size's price buys (same wording as the storefront's "per kg" labels). */
export const PRICE_UNITS = [
  { value: '', label: 'القالب كامل' },
  { value: 'kg', label: 'الكيلو' },
  { value: 'piece', label: 'القطعة' },
  { value: 'cup', label: 'الكاسة' },
] as const;

export const DECORATION = [
  { value: 'sugar', label: 'عجينة سكر' },
  { value: 'print', label: 'طباعة' },
  { value: 'cream', label: 'كريمة' },
] as const;

export const LAYOUT = [
  { value: 'flavour-wall', label: 'شبكة صور (نكهات)' },
  { value: 'menu-list', label: 'قائمة (منيو)' },
] as const;

export const ROLE = [
  { value: 'owner', label: 'مالك: كل الصلاحيات' },
  { value: 'staff', label: 'موظف: المنتجات بدون أسعار، والمعرض' },
] as const;

export const DAYS = [
  { value: 'daily', label: 'كل يوم' },
  { value: 'sat-thu', label: 'السبت إلى الخميس' },
  { value: 'fri', label: 'الجمعة' },
] as const;

/** What changed in an account, as written to the audit log by packages/db auth.ts. */
const AUDIT_DETAIL: Record<string, string> = {
  'role:owner': 'صلاحية مالك',
  'role:staff': 'صلاحية موظف',
  activated: 'تفعيل الحساب',
  deactivated: 'إيقاف الحساب',
  password: 'كلمة سر جديدة',
  'two-step:on': 'تشغيل التحقق بخطوتين',
  'two-step:reset': 'إلغاء التحقق بخطوتين',
  'two-step:new-phone': 'نقل التحقق بخطوتين لجوال جديد',
  'recovery-codes:new': 'رموز احتياطية جديدة',
  'recovery-code-used': 'دخول برمز احتياطي',
  'command-line': 'من سطر الأوامر',
};

export function auditDetail(detail: string | null): string | null {
  if (!detail) return null;
  return detail
    .split(', ')
    .map((part) => AUDIT_DETAIL[part] ?? part)
    .join('، ');
}

export function labelOf(list: readonly { value: string; label: string }[], value: string) {
  return list.find((o) => o.value === value)?.label ?? value;
}

/** Photos in the repository are served by the storefront; uploaded ones have a full address. */
export function photoSrc(src: string, storefrontUrl: string): string {
  return src.startsWith('/') ? `${storefrontUrl}${src}` : src;
}
