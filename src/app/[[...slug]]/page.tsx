import Router from "./Router";

/** Only `/` is emitted at build time; other paths use Firebase rewrite → index.html. */
export function generateStaticParams() {
  return [{ slug: [] as string[] }];
}

export default function CatchAllPage() {
  return <Router />;
}
