// Editor — visual CMS editor (Hebrew RTL). Themed via `theme` prop, with
// layout variants controlled by `variant` ("light" | "pro" | "soft").
// Shares SchoolCanvas, WIDGET_CATEGORIES, PAGES, SCHOOL_SECTIONS.

const { useState, useRef, useMemo, useEffect } = React;

// --- helpers ------------------------------------------------------------

const cx = (...xs) => xs.filter(Boolean).join(' ');

// inject per-instance scoped styles for hover/focus on themed UI bits
const useScopedStyle = (id, css) => {
  useEffect(() => {
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = css;
  }, [id, css]);
};

// --- Top toolbar --------------------------------------------------------

const TopToolbar = ({ theme, variant, device, setDevice, zoom, setZoom, undoCount, redoCount, onUndo, onRedo, projectName, savedAt }) => {
  const isDark = variant === 'pro';
  return (
    <div style={{
      height: variant === 'soft' ? 60 : 52,
      background: theme.panelBg,
      borderBottom: `1px solid ${theme.border}`,
      display: 'flex',
      alignItems: 'center',
      padding: variant === 'soft' ? '0 16px' : '0 12px',
      gap: 10,
      flexShrink: 0,
      color: theme.text,
      fontFamily: theme.font,
      position: 'relative',
      zIndex: 10,
    }}>
      {/* App identity + menu */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingInlineEnd: 12, borderInlineEnd: `1px solid ${theme.border}`, height: '100%' }}>
        <div style={{ width: variant === 'soft' ? 36 : 32, height: variant === 'soft' ? 36 : 32, borderRadius: variant === 'soft' ? 10 : 6, background: theme.accent, color: '#fff', display: 'grid', placeItems: 'center' }}>
          <Icons.Logo size={variant === 'soft' ? 20 : 18} color="#fff" />
        </div>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, lineHeight: 1.2 }}>{projectName}</div>
          <div style={{ fontSize: 10.5, color: theme.textMute, display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#10b981', display: 'inline-block' }} />
            נשמר אוטומטית · {savedAt}
          </div>
        </div>
      </div>

      {/* Page selector */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 6px', borderInlineEnd: `1px solid ${theme.border}`, height: '100%' }}>
        <button className="tb-btn" title="תפריט"><Icons.Menu /></button>
        <div style={{
          background: isDark ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f3f4f6'),
          padding: '6px 12px',
          borderRadius: variant === 'soft' ? 10 : 6,
          fontSize: 12.5,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          fontWeight: 500,
          border: `1px solid ${theme.border}`,
        }}>
          <Icons.Folder size={13} color={theme.textMute} />
          <span style={{ color: theme.textMute }}>אתר ביה״ס הראל /</span>
          <span style={{ color: theme.text, fontWeight: 600 }}>דף הבית</span>
          <Icons.ChevronDown size={13} color={theme.textMute} />
        </div>
      </div>

      {/* History */}
      <div style={{ display: 'flex', gap: 2 }}>
        <button className="tb-btn" title="ביטול" disabled={undoCount === 0} onClick={onUndo} style={{ opacity: undoCount === 0 ? 0.35 : 1 }}><Icons.Undo /></button>
        <button className="tb-btn" title="חזרה" disabled={redoCount === 0} onClick={onRedo} style={{ opacity: redoCount === 0 ? 0.35 : 1 }}><Icons.Redo /></button>
      </div>

      <div style={{ flex: 1 }} />

      {/* Device toggle */}
      <div style={{
        display: 'flex',
        background: isDark ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f3f4f6'),
        borderRadius: variant === 'soft' ? 10 : 6,
        padding: 3,
        border: `1px solid ${theme.border}`,
      }}>
        {[
          { id: 'desktop', I: Icons.Desktop },
          { id: 'tablet',  I: Icons.Tablet },
          { id: 'mobile',  I: Icons.Mobile },
        ].map(({ id, I }) => (
          <button key={id} onClick={() => setDevice(id)} className="tb-seg" style={{
            background: device === id ? theme.panelBg : 'transparent',
            color: device === id ? theme.accent : theme.textMute,
            boxShadow: device === id ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
            padding: '6px 12px', borderRadius: variant === 'soft' ? 8 : 4,
            border: 'none', cursor: 'pointer', display: 'grid', placeItems: 'center', fontFamily: 'inherit',
          }}>
            <I />
          </button>
        ))}
      </div>

      <div style={{ flex: 1 }} />

      {/* Zoom */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: theme.textMute }}>
        <button className="tb-btn" onClick={() => setZoom(Math.max(25, zoom - 25))}>−</button>
        <span style={{ minWidth: 44, textAlign: 'center', fontVariantNumeric: 'tabular-nums', color: theme.text, fontWeight: 500 }}>{zoom}%</span>
        <button className="tb-btn" onClick={() => setZoom(Math.min(200, zoom + 25))}>+</button>
      </div>

      {/* Collaborators */}
      <div style={{ display: 'flex', marginInlineStart: 8 }}>
        {[
          { c: '#f97316', n: 'יע' },
          { c: '#10b981', n: 'דנ' },
          { c: '#8b5cf6', n: 'מ׳' },
        ].map((u, i) => (
          <div key={i} title={u.n} style={{
            width: 26, height: 26, borderRadius: '50%', background: u.c, color: '#fff',
            fontSize: 10, fontWeight: 700, display: 'grid', placeItems: 'center',
            border: `2px solid ${theme.panelBg}`, marginInlineStart: -8,
          }}>{u.n}</div>
        ))}
      </div>

      <button className="tb-ghost" style={{
        background: 'transparent', color: theme.text, border: `1px solid ${theme.border}`,
        padding: '7px 14px', borderRadius: variant === 'soft' ? 10 : 6, fontSize: 12.5, fontWeight: 600,
        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
      }}>
        <Icons.Eye />
        תצוגה מקדימה
      </button>

      <button style={{
        background: theme.accent, color: '#fff', border: 'none',
        padding: '8px 18px', borderRadius: variant === 'soft' ? 10 : 6, fontSize: 12.5, fontWeight: 600,
        cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontFamily: 'inherit',
        boxShadow: variant === 'pro' ? `0 0 0 1px ${theme.accent}, 0 0 20px ${theme.accent}55` : '0 1px 2px rgba(0,0,0,.08)',
      }}>
        <Icons.Rocket />
        פרסום
      </button>
    </div>
  );
};

// --- Widgets panel ------------------------------------------------------

const WidgetItem = ({ theme, variant, item, layout = 'grid' }) => {
  const I = Icons[item.icon] || Icons.WText;
  const [drag, setDrag] = useState(false);
  if (layout === 'list') {
    return (
      <div
        draggable
        onDragStart={() => setDrag(true)}
        onDragEnd={() => setDrag(false)}
        className="wg-list"
        style={{
          display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px',
          borderRadius: theme.radius, cursor: 'grab', userSelect: 'none',
          background: drag ? theme.accentSoft : 'transparent',
          border: `1px solid ${drag ? theme.accent : 'transparent'}`,
          color: theme.text,
        }}>
        <div style={{ width: 28, height: 28, borderRadius: 6, background: theme.accentSoft, color: theme.accent, display: 'grid', placeItems: 'center' }}>
          <I size={15} />
        </div>
        <span style={{ fontSize: 12.5 }}>{item.name}</span>
        <div style={{ marginInlineStart: 'auto', opacity: 0.5 }}><Icons.Grip size={12} color={theme.textDim} /></div>
      </div>
    );
  }
  // grid (tile) — used by light + soft
  const tileBg = variant === 'soft' ? '#fafafa' : (variant === 'pro' ? '#161b25' : '#fafafa');
  return (
    <div
      draggable
      onDragStart={() => setDrag(true)}
      onDragEnd={() => setDrag(false)}
      className="wg-tile"
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 6,
        padding: variant === 'soft' ? '14px 6px' : '12px 4px',
        borderRadius: variant === 'soft' ? 12 : 6,
        border: `1px solid ${drag ? theme.accent : theme.border}`,
        background: drag ? theme.accentSoft : tileBg,
        color: theme.text,
        cursor: 'grab',
        userSelect: 'none',
        textAlign: 'center',
        transition: 'all .12s',
      }}>
      <div style={{ color: theme.accent }}><I size={variant === 'soft' ? 22 : 18} /></div>
      <span style={{ fontSize: 11.5, lineHeight: 1.1 }}>{item.name}</span>
    </div>
  );
};

const WidgetsPanel = ({ theme, variant, width = 280 }) => {
  const [open, setOpen] = useState(() => Object.fromEntries(WIDGET_CATEGORIES.map(c => [c.id, c.defaultOpen])));
  const [search, setSearch] = useState('');
  const layout = variant === 'pro' ? 'list' : 'grid';
  const gridCols = variant === 'soft' ? 2 : 3;

  return (
    <aside style={{
      width, flexShrink: 0,
      background: theme.panelBg,
      borderInlineStart: `1px solid ${theme.border}`,
      borderInlineEnd: variant === 'pro' ? `1px solid ${theme.border}` : 'none',
      display: 'flex', flexDirection: 'column',
      color: theme.text, fontFamily: theme.font,
    }}>
      <div style={{ padding: variant === 'soft' ? '18px 18px 12px' : '14px 14px 8px', borderBottom: `1px solid ${theme.border}` }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, margin: 0, letterSpacing: 0.2 }}>וידג׳טים</h3>
          <span style={{ fontSize: 11, color: theme.textMute }}>גרור לקנבס</span>
        </div>
        <div style={{ position: 'relative' }}>
          <div style={{ position: 'absolute', insetInlineStart: 10, top: '50%', transform: 'translateY(-50%)', color: theme.textDim }}>
            <Icons.Search size={14} />
          </div>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="חיפוש וידג׳ט..."
            style={{
              width: '100%', boxSizing: 'border-box',
              padding: variant === 'soft' ? '10px 34px 10px 12px' : '8px 32px 8px 10px',
              background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'),
              border: `1px solid ${theme.border}`,
              borderRadius: variant === 'soft' ? 10 : 6,
              color: theme.text,
              fontSize: 12.5,
              fontFamily: 'inherit',
              outline: 'none',
            }}
          />
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '6px 0' }}>
        {WIDGET_CATEGORIES.map(cat => {
          const items = cat.items.filter(it => !search || it.name.includes(search));
          if (search && items.length === 0) return null;
          const isOpen = open[cat.id] || !!search;
          return (
            <div key={cat.id} style={{ borderBottom: `1px solid ${theme.borderSoft}` }}>
              <button
                onClick={() => setOpen(s => ({ ...s, [cat.id]: !s[cat.id] }))}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  padding: variant === 'soft' ? '14px 18px' : '11px 14px',
                  background: 'transparent', border: 'none', cursor: 'pointer',
                  color: theme.text, fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
                  textAlign: 'start',
                }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 6, height: 6, borderRadius: '50%', background: theme.accent }} />
                  {cat.name}
                  <span style={{ fontSize: 10.5, color: theme.textDim, fontWeight: 400, marginInlineStart: 4 }}>({cat.items.length})</span>
                </span>
                <span style={{ color: theme.textMute, transform: isOpen ? 'rotate(0deg)' : 'rotate(-90deg)', transition: 'transform .15s' }}>
                  <Icons.ChevronDown size={14} />
                </span>
              </button>
              {isOpen && (
                <div style={{
                  padding: layout === 'grid' ? (variant === 'soft' ? '0 14px 16px' : '0 10px 12px') : '0 8px 8px',
                  display: layout === 'grid' ? 'grid' : 'flex',
                  gridTemplateColumns: layout === 'grid' ? `repeat(${gridCols}, 1fr)` : undefined,
                  flexDirection: layout === 'list' ? 'column' : undefined,
                  gap: variant === 'soft' ? 10 : 6,
                }}>
                  {items.map(it => <WidgetItem key={it.id} item={it} theme={theme} variant={variant} layout={layout} />)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
};

window.TopToolbar = TopToolbar;
window.WidgetsPanel = WidgetsPanel;
window.useScopedStyle = useScopedStyle;
