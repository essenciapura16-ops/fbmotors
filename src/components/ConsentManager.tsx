"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

/**
 * Gerenciamento de consentimento (LGPD).
 * - Cookies essenciais: sempre ativos (o site público não usa nenhum; o painel usa só o de sessão).
 * - Estatística (Google Analytics) e Marketing (Meta Pixel): só carregam após aceite expresso,
 *   e somente se os IDs estiverem configurados. Sem aceite = nenhum script de terceiros.
 * - O visitante pode mudar de ideia a qualquer momento ("Preferências de cookies" no rodapé).
 */
const KEY = "fbm_consent_v1";
const GA_ID = process.env.NEXT_PUBLIC_GA_ID ?? "";
const PIXEL_ID = process.env.NEXT_PUBLIC_META_PIXEL_ID ?? "";
const HAS_OPTIONAL = Boolean(GA_ID || PIXEL_ID);
const VALID_ID = /^[A-Z0-9-]{4,30}$/i;

type Consent = { analytics: boolean; marketing: boolean; at: string };

function read(): Consent | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const c = JSON.parse(raw);
    if (typeof c?.analytics !== "boolean" || typeof c?.marketing !== "boolean") return null;
    return c;
  } catch {
    return null;
  }
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    fbq?: ((...args: unknown[]) => void) & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: (...a: unknown[]) => void; push?: unknown };
    _fbq?: unknown;
  }
}

function addScript(src: string) {
  if (document.querySelector(`script[src="${src}"]`)) return;
  const s = document.createElement("script");
  s.src = src;
  s.async = true;
  document.head.appendChild(s);
}

function loadAnalytics() {
  if (!GA_ID || !VALID_ID.test(GA_ID) || window.gtag) return;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("consent", "default", {
    analytics_storage: "granted",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { anonymize_ip: true });
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`);
}

function loadPixel() {
  if (!PIXEL_ID || !/^\d{6,20}$/.test(PIXEL_ID) || window.fbq) return;
  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue!.push(args);
  } as NonNullable<Window["fbq"]>;
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = "2.0";
  fbq.queue = [];
  window.fbq = fbq;
  window._fbq = fbq;
  addScript("https://connect.facebook.net/en_US/fbevents.js");
  fbq("init", PIXEL_ID);
  fbq("track", "PageView");
}

function clearTrackingCookies() {
  for (const c of document.cookie.split(";")) {
    const name = c.split("=")[0]?.trim();
    if (name && /^(_ga|_gid|_gat|_fbp|_fbc)/.test(name)) {
      const host = location.hostname;
      document.cookie = `${name}=; Max-Age=0; path=/`;
      document.cookie = `${name}=; Max-Age=0; path=/; domain=.${host.replace(/^www\./, "")}`;
    }
  }
}

export default function ConsentManager() {
  const [open, setOpen] = useState(false);
  const [details, setDetails] = useState(false);
  const [analytics, setAnalytics] = useState(false);
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    const c = read();
    if (c) {
      setAnalytics(c.analytics);
      setMarketing(c.marketing);
      if (c.analytics) loadAnalytics();
      if (c.marketing) loadPixel();
    } else if (HAS_OPTIONAL) {
      setOpen(true);
    }
    const onOpen = () => {
      setDetails(true);
      setOpen(true);
    };
    window.addEventListener("fbm:open-consent", onOpen);
    return () => window.removeEventListener("fbm:open-consent", onOpen);
  }, []);

  const save = useCallback((a: boolean, m: boolean) => {
    const prev = read();
    const consent: Consent = { analytics: a, marketing: m, at: new Date().toISOString() };
    localStorage.setItem(KEY, JSON.stringify(consent));
    setAnalytics(a);
    setMarketing(m);
    setOpen(false);
    if (a) loadAnalytics();
    if (m) loadPixel();
    // Revogação: scripts já carregados não podem ser descarregados – limpa cookies e recarrega.
    if ((prev?.analytics && !a) || (prev?.marketing && !m)) {
      clearTrackingCookies();
      location.reload();
    }
  }, []);

  if (!open) return null;

  return (
    <section className="consent" role="dialog" aria-modal="false" aria-labelledby="consent-title">
      <h2 id="consent-title">Sua privacidade</h2>
      {HAS_OPTIONAL ? (
        <p>
          Usamos cookies essenciais para o site funcionar. Com a sua permissão, também usamos cookies de
          estatística e marketing para entender as visitas e melhorar nossos anúncios. Veja a{" "}
          <Link href="/politica-de-cookies">Política de Cookies</Link>.
        </p>
      ) : (
        <p>
          No momento este site não utiliza cookies opcionais nem ferramentas de rastreamento. Saiba mais na{" "}
          <Link href="/politica-de-cookies">Política de Cookies</Link>.
        </p>
      )}

      {details && HAS_OPTIONAL && (
        <div>
          <label className="consent-option">
            <input type="checkbox" checked disabled />
            <span>
              <strong>Essenciais</strong> – necessários para o funcionamento e a segurança. Sempre ativos.
            </span>
          </label>
          {GA_ID && (
            <label className="consent-option">
              <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
              <span>
                <strong>Estatística</strong> – Google Analytics, para contar visitas de forma agregada.
              </span>
            </label>
          )}
          {PIXEL_ID && (
            <label className="consent-option">
              <input type="checkbox" checked={marketing} onChange={(e) => setMarketing(e.target.checked)} />
              <span>
                <strong>Marketing</strong> – Meta Pixel (Facebook/Instagram), para medir anúncios.
              </span>
            </label>
          )}
        </div>
      )}

      <div className="consent-actions">
        {HAS_OPTIONAL ? (
          <>
            <button className="btn btn-primary btn-sm" onClick={() => save(true, true)}>
              Aceitar todos
            </button>
            <button className="btn btn-ghost btn-sm" onClick={() => save(false, false)}>
              Recusar opcionais
            </button>
            {details ? (
              <button className="btn btn-ghost btn-sm" onClick={() => save(analytics, marketing)}>
                Salvar escolhas
              </button>
            ) : (
              <button className="btn btn-ghost btn-sm" onClick={() => setDetails(true)}>
                Personalizar
              </button>
            )}
          </>
        ) : (
          <button className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
            Fechar
          </button>
        )}
      </div>
    </section>
  );
}

export function OpenConsentButton() {
  return (
    <button type="button" className="linklike" onClick={() => window.dispatchEvent(new Event("fbm:open-consent"))}>
      Preferências de cookies
    </button>
  );
}
