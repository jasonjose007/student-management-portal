import "./globals.css";
import { Toaster } from "sonner";
export const metadata = { title: "CampusFlow | Student Management Portal" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{document.documentElement.classList.toggle('light',localStorage.theme==='light')}catch{}",
          }}
        />
        {children}
        <Toaster richColors />
      </body>
    </html>
  );
}
