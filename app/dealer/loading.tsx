import Header from "@/components/Header";

/** Shown at once while a dealer page loads its listings, so a click never looks stuck. */
export default function DealerLoading() {
  return (
    <>
      <Header solid />
      <section className="section section--soft dealer-page">
        <div className="container" aria-busy="true" aria-live="polite">
          <p className="muted" style={{ marginBottom: 16 }}>טוענים את אזור הסוחרים…</p>
          {Array.from({ length: 4 }, (_, i) => <div key={i} className="skeleton hunt__skel" />)}
        </div>
      </section>
    </>
  );
}
