import type { Metadata } from "next";
import NotFoundContent from "@/components/NotFoundContent";
import { Footer, Header, WhatsFloat } from "@/components/SiteChrome";

export const metadata: Metadata = { title: "Página não encontrada", robots: { index: false } };

/** 404 para endereços que não existem (fora do layout do site): inclui cabeçalho e rodapé. */
export default function NotFound() {
  return (
    <>
      <Header />
      <main id="conteudo">
        <NotFoundContent />
      </main>
      <Footer />
      <WhatsFloat />
    </>
  );
}
