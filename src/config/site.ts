/**
 * Dados PÚBLICOS da empresa (podem ir para o navegador).
 * Nunca coloque senhas, tokens ou chaves aqui – use variáveis de ambiente (src/lib/env.ts).
 *
 * Fontes (consultadas em 02/12/2026): perfil @fbmotorssc no Instagram e o site atual
 * www.fbmotorssc.com.br (plataforma SIG Veículos). Itens com TODO precisam de confirmação.
 */
export const site = {
  name: "FB Motors",
  slogan: "A chave da sua conquista começa aqui",
  description:
    "Carros e motos seminovos e 0 km, nacionais e importados, em Ingleses – Florianópolis/SC. Compra, venda, troca e financiamento.",
  whatsapp: {
    number: "5548996725011", // somente dígitos, com DDI 55 + DDD 48
    display: "(48) 99672-5011",
  },
  // Outros números divulgados no site atual. TODO: confirmar se também são WhatsApp e de quem são.
  phones: ["(48) 99672-5011", "(48) 98419-5733", "(48) 98867-4090"],
  email: "fbmotorssc@gmail.com",
  instagram: {
    handle: "@fbmotorssc",
    url: "https://www.instagram.com/fbmotorssc/",
  },
  address: {
    street: "Rod. João Gualberto Soares, 425",
    district: "Ingleses",
    city: "Florianópolis",
    state: "SC",
    country: "BR",
    mapsUrl:
      "https://www.google.com/maps/search/?api=1&query=" +
      encodeURIComponent("Rod. João Gualberto Soares, 425, Ingleses, Florianópolis - SC"),
  },
  hours: [
    { days: "Segunda a sexta", time: "09h às 19h" },
    { days: "Sábado", time: "09h às 16h" },
    { days: "Domingo", time: "Fechado" },
  ],
  // TODO: confirmar razão social e CNPJ para a Política de Privacidade e o rodapé.
  legal: {
    companyName: "FB Motors",
    cnpj: "",
    privacyContact: "e-mail fbmotorssc@gmail.com ou WhatsApp (48) 99672-5011",
    policyUpdatedAt: "02/12/2026",
  },
} as const;

export function whatsappLink(message?: string): string {
  const base = `https://wa.me/${site.whatsapp.number}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
