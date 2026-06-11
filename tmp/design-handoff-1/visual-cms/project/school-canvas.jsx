// SchoolCanvas — the live preview of the school website being edited.
// Receives selectedId + onSelect to drive selection / hover outlines.
// Theme prop drives typography & accent inside the preview itself.

const SchoolCanvas = ({ theme, selectedId, hoveredId, onSelect, onHover, device = 'desktop', section = 'hero' }) => {
  const accent = theme.siteAccent || '#1d4ed8';
  const widths = { desktop: '100%', tablet: 820, mobile: 390 };
  const canvasW = widths[device];

  const Block = ({ id, children, style, padded = true, full = false }) => {
    const sel = selectedId === id;
    const hov = hoveredId === id && !sel;
    return (
      <div
        data-block={id}
        onMouseEnter={() => onHover && onHover(id)}
        onMouseLeave={() => onHover && onHover(null)}
        onClick={(e) => { e.stopPropagation(); onSelect && onSelect(id); }}
        style={{
          position: 'relative',
          padding: padded ? (full ? 0 : '8px 12px') : 0,
          cursor: 'pointer',
          outline: sel ? `2px solid ${theme.accent}` : hov ? `1.5px dashed ${theme.accent}` : '1px solid transparent',
          outlineOffset: sel ? 2 : 1,
          borderRadius: 4,
          ...style,
        }}>
        {sel && (
          <div style={{
            position: 'absolute', top: -22, insetInlineStart: -2, background: theme.accent, color: '#fff',
            fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: '4px 4px 0 0',
            letterSpacing: 0.2, lineHeight: 1.3,
          }}>{id}</div>
        )}
        {children}
      </div>
    );
  };

  // Top site navbar — always shown
  const Nav = () => (
    <Block id="navbar" padded={false} style={{ background: '#fff', borderBottom: `1px solid ${theme.siteBorder}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '14px 28px', maxWidth: 1200, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div style={{ width: 36, height: 36, borderRadius: 8, background: accent, color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 14, fontFamily: theme.siteFont }}>ה״ה</div>
          <div style={{ fontWeight: 700, fontSize: 16, fontFamily: theme.siteFont, color: '#111' }}>בית הספר הראל</div>
        </div>
        <div style={{ display: 'flex', gap: 22, fontSize: 14, color: '#374151', fontFamily: theme.siteFont }}>
          <span style={{ color: accent, fontWeight: 600 }}>דף הבית</span>
          <span>אודות</span>
          <span>תוכניות</span>
          <span>חדשות</span>
          <span>צור קשר</span>
        </div>
        <button style={{ background: accent, color: '#fff', border: 'none', padding: '8px 18px', borderRadius: 6, fontSize: 13, fontWeight: 600, fontFamily: theme.siteFont, cursor: 'pointer' }}>הרשמה</button>
      </div>
    </Block>
  );

  // Section variants
  const HeroSection = () => (
    <Block id="hero-section" padded={false} full style={{ background: theme.siteHeroBg || `linear-gradient(135deg, ${accent}11, ${accent}05)`, padding: '60px 28px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', display: 'grid', gridTemplateColumns: device === 'mobile' ? '1fr' : '1fr 1fr', gap: 48, alignItems: 'center' }}>
        <div>
          <Block id="hero-eyebrow" style={{ display: 'inline-block', marginBottom: 12 }}>
            <span style={{ fontSize: 12, color: accent, fontWeight: 600, letterSpacing: 0.5, fontFamily: theme.siteFont, background: '#fff', padding: '4px 10px', borderRadius: 20, border: `1px solid ${accent}33` }}>שנת לימודים תשפ״ו</span>
          </Block>
          <Block id="hero-title">
            <h1 style={{ fontSize: device === 'mobile' ? 32 : 46, lineHeight: 1.15, fontWeight: 800, color: '#0b1220', margin: '0 0 16px', fontFamily: theme.siteFont, letterSpacing: -0.5 }}>
              חינוך שמצמיח<br />ילדים סקרנים
            </h1>
          </Block>
          <Block id="hero-sub">
            <p style={{ fontSize: 16, lineHeight: 1.6, color: '#4b5563', margin: '0 0 24px', fontFamily: theme.siteFont, maxWidth: 460 }}>
              ביה״ס הראל הוא בית חינוך קהילתי עבור ילדי הרצליה, המשלב למידה משמעותית, חקר וחוויה אישית.
            </p>
          </Block>
          <Block id="hero-cta" style={{ display: 'inline-flex', gap: 10 }}>
            <button style={{ background: accent, color: '#fff', border: 'none', padding: '12px 22px', borderRadius: 8, fontSize: 14, fontWeight: 600, fontFamily: theme.siteFont, cursor: 'pointer' }}>קראו עוד</button>
            <button style={{ background: '#fff', color: '#111', border: '1px solid #d1d5db', padding: '12px 22px', borderRadius: 8, fontSize: 14, fontWeight: 600, fontFamily: theme.siteFont, cursor: 'pointer' }}>צרו קשר</button>
          </Block>
        </div>
        <Block id="hero-image" padded={false}>
          <div style={{ aspectRatio: '4/3', borderRadius: 12, background: `repeating-linear-gradient(135deg, ${accent}22, ${accent}22 8px, ${accent}11 8px, ${accent}11 16px)`, display: 'grid', placeItems: 'center', position: 'relative', overflow: 'hidden' }}>
            <div style={{ background: '#fff', padding: '8px 14px', borderRadius: 6, fontFamily: 'ui-monospace, monospace', fontSize: 11, color: '#6b7280', border: '1px dashed #cbd5e1' }}>תמונה ראשית של ביה״ס</div>
            <div style={{ position: 'absolute', bottom: 16, insetInlineStart: 16, background: '#fff', borderRadius: 10, padding: 12, boxShadow: '0 8px 24px rgba(0,0,0,.12)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#fef3c7', display: 'grid', placeItems: 'center', fontSize: 18 }}>🎓</div>
              <div style={{ fontFamily: theme.siteFont }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: '#111' }}>820 תלמידים</div>
                <div style={{ fontSize: 11, color: '#6b7280' }}>מכיתה א׳ עד ו׳</div>
              </div>
            </div>
          </div>
        </Block>
      </div>
    </Block>
  );

  const AboutSection = () => (
    <Block id="about-section" padded={false} full style={{ padding: '60px 28px', background: '#fff' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <Block id="about-title">
          <h2 style={{ fontSize: 32, fontWeight: 800, color: '#0b1220', margin: '0 0 16px', fontFamily: theme.siteFont, textAlign: 'center' }}>על בית הספר שלנו</h2>
        </Block>
        <Block id="about-sub">
          <p style={{ fontSize: 16, color: '#6b7280', textAlign: 'center', maxWidth: 640, margin: '0 auto 40px', lineHeight: 1.6, fontFamily: theme.siteFont }}>
            אנו מאמינים שכל ילד הוא עולם ומלואו. הצוות שלנו פועל יחד עם ההורים והקהילה ליצירת סביבה לימודית עשירה.
          </p>
        </Block>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20 }}>
          {[
            { n: '40+', l: 'שנות פעילות' },
            { n: '95%', l: 'שביעות רצון הורים' },
            { n: '60', l: 'אנשי צוות' },
          ].map((s, i) => (
            <Block id={`about-stat-${i}`} key={i} style={{ background: '#f8fafc', borderRadius: 12, padding: 24, textAlign: 'center' }}>
              <div style={{ fontSize: 36, fontWeight: 800, color: accent, fontFamily: theme.siteFont }}>{s.n}</div>
              <div style={{ fontSize: 14, color: '#4b5563', marginTop: 4, fontFamily: theme.siteFont }}>{s.l}</div>
            </Block>
          ))}
        </div>
      </div>
    </Block>
  );

  const ProgramsSection = () => (
    <Block id="programs-section" padded={false} full style={{ padding: '60px 28px', background: '#f8fafc' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <Block id="prog-title">
          <h2 style={{ fontSize: 32, fontWeight: 800, color: '#0b1220', margin: '0 0 8px', fontFamily: theme.siteFont }}>תוכניות לימוד</h2>
        </Block>
        <Block id="prog-sub">
          <p style={{ fontSize: 15, color: '#6b7280', margin: '0 0 32px', fontFamily: theme.siteFont }}>תוכניות ייחודיות לכל גיל</p>
        </Block>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            { e: '🔬', t: 'מדע וטכנולוגיה', d: 'מעבדות חקר, רובוטיקה ותכנות לכל הכיתות' },
            { e: '🎨', t: 'אמנויות', d: 'תיאטרון, מוסיקה, ציור ופיסול בליווי אמנים' },
            { e: '⚽', t: 'ספורט וחינוך גופני', d: 'מסלול ספורט הישגי וקבוצות נבחרות' },
          ].map((p, i) => (
            <Block id={`prog-card-${i}`} key={i} style={{ background: '#fff', borderRadius: 12, padding: 24, border: '1px solid #e5e7eb' }}>
              <div style={{ fontSize: 28, marginBottom: 10 }}>{p.e}</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#111', marginBottom: 6, fontFamily: theme.siteFont }}>{p.t}</div>
              <div style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.5, fontFamily: theme.siteFont }}>{p.d}</div>
            </Block>
          ))}
        </div>
      </div>
    </Block>
  );

  const NewsSection = () => (
    <Block id="news-section" padded={false} full style={{ padding: '60px 28px', background: '#fff' }}>
      <div style={{ maxWidth: 1100, margin: '0 auto' }}>
        <Block id="news-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
          <h2 style={{ fontSize: 28, fontWeight: 800, color: '#0b1220', margin: 0, fontFamily: theme.siteFont }}>חדשות ואירועים</h2>
          <span style={{ fontSize: 13, color: accent, fontWeight: 600, fontFamily: theme.siteFont }}>לכל החדשות ←</span>
        </Block>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16 }}>
          {[
            { d: '12 ביוני', t: 'טקס סיום שנה תשפ״ו', c: '#dbeafe' },
            { d: '24 ביוני', t: 'תערוכת פרויקטי גמר', c: '#fef3c7' },
            { d: '02 ביולי', t: 'יום הורים', c: '#dcfce7' },
          ].map((n, i) => (
            <Block id={`news-card-${i}`} key={i} style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #e5e7eb' }}>
              <div style={{ height: 140, background: n.c, display: 'grid', placeItems: 'center', fontFamily: 'ui-monospace, monospace', color: '#94a3b8', fontSize: 11 }}>news_image_{i+1}.jpg</div>
              <div style={{ padding: 16, background: '#fff' }}>
                <div style={{ fontSize: 11, color: accent, fontWeight: 600, marginBottom: 6, fontFamily: theme.siteFont }}>{n.d}</div>
                <div style={{ fontSize: 15, fontWeight: 700, color: '#111', fontFamily: theme.siteFont }}>{n.t}</div>
              </div>
            </Block>
          ))}
        </div>
      </div>
    </Block>
  );

  const sections = {
    hero: <HeroSection />,
    about: <AboutSection />,
    programs: <ProgramsSection />,
    news: <NewsSection />,
  };

  // Render: nav + the focused section + a peek of the next one
  return (
    <div style={{ width: canvasW, maxWidth: '100%', margin: '0 auto', background: '#fff', minHeight: '100%', boxShadow: device !== 'desktop' ? '0 0 0 1px #e5e7eb' : 'none', borderRadius: device !== 'desktop' ? 16 : 0, overflow: 'hidden' }}
         onClick={() => onSelect && onSelect(null)}
         dir="rtl">
      <Nav />
      {sections[section] || sections.hero}
    </div>
  );
};

window.SchoolCanvas = SchoolCanvas;
