// Editor — top-level component that wires toolbar + widgets + canvas +
// properties + sections dock together. Layout differs per variant:
//   light → 4-pane (widgets right, canvas, properties left, dock bottom)
//   pro   → same structure but darker + icon-rail behavior on widgets
//   soft  → same structure but softer rounded; bigger top bar
// All variants are RTL; we use logical properties (insetInlineStart etc).

const { useState: useEd } = React;

// Pro-variant icon rail (Figma-ish): vertical icons on the OUTSIDE edge of
// the widgets panel; clicking switches the panel view. Decorative for the mock.
const IconRail = ({ theme }) => {
  const items = [
    { I: Icons.WText,     label: 'וידג׳טים', active: true },
    { I: Icons.Layers,    label: 'שכבות' },
    { I: Icons.WImage,    label: 'מדיה' },
    { I: Icons.Folder,    label: 'דפים' },
    { I: Icons.Settings,  label: 'הגדרות' },
  ];
  return (
    <div style={{
      width: 52, flexShrink: 0,
      background: theme.panelBg,
      borderInlineStart: `1px solid ${theme.border}`,
      borderInlineEnd: `1px solid ${theme.border}`,
      display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '10px 0', gap: 4,
    }}>
      {items.map((it, i) => (
        <button key={i} title={it.label} style={{
          width: 36, height: 36, borderRadius: 8,
          background: it.active ? theme.accentSoft : 'transparent',
          color: it.active ? theme.accent : theme.textMute,
          border: it.active ? `1px solid ${theme.accent}55` : 'none',
          cursor: 'pointer', display: 'grid', placeItems: 'center',
        }}>
          <it.I size={17} />
        </button>
      ))}
    </div>
  );
};

const Editor = ({ theme, variant, label }) => {
  const [device, setDevice] = useEd('desktop');
  const [zoom, setZoom] = useEd(75);
  const [selectedId, setSelectedId] = useEd('hero-title');
  const [hoveredId, setHoveredId] = useEd(null);
  const [section, setSection] = useEd('hero');
  const [undo, setUndo] = useEd(8);
  const [redo, setRedo] = useEd(2);

  // Scoped CSS for buttons / inputs (themed via vars)
  useScopedStyle(`tb-style-${variant}`, `
    [data-variant="${variant}"] .tb-btn { background: transparent; border: none; cursor: pointer; padding: 6px;
      border-radius: ${variant === 'soft' ? '8px' : '5px'}; color: ${theme.textMute}; display: grid; place-items: center;
      transition: background .12s, color .12s; }
    [data-variant="${variant}"] .tb-btn:hover { background: ${variant === 'pro' ? '#1f2533' : '#f3f4f6'}; color: ${theme.text}; }
    [data-variant="${variant}"] .tb-ghost:hover { background: ${variant === 'pro' ? '#1f2533' : '#f9fafb'}; }
    [data-variant="${variant}"] input::placeholder, [data-variant="${variant}"] textarea::placeholder { color: ${theme.textDim}; }
    [data-variant="${variant}"] .wg-tile:hover, [data-variant="${variant}"] .wg-list:hover {
      background: ${theme.accentSoft};
      border-color: ${theme.accent}66 !important;
    }
    [data-variant="${variant}"] ::-webkit-scrollbar { width: 8px; height: 8px; }
    [data-variant="${variant}"] ::-webkit-scrollbar-thumb { background: ${theme.border}; border-radius: 4px; }
    [data-variant="${variant}"] ::-webkit-scrollbar-thumb:hover { background: ${theme.textDim}; }
  `);

  // Canvas device width
  const devW = { desktop: 1200, tablet: 820, mobile: 390 }[device];
  // Layout: in RTL, widgets-on-right means it's the START side. In HTML order
  // we put: [widgets] [canvas] [properties]; with dir="rtl" they render as
  // widgets-right, canvas-center, properties-left.

  return (
    <div data-variant={variant} dir="rtl" style={{
      width: '100%', height: '100%',
      display: 'flex', flexDirection: 'column',
      background: theme.bg,
      color: theme.text,
      fontFamily: theme.font,
      overflow: 'hidden',
    }}>
      <TopToolbar
        theme={theme} variant={variant}
        device={device} setDevice={setDevice}
        zoom={zoom} setZoom={setZoom}
        undoCount={undo} redoCount={redo}
        onUndo={() => { setUndo(u => Math.max(0, u-1)); setRedo(r => r+1); }}
        onRedo={() => { setRedo(r => Math.max(0, r-1)); setUndo(u => u+1); }}
        projectName="אתר ביה״ס הראל"
        savedAt="לפני 2 דק׳"
      />

      <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
        {/* WIDGETS (right side in RTL) — sometimes preceded by an icon rail */}
        {variant === 'pro' && <IconRail theme={theme} />}
        <WidgetsPanel theme={theme} variant={variant} width={variant === 'pro' ? 264 : (variant === 'soft' ? 296 : 280)} />

        {/* CANVAS */}
        <main style={{
          flex: 1, minWidth: 0,
          display: 'flex', flexDirection: 'column',
          background: theme.canvasBg,
          position: 'relative',
          backgroundImage: variant === 'pro'
            ? 'radial-gradient(circle, rgba(255,255,255,.04) 1px, transparent 1px)'
            : 'radial-gradient(circle, rgba(0,0,0,.05) 1px, transparent 1px)',
          backgroundSize: '20px 20px',
        }}>
          <div onClick={() => setSelectedId(null)} style={{ flex: 1, overflow: 'auto', padding: '28px 24px', display: 'flex', justifyContent: 'center', alignItems: 'flex-start' }}>
            <div style={{
              transform: `scale(${zoom/100})`,
              transformOrigin: 'top center',
              width: devW,
              transition: 'width .25s',
              boxShadow: variant === 'pro' ? '0 12px 48px rgba(0,0,0,.5)' : '0 8px 28px rgba(0,0,0,.08)',
              borderRadius: variant === 'soft' ? 14 : (device !== 'desktop' ? 16 : 4),
              overflow: 'hidden',
              background: '#fff',
            }}>
              <SchoolCanvas
                theme={theme}
                device={device}
                section={section}
                selectedId={selectedId}
                hoveredId={hoveredId}
                onSelect={setSelectedId}
                onHover={setHoveredId}
              />
            </div>
          </div>

          {/* Floating zoom + device hint */}
          <div style={{
            position: 'absolute', bottom: 10, insetInlineStart: 12,
            background: variant === 'pro' ? '#11151c' : '#fff',
            border: `1px solid ${theme.border}`,
            borderRadius: variant === 'soft' ? 10 : 6,
            padding: '4px 10px',
            fontSize: 11, color: theme.textMute,
            display: 'flex', alignItems: 'center', gap: 8,
            boxShadow: '0 2px 8px rgba(0,0,0,.06)',
            fontFamily: 'ui-monospace, monospace',
          }}>
            <span>{devW}px</span>
            <span style={{ width: 1, height: 10, background: theme.border }} />
            <span>{zoom}%</span>
            <span style={{ width: 1, height: 10, background: theme.border }} />
            <span>{section}</span>
          </div>
        </main>

        {/* PROPERTIES (left side in RTL) */}
        <PropertiesPanel theme={theme} variant={variant} width={variant === 'soft' ? 336 : 320} selectedId={selectedId} />
      </div>

      <SectionsDock theme={theme} variant={variant} section={section} setSection={setSection} />
    </div>
  );
};

window.Editor = Editor;
