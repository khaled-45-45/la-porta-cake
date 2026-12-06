-- The About page's intro joined the store settings, so the owner can edit it in the
-- dashboard. Databases filled before get the text the page showed until now.
UPDATE "store_settings" SET "data" = "data" || jsonb_build_object('aboutIntro', jsonb_build_object('ar', 'لابورتا كيك محل كيك وحلويات بالرصيفة، الزرقاء. بنعمل كيك مناسبات وحلويات غربية: منها جاهز بالفاترينة، ومنها بنعمله على الطلب.', 'en', 'La Porta Cake is a cake and dessert shop in Russeifa, Zarqa. We make occasion cakes and Western desserts: some ready in the shop window, others made to order.')) WHERE NOT ("data" ? 'aboutIntro');--> statement-breakpoint
-- Three FAQ answers that send the customer to WhatsApp and state no policy (decision 0005,
-- 2026-12-06). Only questions still unanswered are filled: an answer written in the
-- dashboard is kept.
UPDATE "faq_items" SET "answer_ar" = 'راسلنا على واتساب بأقرب وقت، ومنحكيلك شو ممكن نعمل بطلبك.', "answer_en" = 'Message us on WhatsApp as soon as you can, and we’ll tell you what we can do with your order.' WHERE "id" = 'cancel-or-change' AND "answer_ar" IS NULL AND "answer_en" IS NULL;--> statement-breakpoint
UPDATE "faq_items" SET "answer_ar" = 'احكيلنا عن الحساسية على واتساب قبل ما تطلب، ومنجاوبك عن مكونات الصنف اللي بدك إياه.', "answer_en" = 'Tell us about the allergy on WhatsApp before you order, and we’ll answer about the ingredients of the item you want.' WHERE "id" = 'allergies' AND "answer_ar" IS NULL AND "answer_en" IS NULL;--> statement-breakpoint
UPDATE "faq_items" SET "answer_ar" = 'بنتفق معك على طريقة الدفع بمحادثة واتساب لما نأكد الطلب.', "answer_en" = 'We agree on how you pay in the WhatsApp chat when we confirm your order.' WHERE "id" = 'how-to-pay' AND "answer_ar" IS NULL AND "answer_en" IS NULL;--> statement-breakpoint
-- The reference-photo answer named Instagram and Messenger, but the order form opens
-- WhatsApp only (decision 0013), so the site hid it. It is replaced only where it still has
-- that old text.
UPDATE "faq_items" SET "answer_ar" = 'بعد ما تنفتح محادثة واتساب من نموذج الطلب، ابعت الصورة بنفس المحادثة.', "answer_en" = 'Once the WhatsApp chat opens from the order form, send the photo in the same chat.' WHERE "id" = 'reference-photo' AND "answer_ar" = 'بعد ما ينفتح واتساب أو إنستغرام أو ماسنجر من نموذج الطلب، أرسل الصورة بنفس المحادثة.' AND "answer_en" = 'After WhatsApp, Instagram or Messenger opens from the order form, send the photo in the same chat.';
