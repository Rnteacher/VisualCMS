// Properties panel + section dock + small shared bits.

const { useState: useStateP } = React;

// --- Properties panel ---------------------------------------------------

const PropTabs = ['תוכן', 'עיצוב', 'מתקדם'];

const Field = ({ label, children, theme, hint }) => (
  <div style={{ marginBottom: 14 }}>
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
      <label style={{ fontSize: 11.5, color: theme.textMute, fontWeight: 500 }}>{label}</label>
      {hint && <span style={{ fontSize: 10.5, color: theme.textDim }}>{hint}</span>}
    </div>
    {children}
  </div>
);

const TextInput = ({ theme, variant, value, onChange, placeholder, type = 'text', suffix }) => (
  <div style={{ position: 'relative' }}>
    <input
      type={type} value={value} onChange={e => onChange && onChange(e.target.value)} placeholder={placeholder}
      style={{
        width: '100%', boxSizing: 'border-box',
        padding: '8px 10px',
        paddingInlineEnd: suffix ? 32 : 10,
        background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'),
        border: `1px solid ${theme.border}`, borderRadius: variant === 'soft' ? 8 : 5,
        color: theme.text, fontSize: 12.5, fontFamily: 'inherit', outline: 'none',
      }} />
    {suffix && <span style={{ position: 'absolute', insetInlineEnd: 10, top: '50%', transform: 'translateY(-50%)', fontSize: 11, color: theme.textDim }}>{suffix}</span>}
  </div>
);

const ColorSwatch = ({ color, label, theme, variant }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: variant === 'soft' ? '8px 10px' : '6px 8px', background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'), border: `1px solid ${theme.border}`, borderRadius: variant === 'soft' ? 8 : 5 }}>
    <div style={{ width: 22, height: 22, borderRadius: variant === 'soft' ? 6 : 4, background: color, border: '1px solid rgba(0,0,0,.08)', flexShrink: 0 }} />
    <span style={{ fontSize: 11.5, color: theme.text, fontFamily: 'ui-monospace, monospace' }}>{color.toUpperCase()}</span>
    <span style={{ fontSize: 10.5, color: theme.textDim, marginInlineStart: 'auto' }}>{label}</span>
  </div>
);

const SegBtn = ({ active, children, onClick, theme, variant }) => (
  <button onClick={onClick} style={{
    flex: 1,
    padding: '6px 8px',
    background: active ? theme.panelBg : 'transparent',
    color: active ? theme.accent : theme.textMute,
    border: 'none', borderRadius: variant === 'soft' ? 6 : 4,
    fontSize: 11.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
    boxShadow: active ? '0 1px 2px rgba(0,0,0,.06)' : 'none',
    display: 'grid', placeItems: 'center', minHeight: 26,
  }}>{children}</button>
);

const Seg = ({ options, value, onChange, theme, variant }) => (
  <div style={{
    display: 'flex', gap: 2, padding: 3,
    background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#f5f5f4' : '#f3f4f6'),
    border: `1px solid ${theme.border}`,
    borderRadius: variant === 'soft' ? 8 : 5,
  }}>
    {options.map(opt => (
      <SegBtn key={opt.id} active={value === opt.id} onClick={() => onChange(opt.id)} theme={theme} variant={variant}>
        {opt.label}
      </SegBtn>
    ))}
  </div>
);

const Slider = ({ value, min = 0, max = 100, onChange, theme, variant, unit = 'px' }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
    <input type="range" min={min} max={max} value={value} onChange={e => onChange(+e.target.value)}
      style={{ flex: 1, accentColor: theme.accent, height: 4 }} />
    <div style={{
      minWidth: 56, padding: '5px 8px',
      background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'),
      border: `1px solid ${theme.border}`, borderRadius: variant === 'soft' ? 6 : 4,
      fontSize: 11.5, color: theme.text, fontVariantNumeric: 'tabular-nums', textAlign: 'center',
    }}>{value}{unit}</div>
  </div>
);

// Tab content: built per selection. We mock heading element selected.
const PropContent = ({ tab, theme, variant, selectedKind }) => {
  const [size, setSize] = useStateP(46);
  const [weight, setWeight] = useStateP('700');
  const [align, setAlign] = useStateP('start');
  const [lh, setLh] = useStateP(115);
  const [padding, setPadding] = useStateP(16);

  if (tab === 0) return (
    <>
      <Field label="טקסט הכותרת" theme={theme}>
        <textarea defaultValue="חינוך שמצמיח&#10;ילדים סקרנים"
          style={{
            width: '100%', boxSizing: 'border-box', padding: '8px 10px',
            background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'),
            border: `1px solid ${theme.border}`, borderRadius: variant === 'soft' ? 8 : 5,
            color: theme.text, fontSize: 12.5, fontFamily: 'inherit', outline: 'none',
            minHeight: 60, resize: 'vertical', lineHeight: 1.5,
          }}/>
      </Field>
      <Field label="תגית HTML" theme={theme} hint="לקידום SEO">
        <Seg theme={theme} variant={variant} value={'h1'} onChange={()=>{}} options={[
          {id:'h1', label:'H1'}, {id:'h2', label:'H2'}, {id:'h3', label:'H3'}, {id:'h4', label:'H4'},
        ]}/>
      </Field>
      <Field label="קישור" theme={theme}>
        <TextInput theme={theme} variant={variant} value="" placeholder="https://..." />
      </Field>
      <Field label="יישור" theme={theme}>
        <Seg theme={theme} variant={variant} value={align} onChange={setAlign} options={[
          {id:'start', label:'ימין'}, {id:'center', label:'מרכז'}, {id:'end', label:'שמאל'}, {id:'justify', label:'מודגש'},
        ]}/>
      </Field>
    </>
  );

  if (tab === 1) return (
    <>
      <div style={{ marginBottom: 8, fontSize: 10.5, fontWeight: 700, color: theme.textDim, letterSpacing: 0.5, textTransform: 'uppercase' }}>טיפוגרפיה</div>
      <Field label="גופן" theme={theme}>
        <div style={{ display: 'flex', gap: 6 }}>
          <div style={{ flex: 1 }}><TextInput theme={theme} variant={variant} value="Rubik" /></div>
          <div style={{ width: 80 }}>
            <Seg theme={theme} variant={variant} value={weight} onChange={setWeight} options={[
              {id:'400', label:'Reg'}, {id:'700', label:'Bold'},
            ]}/>
          </div>
        </div>
      </Field>
      <Field label="גודל" theme={theme} hint={`${size}px`}>
        <Slider value={size} min={10} max={120} onChange={setSize} theme={theme} variant={variant} />
      </Field>
      <Field label="גובה שורה" theme={theme} hint={`${(lh/100).toFixed(2)}`}>
        <Slider value={lh} min={80} max={250} onChange={setLh} theme={theme} variant={variant} unit="%" />
      </Field>
      <div style={{ marginTop: 16, marginBottom: 8, fontSize: 10.5, fontWeight: 700, color: theme.textDim, letterSpacing: 0.5, textTransform: 'uppercase' }}>צבעים</div>
      <Field label="צבע טקסט" theme={theme}><ColorSwatch theme={theme} variant={variant} color="#0b1220" label="ראשי" /></Field>
      <Field label="צבע ברירת מחדל בריחוף" theme={theme}><ColorSwatch theme={theme} variant={variant} color="#6366f1" label="Hover" /></Field>
      <Field label="ערכת צבעים" theme={theme}>
        <div style={{ display: 'flex', gap: 6 }}>
          {['#6366f1','#0ea5e9','#10b981','#f97316','#ec4899','#0b1220'].map(c => (
            <div key={c} style={{ width: 26, height: 26, borderRadius: variant === 'soft' ? 8 : 4, background: c, cursor: 'pointer', border: c === '#6366f1' ? `2px solid ${theme.text}` : '1px solid rgba(0,0,0,.08)' }} />
          ))}
        </div>
      </Field>
    </>
  );

  // Advanced
  return (
    <>
      <div style={{ marginBottom: 8, fontSize: 10.5, fontWeight: 700, color: theme.textDim, letterSpacing: 0.5, textTransform: 'uppercase' }}>פריסה</div>
      <Field label="מרווח פנימי (Padding)" theme={theme} hint={`${padding}px`}>
        <Slider value={padding} min={0} max={80} onChange={setPadding} theme={theme} variant={variant} />
      </Field>
      <Field label="מרווח חיצוני (Margin)" theme={theme}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
          {['T','R','B','L'].map(s => (
            <div key={s} style={{ position: 'relative' }}>
              <TextInput theme={theme} variant={variant} value="0" />
              <span style={{ position: 'absolute', top: -4, insetInlineStart: 6, fontSize: 9, color: theme.textDim, background: theme.panelBg, padding: '0 3px' }}>{s}</span>
            </div>
          ))}
        </div>
      </Field>
      <Field label="Responsive" theme={theme}>
        <Seg theme={theme} variant={variant} value="desktop" onChange={()=>{}} options={[
          {id:'desktop', label:'Desktop'}, {id:'tablet', label:'Tablet'}, {id:'mobile', label:'Mobile'},
        ]}/>
      </Field>
      <div style={{ marginTop: 16, marginBottom: 8, fontSize: 10.5, fontWeight: 700, color: theme.textDim, letterSpacing: 0.5, textTransform: 'uppercase' }}>אנימציה</div>
      <Field label="כניסה" theme={theme}>
        <Seg theme={theme} variant={variant} value="fade" onChange={()=>{}} options={[
          {id:'none', label:'ללא'}, {id:'fade', label:'דהייה'}, {id:'slide', label:'החלקה'},
        ]}/>
      </Field>
      <Field label="CSS מותאם" theme={theme}>
        <textarea defaultValue=".heading { letter-spacing: -0.5px; }"
          style={{
            width: '100%', boxSizing: 'border-box', padding: '8px 10px',
            background: variant === 'pro' ? '#0b0e14' : (variant === 'soft' ? '#fafafa' : '#f9fafb'),
            border: `1px solid ${theme.border}`, borderRadius: variant === 'soft' ? 8 : 5,
            color: theme.text, fontSize: 11.5, fontFamily: 'ui-monospace, monospace', outline: 'none',
            minHeight: 70, resize: 'vertical',
          }}/>
      </Field>
    </>
  );
};

const PropertiesPanel = ({ theme, variant, width = 320, selectedId, onClose }) => {
  const [tab, setTab] = useStateP(0);
  const selectedLabel = selectedId ? selectedId.replace(/-/g, ' ') : null;

  return (
    <aside style={{
      width, flexShrink: 0,
      background: theme.panelBg,
      borderInlineEnd: `1px solid ${theme.border}`,
      borderInlineStart: variant === 'pro' ? `1px solid ${theme.border}` : 'none',
      display: 'flex', flexDirection: 'column',
      color: theme.text, fontFamily: theme.font,
      boxShadow: variant === 'pro' ? '0 8px 32px rgba(0,0,0,.4)' : 'none',
    }}>
      {/* Header */}
      <div style={{ padding: variant === 'soft' ? '16px 18px 12px' : '14px 14px 10px', borderBottom: `1px solid ${theme.border}` }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
          <h3 style={{ fontSize: 13, fontWeight: 700, margin: 0 }}>הגדרות</h3>
          <div style={{ display: 'flex', gap: 4 }}>
            <button className="tb-btn" title="שכפול"><Icons.Copy size={14} /></button>
            <button className="tb-btn" title="מחיקה"><Icons.Trash size={14} /></button>
          </div>
        </div>
        {selectedId ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', background: theme.accentSoft, borderRadius: variant === 'soft' ? 8 : 5, border: `1px solid ${theme.accent}33` }}>
            <Icons.WHeading size={14} color={theme.accent} />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: theme.text }}>נבחר: כותרת</div>
              <div style={{ fontSize: 10.5, color: theme.textMute, fontFamily: 'ui-monospace, monospace' }}>#{selectedId}</div>
            </div>
          </div>
        ) : (
          <div style={{ padding: '12px 0', fontSize: 12, color: theme.textMute, textAlign: 'center' }}>
            בחר אלמנט בקנבס כדי לערוך
          </div>
        )}
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: `1px solid ${theme.border}`, background: variant === 'pro' ? 'transparent' : 'transparent' }}>
        {PropTabs.map((t, i) => (
          <button key={i} onClick={() => setTab(i)} style={{
            flex: 1, padding: '10px 4px',
            background: 'transparent', border: 'none', cursor: 'pointer',
            color: tab === i ? theme.accent : theme.textMute,
            fontSize: 12, fontWeight: 600, fontFamily: 'inherit',
            borderBottom: `2px solid ${tab === i ? theme.accent : 'transparent'}`,
            marginBottom: -1,
          }}>{t}</button>
        ))}
      </div>

      {/* Content */}
      <div style={{ flex: 1, overflowY: 'auto', padding: variant === 'soft' ? '16px 18px' : '14px 14px', opacity: selectedId ? 1 : 0.4, pointerEvents: selectedId ? 'auto' : 'none' }}>
        <PropContent tab={tab} theme={theme} variant={variant} />
      </div>
    </aside>
  );
};

// --- Sections dock (bottom thumbnails) ----------------------------------

const SectionThumb = ({ theme, variant, kind, name, active, onClick, index }) => {
  // Stylized mini-preview per section kind
  const accent = '#6366f1';
  const inner = (() => {
    if (kind === 'hero') return (
      <div style={{ display: 'flex', height: '100%', gap: 6, padding: 6 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 3, justifyContent: 'center' }}>
          <div style={{ height: 4, width: '50%', background: accent, borderRadius: 1 }} />
          <div style={{ height: 7, background: '#0b1220', borderRadius: 1, width: '90%' }} />
          <div style={{ height: 7, background: '#0b1220', borderRadius: 1, width: '70%' }} />
          <div style={{ height: 3, background: '#94a3b8', borderRadius: 1, marginTop: 3 }} />
          <div style={{ height: 5, width: 30, background: accent, borderRadius: 2, marginTop: 4 }} />
        </div>
        <div style={{ flex: 1, background: `repeating-linear-gradient(135deg, ${accent}33, ${accent}33 3px, ${accent}11 3px, ${accent}11 6px)`, borderRadius: 4 }} />
      </div>
    );
    if (kind === 'about') return (
      <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <div style={{ height: 5, width: '40%', background: '#0b1220', borderRadius: 1 }} />
        <div style={{ height: 3, width: '70%', background: '#94a3b8', borderRadius: 1 }} />
        <div style={{ display: 'flex', gap: 4, marginTop: 4, width: '100%' }}>
          {[0,1,2].map(i => (
            <div key={i} style={{ flex: 1, background: '#f1f5f9', borderRadius: 3, padding: 3, textAlign: 'center' }}>
              <div style={{ height: 6, width: '60%', margin: '0 auto', background: accent, borderRadius: 1 }} />
              <div style={{ height: 2, width: '90%', margin: '3px auto 0', background: '#cbd5e1', borderRadius: 1 }} />
            </div>
          ))}
        </div>
      </div>
    );
    if (kind === 'programs') return (
      <div style={{ padding: 6, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, height: '100%' }}>
        {[0,1,2].map(i => (
          <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 3, padding: 4, display: 'flex', flexDirection: 'column', gap: 2 }}>
            <div style={{ height: 8, width: 8, background: ['#fbbf24','#34d399','#60a5fa'][i], borderRadius: 2 }} />
            <div style={{ height: 3, background: '#0b1220', borderRadius: 1 }} />
            <div style={{ height: 2, background: '#cbd5e1', borderRadius: 1 }} />
            <div style={{ height: 2, background: '#cbd5e1', borderRadius: 1, width: '70%' }} />
          </div>
        ))}
      </div>
    );
    if (kind === 'news') return (
      <div style={{ padding: 6, display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, height: '100%' }}>
        {[0,1,2].map(i => (
          <div key={i} style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ height: 16, background: ['#dbeafe','#fef3c7','#dcfce7'][i] }} />
            <div style={{ padding: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
              <div style={{ height: 2, width: '40%', background: accent, borderRadius: 1 }} />
              <div style={{ height: 3, background: '#0b1220', borderRadius: 1 }} />
            </div>
          </div>
        ))}
      </div>
    );
    if (kind === 'staff') return (
      <div style={{ padding: 6, display: 'flex', gap: 4, alignItems: 'center', height: '100%' }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <div style={{ width: 14, height: 14, borderRadius: '50%', background: ['#fbbf24','#34d399','#60a5fa','#f472b6'][i] }} />
            <div style={{ height: 2, width: '70%', background: '#0b1220', borderRadius: 1 }} />
            <div style={{ height: 2, width: '50%', background: '#94a3b8', borderRadius: 1 }} />
          </div>
        ))}
      </div>
    );
    return (
      <div style={{ padding: 6, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, height: '100%', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          <div style={{ height: 4, background: '#0b1220', borderRadius: 1, width: '60%' }} />
          <div style={{ height: 3, background: '#f1f5f9', borderRadius: 1 }} />
          <div style={{ height: 3, background: '#f1f5f9', borderRadius: 1 }} />
          <div style={{ height: 3, background: '#f1f5f9', borderRadius: 1 }} />
          <div style={{ height: 5, width: 24, background: accent, borderRadius: 2, marginTop: 3 }} />
        </div>
        <div style={{ background: '#f1f5f9', borderRadius: 3, height: '85%' }} />
      </div>
    );
  })();

  const thumbW = variant === 'soft' ? 156 : 132;
  const thumbH = variant === 'soft' ? 92 : 78;
  return (
    <div onClick={onClick} style={{ cursor: 'pointer', flexShrink: 0 }}>
      <div style={{
        width: thumbW, height: thumbH,
        background: '#fff',
        border: `2px solid ${active ? theme.accent : theme.border}`,
        borderRadius: variant === 'soft' ? 10 : 6,
        overflow: 'hidden',
        boxShadow: active ? `0 0 0 3px ${theme.accent}33` : (variant === 'pro' ? 'none' : '0 1px 2px rgba(0,0,0,.04)'),
        position: 'relative',
        transition: 'all .15s',
      }}>
        {inner}
        <div style={{ position: 'absolute', top: 4, insetInlineStart: 4, background: active ? theme.accent : 'rgba(0,0,0,0.55)', color: '#fff', fontSize: 9, fontWeight: 700, padding: '1px 6px', borderRadius: 10, fontVariantNumeric: 'tabular-nums' }}>
          {String(index+1).padStart(2,'0')}
        </div>
      </div>
      <div style={{ marginTop: 6, fontSize: 11, color: active ? theme.text : theme.textMute, fontWeight: active ? 600 : 500, textAlign: 'center' }}>
        {name}
      </div>
    </div>
  );
};

const SectionsDock = ({ theme, variant, section, setSection }) => (
  <div style={{
    background: theme.panelBg,
    borderTop: `1px solid ${theme.border}`,
    flexShrink: 0,
    color: theme.text, fontFamily: theme.font,
  }}>
    <div style={{ padding: variant === 'soft' ? '12px 20px 6px' : '10px 16px 4px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <h3 style={{ fontSize: 12.5, fontWeight: 700, margin: 0 }}>סקשנים בעמוד</h3>
        <span style={{ fontSize: 11, color: theme.textDim }}>{SCHOOL_SECTIONS.length} סקשנים · גרור לסידור</span>
      </div>
      <button style={{
        background: theme.accentSoft, color: theme.accent,
        border: `1px solid ${theme.accent}44`,
        padding: '5px 12px', borderRadius: variant === 'soft' ? 8 : 5,
        fontSize: 11.5, fontWeight: 600, cursor: 'pointer', fontFamily: 'inherit',
        display: 'flex', alignItems: 'center', gap: 4,
      }}>
        <Icons.Plus size={12} />
        סקשן חדש
      </button>
    </div>
    <div style={{
      padding: variant === 'soft' ? '8px 20px 16px' : '6px 16px 12px',
      display: 'flex', gap: variant === 'soft' ? 14 : 10, overflowX: 'auto',
    }}>
      {SCHOOL_SECTIONS.map((s, i) => (
        <SectionThumb key={s.id} theme={theme} variant={variant}
          kind={s.kind} name={s.name} index={i}
          active={section === (s.kind === 'staff' || s.kind === 'contact' ? 'hero' : s.kind) && section === s.kind}
          onClick={() => setSection(s.kind)} />
      ))}
    </div>
  </div>
);

window.PropertiesPanel = PropertiesPanel;
window.SectionsDock = SectionsDock;
