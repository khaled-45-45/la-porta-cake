import { DoorwayMark } from '@/components/icons';
import { GATE_LINE } from '@/components/shared/HeroGate';
import { Container } from '@/components/ui';

/** The scroll at each end of the cornice, drawn on the left: the line curls up and in. */
const SCROLL = 'M28 27H14A13 13 0 0 1 14 1A10 10 0 0 1 14 21A7 7 0 0 1 14 7A4.5 4.5 0 0 1 14 16';

/**
 * The crown over every page (the owner's pick, 2026-12-09): a gate's pediment drawn in thin
 * lines, a shallow curve with the doorway mark under its top, on a cornice that ends in a
 * scroll at each side. It sits above the header and scrolls away with the page; on the
 * home page the gate's columns and arch continue it below the header.
 * Decoration only: hidden from assistive technology, and laid out left to right in both
 * languages since it is symmetrical.
 */
export function SiteCrown() {
  return (
    <div aria-hidden="true" dir="ltr" className="pt-2 text-gate sm:pt-3">
      <Container className="max-sm:px-2.5">
        <div className="relative h-12 sm:h-20">
          {/* Stretched to the width, the curves keep their line weight. */}
          <svg
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-0 h-[calc(100%-0.5rem)] w-full gate-lines sm:h-[calc(100%-0.625rem)]"
          >
            <g {...GATE_LINE}>
              <path d="M90 100Q500-92 910 100" />
              <path d="M160 92Q500-72 840 92H160" />
            </g>
          </svg>
          <DoorwayMark className="absolute inset-x-0 top-[22%] mx-auto h-4 w-3 sm:h-6 sm:w-[1.125rem] [&_path]:stroke-[2]" />
          <span className="absolute inset-x-5 bottom-2 h-[1.25px] bg-current sm:inset-x-7 sm:bottom-2.5" />
          <span className="absolute inset-x-0 bottom-0 h-[1.25px] bg-current" />
          {[false, true].map((mirrored) => (
            <svg
              key={String(mirrored)}
              viewBox="0 0 28 28"
              className={
                mirrored
                  ? 'absolute end-0 bottom-2 size-5 -scale-x-100 overflow-visible gate-lines sm:bottom-2.5 sm:size-7'
                  : 'absolute start-0 bottom-2 size-5 overflow-visible gate-lines sm:bottom-2.5 sm:size-7'
              }
            >
              <path d={SCROLL} {...GATE_LINE} />
            </svg>
          ))}
        </div>
      </Container>
    </div>
  );
}
