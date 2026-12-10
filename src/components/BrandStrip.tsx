import { existsSync } from "node:fs";
import path from "node:path";
import Link from "next/link";

const slug = (b: string) =>
  b.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * Esteira de marcas do estoque (animação só em CSS; pausa ao passar o mouse).
 * Cada marca leva ao estoque filtrado. Logos servidos pelo próprio site (public/marcas);
 * se não houver logo, mostra o nome estilizado.
 */
export default function BrandStrip({ brands }: { brands: string[] }) {
  if (brands.length === 0) return null;
  const items = brands.map((name) => {
    const s = slug(name);
    const hasLogo = existsSync(path.join(process.cwd(), "public", "marcas", `${s}.webp`));
    return { name, logo: hasLogo ? `/marcas/${s}.webp` : null };
  });

  return (
    <section className="brand-strip" aria-label="Marcas no estoque">
      <div className="brand-track">
        {[0, 1].map((copy) => (
          <div className="brand-group" key={copy} aria-hidden={copy === 1 || undefined}>
            {items.map((b) => (
              <Link
                key={b.name}
                href={`/estoque?q=${encodeURIComponent(b.name)}`}
                className="brand-card"
                tabIndex={copy === 1 ? -1 : undefined}
              >
                {b.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={b.logo} alt="" decoding="async" />
                ) : (
                  <span className="brand-fallback" aria-hidden>
                    {b.name}
                  </span>
                )}
                <span className="brand-name">{b.name}</span>
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
