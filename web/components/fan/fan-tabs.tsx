"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropsScreen } from "./drops-screen";
import { FanHeader } from "./fan-header";
import { UploadScreen } from "./upload-screen";

// Taburile paginii aprobate. Ambele rămân montate (forceMount) și doar ascundem tabul inactiv:
// altfel Drop-uri s-ar demonta pe tabul Încarcă, canalul Realtime s-ar închide și telefonul ar rata drop-uri noi.
export function FanTabs({ fanPageId, handle }: { fanPageId: string; handle: string }) {
  const [tab, setTab] = useState("drops");
  // true = a venit un drop cât timp eram pe alt tab și nu l-am văzut încă.
  const [unseenDrop, setUnseenDrop] = useState(false);

  // Ținem tabul curent și într-un ref, ca funcția de mai jos să rămână aceeași (nu se redeschide nimic la schimbarea tabului).
  const tabRef = useRef(tab);
  useEffect(() => {
    tabRef.current = tab;
  });
  const handleNewDrop = useCallback(() => {
    if (tabRef.current !== "drops") setUnseenDrop(true);
  }, []);

  function changeTab(next: string) {
    setTab(next);
    if (next === "drops") setUnseenDrop(false); // l-ai văzut: punctul dispare
  }

  return (
    // Pe ecran lat: fan club-ul în stânga (rămâne pe loc la derulare), drop-urile și încărcarea în dreapta.
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:gap-10">
      <div className="lg:sticky lg:top-24">
        <FanHeader />
      </div>
    <Tabs value={tab} onValueChange={changeTab} className="gap-4">
      <TabsList className="h-12 w-full">
        <TabsTrigger value="drops" className="text-base">
          Drop-uri
          {unseenDrop && (
            <span
              role="status"
              aria-label="Drop nou"
              className="ml-1 size-2.5 animate-pulse rounded-full bg-brand"
            />
          )}
        </TabsTrigger>
        <TabsTrigger value="upload" className="text-base">
          Încarcă
        </TabsTrigger>
      </TabsList>
      <TabsContent value="drops" forceMount className={tab === "drops" ? "" : "hidden"}>
        <DropsScreen fanPageId={fanPageId} handle={handle} onNewDrop={handleNewDrop} />
      </TabsContent>
      <TabsContent value="upload" forceMount className={tab === "upload" ? "" : "hidden"}>
        <UploadScreen fanPageId={fanPageId} active={tab === "upload"} />
      </TabsContent>
    </Tabs>
    </div>
  );
}
