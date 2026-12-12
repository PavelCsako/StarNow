import Link from "next/link";

type Props = {
  title: string;
  owner: string;
  screens: string[];
  tables: string[];
  narrow?: boolean;
};

// Pagină temporară pentru fiecare secțiune: spune cine o construiește, ce ecrane are și ce tabele folosește.
// Proprietarul secțiunii o înlocuiește cu ecranele reale.
export function SectionPlaceholder({ title, owner, screens, tables, narrow }: Props) {
  return (
    <main className={`mx-auto flex w-full flex-col gap-6 px-4 py-10 ${narrow ? "max-w-md" : "max-w-3xl"}`}>
      <Link href="/" className="text-sm text-muted-foreground hover:text-foreground">
        ← StarNow
      </Link>
      <header className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold">{title}</h1>
        <p className="text-sm text-muted-foreground">Construiește: {owner}</p>
      </header>
      <section className="rounded-lg border border-line bg-card p-5">
        <h2 className="mb-3 text-lg font-semibold">Ecrane</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {screens.map((screen) => (
            <li key={screen}>{screen}</li>
          ))}
        </ul>
      </section>
      <p className="text-sm text-muted-foreground">
        Tabele: {tables.map((t) => `\`${t}\``).join(", ")}. Detalii în <code>plan/hackathon.md</code> și în
        README.
      </p>
    </main>
  );
}
