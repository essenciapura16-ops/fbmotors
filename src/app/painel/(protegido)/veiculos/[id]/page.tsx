import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { adminGetVehicle } from "@/lib/vehicles";
import { coverPhotoAction, deletePhotoAction, deleteVehicleAction } from "../../../actions";
import PhotoUploader from "../PhotoUploader";
import VehicleForm from "../VehicleForm";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> };

export default async function EditVehiclePage({ params, searchParams }: Props) {
  const session = await requireAdmin();
  const { id } = await params;
  const sp = await searchParams;
  const v = await adminGetVehicle(Number(id));
  if (!v) notFound();
  const csrf = session.csrfToken;

  return (
    <>
      <div className="section-head">
        <div>
          <h1 style={{ fontSize: "1.8rem" }}>
            {v.brand} {v.model} {v.yearModel}
          </h1>
          {v.published && v.status !== "vendido" ? (
            <Link href={`/veiculo/${v.slug}`} target="_blank" className="muted">
              Ver no site ↗
            </Link>
          ) : (
            <span className="muted">Não visível no site</span>
          )}
        </div>
      </div>
      {sp.salvo && <div className="alert alert-ok">Dados salvos.</div>}

      <section style={{ marginBottom: "2rem" }}>
        <h2 style={{ fontSize: "1.2rem" }}>Fotos ({v.photos.length})</h2>
        <PhotoUploader vehicleId={v.id} csrf={csrf} />
        {v.photos.length > 0 && (
          <div className="photo-grid">
            {v.photos.map((p, i) => (
              <div key={p.id} className="photo-item">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.url} alt={`Foto ${i + 1}`} />
                <div className="row">
                  {i === 0 ? (
                    <span className="chip">Capa</span>
                  ) : (
                    <form action={coverPhotoAction}>
                      <input type="hidden" name="csrf" value={csrf} />
                      <input type="hidden" name="photoId" value={p.id} />
                      <button className="btn btn-ghost btn-sm" type="submit">
                        Tornar capa
                      </button>
                    </form>
                  )}
                  <form action={deletePhotoAction}>
                    <input type="hidden" name="csrf" value={csrf} />
                    <input type="hidden" name="photoId" value={p.id} />
                    <button className="btn btn-danger btn-sm" type="submit" aria-label={`Excluir foto ${i + 1}`}>
                      Excluir
                    </button>
                  </form>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <h2 style={{ fontSize: "1.2rem" }}>Dados do veículo</h2>
      <VehicleForm csrf={csrf} v={v} />

      <form action={deleteVehicleAction} style={{ marginTop: "2rem" }}>
        <input type="hidden" name="csrf" value={csrf} />
        <input type="hidden" name="id" value={v.id} />
        <p className="muted" style={{ fontSize: "0.85rem" }}>
          Para tirar do site sem apagar, marque a situação como “Vendido” ou desmarque “Publicar”. A exclusão é
          definitiva e apaga também as fotos.
        </p>
        <button className="btn btn-danger btn-sm" type="submit">
          Excluir veículo definitivamente
        </button>
      </form>
    </>
  );
}
