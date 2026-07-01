"use client";
import { use, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { admin, type AdminClubDetail, type AdminPlayer } from "@/lib/admin-client";
import { Ovr, PosTag, Spinner, ErrorBox } from "@/components/ui";

const POSITIONS: AdminPlayer["position"][] = ["GK", "DEF", "MID", "FWD"];
const ATTRS = ["pace", "shooting", "passing", "dribbling", "defending", "physical"] as const;
const ATTR_LABEL: Record<string, string> = { pace: "Vel", shooting: "Fin", passing: "Pas", dribbling: "Dri", defending: "Def", physical: "Fís" };

export default function ClubEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data, isLoading, error } = useQuery({ queryKey: ["admin", "club", id], queryFn: () => admin.club(id) });
  const [editing, setEditing] = useState<AdminPlayer | "new" | null>(null);

  if (isLoading) return <Spinner label="Carregando clube…" />;
  if (error) return <ErrorBox message={(error as Error).message} />;
  if (!data) return null;

  return (
    <div className="grid gap-5">
      <Link href="/admin" className="muted text-sm">← voltar</Link>
      <ClubForm id={id} detail={data} />

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wide text-[color:var(--muted)]">
            Elenco <span className="muted">({data.players.length})</span>
          </h2>
          <button className="btn btn-primary px-3 py-1.5 text-sm" onClick={() => setEditing("new")}>+ Adicionar</button>
        </div>
        <div className="card overflow-hidden">
          {data.players.map((p) => (
            <button key={p.id} onClick={() => setEditing(p)} className="flex w-full items-center gap-3 border-b border-[color:var(--border)] px-3 py-2.5 text-left last:border-0 hover:bg-white/5">
              <PosTag pos={p.position} />
              <Ovr n={p.overall} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{p.name}</div>
                <div className="muted text-xs">{p.nationality} · {p.age} anos · €{p.value}M</div>
              </div>
              <span className="text-xs text-emerald-400">Editar</span>
            </button>
          ))}
        </div>
      </section>

      {editing && (
        <PlayerModal
          clubId={id}
          player={editing === "new" ? null : editing}
          transferTargets={data.transferTargets}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function ClubForm({ id, detail }: { id: string; detail: AdminClubDetail }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({ name: detail.club.name, shortName: detail.club.shortName, country: detail.club.country, overall: detail.club.overall });
  const save = useMutation({
    mutationFn: () => admin.updateClub(id, form),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["admin", "club", id] });
      qc.invalidateQueries({ queryKey: ["admin", "clubs"] });
    },
  });
  return (
    <div className="card p-4">
      <p className="muted mb-3 text-xs">{detail.club.competition} · OVR do clube recalculado a partir dos 14 melhores</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="col-span-2 text-sm">Nome
          <input className="input mt-1" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </label>
        <label className="text-sm">Sigla
          <input className="input mt-1 uppercase" maxLength={4} value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} />
        </label>
        <label className="text-sm">País
          <input className="input mt-1" value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
        </label>
        <label className="text-sm">OVR do clube
          <input type="number" min={40} max={99} className="input mt-1" value={form.overall} onChange={(e) => setForm({ ...form, overall: Number(e.target.value) })} />
        </label>
      </div>
      <button className="btn btn-primary mt-3 w-full" disabled={save.isPending} onClick={() => save.mutate()}>
        {save.isPending ? "Salvando…" : save.isSuccess ? "✓ Clube salvo" : "Salvar clube"}
      </button>
    </div>
  );
}

const emptyPlayer: Omit<AdminPlayer, "id" | "clubId"> = {
  name: "", nationality: "Brasil", position: "MID", age: 24, overall: 65, potential: 68,
  pace: 65, shooting: 65, passing: 65, dribbling: 65, defending: 65, physical: 65, value: 0,
};

function PlayerModal({ clubId, player, transferTargets, onClose }: {
  clubId: string; player: AdminPlayer | null; transferTargets: { id: string; name: string; competition: string }[]; onClose: () => void;
}) {
  const qc = useQueryClient();
  const isNew = !player;
  const [f, setF] = useState<Omit<AdminPlayer, "id" | "clubId">>(player ? { ...player } : { ...emptyPlayer });
  const [target, setTarget] = useState("");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "club", clubId] });
    qc.invalidateQueries({ queryKey: ["admin", "clubs"] });
    qc.invalidateQueries({ queryKey: ["admin", "overview"] });
  };
  const set = (k: keyof typeof f, v: string | number) => setF((prev) => ({ ...prev, [k]: v }) as typeof f);
  const numField = (k: keyof typeof f, label: string, min = 1, max = 99) => (
    <label className="text-xs">{label}
      <input type="number" min={min} max={max} className="input mt-1 px-2 py-1.5 text-center" value={f[k] as number} onChange={(e) => set(k, Number(e.target.value))} />
    </label>
  );

  const save = useMutation({
    mutationFn: async () => { if (isNew) await admin.addPlayer(clubId, f); else await admin.updatePlayer(player!.id, f); },
    onSuccess: () => { invalidate(); onClose(); },
  });
  const del = useMutation({
    mutationFn: () => admin.deletePlayer(player!.id),
    onSuccess: () => { invalidate(); onClose(); },
  });
  const transfer = useMutation({
    mutationFn: () => admin.transferPlayer(player!.id, target),
    onSuccess: () => { invalidate(); onClose(); },
  });

  return (
    <div className="fixed inset-0 z-30 flex items-end justify-center overflow-y-auto bg-black/60 p-3 sm:items-center" onClick={onClose}>
      <div className="card my-4 w-full max-w-md p-4" onClick={(e) => e.stopPropagation()}>
        <h3 className="mb-3 text-lg font-bold">{isNew ? "Novo jogador" : player!.name}</h3>

        <div className="grid grid-cols-2 gap-3">
          <label className="col-span-2 text-xs">Nome
            <input className="input mt-1" value={f.name} onChange={(e) => set("name", e.target.value)} />
          </label>
          <label className="text-xs">Nacionalidade
            <input className="input mt-1" value={f.nationality} onChange={(e) => set("nationality", e.target.value)} />
          </label>
          <label className="text-xs">Posição
            <select className="input mt-1" value={f.position} onChange={(e) => set("position", e.target.value)}>
              {POSITIONS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
          {numField("age", "Idade", 15, 45)}
          {numField("value", "Valor (€M)", 0, 500)}
          {numField("overall", "Overall", 30, 99)}
          {numField("potential", "Potencial", 30, 99)}
        </div>

        <p className="muted mt-4 mb-1 text-xs font-semibold uppercase">Atributos</p>
        <div className="grid grid-cols-3 gap-2">
          {ATTRS.map((a) => numField(a, ATTR_LABEL[a]))}
        </div>

        {save.isError && <p className="mt-3 text-sm text-rose-300">{(save.error as Error).message}</p>}

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={save.isPending || !f.name.trim()} onClick={() => save.mutate()}>
            {save.isPending ? "Salvando…" : isNew ? "Adicionar" : "Salvar"}
          </button>
        </div>

        {!isNew && (
          <div className="mt-4 border-t border-[color:var(--border)] pt-4">
            <p className="muted mb-2 text-xs font-semibold uppercase">Transferir para outro clube</p>
            <div className="flex gap-2">
              <select className="input flex-1" value={target} onChange={(e) => setTarget(e.target.value)}>
                <option value="">Selecione o clube…</option>
                {transferTargets.map((c) => <option key={c.id} value={c.id}>{c.competition} — {c.name}</option>)}
              </select>
              <button className="btn btn-ghost" disabled={!target || transfer.isPending} onClick={() => transfer.mutate()}>
                {transfer.isPending ? "…" : "Transferir"}
              </button>
            </div>
            <button
              className="btn btn-ghost mt-3 w-full text-rose-300"
              disabled={del.isPending}
              onClick={() => { if (confirm(`Excluir ${player!.name} do catálogo?`)) del.mutate(); }}
            >
              {del.isPending ? "Excluindo…" : "Excluir jogador"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
