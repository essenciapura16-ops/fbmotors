"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

type Item = { href: string; label: string; admin?: boolean; also?: string };
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "", items: [{ href: "/painel", label: "Início" }] },
  {
    title: "Atendimento",
    items: [
      { href: "/painel/crm", label: "CRM", also: "/painel/ficha/lead" },
      { href: "/painel/agenda", label: "Agenda", also: "/painel/ficha/compromisso" },
      { href: "/painel/contatos", label: "Clientes e fornecedores", also: "/painel/ficha/contato" },
    ],
  },
  {
    title: "Veículos",
    items: [
      { href: "/painel/estoque", label: "Estoque", also: "/painel/veiculos" },
      { href: "/painel/pendencias", label: "Pendências" },
      { href: "/painel/precos", label: "Tabela de preços" },
      { href: "/painel/avaliacoes", label: "Avaliações", also: "/painel/ficha/avaliacao" },
      { href: "/painel/publicacoes", label: "Publicações" },
    ],
  },
  {
    title: "Negócio",
    items: [
      { href: "/painel/vendas", label: "Vendas" },
      { href: "/painel/financeiro", label: "Financeiro", admin: true, also: "/painel/ficha/lancamento" },
      { href: "/painel/notas", label: "Notas fiscais", admin: true, also: "/painel/ficha/nota" },
      { href: "/painel/documentos", label: "Documentos" },
      { href: "/painel/relatorios", label: "Relatórios", admin: true },
    ],
  },
  {
    title: "Sistema",
    items: [
      { href: "/painel/usuarios", label: "Usuários", admin: true },
      { href: "/painel/configuracoes", label: "Configurações", admin: true },
      { href: "/painel/senha", label: "Minha senha" },
    ],
  },
];

export default function AdminNav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const inside = (base: string) => path === base || path.startsWith(base + "/");
  const active = (i: Item) => (i.href === "/painel" ? path === "/painel" : inside(i.href) || (i.also ? inside(i.also) : false));
  const current = GROUPS.flatMap((g) => g.items).find(active);
  return (
    <>
      <button type="button" className="side-toggle" aria-expanded={open} aria-controls="menu-painel" onClick={() => setOpen(!open)}>
        <span aria-hidden>☰</span> {current?.label ?? "Menu"}
      </button>
      <nav id="menu-painel" aria-label="Painel" className={open ? "side-nav open" : "side-nav"}>
        {GROUPS.map((g) => (
          <div key={g.title}>
            {g.title && <p>{g.title}</p>}
            {g.items
              .filter((i) => admin || !i.admin)
              .map((i) => (
                <Link key={i.href} href={i.href} aria-current={active(i) ? "page" : undefined} onClick={() => setOpen(false)}>
                  {i.label}
                </Link>
              ))}
          </div>
        ))}
      </nav>
    </>
  );
}
