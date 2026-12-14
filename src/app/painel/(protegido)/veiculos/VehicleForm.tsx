"use client";

import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import type { Vehicle } from "@/db/schema";
import { saveVehicleAction } from "../../actions";
import NewVehicleExtras, { useNewVehicle, type Networks } from "./NewVehicleExtras";

const year = new Date().getFullYear();

export default function VehicleForm({ csrf, v, networks }: { csrf: string; v?: Vehicle; networks?: Networks }) {
  const [state, action, saving] = useActionState(saveVehicleAction, undefined);
  const [photos, setPhotos] = useState<File[]>([]);
  const created = useNewVehicle(csrf);
  const pending = saving || created.busy !== "";
  const error = state?.error ?? created.error;
  const price = v?.priceCents != null ? String(Math.round(v.priceCents / 100)) : "";

  const siteBox = (
    <label className="check">
      <input type="checkbox" name="published" defaultChecked={v?.published ?? false} /> Publicar no site
    </label>
  );

  // já cadastrou, mas alguma foto ou rede falhou: mostra o que faltou em vez do formulário (evita cadastrar duas vezes)
  if (created.done) {
    return (
      <div className="panel stack">
        <div className="alert alert-ok" role="status">Veículo cadastrado.</div>
        <div className="alert alert-error" role="alert">{created.done.problems.map((p) => <div key={p}>{p}</div>)}</div>
        <div className="page-actions">
          <Link className="btn btn-primary" href={`/painel/veiculos/${created.done.id}`}>Ver veículo e fotos</Link>
          <Link className="btn btn-ghost" href={`/painel/veiculos/${created.done.id}?aba=publicar`}>Publicar nas redes</Link>
        </div>
      </div>
    );
  }

  return (
    <form
      className="panel"
      onSubmit={(e) => {
        e.preventDefault(); // se houver erro, mantém o que foi digitado
        const data = new FormData(e.currentTarget);
        if (v) startTransition(() => action(data));
        else void created.submit(data, photos);
      }}
    >
      <input type="hidden" name="csrf" value={csrf} />
      {v && <input type="hidden" name="id" value={v.id} />}

      <div className="form-grid">
        <div className="field">
          <label htmlFor="type">Tipo *</label>
          <select id="type" name="type" className="input" defaultValue={v?.type ?? "carro"} required>
            <option value="carro">Carro</option>
            <option value="moto">Moto</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="brand">Marca *</label>
          <input id="brand" name="brand" className="input" required maxLength={40} defaultValue={v?.brand} placeholder="Ex.: Jeep" />
        </div>
        <div className="field">
          <label htmlFor="model">Modelo *</label>
          <input id="model" name="model" className="input" required maxLength={60} defaultValue={v?.model} placeholder="Ex.: Compass" />
        </div>
        <div className="field">
          <label htmlFor="version">Versão</label>
          <input id="version" name="version" className="input" maxLength={80} defaultValue={v?.version} placeholder="Ex.: Longitude 2.0 TD 4x4" />
        </div>
        <div className="field">
          <label htmlFor="yearFab">Ano fabricação *</label>
          <input id="yearFab" name="yearFab" type="number" className="input" required min={1950} max={year + 1} defaultValue={v?.yearFab} />
        </div>
        <div className="field">
          <label htmlFor="yearModel">Ano modelo *</label>
          <input id="yearModel" name="yearModel" type="number" className="input" required min={1950} max={year + 2} defaultValue={v?.yearModel} />
        </div>
        <div className="field">
          <label htmlFor="km">Quilometragem *</label>
          <input id="km" name="km" type="number" className="input" required min={0} max={2000000} step={1} defaultValue={v?.km} />
        </div>
        <div className="field">
          <label htmlFor="price">Preço (R$) – vazio = “Consulte”</label>
          <input
            id="price"
            name="price"
            className="input"
            inputMode="decimal"
            maxLength={16}
            pattern="^(R\$\s?)?[\d.]{1,12}(,\d{1,2})?$"
            defaultValue={price}
            placeholder="Ex.: 122990"
          />
        </div>
        <div className="field">
          <label htmlFor="transmission">Câmbio</label>
          <input id="transmission" name="transmission" className="input" maxLength={30} list="transmissions" defaultValue={v?.transmission} />
          <datalist id="transmissions">
            <option value="Manual" />
            <option value="Automático" />
            <option value="CVT" />
            <option value="Automatizado" />
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="fuel">Combustível</label>
          <input id="fuel" name="fuel" className="input" maxLength={30} list="fuels" defaultValue={v?.fuel} />
          <datalist id="fuels">
            <option value="Flex" />
            <option value="Gasolina" />
            <option value="Diesel" />
            <option value="Híbrido" />
            <option value="Elétrico" />
          </datalist>
        </div>
        <div className="field">
          <label htmlFor="color">Cor</label>
          <input id="color" name="color" className="input" maxLength={30} defaultValue={v?.color} />
        </div>
        <div className="field">
          <label htmlFor="status">Situação *</label>
          <select id="status" name="status" className="input" defaultValue={v?.status ?? "disponivel"}>
            <option value="disponivel">Disponível</option>
            <option value="reservado">Reservado</option>
            <option value="vendido">Vendido (sai do estoque público)</option>
          </select>
        </div>
        <div className="field full">
          <label htmlFor="description">Descrição</label>
          <textarea id="description" name="description" className="input" maxLength={3000} rows={5} defaultValue={v?.description} />
        </div>
        <div className="field full">
          <label htmlFor="features">Opcionais (um por linha)</label>
          <textarea
            id="features"
            name="features"
            className="input"
            maxLength={3000}
            rows={5}
            defaultValue={v?.features.join("\n")}
            placeholder={"Ar-condicionado\nDireção elétrica\nCentral multimídia"}
          />
        </div>
        {networks ? (
          <NewVehicleExtras networks={networks} photos={photos} setPhotos={setPhotos} disabled={pending}>{siteBox}</NewVehicleExtras>
        ) : siteBox}
        <label className="check">
          <input type="checkbox" name="featured" defaultChecked={v?.featured ?? false} /> Destaque / oferta
        </label>
      </div>

      {error && <div className="alert alert-error form-msg" role="alert">{error}</div>}
      {created.busy && <div className="alert alert-ok form-msg" role="status">{created.busy} Não feche esta página.</div>}
      <div style={{ marginTop: "1.5rem" }}>
        <button className="btn btn-primary" type="submit" disabled={pending}>
          {pending ? "Salvando…" : v ? "Salvar alterações" : "Cadastrar veículo"}
        </button>
      </div>
    </form>
  );
}
