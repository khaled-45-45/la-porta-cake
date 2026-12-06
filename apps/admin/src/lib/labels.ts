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

export function labelOf(list: readonly { value: string; label: string }[], value: string) {
  return list.find((o) => o.value === value)?.label ?? value;
}

/** Photos in the repository are served by the storefront; uploaded ones have a full address. */
export function photoSrc(src: string, storefrontUrl: string): string {
  return src.startsWith('/') ? `${storefrontUrl}${src}` : src;
}
