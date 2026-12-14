// Shown the instant a link is clicked, while the next page's code arrives.
export default function Loading() {
  return (
    <main className="hx-page hx-route-loading" aria-busy>
      <span className="hx-route-bar" />
    </main>
  );
}
