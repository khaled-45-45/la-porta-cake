import { useTranslations } from 'next-intl';

import { WhatsAppIcon } from '@/components/icons';
import { Button, Container, LanguageSwitcher, ThemeToggle } from '@/components/ui';
import { MAIN_NAV } from '@/lib/routes';
import type { Theme } from '@/lib/theme';

import { BrandLink } from './BrandLink';
import type { NavItem } from './MainNav';
import { MainNav } from './MainNav';
import { MobileMenu } from './MobileMenu';

interface SiteHeaderProps {
  /** WhatsApp link from the store settings (wa.me). */
  whatsappUrl: string;
  /** The visitor's day or night choice from the cookie; null shows the default (night). */
  theme?: Theme | null;
}

/**
 * The site header: logo, main navigation, night-mode switch, language switch and WhatsApp
 * order button. Below 1100px the links and the WhatsApp button move into the menu panel;
 * the two switches stay in the bar.
 * A floating pill (redesign 2026-12, the owner's pick): under the crown on every page and,
 * on the home page, over the gate's beam. It stays at the top while the page scrolls under
 * it, so ordering is one tap away on every screen. The page keeps headings and focused
 * elements clear of it (scroll-padding-top in globals.css).
 */
export function SiteHeader({ whatsappUrl, theme = null }: SiteHeaderProps) {
  const t = useTranslations('Nav');
  const items: NavItem[] = MAIN_NAV.map((item) => ({ ...item, label: t(item.key) }));

  return (
    <header className="sticky top-0 z-40 pt-2 sm:pt-2.5">
      <Container className="max-sm:px-2.5">
        <div className="flex flex-wrap items-center gap-x-2 rounded-[2rem] border border-line bg-paper/95 px-3 shadow-[0_10px_28px_-14px_rgb(60_30_30/0.3)] backdrop-blur-md sm:px-5">
          <div className="flex min-h-16 grow items-center gap-x-4 sm:min-h-[72px]">
            <BrandLink />
            <MainNav items={items} label={t('label')} className="mx-auto" />
            <div className="ms-auto flex items-center gap-2 nav:ms-0">
              <ThemeToggle initial={theme} />
              <LanguageSwitcher />
            </div>
            <Button
              href={whatsappUrl}
              variant="line"
              size="sm"
              className="border-gate bg-transparent hover:border-rose max-nav:hidden"
            >
              <WhatsAppIcon />
              {t('orderWhatsApp')}
            </Button>
          </div>
          <MobileMenu
            items={items}
            whatsappUrl={whatsappUrl}
            labels={{ menu: t('menu'), home: t('home'), orderWhatsApp: t('orderWhatsApp') }}
          />
        </div>
      </Container>
    </header>
  );
}
