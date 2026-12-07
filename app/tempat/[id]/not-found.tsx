import Link from "next/link";
import { Site } from "../../_components/site";

export default function PlaceNotFound() {
  return (
    <Site>
      <main id="konten" className="narrow-main" tabIndex={-1}>
        <section className="panel page-stack" aria-labelledby="tempat-tidak-ditemukan">
          <div className="page-heading">
            <h1 id="tempat-tidak-ditemukan">Tempat tidak ditemukan</h1>
            <p>Tempat yang kamu cari tidak ada atau sudah dihapus. Coba cari tempat lain dari peta.</p>
          </div>
          <Link className="button primary" href="/beranda">Kembali ke peta</Link>
        </section>
      </main>
    </Site>
  );
}
