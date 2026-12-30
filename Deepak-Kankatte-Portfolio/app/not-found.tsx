import Link from 'next/link';
export default function Missing() {
  return (
    <main className="wrap inner">
      <h1>Page unavailable</h1>
      <Link className="cta" href="/">
        Back to the Daily Build
      </Link>
    </main>
  );
}
