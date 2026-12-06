import { describe, expect, it } from 'vitest';

import { translateIssue } from './issues';

describe('save errors in Arabic', () => {
  it('names the field and says what is wrong', () => {
    expect(
      translateIssue('description.en: Too small: expected string to have >=1 characters'),
    ).toBe('الوصف (English): فاضي، لازم يتعبّى');
    expect(
      translateIssue('variants.0.label.ar: Too small: expected string to have >=1 characters'),
    ).toBe('الحجم 1: اسم الحجم (عربي): فاضي، لازم يتعبّى');
    expect(translateIssue('variants.1.id: Use lowercase letters, digits and single hyphens.')).toBe(
      'الحجم 2: المعرّف: لازم يكون بالإنجليزي: أحرف صغيرة وأرقام وشرطات (-) بس',
    );
    expect(
      translateIssue('variants.0.source: A price or serving size needs a recorded source.'),
    ).toBe('الحجم 1: مصدر السعر: إذا في سعر أو عدد أشخاص، اكتب مين أكّده ومتى');
    expect(
      translateIssue('1.items.2.question.ar: Too small: expected string to have >=1 characters'),
    ).toBe('المجموعة 2: السؤال 3: السؤال (عربي): فاضي، لازم يتعبّى');
  });

  it('explains the menu and map rules', () => {
    expect(translateIssue('variants.0.unit: A price unit needs a price.')).toBe(
      'الحجم 1: السعر لـ: اختار وحدة السعر بس إذا في سعر',
    );
    expect(
      translateIssue(
        'variants: When a product has several sizes, each needs a label or a serving count.',
      ),
    ).toBe('الأحجام: لما يكون في أكثر من حجم، كل حجم بدو اسم أو عدد أشخاص');
    expect(translateIssue("mapEmbedUrl: Use the src of Google Maps' embed code.")).toBe(
      'الخريطة بصفحة التواصل: الصق كود Embed a map من Google Maps',
    );
  });

  it('explains consistency problems', () => {
    expect(translateIssue('Duplicate product slug: kitkat-cake')).toBe(
      'الرابط «kitkat-cake» مستخدم من قبل',
    );
    expect(translateIssue('Product x refers to unknown category y')).toBe('القسم المختار مش موجود');
  });

  it('keeps anything it does not know', () => {
    expect(translateIssue('something new')).toBe('something new');
  });
});
