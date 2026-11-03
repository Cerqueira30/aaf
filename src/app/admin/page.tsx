"use client";
import { useCallback, useEffect, useState } from "react";
import { sb, photoUrl } from "@/lib/supabase";
type Row = { photo_id: string; number: number; path: string; active: boolean; votes: number };
const ALLOWED = ["image/jpeg", "image/png", "image/webp"], MAX = 10 * 1024 * 1024;

async function shrink(f: File): Promise<Blob> { // reduz só o tamanho de ficheiro (máx. 1400px); o conteúdo não é alterado
  const bmp = await createImageBitmap(f); const s = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const cv = document.createElement("canvas"); cv.width = Math.round(bmp.width * s); cv.height = Math.round(bmp.height * s);
  cv.getContext("2d")!.drawImage(bmp, 0, 0, cv.width, cv.height);
  return await new Promise((r) => cv.toBlob((b) => r(b!), "image/webp", 0.85));
}

const toLocal = (iso: string) => { const x = new Date(iso); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };

export default function Admin() {
  const [ok, setOk] = useState<boolean | null>(null);
  const [em, setEm] = useState(""); const [pw, setPw] = useState(""); const [msg, setMsg] = useState("");
  const [rows, setRows] = useState<Row[]>([]); const [tot, setTot] = useState({ participations: 0, votes: 0 });
  const [open, setOpen] = useState(false); const [closes, setCloses] = useState("");

  const load = useCallback(async () => {
    const [r, t, c] = await Promise.all([sb.rpc("results"), sb.rpc("totals"), sb.from("config").select("open,closes_at").single()]);
    if (r.error || !t.data) { setOk(false); return; }
    setOk(true); setRows(r.data as Row[]); setTot(t.data); setOpen(!!c.data?.open); setCloses(c.data?.closes_at ? toLocal(c.data.closes_at) : "");
  }, []);
  useEffect(() => { load(); const i = setInterval(() => { if (ok) load(); }, 10000); return () => clearInterval(i); }, [load, ok]);

  async function login(e: React.FormEvent) {
    e.preventDefault(); setMsg("");
    const { error } = await sb.auth.signInWithPassword({ email: em, password: pw });
    if (error) setMsg("Email ou palavra-passe incorretos."); else load();
  }
  async function setVoting(v: boolean) {
    if (v && !confirm("Abrir (ou reabrir) a votação?")) return;
    if (!v && !confirm("Encerrar a votação? Os votos mantêm-se.")) return;
    const { error } = await sb.from("config").update({ open: v }).eq("id", 1); if (error) setMsg("Sem permissão."); load();
  }
  async function saveCloses() {
    const { error } = await sb.from("config").update({ closes_at: closes ? new Date(closes).toISOString() : null }).eq("id", 1);
    setMsg(error ? "Não foi possível guardar a data." : closes ? "Data de encerramento guardada." : "Encerramento automático removido.");
  }
  async function upload(files: FileList | null) {
    if (!files) return; setMsg("");
    let next = Math.max(0, ...rows.map((r) => r.number)) + 1;
    for (const f of Array.from(files)) {
      if (!ALLOWED.includes(f.type) || f.size > MAX) { setMsg(`"${f.name}": só JPEG, PNG ou WebP até 10 MB.`); continue; }
      try {
        const path = `${crypto.randomUUID()}.webp`;
        const up = await sb.storage.from("photos").upload(path, await shrink(f), { contentType: "image/webp" });
        if (up.error) throw up.error;
        const ins = await sb.from("photos").insert({ number: next, path, active: false });
        if (ins.error) { await sb.storage.from("photos").remove([path]); throw ins.error; }
        next++;
      } catch { setMsg(`Falhou o carregamento de "${f.name}". Tenta de novo.`); }
    }
    load();
  }
  async function toggle(r: Row) { await sb.from("photos").update({ active: !r.active }).eq("id", r.photo_id); load(); }
  async function remove(r: Row) {
    if (r.votes > 0) { setMsg("Esta fotografia já tem votos: desativa-a em vez de a apagar."); return; }
    if (!confirm(`Apagar a fotografia n.º ${r.number}?`)) return;
    const { error } = await sb.from("photos").delete().eq("id", r.photo_id);
    if (error) setMsg("Não foi possível apagar."); else await sb.storage.from("photos").remove([r.path]);
    load();
  }
  function report() {
    const act = rows.filter((r) => r.active);
    const rk = (r: Row) => 1 + act.filter((x) => x.votes > r.votes).length;
    const tie = (r: Row) => act.filter((x) => x.votes === r.votes).length > 1;
    const ranked = [...act].sort((a, b) => b.votes - a.votes || a.number - b.number);
    const total = tot.votes, max = ranked[0]?.votes || 1;
    const top = ranked.filter((r) => rk(r) <= 3 && r.votes > 0);
    const col: Record<number, string> = { 1: "#d4af37", 2: "#aeb6c2", 3: "#c27a3f" };
    const o = location.origin;
    const when = new Date().toLocaleString("pt-PT", { dateStyle: "long", timeStyle: "short" });
    const pod = top.map((r) => `<div class="pod" style="border-color:${col[rk(r)]}"><div class="medal" style="background:${col[rk(r)]}">${rk(r)}.º lugar${tie(r) ? " · empate" : ""}</div><img src="${photoUrl(r.path)}"><div class="pn">Monstrinho n.º ${r.number}</div><div class="pv"><b>${r.votes}</b> ${r.votes === 1 ? "voto" : "votos"}</div></div>`).join("");
    const lines = ranked.map((r) => `<tr><td class="c">${rk(r)}.º${tie(r) ? " <small>(emp.)</small>" : ""}</td><td class="c"><img class="th" src="${photoUrl(r.path)}"></td><td class="c">${r.number}</td><td class="c"><b>${r.votes}</b></td><td><div class="bar"><i style="width:${(100 * r.votes) / max}%"></i></div><small>${total ? Math.round((1000 * r.votes) / total) / 10 : 0}%</small></td></tr>`).join("");
    const w = window.open("", "_blank"); if (!w) { setMsg("Permite janelas pop-up para gerar o relatório."); return; }
    w.document.write(`<!doctype html><html lang="pt-PT"><head><meta charset="utf-8"><title>Relatório — Concurso de Monstrinhos</title><style>
@page{size:A4;margin:12mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact;box-sizing:border-box}
body{margin:0;font:14px/1.5 "Segoe UI",system-ui,sans-serif;color:#1a1214;background:#fff}
.hd{position:relative;width:100%;aspect-ratio:1024/400;background:#0b0708 url(${o}/fundo-concurso.png) center top/100% auto no-repeat;border-radius:10px}
.hd img{position:absolute;top:8px;left:8px;height:54px}
.sub{background:#ff7a1a;color:#160a00;font-weight:800;letter-spacing:.08em;text-transform:uppercase;text-align:center;padding:8px;border-radius:8px;margin:10px 0 4px}
.when{text-align:center;color:#6b5f62;margin-bottom:14px}
.stats{display:flex;gap:10px;margin-bottom:6px}.st{flex:1;background:#150f12;color:#fff;border-radius:10px;padding:10px;text-align:center}
.st b{display:block;font-size:22px;color:#ff9a47}.st span{font-size:11px;color:#c9bdc0}
h2{font-size:15px;text-transform:uppercase;letter-spacing:.08em;color:#c2530a;border-bottom:2px solid #ff7a1a;padding-bottom:4px;margin:20px 0 12px}
.pods{display:flex;gap:12px;flex-wrap:wrap}.pod{flex:1 1 30%;min-width:150px;border:3px solid;border-radius:12px;padding:8px;text-align:center;background:#150f12;color:#fff;break-inside:avoid}
.medal{display:inline-block;color:#160a00;font-weight:800;border-radius:99px;padding:2px 12px;margin-bottom:6px}
.pod img{width:100%;aspect-ratio:3/4;object-fit:contain;background:#000;border-radius:8px}.pn{font-weight:700;margin-top:6px}.pv b{font-size:20px;color:#ff9a47}
table{width:100%;border-collapse:collapse}th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#fff;background:#150f12;padding:6px}
td{padding:5px 6px;border-bottom:1px solid #e6dcd8;vertical-align:middle}tr{break-inside:avoid}tbody tr:nth-child(even){background:#faf5f2}.c{text-align:center}
.th{height:54px;border-radius:6px;background:#000}.bar{height:9px;background:#eadfda;border-radius:5px;overflow:hidden}.bar i{display:block;height:100%;background:#ff7a1a}
.note{font-size:11px;color:#6b5f62;margin-top:14px}.warn{background:#fff3e6;border-left:4px solid #ff7a1a;padding:8px 12px;margin:10px 0;border-radius:4px}
.np{position:fixed;right:12px;bottom:12px;background:#ff7a1a;border:0;border-radius:8px;padding:10px 16px;font-weight:700;cursor:pointer}@media print{.np{display:none}}
</style></head><body>
<div class="hd"><img src="${o}/logo-junta.png" alt=""></div>
<div class="sub">Relatório de resultados</div><div class="when">Gerado a ${when}</div>
<div class="stats"><div class="st"><b>${tot.participations}</b><span>Votações submetidas</span></div><div class="st"><b>${tot.votes}</b><span>Votos individuais</span></div><div class="st"><b>${act.length}</b><span>Monstrinhos a concurso</span></div><div class="st"><b>${open ? "Aberta" : "Encerrada"}</b><span>Votação</span></div></div>
<h2>Pódio</h2>${top.length ? `<div class="pods">${pod}</div>` : "<p>Ainda não há votos.</p>"}
${top.some(tie) ? `<div class="warn"><b>Atenção:</b> há empate em posições do pódio. Não foi aplicado nenhum critério de desempate.</div>` : ""}
<h2>Classificação completa</h2>
<table><thead><tr><th>Pos.</th><th>Foto</th><th>N.º</th><th>Votos</th><th style="width:34%">% dos votos</th></tr></thead><tbody>${lines}</tbody></table>
<p class="note">Cada fotografia escolhida numa votação conta como um voto. Foi permitido votar mais do que uma vez, por isso os resultados refletem o total de votos submetidos. Fotografias ocultas não entram na classificação.</p>
<button class="np" onclick="print()">Guardar como PDF / Imprimir</button></body></html>`);
    w.document.close();
    w.addEventListener("load", () => setTimeout(() => w.print(), 400));
  }

  function csv() {
    const rank = (r: Row) => 1 + rows.filter((x) => x.votes > r.votes).length;
    const t = "numero,posicao,votos\n" + rows.map((r) => `${r.number},${rank(r)},${r.votes}`).join("\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/csv" })); a.download = "resultados.csv"; a.click();
  }

  if (ok === null) return <main><p>A carregar…</p></main>;
  if (!ok) return <main><form className="panel" onSubmit={login}><h1>Administração</h1>
    <label htmlFor="e">Email</label><input id="e" type="email" required value={em} onChange={(e) => setEm(e.target.value)} />
    <label htmlFor="p">Palavra-passe</label><input id="p" type="password" required value={pw} onChange={(e) => setPw(e.target.value)} />
    {msg && <p className="err" role="alert">{msg}</p>}<button className="btn">Entrar</button>
    <p className="sub">Só contas autorizadas veem os resultados.</p></form></main>;

  const rank = (r: Row) => 1 + rows.filter((x) => x.votes > r.votes).length;
  const tied = (r: Row) => rows.filter((x) => x.votes === r.votes).length > 1;
  const top = rows.filter((r) => r.active && rank(r) <= 3);
  return <main>
    <h1>Administração</h1>
    <div className="stats">
      <div className="stat"><b>{tot.participations}</b><span>Votações submetidas</span></div>
      <div className="stat"><b>{tot.votes}</b><span>Votos individuais</span></div>
      <div className="stat"><b>{rows.filter((r) => r.active).length}</b><span>Fotografias ativas</span></div>
      <div className="stat"><b className={open ? "ok" : "off"}>{open ? "Aberta" : "Encerrada"}</b><span>Votação</span></div>
    </div>
    <button className="btn" onClick={() => setVoting(!open)}>{open ? "Encerrar votação" : "Abrir votação"}</button>{" "}
    <button className="btn" onClick={report}>Relatório (PDF)</button>{" "}
    <button className="btn alt" onClick={csv}>Exportar CSV</button>{" "}
    <button className="btn alt" onClick={() => sb.auth.signOut().then(() => setOk(false))}>Sair</button>
    <div style={{ marginTop: 12 }}><label htmlFor="c">Encerrar automaticamente em (opcional)</label>
      <input id="c" type="datetime-local" value={closes} onChange={(e) => setCloses(e.target.value)} style={{ maxWidth: 260 }} />
      <button className="btn alt" onClick={saveCloses}>Guardar data</button></div>
    {msg && <p className="err" role="alert">{msg}</p>}
    <h2>Top 3</h2>
    {top.length === 0 ? <p>Ainda não há votos.</p> : <div className="grid">{top.map((r) => <div className={`card pod p${rank(r)}`} key={r.photo_id}>
      {/* eslint-disable-next-line @next/next/no-img-element */}<img src={photoUrl(r.path)} alt={`n.º ${r.number}`} />
      <span className="medal">{rank(r)}.º</span><span className="n">{rank(r)}.º lugar{tied(r) ? " (empatado)" : ""} · n.º {r.number} · {r.votes} votos</span></div>)}</div>}
    <h2>Fotografias</h2>
    <label className="btn" style={{ display: "inline-block" }}>Carregar fotografias<input type="file" multiple accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => upload(e.target.files)} /></label>
    <p className="sub">As novas ficam ocultas até as ativares.</p>
    <div className="tw"><table className="tbl"><thead><tr><th>Pos.</th><th></th><th>N.º</th><th>Votos</th><th>%</th><th></th></tr></thead><tbody>
      {rows.map((r) => <tr key={r.photo_id}>
        <td>{rank(r)}{tied(r) ? " (emp.)" : ""}</td>{/* eslint-disable-next-line @next/next/no-img-element */}<td><img src={photoUrl(r.path)} alt="" width={48} /></td>
        <td>{r.number}</td><td>{r.votes}</td><td>{tot.votes ? Math.round((100 * r.votes) / tot.votes) : 0}%</td>
        <td><button className="btn alt" onClick={() => toggle(r)}>{r.active ? "Ocultar" : "Publicar"}</button>{" "}<button className="btn alt" onClick={() => remove(r)}>Apagar</button></td></tr>)}
    </tbody></table></div></main>;
}
