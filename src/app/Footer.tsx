"use client";
import { usePathname } from "next/navigation";
export default function Footer() {
  const p = usePathname();
  const admin = p.startsWith("/admin");
  return <footer className="foot">
    {!admin && (p === "/privacidade" ? <a href="/">Voltar à votação</a> : <a href="/privacidade">Privacidade</a>)}
    <p className="copy">Direitos de autor do site: © 2026 Pedro Cerqueira, criador do site.</p>
  </footer>;
}
