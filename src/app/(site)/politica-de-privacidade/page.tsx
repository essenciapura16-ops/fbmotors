import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/config/site";

export const metadata: Metadata = {
  title: "Política de Privacidade",
  description: "Como a FB Motors trata dados pessoais, em conformidade com a LGPD (Lei nº 13.709/2018).",
};

/*
 * MODELO – revise com a FB Motors (e, se possível, com um advogado) antes de publicar:
 * razão social, CNPJ, e-mail de contato do encarregado e ferramentas efetivamente usadas.
 */
export default function PrivacidadePage() {
  const company = site.legal.companyName + (site.legal.cnpj ? `, inscrita no CNPJ ${site.legal.cnpj}` : "");
  return (
    <div className="container legal">
      <span className="eyebrow">LGPD</span>
      <h1 style={{ fontSize: "clamp(2rem,4vw,2.8rem)" }}>Política de Privacidade</h1>
      <p className="muted">Última atualização: {site.legal.policyUpdatedAt}</p>

      <p>
        Esta política explica como a {company}, com sede em {site.address.street}, {site.address.district},{" "}
        {site.address.city}/{site.address.state} (“FB Motors”, “nós”), trata dados pessoais de quem visita este site,
        em conformidade com a Lei Geral de Proteção de Dados Pessoais (Lei nº 13.709/2018 – LGPD).
      </p>

      <h2>1. Quais dados coletamos</h2>
      <p>
        <strong>Navegação no site:</strong> não há cadastro de visitantes nem área de cliente. Para navegar, você não
        precisa informar nenhum dado pessoal.
      </p>
      <p>
        <strong>Simulação de financiamento:</strong> se você optar por preencher o formulário de simulação, coletamos
        nome completo, celular, CPF, e-mail, data de nascimento, valor de entrada, número de parcelas e, se for o
        caso, o veículo de interesse. Esses dados são necessários para a análise de crédito junto às instituições
        financeiras. Eles são enviados por e-mail diretamente à equipe da FB Motors e <strong>não ficam gravados no
        site</strong>.
      </p>
      <p>
        <strong>Atendimento e venda na loja:</strong> quando você é atendido, negocia ou compra um veículo conosco, a
        equipe pode registrar em nosso sistema interno, de acesso restrito, nome, telefone, e-mail, CPF/CNPJ, RG, data
        de nascimento, endereço, veículo de interesse e histórico da negociação, para conduzir o atendimento, elaborar
        contratos e cumprir obrigações legais.
      </p>
      <p>
        <strong>Formulário de contato do rodapé:</strong> apenas monta uma mensagem e a abre no seu WhatsApp; nada é
        enviado ao nosso servidor.
      </p>
      <p>
        <strong>Registros técnicos de acesso:</strong> como qualquer site, nossa hospedagem (Vercel Inc.) registra
        automaticamente dados técnicos das requisições – endereço IP, data e hora, página acessada e tipo de
        navegador – para segurança, prevenção de abuso e funcionamento do serviço. Esses registros são mantidos pelo
        prazo mínimo exigido pelo Marco Civil da Internet (art. 15 da Lei nº 12.965/2014 – 6 meses). Para limitar
        tentativas de abuso, o site guarda temporariamente uma versão cifrada (hash) do IP, que não permite
        identificá-lo e é descartada em minutos.
      </p>
      <p>
        <strong>Conversas no WhatsApp:</strong> ao clicar em um botão de WhatsApp, você é direcionado ao aplicativo
        WhatsApp e decide o que enviar. Os dados que você informar na conversa (nome, telefone, veículo de interesse,
        fotos do seu veículo para avaliação etc.) são usados apenas para responder ao seu contato e conduzir a
        negociação.
      </p>
      <p>
        <strong>Cookies e ferramentas de medição:</strong> só são usados se você autorizar. Veja a{" "}
        <Link href="/politica-de-cookies">Política de Cookies</Link>.
      </p>

      <h2>2. Para que usamos e com qual base legal</h2>
      <table>
        <thead>
          <tr>
            <th>Finalidade</th>
            <th>Dados</th>
            <th>Base legal (LGPD, art. 7º)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Segurança do site e prevenção de fraudes/abusos</td>
            <td>Registros técnicos de acesso</td>
            <td>Legítimo interesse (IX) e cumprimento de obrigação legal (II)</td>
          </tr>
          <tr>
            <td>Responder contatos e negociar veículos</td>
            <td>Dados enviados por você no WhatsApp</td>
            <td>Procedimentos preliminares a contrato, a seu pedido (V)</td>
          </tr>
          <tr>
            <td>Simulação e análise de crédito para financiamento</td>
            <td>Dados do formulário de simulação</td>
            <td>Procedimentos preliminares a contrato, a seu pedido (V), e proteção do crédito (X)</td>
          </tr>
          <tr>
            <td>Estatísticas de visita e medição de anúncios</td>
            <td>Cookies opcionais</td>
            <td>Consentimento (I) – pode ser retirado a qualquer momento</td>
          </tr>
        </tbody>
      </table>
      <p>Não vendemos dados pessoais e não os usamos para finalidades diferentes das informadas aqui.</p>

      <h2>3. Compartilhamento</h2>
      <ul>
        <li>
          <strong>Vercel Inc.</strong> – hospedagem do site (pode envolver transferência internacional, com
          garantias contratuais).
        </li>
        <li>
          <strong>WhatsApp/Meta</strong> – quando você opta por conversar conosco pelo aplicativo.
        </li>
        <li>
          <strong>Resend Inc.</strong> – serviço que entrega à nossa equipe o e-mail com a sua simulação de
          financiamento (transferência internacional, com garantias contratuais).
        </li>
        <li>
          <strong>Instituições financeiras parceiras</strong> – somente os dados necessários para a análise de
          crédito que você solicitou.
        </li>
        <li>
          <strong>Google e Meta</strong> – somente se você aceitar cookies de estatística ou marketing.
        </li>
        <li>Autoridades públicas, quando exigido por lei ou ordem judicial.</li>
      </ul>

      <h2>4. Por quanto tempo guardamos</h2>
      <p>
        Registros de acesso: 6 meses. Dados de simulação de financiamento: até 6 meses após o último contato, se
        não houver negócio; havendo contratação, pelos prazos legais. Conversas de atendimento: pelo tempo necessário ao atendimento e à
        negociação e, havendo venda, pelos prazos legais (fiscais e de defesa do consumidor). Preferências de
        cookies: até você alterá-las ou limpar os dados do navegador.
      </p>

      <h2>5. Segurança</h2>
      <p>
        Adotamos medidas técnicas como conexão criptografada (HTTPS), cabeçalhos de segurança, controle de acesso
        à área administrativa com senha protegida por hash e limite de tentativas. Nenhum sistema é 100% imune a
        incidentes; se ocorrer algum que possa causar risco relevante, comunicaremos os titulares e a ANPD
        conforme a lei.
      </p>

      <h2>6. Seus direitos</h2>
      <p>
        Você pode pedir, a qualquer momento: confirmação de que tratamos seus dados; acesso; correção;
        anonimização, bloqueio ou eliminação de dados desnecessários; portabilidade; informação sobre
        compartilhamentos; e revogação do consentimento (art. 18 da LGPD). Também pode reclamar à Autoridade
        Nacional de Proteção de Dados (ANPD).
      </p>

      <h2>7. Contato para assuntos de privacidade</h2>
      <p>
        Pedidos sobre dados pessoais: {site.legal.privacyContact}, ou presencialmente em {site.address.street},{" "}
        {site.address.district} – {site.address.city}/{site.address.state}. Responderemos em até 15 dias.
      </p>

      <h2>8. Alterações</h2>
      <p>Esta política pode ser atualizada. A data no topo indica a versão vigente.</p>
    </div>
  );
}
