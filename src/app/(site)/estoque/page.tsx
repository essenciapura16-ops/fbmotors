import type { Metadata } from "next";
import Link from "next/link";
import PageHero from "@/components/PageHero";
import VehicleCard from "@/components/VehicleCard";
import { WhatsIcon } from "@/components/icons";
import { whatsappLink } from "@/config/site";
import { catalogQuerySchema } from "@/lib/validation";
import { listPublicVehicles } from "@/lib/vehicles";

export const metadata: Metadata = {
  title: "Estoque de carros e motos seminovos",
  description: "Veja carros e motos seminovos disponíveis na FB Motors, em Ingleses – Florianópolis/SC.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function EstoquePage({ searchParams }: { searchParams: SP }) {
  const raw = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const query = catalogQuerySchema.parse({
    tipo: first(raw.tipo),
    q: first(raw.q),
    ordem: first(raw.ordem),
    pagina: first(raw.pagina),
  });

  const { items, total, pages } = await listPublicVehicles({
    type: query.tipo,
    q: query.q,
    order: query.ordem,
    page: query.pagina,
  });
  const page = Math.min(query.pagina ?? 1, pages);

  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { tipo: query.tipo, q: query.q, ordem: query.ordem, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/estoque?${s}` : "/estoque";
  };

  const heading = query.tipo === "carro" ? "Carros seminovos" : query.tipo === "moto" ? "Motos seminovas" : "Estoque completo";

  return (
    <>
    <PageHero eyebrow="Estoque" title={heading} carType={query.tipo}>
      <p>
        {total} {total === 1 ? "veículo disponível" : "veículos disponíveis"} com fotos reais. Achou o seu? Chama no
        WhatsApp.
      </p>
      <nav className="tabs" aria-label="Tipo de veículo">
            <Link href={href({ tipo: undefined, pagina: undefined })} aria-current={!query.tipo}>
              Todos
            </Link>
            <Link href={href({ tipo: "carro", pagina: undefined })} aria-current={query.tipo === "carro"}>
              Carros
            </Link>
            <Link href={href({ tipo: "moto", pagina: undefined })} aria-current={query.tipo === "moto"}>
              Motos
            </Link>
          </nav>
    </PageHero>
    <section className="section after-hero">
      <div className="container">
        <form className="filters" method="get" action="/estoque" role="search">
          {query.tipo && <input type="hidden" name="tipo" value={query.tipo} />}
          <div className="field grow">
            <label htmlFor="q">Buscar marca ou modelo</label>
            <input
              id="q"
              name="q"
              className="input"
              type="search"
              maxLength={60}
              defaultValue={query.q ?? ""}
              placeholder="Ex.: Onix, Hilux, CG 160…"
              autoComplete="off"
            />
          </div>
          <div className="field">
            <label htmlFor="ordem">Ordenar por</label>
            <select id="ordem" name="ordem" className="input" defaultValue={query.ordem ?? "recentes"}>
              <option value="recentes">Mais recentes</option>
              <option value="menor-preco">Menor preço</option>
              <option value="maior-preco">Maior preço</option>
              <option value="menor-km">Menor km</option>
            </select>
          </div>
          <button className="btn btn-primary" type="submit">
            Filtrar
          </button>
        </form>

        {items.length > 0 ? (
          <div className="grid">
            {items.map((v) => (
              <VehicleCard key={v.id} v={v} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <p>Nenhum veículo encontrado com esses filtros.</p>
            <p>Não achou o que procura? A gente pode encontrar para você.</p>
            <a href={whatsappLink(`Olá! Estou procurando ${query.q ? `um ${query.q}` : "um veículo"}. Vocês têm?`)} className="btn btn-whats btn-sm" target="_blank" rel="noopener noreferrer">
              <WhatsIcon /> Fale com a gente
            </a>
          </div>
        )}

        {pages > 1 && (
          <nav className="pagination" aria-label="Páginas">
            {page > 1 && (
              <Link className="btn btn-ghost btn-sm" href={href({ pagina: String(page - 1) })}>
                Anterior
              </Link>
            )}
            <span className="btn btn-sm" aria-current="page">
              {page} de {pages}
            </span>
            {page < pages && (
              <Link className="btn btn-ghost btn-sm" href={href({ pagina: String(page + 1) })}>
                Próxima
              </Link>
            )}
          </nav>
        )}
      </div>
    </section>
    </>
  );
}
