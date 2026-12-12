import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Ecranele artistului care vin în Faza 2 (15:10–20:00), după plan/hackathon.md.
export function ComingNext({ title, items }: { title: string; items: string[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>În lucru: Faza 2, 15:10–20:00.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="list-disc space-y-1 pl-5 text-sm">
          {items.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <Link href="/artist" className="text-sm text-brand underline-offset-4 hover:underline">
          ← Înapoi la campanie
        </Link>
      </CardContent>
    </Card>
  );
}
