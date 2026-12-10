import Link from "next/link";

export default function NotFoundContent() {
  return (
    <div className="section">
      <div className="container center" style={{ padding: "4rem 0" }}>
        <span className="eyebrow">Erro 404</span>
        <h1 className="title-v3">Página não encontrada</h1>
        <p className="muted">O endereço pode ter mudado ou o veículo já foi vendido.</p>
        <div className="hero-v3-actions" style={{ justifyContent: "center", marginTop: "1.5rem" }}>
          <Link href="/estoque" className="btn btn-outline-strong">
            Ver estoque
          </Link>
          <Link href="/" className="link-arrow">
            Voltar ao início
          </Link>
        </div>
      </div>
    </div>
  );
}
