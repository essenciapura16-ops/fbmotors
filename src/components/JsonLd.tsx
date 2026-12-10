/** Dados estruturados (SEO). Escapa "<" e separadores de linha Unicode para impedir XSS. */
const LINE_SEPARATORS = new RegExp("[" + String.fromCharCode(0x2028) + String.fromCharCode(0x2029) + "]", "g");

export default function JsonLd({ data }: { data: Record<string, unknown> }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c").replace(LINE_SEPARATORS, "");
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />;
}
