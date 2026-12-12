"use client";

// FullCalendar v7: totul vine din pachetul @fullcalendar/react (plugin-urile sunt subpath-uri).
// Fișierul se încarcă doar în browser (next/dynamic, ssr: false), din campaign-calendar.tsx.
import FullCalendar, { type EventDropInfo, type EventInput } from "@fullcalendar/react";
import dayGridPlugin from "@fullcalendar/react/daygrid";
import listPlugin from "@fullcalendar/react/list";
import interactionPlugin from "@fullcalendar/react/interaction";
import classicTheme from "@fullcalendar/react/themes/classic";
import roLocale from "@fullcalendar/react/locales/ro";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import "./calendar.css";

export type DropRequest = { id: string; oldStart: Date; newStart: Date; revert: () => void };

type Props = {
  events: EventInput[];
  initialDate: string;
  mobile: boolean;
  onOpen: (postId: string) => void;
  onMove: (request: DropRequest) => void;
};

const PLUGINS = [dayGridPlugin, listPlugin, interactionPlugin, classicTheme];
const VIEWS = {
  gridCampaign: { type: "dayGrid", duration: { weeks: 3 } },
  listCampaign: { type: "list", duration: { weeks: 3 } },
};

export default function CalendarView({ events, initialDate, mobile, onOpen, onMove }: Props) {
  return (
    <div className="sn-cal">
      <FullCalendar
        // schimbarea vizualizării (telefon/desktop) remontează calendarul
        key={mobile ? "list" : "grid"}
        plugins={PLUGINS}
        locale={roLocale}
        initialView={mobile ? "listCampaign" : "gridCampaign"}
        views={VIEWS}
        initialDate={initialDate}
        firstDay={1}
        height="auto"
        headerToolbar={{ left: "prev,next today", center: "title", right: "" }}
        events={events}
        editable={!mobile}
        eventDurationEditable={false}
        dayMaxEvents={4}
        eventClick={(info) => {
          const id = info.event.extendedProps.postId as string | undefined;
          if (id) onOpen(id);
        }}
        eventDrop={(info: EventDropInfo) => {
          const { event, oldEvent, revert } = info;
          if (!event.start || !oldEvent.start) return revert();
          onMove({ id: event.extendedProps.postId as string, oldStart: oldEvent.start, newStart: event.start, revert });
        }}
        backgroundEventClass={(info) => (info.event.extendedProps.kind === "release" ? "sn-release-bg" : "")}
        backgroundEventContent={(info) => (
          <span className="block truncate px-1 text-[0.7rem] opacity-80">{info.event.title}</span>
        )}
      />
    </div>
  );
}
