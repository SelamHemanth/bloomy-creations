/** Flower mark as plain SVG markup for next/og ImageResponse (no CSS variables there). */
export function FlowerSvg({ size, primary, accent }: { size: number; primary: string; accent: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64">
      {[0, 72, 144, 216, 288].map((deg) => (
        <ellipse key={deg} cx="32" cy="17" rx="10" ry="15" fill={primary} opacity="0.85" transform={`rotate(${deg} 32 32)`} />
      ))}
      <circle cx="32" cy="32" r="8.5" fill={accent} />
      <circle cx="29.5" cy="29.5" r="2.4" fill="#fff" opacity="0.7" />
    </svg>
  );
}

export function brandColors(primary: string, accent: string) {
  const hex = /^#[0-9a-f]{6}$/i;
  return {
    primary: hex.test(primary) ? primary : "#d6457a",
    accent: hex.test(accent) ? accent : "#f6c34a",
  };
}
