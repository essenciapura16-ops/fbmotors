import Link from "next/link";
import { site, whatsappLink } from "@/config/site";
import { OpenConsentButton } from "./ConsentManager";
import { InstagramIcon, PinIcon, WhatsIcon } from "./icons";
import Logo from "./Logo";
import WhatsForm from "./WhatsForm";

const NAV = [
  { href: "/", label: "Início" },
  { href: "/estoque", label: "Estoque" },
  { href: "/financiamento", label: "Financiamento" },
  { href: "/sobre", label: "Sobre nós" },
  { href: "/contato", label: "Contato" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="container">
        <Link href="/" className="logo-link" aria-label={`${site.name} – página inicial`}>
          <Logo height={42} />
        </Link>
        <nav className="nav-plain" aria-label="Principal">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href}>
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="header-actions">
          <a
            className="btn btn-outline btn-sm"
            href={whatsappLink("Olá, FB Motors! Vim pelo site e gostaria de atendimento.")}
            target="_blank"
            rel="noopener noreferrer"
          >
            <WhatsIcon /> {site.whatsapp.display}
          </a>
          <details className="mobile-menu">
            <summary aria-label="Abrir menu">
              <span />
              <span />
              <span />
            </summary>
            <nav aria-label="Menu">
              {NAV.map((n) => (
                <Link key={n.href} href={n.href}>
                  {n.label}
                </Link>
              ))}
            </nav>
          </details>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="site-footer v3">
      <div className="container footer-v3">
        <div className="footer-brand">
          <Logo height={56} />
          <p className="muted">{site.slogan}.</p>
        </div>
        <div className="footer-contact">
          <p>
            <PinIcon className="fi" /> {site.address.street}
            <br />
            {site.address.district} – {site.address.city}/{site.address.state}
          </p>
          <p>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">
              {site.whatsapp.display}
            </a>
          </p>
          <p>
            <a href={`mailto:${site.email}`}>{site.email}</a>
          </p>
          <p className="muted small">
            {site.hours.map((h) => (
              <span key={h.days} style={{ display: "block" }}>
                {h.days}: {h.time}
              </span>
            ))}
          </p>
          <div className="socials">
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp">
              <WhatsIcon />
            </a>
            <a href={site.instagram.url} target="_blank" rel="noopener noreferrer" aria-label="Instagram">
              <InstagramIcon />
            </a>
            <a href={site.address.mapsUrl} target="_blank" rel="noopener noreferrer" aria-label="Localização no mapa">
              <PinIcon />
            </a>
          </div>
        </div>
        <div className="footer-form">
          <h3>Fale com a gente</h3>
          <WhatsForm />
        </div>
      </div>
      <div className="container footer-bottom">
        <span>
          © {year} {site.legal.companyName}
          {site.legal.cnpj ? ` – CNPJ ${site.legal.cnpj}` : ""}. Todos os direitos reservados.
        </span>
        <span className="footer-legal">
          <Link href="/politica-de-privacidade">Privacidade</Link>
          <Link href="/politica-de-cookies">Cookies</Link>
          <OpenConsentButton />
        </span>
      </div>
    </footer>
  );
}

export function WhatsFloat() {
  return (
    <a
      className="whats-float"
      href={whatsappLink("Olá, FB Motors! Vim pelo site e gostaria de atendimento.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a FB Motors no WhatsApp"
    >
      <WhatsIcon />
    </a>
  );
}
