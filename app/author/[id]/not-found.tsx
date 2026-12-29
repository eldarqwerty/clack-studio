import Link from "next/link";
export default function Missing() {
  return (
    <main className="page">
      <h2>
        No builds here<span>.</span>
      </h2>
      <p className="authorNote">This author has nothing published right now.</p>
      <Link className="btn black" href="/gallery">
        Open Gallery
      </Link>
    </main>
  );
}
