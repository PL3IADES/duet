// Interface glyphs from Lucide. See public/art/Lucide-LICENSE.txt.
const paths = {
  House: (<><path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></>),
  Heart: (<><path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/></>),
  History: (<><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l4 2"/></>),
  Search: (<><path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/></>),
  ChevronDown: (<><path d="m6 9 6 6 6-6"/></>),
  ChevronLeft: (<><path d="m15 18-6-6 6-6"/></>),
  ChevronRight: (<><path d="m9 18 6-6-6-6"/></>),
  ArrowRight: (<><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></>),
  ArrowUpRight: (<><path d="M7 7h10v10"/><path d="M7 17 17 7"/></>),
  ArrowLeft: (<><path d="m12 19-7-7 7-7"/><path d="M19 12H5"/></>),
  Clipboard: (<><rect width="8" height="4" x="8" y="2" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/></>),
  X: (<><path d="M18 6 6 18"/><path d="m6 6 12 12"/></>),
  Check: (<><path d="M20 6 9 17l-5-5"/></>),
  Link2: (<><path d="M9 17H7A5 5 0 0 1 7 7h2"/><path d="M15 7h2a5 5 0 1 1 0 10h-2"/><line x1="8" x2="16" y1="12" y2="12"/></>),
  Share: (<><path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/></>),
  Copy: (<><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></>),
  Trash2: (<><path d="M10 11v6"/><path d="M14 11v6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></>),
  Disc3: (<><circle cx="12" cy="12" r="10"/><path d="M6 12c0-1.7.7-3.2 1.8-4.2"/><circle cx="12" cy="12" r="2"/><path d="M18 12c0 1.7-.7 3.2-1.8 4.2"/></>),
  SlidersHorizontal: (<><path d="M10 5H3"/><path d="M12 19H3"/><path d="M14 3v4"/><path d="M16 17v4"/><path d="M21 12h-9"/><path d="M21 19h-5"/><path d="M21 5h-7"/><path d="M8 10v4"/><path d="M8 12H3"/></>),
  LoaderCircle: (<><path d="M21 12a9 9 0 1 1-6.219-8.56"/></>),
  Plus: (<><path d="M5 12h14"/><path d="M12 5v14"/></>),
  Smartphone: (<><rect width="14" height="20" x="5" y="2" rx="2" ry="2"/><path d="M12 18h.01"/></>),
};

export function Icon({name, size=20}: {name: keyof typeof paths; size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.9">{paths[name]}</svg>;
}

const logos = {
  spotify: (<><circle cx="12" cy="12" r="12" fill="#1ed760"/><g fill="none" stroke="#101712" strokeLinecap="round"><path d="M5 8.6 Q12 6.4 19.2 9.8" strokeWidth="2.2"/><path d="M5.8 12.1 Q12.1 10.2 18.1 13.3" strokeWidth="1.9"/><path d="M6.4 15.5 Q12.3 14.1 17 16.6" strokeWidth="1.6"/></g></>),
  apple: (<><rect width="24" height="24" fill="#fa3655" rx="5.8"/><path fill="white" d="M17.7 4.2c.55-.1.85.2.85.75v11.2c0 2.4-1.44 3.1-3.33 3.12-1 0-1.95-.65-1.95-1.82 0-1.3.92-1.93 2.17-2.18l1.46-.29c.48-.1.61-.34.61-.84V8.4c0-.3-.12-.45-.44-.4L10 9.42c-.32.06-.42.2-.42.5v7.82c0 1.82-1.43 2.87-3.38 2.87-1.1 0-1.98-.66-1.98-1.85 0-1.12.73-1.87 2.23-2.19l1.45-.31c.45-.1.61-.31.61-.9V6.84c0-.55.27-.85.81-.95z"/></>),
  youtube: (<><circle cx="12" cy="12" r="12" fill="#f20b20"/><circle cx="12" cy="12" r="7.25" fill="none" stroke="white" strokeWidth="1.15"/><path fill="white" d="M10 8.2v7.6l6.2-3.8z"/></>),
  tidal: (<><path fill="currentColor" d="M0 8l4-4 4 4-4 4zm8 0 4-4 4 4-4 4zm8 0 4-4 4 4-4 4zm-8 8 4-4 4 4-4 4z"/></>),
  soundcloud: (<><g fill="#ff5100"><path d="M10 6.9a6.5 6.5 0 0 1 9.5 4.1 4 4 0 1 1 .6 7.9H10Z"/><rect x="7.6" y="7" width="1.5" height="12" rx=".75"/><rect x="5.3" y="9" width="1.4" height="10" rx=".7"/><rect x="3" y="11.8" width="1.4" height="7" rx=".7"/><rect x=".8" y="13" width="1.2" height="5" rx=".6"/></g></>),
  deezer: (<><path fill="none" stroke="#a238ee" strokeWidth="2.65" strokeLinecap="round" d="M2.3 8v5m3.25-7v10m3.25-9v12m3.25-8.5V21m3.25-14v12m3.25-13v10m3.25-8v5"/></>),
  amazon: (<><rect width="24" height="24" fill="#0c5675" rx="5"/><path fill="none" stroke="#78f3ff" strokeLinecap="round" strokeWidth="1.6" d="M4 16q8 5 16 0M9 13V7l7-1v6"/><g fill="#78f3ff"><ellipse cx="7.5" cy="13" rx="2.3" ry="1.8"/><ellipse cx="14.5" cy="12" rx="2.3" ry="1.8"/></g></>),
};

export function Logo({service, size=24}: {service: keyof typeof logos; size?: number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24">{logos[service]}</svg>;
}

export function Wordmark() {
  return <>
    <svg viewBox="0 0 54 44" width="45" height="38" aria-hidden="true">
      <g transform="rotate(-18 27 22)" fill="currentColor" fillRule="evenodd">
        <path d="M17 5a17 17 0 1 0 0 34c2.7 0 5.4-.7 7.5-1.8a20 20 0 0 1 0-30.4A17 17 0 0 0 17 5zM11 22a3 3 0 1 1 6 0 3 3 0 1 1-6 0z"/>
        <path d="M37 5a17 17 0 1 0 0 34 17 17 0 0 0 0-34zm0 13.9a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 1 1 0-6.2z"/>
      </g>
    </svg>duet
  </>;
}
