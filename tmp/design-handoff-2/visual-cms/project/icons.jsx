// Icon library — minimal stroke icons for the CMS editor.
// All icons take size + color via props; stroke 1.6 for crisp small sizes.

const Ic = ({ d, size = 16, color = 'currentColor', fill = 'none', strokeWidth = 1.6, children, viewBox = '0 0 24 24' }) => (
  <svg width={size} height={size} viewBox={viewBox} fill={fill} stroke={color}
       strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
    {d && <path d={d} />}
    {children}
  </svg>
);

const Icons = {
  // Toolbar
  Logo: ({ size = 24, color = 'currentColor' }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
      <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
      <circle cx="17" cy="17" r="3.5" />
    </svg>
  ),
  Undo: () => <Ic><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 015 5v0a5 5 0 01-5 5H8" /></Ic>,
  Redo: () => <Ic><path d="M15 14l5-5-5-5" /><path d="M20 9H9a5 5 0 00-5 5v0a5 5 0 005 5h7" /></Ic>,
  Desktop: () => <Ic><rect x="3" y="4" width="18" height="12" rx="1.5" /><path d="M8 20h8M12 16v4" /></Ic>,
  Tablet: () => <Ic><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M11 18h2" /></Ic>,
  Mobile: () => <Ic><rect x="7" y="3" width="10" height="18" rx="2" /><path d="M11 18h2" /></Ic>,
  Eye: () => <Ic><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Ic>,
  Rocket: () => <Ic><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 00-2.91-.09zM12 15l-3-3a22 22 0 014-7c1.46-2.16 3.21-3.45 6-3 .65 2.79-.64 4.54-2.8 6L16 11" /><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5" /></Ic>,
  Zoom: () => <Ic><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M8 11h6M11 8v6" /></Ic>,
  Menu: () => <Ic><path d="M4 6h16M4 12h16M4 18h16" /></Ic>,
  Check: () => <Ic><path d="M5 12l4 4L19 7" /></Ic>,
  ChevronDown: () => <Ic><path d="M6 9l6 6 6-6" /></Ic>,
  ChevronLeft: () => <Ic><path d="M15 18l-6-6 6-6" /></Ic>,
  ChevronRight: () => <Ic><path d="M9 18l6-6-6-6" /></Ic>,
  Plus: () => <Ic><path d="M12 5v14M5 12h14" /></Ic>,
  Search: () => <Ic><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></Ic>,
  X: () => <Ic><path d="M18 6L6 18M6 6l12 12" /></Ic>,
  Grip: () => <Ic><circle cx="9" cy="6" r="1" fill="currentColor" /><circle cx="15" cy="6" r="1" fill="currentColor" /><circle cx="9" cy="12" r="1" fill="currentColor" /><circle cx="15" cy="12" r="1" fill="currentColor" /><circle cx="9" cy="18" r="1" fill="currentColor" /><circle cx="15" cy="18" r="1" fill="currentColor" /></Ic>,
  Trash: () => <Ic><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6" /></Ic>,
  Copy: () => <Ic><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" /></Ic>,
  Settings: () => <Ic><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 01-2.83 2.83l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.6 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9 1.65 1.65 0 004.27 7.18l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.6 1.65 1.65 0 0010 3.09V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" /></Ic>,
  Layers: () => <Ic><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" /></Ic>,
  Folder: () => <Ic><path d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z" /></Ic>,

  // Widget category
  WText: () => <Ic><path d="M4 7V5h16v2M9 5v14M15 19H7M15 19h2" /></Ic>,
  WImage: () => <Ic><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="M21 15l-5-5L5 21" /></Ic>,
  WVideo: () => <Ic><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M10 9l5 3-5 3z" fill="currentColor" stroke="none" /></Ic>,
  WButton: () => <Ic><rect x="3" y="9" width="18" height="6" rx="3" /><path d="M8 12h8" /></Ic>,
  WForm: () => <Ic><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 8h10M7 12h10M7 16h6" /></Ic>,
  WSlider: () => <Ic><rect x="3" y="6" width="18" height="12" rx="1.5" /><path d="M2 12h2M20 12h2M9 12h6" /></Ic>,
  WIcon: () => <Ic><path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8 5.8 21.3l2.4-7.4L2 9.4h7.6z" /></Ic>,
  WSocial: () => <Ic><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4" /></Ic>,
  WMap: () => <Ic><path d="M9 3L3 6v15l6-3 6 3 6-3V3l-6 3z" /><path d="M9 3v15M15 6v15" /></Ic>,
  WTabs: () => <Ic><path d="M3 9h6V5h6v4h6v11H3z" /></Ic>,
  WSpacer: () => <Ic><path d="M4 9h16M4 15h16M8 5l4-3 4 3M8 19l4 3 4-3" /></Ic>,
  WDivider: () => <Ic><path d="M3 12h18" strokeDasharray="2 2" /></Ic>,
  WHeading: () => <Ic viewBox="0 0 24 24"><path d="M6 4v16M18 4v16M6 12h12" /></Ic>,
  WGallery: () => <Ic><rect x="3" y="3" width="8" height="8" rx="1" /><rect x="13" y="3" width="8" height="8" rx="1" /><rect x="3" y="13" width="8" height="8" rx="1" /><rect x="13" y="13" width="8" height="8" rx="1" /></Ic>,
  WAccordion: () => <Ic><rect x="3" y="4" width="18" height="5" rx="1" /><rect x="3" y="11" width="18" height="5" rx="1" /><rect x="3" y="18" width="18" height="3" rx="1" /></Ic>,
  WList: () => <Ic><circle cx="5" cy="6" r="1" fill="currentColor" /><circle cx="5" cy="12" r="1" fill="currentColor" /><circle cx="5" cy="18" r="1" fill="currentColor" /><path d="M9 6h12M9 12h12M9 18h12" /></Ic>,
  WCode: () => <Ic><path d="M16 18l6-6-6-6M8 6l-6 6 6 6" /></Ic>,
};

window.Icons = Icons;
