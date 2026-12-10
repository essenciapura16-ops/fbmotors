"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * Menu dos "3 tracinhos" no celular.
 * Fecha ao escolher uma opção, ao trocar de página, ao tocar fora dele e com a tecla Esc.
 */
export default function MobileMenu({ items }: { items: { href: string; label: string }[] }) {
  const ref = useRef<HTMLDetailsElement>(null);
  const pathname = usePathname();
  const close = () => ref.current?.removeAttribute("open");

  useEffect(close, [pathname]);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && ref.current?.open) {
        close();
        ref.current.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details className="mobile-menu" ref={ref}>
      <summary aria-label="Abrir menu">
        <span />
        <span />
        <span />
      </summary>
      <nav aria-label="Menu">
        {items.map((n) => (
          <Link key={n.href} href={n.href} onClick={close} aria-current={pathname === n.href ? "page" : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
    </details>
  );
}
