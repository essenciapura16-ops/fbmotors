/** Faixa de texto em movimento contínuo (animação só em CSS). */
export default function Marquee({ items, variant = "blue" }: { items: string[]; variant?: "blue" | "light" }) {
  const list = items.length ? items : ["FB Motors"];
  // duplicado para o loop ficar contínuo; a cópia é escondida de leitores de tela
  return (
    <div className={`marquee marquee-${variant}`}>
      <div className="marquee-track">
        {[0, 1].map((copy) => (
          <div className="marquee-group" key={copy} aria-hidden={copy === 1 || undefined}>
            {list.map((t, i) => (
              <span className="marquee-item" key={i}>
                {t}
                <span className="marquee-dot" aria-hidden>
                  ✦
                </span>
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
