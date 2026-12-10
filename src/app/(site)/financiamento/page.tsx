import type { Metadata } from "next";
import Link from "next/link";
import FinancingForm from "@/components/FinancingForm";
import PageHero from "@/components/PageHero";
import { ShieldIcon, WhatsIcon } from "@/components/icons";
import { whatsappLink } from "@/config/site";
import { getPublicVehicle, vehicleTitle } from "@/lib/vehicles";

export const metadata: Metadata = {
  title: "Financiamento de veículos",
  description: "Simule o financiamento do seu carro ou moto na FB Motors. Trabalhamos com as principais financeiras do país.",
};

type SP = Promise<Record<string, string | string[] | undefined>>;

export default async function FinanciamentoPage({ searchParams }: { searchParams: SP }) {
  const sp = await searchParams;
  const slug = typeof sp.veiculo === "string" ? sp.veiculo : undefined;
  const v = slug ? await getPublicVehicle(slug) : null; // valida o slug no banco
  const label = v ? `${vehicleTitle(v)} ${v.yearModel}` : undefined;

  return (
    <>
      <PageHero eyebrow="Financiamento" title="Pensando em" outline="financiar?">
        <p>
          Trabalhamos com as principais financeiras do país para encontrar a melhor condição para o seu perfil. Você
          também pode usar o seu veículo atual como entrada.
        </p>
      </PageHero>
      <section className="section after-hero">
        <div className="container fin-layout">
          <div className="fin-side">
            <ol className="fin-steps">
              <li>
                <strong>Preencha a simulação</strong>
                <span>Informe entrada e número de parcelas (12 a 60 meses).</span>
              </li>
              <li>
                <strong>Análise de crédito</strong>
                <span>Nossa equipe consulta as financeiras parceiras.</span>
              </li>
              <li>
                <strong>Retorno rápido</strong>
                <span>Entramos em contato pelo celular com as opções aprovadas.</span>
              </li>
            </ol>
            <div className="fin-secure">
              <ShieldIcon />
              <p>
                Conexão criptografada. Seus dados vão direto para a equipe da FB Motors, são usados só para esta
                simulação e não ficam gravados no site.{" "}
                <Link href="/politica-de-privacidade">Saiba mais</Link>.
              </p>
            </div>
            <p className="muted small">
              Prefere conversar?{" "}
              <a href={whatsappLink("Olá, FB Motors! Gostaria de simular um financiamento.")} target="_blank" rel="noopener noreferrer">
                <WhatsIcon className="fi" /> Simule pelo WhatsApp
              </a>
            </p>
          </div>
          <FinancingForm veiculo={v?.slug} veiculoLabel={label} />
        </div>
      </section>
    </>
  );
}
