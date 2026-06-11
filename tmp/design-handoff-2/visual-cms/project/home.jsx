// home.jsx — Visual CMS homepage (Canva-style, RTL Hebrew).
// Layout:
//   - top bar: logo + global search + actions + avatar
//   - right sidebar (RTL start): nav + projects + teams
//   - main scroll area:
//       • greeting + featured stripe
//       • "מה תרצי ליצור?" grid of 12 create-tile previews
//       • filter row + design library grid (mix of mine / shared with me)

const { useState, useMemo } = React;

// --- theme tokens, matching the Studio Soft variant in app.jsx ----------
const T = {
  bg:        '#f4f1ea',
  bgAlt:     '#eee8d8',
  panel:     '#ffffff',
  panelAlt:  '#faf7ee',
  border:    '#e8e2d2',
  borderHi:  '#d8d0bb',
  ink:       '#1f1b16',
  mute:      '#7a6e60',
  dim:       '#a89e8a',
  accent:    '#6366f1',
  accentSoft:'#eef2ff',
  accentText:'#4338ca',
  warm:      '#fbbf24',
  radius:    14,
  radiusSm:  10,
  radiusXs:  8,
};

// --- shared scoped styles ----------------------------------------------
const ScopedStyles = () => (
  <style>{`
    .vc-row { display: flex; align-items: center; }
    .vc-link { color: ${T.mute}; text-decoration: none; cursor: pointer; }
    .vc-link:hover { color: ${T.ink}; }

    .vc-nav-item {
      display: flex; align-items: center; gap: 10px;
      padding: 8px 12px; border-radius: ${T.radiusSm}px;
      color: ${T.ink}; cursor: pointer; font-size: 14px; font-weight: 500;
      transition: background .12s;
    }
    .vc-nav-item:hover { background: ${T.bgAlt}; }
    .vc-nav-item.active { background: ${T.accentSoft}; color: ${T.accentText}; }
    .vc-nav-item .count {
      margin-inline-start: auto; font-size: 11px; color: ${T.mute};
      font-feature-settings: 'tnum';
    }
    .vc-nav-item.active .count { color: ${T.accentText}; }

    .vc-side-h {
      font-size: 11px; font-weight: 700; letter-spacing: .04em;
      color: ${T.dim}; text-transform: uppercase;
      padding: 0 12px 6px; margin-top: 18px;
    }

    .vc-tb-btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      height: 36px; padding: 0 12px; border-radius: ${T.radiusSm}px;
      background: ${T.panel}; border: 1px solid ${T.border}; cursor: pointer;
      color: ${T.ink}; font-size: 13px; font-weight: 500;
      transition: background .12s, border-color .12s;
    }
    .vc-tb-btn:hover { background: ${T.bgAlt}; border-color: ${T.borderHi}; }
    .vc-tb-btn.primary { background: ${T.ink}; color: #fff; border-color: ${T.ink}; }
    .vc-tb-btn.primary:hover { background: #0f0c08; }
    .vc-tb-btn.accent  { background: ${T.accent}; color: #fff; border-color: ${T.accent}; }
    .vc-tb-btn.accent:hover  { background: #4f46e5; }

    .vc-icon-btn {
      width: 36px; height: 36px; border-radius: 50%;
      background: transparent; border: none; cursor: pointer;
      display: grid; place-items: center; color: ${T.mute};
      transition: background .12s, color .12s;
    }
    .vc-icon-btn:hover { background: ${T.bgAlt}; color: ${T.ink}; }

    .vc-chip {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 12px; border-radius: 999px;
      background: ${T.panel}; border: 1px solid ${T.border};
      color: ${T.ink}; font-size: 13px; cursor: pointer; font-weight: 500;
      transition: background .12s, border-color .12s, color .12s;
    }
    .vc-chip:hover { border-color: ${T.borderHi}; background: ${T.panelAlt}; }
    .vc-chip.active { background: ${T.ink}; color: #fff; border-color: ${T.ink}; }

    .vc-tab {
      padding: 10px 4px; border-bottom: 2px solid transparent;
      color: ${T.mute}; font-size: 15px; font-weight: 600; cursor: pointer;
      transition: color .12s, border-color .12s;
    }
    .vc-tab:hover { color: ${T.ink}; }
    .vc-tab.active { color: ${T.ink}; border-bottom-color: ${T.ink}; }

    .vc-create-tile {
      position: relative; cursor: pointer;
      border-radius: ${T.radius}px;
      background: ${T.panel};
      border: 1px solid ${T.border};
      transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease;
      overflow: hidden;
    }
    .vc-create-tile:hover {
      transform: translateY(-2px);
      box-shadow: 0 10px 24px rgba(31,27,22,.08);
      border-color: ${T.borderHi};
    }
    .vc-create-tile .preview {
      position: relative; aspect-ratio: 4 / 3;
      background: ${T.panelAlt};
      border-bottom: 1px solid ${T.border};
      overflow: hidden;
    }
    .vc-create-tile .label {
      padding: 10px 12px 12px;
    }

    .vc-design-card {
      position: relative; cursor: pointer;
      border-radius: ${T.radius}px;
      background: ${T.panel};
      border: 1px solid ${T.border};
      transition: transform .15s ease, box-shadow .15s ease, border-color .15s ease;
      overflow: hidden;
    }
    .vc-design-card:hover {
      transform: translateY(-2px);
      box-shadow: 0 12px 28px rgba(31,27,22,.10);
      border-color: ${T.borderHi};
    }
    .vc-design-card .thumb {
      position: relative; aspect-ratio: 3 / 2;
      background: ${T.panelAlt};
      border-bottom: 1px solid ${T.border};
      overflow: hidden;
    }
    .vc-design-card .star {
      position: absolute; top: 10px; insetInlineStart: 10px;
      width: 28px; height: 28px; border-radius: 50%;
      display: grid; place-items: center;
      background: rgba(255,255,255,.92); backdrop-filter: blur(6px);
      border: 1px solid ${T.border}; opacity: 0; transition: opacity .12s;
    }
    .vc-design-card:hover .star,
    .vc-design-card .star.on { opacity: 1; }

    .vc-design-card .menu {
      position: absolute; top: 10px; insetInlineEnd: 10px;
      width: 28px; height: 28px; border-radius: 50%;
      display: grid; place-items: center;
      background: rgba(255,255,255,.92); backdrop-filter: blur(6px);
      border: 1px solid ${T.border};
      opacity: 0; transition: opacity .12s;
    }
    .vc-design-card:hover .menu { opacity: 1; }

    .vc-search {
      display: flex; align-items: center; gap: 8px;
      height: 40px; padding: 0 14px; border-radius: 999px;
      background: ${T.panel}; border: 1px solid ${T.border};
      color: ${T.ink}; transition: background .12s, border-color .12s;
      width: 100%; max-width: 520px;
    }
    .vc-search:focus-within { border-color: ${T.accent}; background: #fff; }
    .vc-search input {
      flex: 1; min-width: 0; border: none; background: transparent; outline: none;
      font: inherit; color: inherit; font-size: 14px;
    }
    .vc-search .kbd {
      font-family: ui-monospace, monospace; font-size: 10.5px;
      color: ${T.dim}; padding: 2px 6px; border: 1px solid ${T.border};
      border-radius: 4px;
    }

    .vc-create-grid {
      display: grid;
      grid-template-columns: repeat(6, minmax(0, 1fr));
      gap: 14px;
    }
    @media (max-width: 1280px) { .vc-create-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
    @media (max-width: 880px)  { .vc-create-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }

    .vc-design-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 18px;
    }
    @media (max-width: 1280px) { .vc-design-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
    @media (max-width: 880px)  { .vc-design-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `}</style>
);

// --- Avatar -------------------------------------------------------------
const Avatar = ({ p, size = 28, ring = false }) => (
  <div title={p.name} style={{
    width: size, height: size, borderRadius: '50%',
    background: p.color, color: '#fff',
    display: 'grid', placeItems: 'center',
    fontSize: Math.round(size * 0.4), fontWeight: 700,
    boxShadow: ring ? `0 0 0 2px ${T.panel}` : 'none',
    flexShrink: 0,
  }}>{p.initials}</div>
);

// --- TOP BAR ------------------------------------------------------------
const TopBar = () => (
  <div style={{
    height: 64, background: T.panel, borderBottom: `1px solid ${T.border}`,
    display: 'flex', alignItems: 'center', padding: '0 20px', gap: 16,
    position: 'sticky', top: 0, zIndex: 20,
  }}>
    {/* brand */}
    <div className="vc-row" style={{ gap: 10 }}>
      <div style={{
        width: 36, height: 36, borderRadius: 10,
        background: T.accent, display: 'grid', placeItems: 'center', color: '#fff',
      }}>
        <Icons.Logo size={20} color="#fff" />
      </div>
      <div>
        <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.1 }}>Visual CMS</div>
        <div style={{ fontSize: 11, color: T.mute }}>בונה אתרים ויזואלי</div>
      </div>
    </div>

    {/* search (centered) */}
    <div style={{ flex: 1, display: 'flex', justifyContent: 'center' }}>
      <div className="vc-search">
        <Icons.Search size={16} color={T.mute} />
        <input placeholder="חיפוש בעיצובים, תבניות, פרויקטים…" />
        <span className="kbd">⌘K</span>
      </div>
    </div>

    {/* right cluster */}
    <div className="vc-row" style={{ gap: 6 }}>
      <button className="vc-tb-btn">
        <Icons.Rocket size={14} />
        שדרגי לפרו
      </button>
      <div style={{ width: 1, height: 24, background: T.border, margin: '0 6px' }} />
      <button className="vc-icon-btn" title="עזרה">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 015 0c0 1.5-2.5 2-2.5 4M12 17.5v.01" />
        </svg>
      </button>
      <button className="vc-icon-btn" title="התראות" style={{ position: 'relative' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18 16v-5a6 6 0 10-12 0v5l-2 2h16zM10 21a2 2 0 004 0" />
        </svg>
        <span style={{ position: 'absolute', top: 6, insetInlineEnd: 6, width: 8, height: 8, borderRadius: '50%', background: '#ef4444', border: `2px solid ${T.panel}` }} />
      </button>
      <Avatar p={PEOPLE.me} size={32} />
    </div>
  </div>
);

// --- SIDEBAR (RTL: start side = right) ---------------------------------
const Sidebar = ({ active, setActive }) => {
  const navItems = [
    { id: 'home',    label: 'דף הבית',         icon: <Icons.Logo size={16} /> },
    { id: 'mine',    label: 'העיצובים שלי',    icon: <Icons.Folder size={16} />, count: 24 },
    { id: 'shared',  label: 'שותפו איתי',      icon: <Icons.Layers size={16} />, count: 8 },
    { id: 'starred', label: 'מסומנים בכוכב',   icon: <Icons.WIcon size={16} />, count: 5 },
    { id: 'trash',   label: 'אשפה',            icon: <Icons.Trash /> },
  ];

  return (
    <aside style={{
      width: 248, flexShrink: 0,
      borderInlineEnd: `1px solid ${T.border}`,
      background: T.panel,
      padding: '18px 12px 24px',
      overflowY: 'auto',
      height: '100%',
    }}>
      <button className="vc-tb-btn accent" style={{ width: '100%', height: 42, fontSize: 14, fontWeight: 600 }}>
        <Icons.Plus size={16} />
        עיצוב חדש
      </button>

      <div style={{ marginTop: 16 }}>
        {navItems.map(it => (
          <div key={it.id} className={`vc-nav-item ${active === it.id ? 'active' : ''}`} onClick={() => setActive(it.id)}>
            {it.icon}
            <span>{it.label}</span>
            {it.count != null && <span className="count">{it.count}</span>}
          </div>
        ))}
      </div>

      <div className="vc-side-h">פרויקטים</div>
      {PROJECTS_SIDEBAR.map(p => (
        <div key={p.id} className="vc-nav-item" style={{ fontWeight: 400 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.dot, display: 'inline-block' }} />
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</span>
          <span className="count">{p.count}</span>
        </div>
      ))}
      <div className="vc-nav-item" style={{ fontWeight: 400, color: T.mute }}>
        <Icons.Plus size={14} />
        <span>פרויקט חדש</span>
      </div>

      <div className="vc-side-h">צוותים</div>
      {TEAMS_SIDEBAR.map(t => (
        <div key={t.id} className="vc-nav-item" style={{ fontWeight: 400 }}>
          <div style={{ width: 18, height: 18, borderRadius: 5, background: T.accentSoft, color: T.accent, display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 700 }}>{t.name[0]}</div>
          <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.name}</span>
          <span className="count">{t.members}</span>
        </div>
      ))}

      {/* storage card */}
      <div style={{
        marginTop: 22, padding: 12, borderRadius: T.radius,
        background: T.bgAlt, border: `1px solid ${T.border}`,
      }}>
        <div style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>אחסון</div>
        <div style={{ height: 6, background: T.panel, borderRadius: 999, overflow: 'hidden', marginBottom: 6 }}>
          <div style={{ height: '100%', width: '34%', background: T.accent, borderRadius: 999 }} />
        </div>
        <div style={{ fontSize: 11, color: T.mute }}>3.4GB מתוך 10GB</div>
      </div>
    </aside>
  );
};

// --- FEATURED STRIPE / GREETING ----------------------------------------
const Greeting = () => (
  <div style={{
    position: 'relative',
    background: 'linear-gradient(135deg, #6366f1 0%, #8b5cf6 45%, #ec4899 100%)',
    borderRadius: 18,
    padding: '26px 32px',
    color: '#fff',
    overflow: 'hidden',
  }}>
    {/* decorative shapes */}
    <div style={{ position: 'absolute', insetInlineEnd: -40, top: -40, width: 200, height: 200, borderRadius: '50%', background: '#ffffff14' }} />
    <div style={{ position: 'absolute', insetInlineEnd: 80, bottom: -60, width: 140, height: 140, borderRadius: '50%', background: '#ffffff10' }} />

    <div style={{ fontSize: 12, fontWeight: 600, letterSpacing: '.08em', textTransform: 'uppercase', opacity: 0.85, marginBottom: 6 }}>
      שלום, יעל 👋
    </div>
    <div style={{ fontSize: 28, fontWeight: 800, lineHeight: 1.2, marginBottom: 6, textWrap: 'pretty' }}>
      מה תרצי לעצב היום?
    </div>
    <div style={{ fontSize: 14, opacity: 0.9, maxWidth: 520, lineHeight: 1.5 }}>
      בנייה ויזואלית של אתרים — כל אזור, באנר, כרטיס וטופס כעיצוב נפרד. שלבי אותם בעמוד שלם בלחיצה אחת.
    </div>

    <div style={{ display: 'flex', gap: 10, marginTop: 18, position: 'relative', zIndex: 1 }}>
      <button className="vc-tb-btn" style={{ background: '#fff', color: T.ink, border: 'none' }}>
        <Icons.Plus size={14} />
        עיצוב מאפס
      </button>
      <button className="vc-tb-btn" style={{ background: 'rgba(255,255,255,.16)', color: '#fff', border: '1px solid rgba(255,255,255,.4)' }}>
        עיון בתבניות
      </button>
    </div>
  </div>
);

// --- CREATE TILES ROW --------------------------------------------------
const CreateTile = ({ tile }) => (
  <div className="vc-create-tile" title={tile.desc}>
    <div className="preview">
      <KindPreview kind={tile.kind} accent={tile.accent} />
      <div style={{
        position: 'absolute', top: 8, insetInlineStart: 8,
        background: 'rgba(255,255,255,.92)', backdropFilter: 'blur(6px)',
        color: tile.accent, fontSize: 10, fontWeight: 700,
        padding: '3px 7px', borderRadius: 4,
        border: `1px solid ${T.border}`,
        fontFamily: 'ui-monospace, monospace',
      }}>{tile.tag}</div>
    </div>
    <div className="label">
      <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2 }}>{tile.name}</div>
      <div style={{ fontSize: 11, color: T.mute, fontFamily: 'ui-monospace, monospace' }}>{tile.size}</div>
    </div>
  </div>
);

const CreateRow = () => (
  <section style={{ marginTop: 28 }}>
    <div className="vc-row" style={{ justifyContent: 'space-between', marginBottom: 14 }}>
      <div>
        <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>מה תרצי ליצור?</div>
        <div style={{ fontSize: 13, color: T.mute }}>בחרי קומפוננטה — כל אחת נפתחת בעורך הויזואלי כעיצוב עצמאי</div>
      </div>
      <button className="vc-tb-btn">
        כל הקומפוננטות
        <Icons.ChevronLeft size={14} />
      </button>
    </div>

    <div className="vc-create-grid">
      {CREATE_TILES.map(t => <CreateTile key={t.id} tile={t} />)}
    </div>
  </section>
);

// --- DESIGN CARD --------------------------------------------------------
const KIND_LABEL = {
  page: 'עמוד', section: 'אזור', hero: 'באנר', cta: 'CTA',
  card: 'כרטיס', form: 'טופס', gallery: 'גלריה', nav: 'ניווט',
  footer: 'פוטר', pricing: 'מחירון', faq: 'שאלות נפוצות', blank: 'מותאם',
};
const KIND_COLOR = {
  page: '#4f46e5', section: '#0891b2', hero: '#db2777', cta: '#ea580c',
  card: '#16a34a', form: '#7c3aed', gallery: '#0d9488', nav: '#475569',
  footer: '#334155', pricing: '#ca8a04', faq: '#9333ea', blank: '#52525b',
};

const DesignCard = ({ design }) => {
  const owner = PEOPLE[design.owner];
  const isShared = !!design.shared;
  const kindColor = KIND_COLOR[design.kind];

  return (
    <div className="vc-design-card">
      <div className="thumb">
        <DesignPreview design={design} />

        {/* kind tag */}
        <div style={{
          position: 'absolute', bottom: 10, insetInlineStart: 10,
          background: 'rgba(255,255,255,.94)', backdropFilter: 'blur(6px)',
          color: kindColor, fontSize: 10, fontWeight: 700,
          padding: '3px 8px', borderRadius: 999,
          border: `1px solid ${T.border}`,
        }}>{KIND_LABEL[design.kind]}</div>

        {/* shared badge */}
        {isShared && (
          <div style={{
            position: 'absolute', bottom: 10, insetInlineEnd: 10,
            background: 'rgba(255,255,255,.94)', backdropFilter: 'blur(6px)',
            fontSize: 10, fontWeight: 600,
            padding: '3px 8px 3px 6px', borderRadius: 999,
            border: `1px solid ${T.border}`, color: T.mute,
            display: 'flex', alignItems: 'center', gap: 4,
          }}>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="7" r="3" /><path d="M2 21v-1a5 5 0 015-5h4a5 5 0 015 5v1" /><circle cx="17" cy="9" r="2.5" /><path d="M22 19a3 3 0 00-3-3h-1" />
            </svg>
            שותף
          </div>
        )}

        {/* star + menu */}
        <button className={`star ${design.starred ? 'on' : ''}`} title={design.starred ? 'הסר מסומן' : 'סמן בכוכב'}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill={design.starred ? T.warm : 'none'} stroke={design.starred ? T.warm : T.mute} strokeWidth="1.6" strokeLinejoin="round">
            <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 16.8 5.8 21.3l2.4-7.4L2 9.4h7.6z" />
          </svg>
        </button>
        <button className="menu" title="פעולות">
          <svg width="14" height="14" viewBox="0 0 24 24" fill={T.mute}>
            <circle cx="5" cy="12" r="1.5" /><circle cx="12" cy="12" r="1.5" /><circle cx="19" cy="12" r="1.5" />
          </svg>
        </button>
      </div>

      <div style={{ padding: '12px 14px 14px' }}>
        <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {design.name}
        </div>
        <div className="vc-row" style={{ gap: 8, fontSize: 11.5, color: T.mute }}>
          <Avatar p={owner} size={18} />
          <span>{isShared ? owner.name : 'אני'}</span>
          <span>·</span>
          <span>{design.edited}</span>
        </div>
        <div style={{ marginTop: 6, fontSize: 11, color: T.dim, fontFamily: 'ui-monospace, monospace' }}>
          {design.project} · {design.size}
        </div>
      </div>
    </div>
  );
};

// --- DESIGNS LIBRARY ---------------------------------------------------
const DesignLibrary = () => {
  const [tab, setTab] = useState('recent');
  const [filter, setFilter] = useState('all');

  const tabs = [
    { id: 'recent', label: 'אחרונים' },
    { id: 'mine',   label: 'שלי' },
    { id: 'shared', label: 'שותפו איתי' },
    { id: 'starred',label: 'מסומנים' },
  ];
  const filters = [
    { id: 'all', label: 'הכל' },
    { id: 'page', label: 'עמודים' },
    { id: 'section', label: 'אזורים' },
    { id: 'hero', label: 'באנרים' },
    { id: 'card', label: 'כרטיסים' },
    { id: 'form', label: 'טפסים' },
    { id: 'cta', label: 'CTA' },
    { id: 'gallery', label: 'גלריות' },
  ];

  const filtered = useMemo(() => {
    let list = DESIGNS;
    if (tab === 'mine')    list = list.filter(d => !d.shared);
    if (tab === 'shared')  list = list.filter(d => d.shared);
    if (tab === 'starred') list = list.filter(d => d.starred);
    if (filter !== 'all')  list = list.filter(d => d.kind === filter);
    return list;
  }, [tab, filter]);

  return (
    <section style={{ marginTop: 36 }}>
      <div className="vc-row" style={{ justifyContent: 'space-between', marginBottom: 8 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, marginBottom: 2 }}>העיצובים שלך</div>
          <div style={{ fontSize: 13, color: T.mute }}>כל מה שיצרת ושותף איתך — מסונכרן בין כל הפרויקטים</div>
        </div>
        <div className="vc-row" style={{ gap: 6 }}>
          <button className="vc-tb-btn">
            <Icons.Settings size={14} />
            תצוגה
          </button>
        </div>
      </div>

      {/* tabs */}
      <div className="vc-row" style={{ gap: 22, borderBottom: `1px solid ${T.border}`, marginBottom: 14 }}>
        {tabs.map(t => (
          <div key={t.id} className={`vc-tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>
            {t.label}
            <span style={{ marginInlineStart: 6, fontSize: 11, color: T.dim, fontWeight: 500 }}>
              {t.id === 'recent'  ? DESIGNS.length
              : t.id === 'mine'   ? DESIGNS.filter(d => !d.shared).length
              : t.id === 'shared' ? DESIGNS.filter(d => d.shared).length
              :                     DESIGNS.filter(d => d.starred).length}
            </span>
          </div>
        ))}
      </div>

      {/* filter chips */}
      <div className="vc-row" style={{ gap: 8, marginBottom: 18, flexWrap: 'wrap' }}>
        {filters.map(f => (
          <div key={f.id} className={`vc-chip ${filter === f.id ? 'active' : ''}`} onClick={() => setFilter(f.id)}>
            {f.label}
          </div>
        ))}
      </div>

      {filtered.length > 0 ? (
        <div className="vc-design-grid">
          {filtered.map(d => <DesignCard key={d.id} design={d} />)}
        </div>
      ) : (
        <div style={{
          padding: '60px 20px', textAlign: 'center',
          background: T.panel, border: `1px dashed ${T.borderHi}`, borderRadius: T.radius,
          color: T.mute, fontSize: 14,
        }}>
          לא נמצאו עיצובים בקטגוריה הזו עדיין.
        </div>
      )}
    </section>
  );
};

// --- APP SHELL ---------------------------------------------------------
const Home = () => {
  const [nav, setNav] = useState('home');
  return (
    <>
      <ScopedStyles />
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: T.bg }}>
        <TopBar />
        <div style={{ flex: 1, display: 'flex', minHeight: 0 }}>
          <Sidebar active={nav} setActive={setNav} />
          <main style={{
            flex: 1, overflow: 'auto',
            padding: '24px 32px 48px',
            maxWidth: '100%',
          }}>
            <div style={{ maxWidth: 1280, margin: '0 auto' }}>
              <Greeting />
              <CreateRow />
              <DesignLibrary />
            </div>
          </main>
        </div>
      </div>
    </>
  );
};

ReactDOM.createRoot(document.getElementById('root')).render(<Home />);
