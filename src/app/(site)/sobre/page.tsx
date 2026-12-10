import type { Metadata } from "next";
import Link from "next/link";
import { ArrowIcon } from "@/components/icons";
import PageHero from "@/components/PageHero";

export const metadata: Metadata = {
  title: "Sobre nós",
  description: "Conheça a FB Motors: veículos seminovos e 0 km, nacionais e importados, em Ingleses – Florianópolis/SC.",
};

// Texto institucional adaptado do site atual da FB Motors (www.fbmotorssc.com.br/sobre-nos).
export default function SobrePage() {
  return (
    <>
    <PageHero eyebrow="Sobre nós" title="A chave da sua conquista" outline="começa aqui." />
    <section className="section after-hero">
      <div className="container legal" style={{ paddingTop: 0 }}>
        <p>
          A FB Motors atua no mercado automotivo unindo excelência no atendimento e veículos de qualidade, com um
          objetivo: tornar real a conquista de cada cliente.
        </p>
        <p>
          Confiança e credibilidade são a base do nosso trabalho. Selecionamos veículos diferenciados, com um
          criterioso processo técnico de avaliação que garante qualidade e procedência. Trabalhamos com automóveis e
          motos de diversas marcas – seminovos e 0 km, nacionais e importados.
        </p>
        <p>É assim que construímos a nossa marca: com conduta ética e respeito a clientes, parceiros e fornecedores.</p>

        <div className="features" style={{ margin: "2.5rem 0" }}>
          <div className="feature">
            <h3>Missão</h3>
            <p>Ser uma empresa de credibilidade no mercado automotivo, oferecendo as melhores soluções aos nossos clientes.</p>
          </div>
          <div className="feature">
            <h3>Visão</h3>
            <p>Consolidar a qualidade dos nossos produtos e serviços como referência de mercado.</p>
          </div>
          <div className="feature">
            <h3>Valores</h3>
            <p>Resultados; superação e confiança; respeito à vida e às pessoas; ética e transparência; orientação ao mercado.</p>
          </div>
        </div>

        <Link href="/estoque" className="btn btn-primary">
          Conheça nosso estoque <ArrowIcon />
        </Link>
      </div>
    </section>
    </>
  );
}
