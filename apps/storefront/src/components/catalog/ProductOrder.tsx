'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';

import { WhatsAppIcon } from '@/components/icons';
import { Button } from '@/components/ui';
import { cn } from '@/lib/cn';

export interface SizeOption {
  id: string;
  /** The size's name, or the people it serves when it has no name ("10 people"). */
  label: string;
  /** The people a named size serves, when recorded. */
  detail: string | null;
  /** The price as shown on the page (PriceTag, rendered on the server). */
  price: ReactNode;
  /** The finished WhatsApp link for this size: the message names the size and its price. */
  orderUrl: string;
}

interface ProductOrderProps {
  productName: string;
  /** The WhatsApp link with the product's name only (no size chosen, or one size). */
  orderUrl: string;
  /** Two or more sizes to choose from; empty when the product has one price. */
  sizes: readonly SizeOption[];
  /** The single price box (no sizes), rendered on the server. */
  priceBox?: ReactNode;
  /** The single price for the bar at the bottom of small screens. */
  barPrice?: ReactNode;
  /** Shown under the sizes: notes about prices still on request. */
  sizesNote?: ReactNode;
  /** The other ways to order and the ordering note, under the WhatsApp button. */
  children?: ReactNode;
}

/**
 * The order panel of a product page: the sizes as a choice, the WhatsApp button, and on
 * small screens a bar that keeps the button in reach while the panel is out of view.
 *
 * Choosing a size only changes the WhatsApp message (it names the size and its price);
 * nothing is sent until the visitor sends it in WhatsApp. Without a choice the message
 * names the product, as before. Without JavaScript the sizes still show and the button
 * opens the chat with the product's name.
 */
export function ProductOrder({
  productName,
  orderUrl,
  sizes,
  priceBox,
  barPrice,
  sizesNote,
  children,
}: ProductOrderProps) {
  const t = useTranslations('Product');
  const nav = useTranslations('Nav');
  const groupName = useId();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const chosen = sizes.find((size) => size.id === chosenId) ?? null;
  const href = chosen?.orderUrl ?? orderUrl;

  // The bar shows on small screens once the main button is out of view, and steps aside
  // for the footer so it never covers the shop's details.
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelInView, setPanelInView] = useState(true);
  const [footerInView, setFooterInView] = useState(false);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || typeof IntersectionObserver === 'undefined') return;
    const footer = document.querySelector('footer');
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === panel) setPanelInView(entry.isIntersecting);
        else setFooterInView(entry.isIntersecting);
      }
    });
    observer.observe(panel);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, []);
  const showBar = !panelInView && !footerInView;

  return (
    <>
      {sizes.length > 0 ? (
        <fieldset className="m-0 flex min-w-0 flex-col gap-2.5 border-0 p-0">
          <legend className="mb-1 p-0 font-semibold">{t('sizesTitle')}</legend>
          <p className="m-0 mb-1 text-small text-muted">{t('sizesHint')}</p>
          {sizes.map((size) => (
            <label
              key={size.id}
              className={cn(
                'flex min-h-14 cursor-pointer items-center gap-3.5 rounded-card border-[1.5px] border-line bg-paper px-4.5 py-3 transition-colors hover:border-ink',
                'has-checked:border-ink has-checked:bg-white has-focus-visible:outline-[3px] has-focus-visible:outline-offset-2 has-focus-visible:outline-rose-ink has-focus-visible:outline-solid',
              )}
            >
              <input
                type="radio"
                name={groupName}
                value={size.id}
                checked={chosenId === size.id}
                onChange={() => setChosenId(size.id)}
                className="peer sr-only"
              />
              {/* The radio mark: a ring, filled once chosen. */}
              <span
                aria-hidden="true"
                className="grid size-5 shrink-0 place-items-center rounded-full border-[1.5px] border-muted peer-checked:border-ink peer-checked:[&>span]:scale-100"
              >
                <span className="size-2.5 scale-0 rounded-full bg-ink transition-transform" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="font-medium">{size.label}</span>
                {size.detail ? <span className="text-small text-muted">{size.detail}</span> : null}
              </span>
              <span className="shrink-0 tabular-nums">{size.price}</span>
            </label>
          ))}
          {sizesNote}
        </fieldset>
      ) : (
        priceBox
      )}

      <div ref={panelRef} className="flex flex-col gap-3">
        <Button href={href} variant="rose" block className="min-h-14 text-[1.0625rem]">
          <WhatsAppIcon />
          {nav('orderWhatsApp')}
        </Button>
        {children}
      </div>

      {showBar ? (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-cream/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm transition-transform duration-300 lg:hidden starting:translate-y-full">
          <div className="mx-auto flex max-w-site items-center gap-4">
            <div className="flex min-w-0 flex-1 flex-col leading-snug">
              <span className="truncate font-semibold">{productName}</span>
              <span className="flex min-w-0 gap-2 truncate text-small text-muted">
                {chosen ? (
                  <>
                    <span>{chosen.label}</span>
                    {chosen.price}
                  </>
                ) : sizes.length > 0 ? (
                  t('chooseSize')
                ) : (
                  barPrice
                )}
              </span>
            </div>
            <Button href={href} variant="rose" size="sm" className="shrink-0">
              <WhatsAppIcon />
              {nav('orderWhatsApp')}
            </Button>
          </div>
        </div>
      ) : null}
    </>
  );
}
