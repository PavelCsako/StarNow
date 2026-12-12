"use client";

import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DropsScreen } from "./drops-screen";
import { UploadScreen } from "./upload-screen";

// Taburile paginii aprobate. Ambele rămân montate (forceMount) și doar ascundem tabul inactiv:
// altfel Drop-uri s-ar demonta pe tabul Încarcă, canalul Realtime s-ar închide și telefonul ar rata drop-uri noi.
export function FanTabs({ fanPageId, handle }: { fanPageId: string; handle: string }) {
  const [tab, setTab] = useState("drops");
  return (
    <Tabs value={tab} onValueChange={setTab} className="gap-4">
      <TabsList className="h-12 w-full">
        <TabsTrigger value="drops" className="text-base">
          Drop-uri
        </TabsTrigger>
        <TabsTrigger value="upload" className="text-base">
          Încarcă
        </TabsTrigger>
      </TabsList>
      <TabsContent value="drops" forceMount className={tab === "drops" ? "" : "hidden"}>
        <DropsScreen fanPageId={fanPageId} handle={handle} />
      </TabsContent>
      <TabsContent value="upload" forceMount className={tab === "upload" ? "" : "hidden"}>
        <UploadScreen fanPageId={fanPageId} active={tab === "upload"} />
      </TabsContent>
    </Tabs>
  );
}
