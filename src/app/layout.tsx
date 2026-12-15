import "@fontsource/mountains-of-christmas/700.css";
import "./globals.css";
import Footer from "./Footer";
export const metadata = { title: "Concurso das Estrelinhas — AAAF JI BPC", description: "Vota nas tuas estrelinhas favoritas." };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-PT"><body>{children}<Footer /></body></html>;
}
