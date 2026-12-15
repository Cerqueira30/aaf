// EDITA ESTES TRÊS VALORES ANTES DE PUBLICAR
const CONSERVACAO = "Os dados são guardados apenas até o resultado ser apurado e anunciado";
const RESPONSAVEL = "AAAF JI BPC";

export const metadata = { title: "Privacidade — Concurso das Estrelinhas" };
export default function Privacidade() {
  return <main style={{ maxWidth: 680 }}>
    <h1>Privacidade</h1>
    <p>Este site serve apenas para votar no Concurso das Estrelinhas organizado pelo {RESPONSAVEL}.</p>
    <h2>Que dados tratamos</h2>
    <p>Ao votar, guardamos as estrelinhas que escolheste e a data e hora do voto. Para travar abusos, guardamos também, durante no máximo uma hora, uma versão irreversível do endereço de rede (IP) do aparelho. Não pedimos nome, email nem telefone, e o voto não fica ligado a ti.</p>
    <p>As fotografias das estrelinhas são mostradas com um número, sem o nome das crianças.</p>
    <h2>Para que usamos</h2>
    <p>Apenas para contar os votos e apurar o resultado. Os resultados só são vistos pelo {RESPONSAVEL}.</p>
    <h2>Quanto tempo guardamos</h2>
    <p>{CONSERVACAO}. Depois disso, os votos e as fotografias são apagados.</p>
  </main>;
}
