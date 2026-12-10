import type { Metadata } from "next";
import PageHero from "@/components/PageHero";
import { ClockIcon, InstagramIcon, PinIcon, ShieldIcon, WhatsIcon } from "@/components/icons";
import { site, whatsappLink } from "@/config/site";

export const metadata: Metadata = {
  title: "Contato e localização",
  description: `Fale com a FB Motors pelo WhatsApp ${site.whatsapp.display}. Loja em ${site.address.street}, Ingleses – Florianópolis/SC.`,
};

export default function ContatoPage() {
  return (
    <>
    <PageHero eyebrow="Contato" title="Fale com a" outline="FB Motors">
      <p>
        Atendimento direto pelo WhatsApp: tire dúvidas sobre o estoque, consulte condições, agende uma visita ou envie
        fotos do seu veículo para avaliação.
      </p>
    </PageHero>
    <section className="section after-hero">
      <div className="container">
        <div className="contact-grid">
          <div className="panel">
            <div className="info-row">
              <WhatsIcon />
              <div>
                <strong>WhatsApp</strong>
                <div className="muted">{site.whatsapp.display}</div>
                <a
                  href={whatsappLink("Olá, FB Motors! Vim pelo site.")}
                  className="btn btn-whats btn-sm"
                  style={{ marginTop: "0.6rem" }}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Iniciar conversa
                </a>
              </div>
            </div>
            <div className="info-row">
              <ClockIcon />
              <div>
                <strong>Telefones e e-mail</strong>
                {site.phones.map((p) => (
                  <div key={p} className="muted">
                    {p}
                  </div>
                ))}
                <a href={`mailto:${site.email}`} className="muted">
                  {site.email}
                </a>
              </div>
            </div>
            <div className="info-row">
              <InstagramIcon />
              <div>
                <strong>Instagram</strong>
                <div>
                  <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" className="muted">
                    {site.instagram.handle}
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="info-row">
              <PinIcon />
              <div>
                <strong>Endereço</strong>
                <div className="muted">
                  {site.address.street}
                  <br />
                  {site.address.district} – {site.address.city}/{site.address.state}
                </div>
                <a
                  href={site.address.mapsUrl}
                  className="btn btn-ghost btn-sm"
                  style={{ marginTop: "0.6rem" }}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Abrir no Google Maps
                </a>
              </div>
            </div>
            <div className="info-row">
              <ClockIcon />
              <div>
                <strong>Horário de atendimento</strong>
                {site.hours.map((h) => (
                  <div key={h.days} className="muted">
                    {h.days}: {h.time}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="panel">
            <div className="info-row">
              <ShieldIcon />
              <div>
                <strong>Seus dados</strong>
                <p className="muted" style={{ margin: "0.3rem 0 0" }}>
                  Ao clicar em um botão de WhatsApp, a conversa acontece no próprio WhatsApp. Os dados da simulação
                  de financiamento vão direto para a nossa equipe e não ficam gravados no site. Saiba mais na{" "}
                  <a href="/politica-de-privacidade">Política de Privacidade</a>.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
    </>
  );
}
