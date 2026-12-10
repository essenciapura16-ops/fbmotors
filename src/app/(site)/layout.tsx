import ConsentManager from "@/components/ConsentManager";
import Motion from "@/components/Motion";
import { Footer, Header, WhatsFloat } from "@/components/SiteChrome";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <Header />
      <main id="conteudo">{children}</main>
      <Footer />
      <WhatsFloat />
      <ConsentManager />
      <Motion />
    </>
  );
}
