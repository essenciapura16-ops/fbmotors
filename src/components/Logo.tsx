/** Logotipo oficial (PNG com transparência; usar sobre fundos claros). */
export default function Logo({ height = 44 }: { height?: number }) {
  const width = Math.round((623 / 160) * height);
  return (
    <picture>
      <source srcSet="/logo-fb-motors.webp" type="image/webp" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-fb-motors.png" alt="FB Motors" width={width} height={height} className="logo-img" />
    </picture>
  );
}
