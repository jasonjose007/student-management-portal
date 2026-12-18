"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="p-16">
      <h1>Unable to load this page</h1>
      <p>Check your connection and project configuration.</p>
      <button onClick={reset}>Try again</button>
    </main>
  );
}
