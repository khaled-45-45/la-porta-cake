import { encode } from 'uqr';

/**
 * A QR code drawn as one SVG path, on the server. Black on white whatever the theme, with
 * a quiet border, so phone cameras read it.
 */
export function QrCode({ text, label }: { text: string; label: string }) {
  const { data, size } = encode(text, { ecc: 'M', border: 3 });
  let path = '';
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) path += `M${x} ${y}h1v1h-1z`;
    }),
  );
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size} ${size}`}
      shapeRendering="crispEdges"
      className="h-52 w-52 rounded-field bg-white"
    >
      <path d={path} fill="#000" />
    </svg>
  );
}
