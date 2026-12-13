import Image from "next/image";
import Link from "next/link";
import { ChevronDown, Menu } from "lucide-react";
import { signOut } from "../actions";
import { AccountMenu } from "./account-menu";
import { NotificationBell } from "./notification-bell";

export function Icon({ name, size }: { name: string; size: number }) {
  return <Image src={`/figma/${name}.svg`} width={size} height={size} alt="" unoptimized />;
}

const accountLinks = [
  { href: "/akun", label: "Profil saya", page: "profile" },
  { href: "/riwayat-aktivitas", label: "Riwayat aktivitas", page: "activities" },
  { href: "/laporan-saya", label: "Laporan saya", page: "reports" },
  { href: "/poin-saya", label: "Poin saya", page: "points" },
  { href: "/kartu-aksesibilitas", label: "Kartu aksesibilitas", page: "card" },
  { href: "/bantuan", label: "Bantuan", page: "help" },
] as const;

const primaryLinks = [
  { href: "/beranda", label: "Peta", page: "home" },
  { href: "/lokasi-tersimpan", label: "Lokasi tersimpan", page: "saved-places" },
  { href: "/tanya-ai", label: "Tanya AI", page: "ai-chat" },
] as const;

export function Site({
  children, name, variant = "register", activePage, showFooter = true,
}: {
  children: React.ReactNode;
  name?: string;
  variant?: "register" | "preferences" | "summary";
  activePage?: typeof primaryLinks[number]["page"] | typeof accountLinks[number]["page"] | "notifications";
  showFooter?: boolean;
}) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map((part) => Array.from(part)[0]).join("");

  return (
    <>
      <a className="skip-link" href="#konten">Lewati ke konten</a>
      <header className="site-header">
        <div className={`site-width site-bar${name ? " signed-in" : ""}`}>
          <Link className="brand" href="/beranda">
            <Image src={`/figma/${variant}-aksesin-mark.svg`} width={27} height={31} alt="" unoptimized />
            Aksesin
          </Link>
          {name ? (
            <>
              <nav className="site-links" aria-label="Navigasi utama">
                {primaryLinks.map(({ href, label, page }) => (
                  <Link key={href} href={href} aria-current={activePage === page ? "page" : undefined}>
                    {label}
                  </Link>
                ))}
              </nav>
              <div className="site-user-actions">
                <NotificationBell />
                <AccountMenu>
                  <summary aria-label={`Menu akun ${name}`}>
                    <span className="avatar" aria-hidden="true">{initials}</span>
                    <span>Menu</span>
                    <ChevronDown size={16} aria-hidden="true" />
                    <Menu className="account-menu-mobile-icon" size={20} aria-hidden="true" />
                  </summary>
                  <nav className="account-menu-panel" aria-label="Menu akun">
                    <div className="account-menu-mobile-links">
                      {primaryLinks.map(({ href, label, page }) => (
                        <Link key={href} href={href} aria-current={activePage === page ? "page" : undefined}>
                          {label}
                        </Link>
                      ))}
                    </div>
                    {accountLinks.map(({ href, label, page }) => (
                      <Link key={href} href={href} aria-current={activePage === page ? "page" : undefined}>
                        {label}
                      </Link>
                    ))}
                    <form action={signOut}><button type="submit">Keluar</button></form>
                  </nav>
                </AccountMenu>
              </div>
            </>
          ) : (
            <nav className="site-links" aria-label="Navigasi utama">
              <Link href="/bantuan">Bantuan</Link>
              {activePage === "home"
                ? <Link className="button secondary" href="/masuk">Masuk</Link>
                : <Link href="/privasi">Privasi</Link>}
            </nav>
          )}
        </div>
      </header>
      {children}
      {showFooter && (
        <footer className="site-width site-footer">
          <p>© 2026 Aksesin</p>
          <nav aria-label="Informasi situs">
            <Link href="/privasi">Kebijakan Privasi</Link>
            <span aria-hidden="true">·</span>
            <Link href="/ketentuan">Ketentuan Penggunaan</Link>
          </nav>
        </footer>
      )}
    </>
  );
}
