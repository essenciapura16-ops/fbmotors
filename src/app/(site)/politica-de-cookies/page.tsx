import type { Metadata } from "next";
import { OpenConsentButton } from "@/components/ConsentManager";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Política de Cookies",
  description: "Quais cookies e tecnologias semelhantes o site da FB Motors utiliza e como gerenciar suas preferências.",
};

const GA = Boolean(process.env.NEXT_PUBLIC_GA_ID);
const PIXEL = Boolean(process.env.NEXT_PUBLIC_META_PIXEL_ID);

export default function CookiesPage() {
  return (
    <div className="container legal">
      <span className="eyebrow">LGPD</span>
      <h1 style={{ fontSize: "clamp(2rem,4vw,2.8rem)" }}>Política de Cookies</h1>
      <p className="muted">Última atualização: {site.legal.policyUpdatedAt}</p>

      <p>
        Cookies são pequenos arquivos que o site salva no seu navegador. Também usamos o “armazenamento local” do
        navegador para lembrar a sua escolha sobre cookies. Abaixo listamos tudo o que este site pode usar.
      </p>

      <h2>Essenciais (sempre ativos)</h2>
      <table>
        <thead>
          <tr>
            <th>Nome</th>
            <th>Finalidade</th>
            <th>Duração</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>fbm_consent_v1 (armazenamento local)</td>
            <td>Guarda a sua escolha sobre cookies opcionais.</td>
            <td>Até você alterar ou limpar o navegador</td>
          </tr>
          <tr>
            <td>__Host-fbm_session</td>
            <td>Sessão da área administrativa (usado somente pela equipe da FB Motors, não por visitantes).</td>
            <td>Até 8 horas</td>
          </tr>
        </tbody>
      </table>

      <h2>Opcionais (somente com o seu consentimento)</h2>
      {GA || PIXEL ? (
        <table>
          <thead>
            <tr>
              <th>Ferramenta</th>
              <th>Cookies</th>
              <th>Finalidade</th>
              <th>Duração</th>
            </tr>
          </thead>
          <tbody>
            {GA && (
              <tr>
                <td>Google Analytics (estatística)</td>
                <td>_ga, _ga_*</td>
                <td>Contar visitas e entender quais páginas são mais vistas, de forma agregada.</td>
                <td>Até 2 anos</td>
              </tr>
            )}
            {PIXEL && (
              <tr>
                <td>Meta Pixel (marketing)</td>
                <td>_fbp, _fbc</td>
                <td>Medir resultados de anúncios no Facebook e Instagram.</td>
                <td>Até 3 meses</td>
              </tr>
            )}
          </tbody>
        </table>
      ) : (
        <p>No momento, este site não utiliza cookies opcionais, de estatística ou de marketing.</p>
      )}

      <h2>Como gerenciar</h2>
      <p>
        Você pode aceitar, recusar ou mudar suas escolhas a qualquer momento: <OpenConsentButton />. Também é
        possível apagar cookies nas configurações do seu navegador. Recusar cookies opcionais não impede o uso do
        site.
      </p>

      <h2>Links externos</h2>
      <p>
        Os botões de WhatsApp, Instagram e Google Maps levam para serviços de terceiros, que têm suas próprias
        políticas de privacidade e cookies.
      </p>
    </div>
  );
}
