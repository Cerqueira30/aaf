import "@fontsource/mountains-of-christmas/700.css";
import "./globals.css";
import Footer from "./Footer";

export const metadata = {
  metadataBase: new URL("https://concurso-aaaf.vercel.app"),
  title: "Concurso das Estrelinhas",
  description: "Vota nas tuas estrelinhas favoritas! Escolhe até 3.",
  openGraph: {
    title: "Concurso das Estrelinhas",
    description: "Vota nas tuas estrelinhas favoritas! Escolhe até 3.",
    locale: "pt_PT",
    type: "website",
    images: [{ url: "/og.jpg", width: 1200, height: 630 }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-PT"><body>{children}<Footer /></body></html>;
}