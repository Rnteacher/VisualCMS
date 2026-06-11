// home-previews.jsx — tiny, stylized visual previews for create-tiles and
// design cards. Pure CSS/div renderings (no real assets) — each preview is a
// little iconographic representation of WHAT that element looks like when
// built. Sized to fill the container; parent sets aspect.

// Color tokens for placeholders (warm, muted, RTL-friendly)
const Pal = {
  ink:    '#1f1b16',
  mute:   '#7a6e60',
  line:   '#e5dfd0',
  paper:  '#ffffff',
  cream:  '#faf7ee',
  band:   '#efe9d8',
  bandHi: '#e6decb',
  accent: '#6366f1',
  pink:   '#ec4899',
  amber:  '#f59e0b',
  teal:   '#0d9488',
  rose:   '#fb7185',
  navy:   '#1e293b',
};

// --- TILE PREVIEWS (12 kinds) ------------------------------------------
// Drawn at a tiny scale so they read as silhouettes. All previews are
// position:absolute inside a position:relative wrapper that fills 100%.

const Block = ({ children, style }) => (
  <div style={{ position: 'absolute', ...style }}>{children}</div>
);

const KindPagePreview = ({ accent = Pal.accent }) => (
  <>
    {/* nav */}
    <Block style={{ inset: '8% 8% auto 8%', height: '7%', background: Pal.paper, borderRadius: 3, border: `1px solid ${Pal.line}`, display: 'flex', alignItems: 'center', padding: '0 6px', gap: 4 }}>
      <div style={{ width: 8, height: 8, borderRadius: 2, background: accent }} />
      <div style={{ flex: 1 }} />
      <div style={{ width: 10, height: 3, background: Pal.line }} />
      <div style={{ width: 10, height: 3, background: Pal.line }} />
      <div style={{ width: 12, height: 5, background: accent, borderRadius: 2 }} />
    </Block>
    {/* hero */}
    <Block style={{ inset: '19% 8% auto 8%', height: '30%', background: Pal.band, borderRadius: 3, padding: 6 }}>
      <div style={{ width: '60%', height: 5, background: Pal.ink, marginBottom: 4, borderRadius: 1 }} />
      <div style={{ width: '40%', height: 3, background: Pal.mute, marginBottom: 6, borderRadius: 1 }} />
      <div style={{ width: 22, height: 7, background: accent, borderRadius: 2 }} />
    </Block>
    {/* 3-cards */}
    <Block style={{ inset: '54% 8% auto 8%', height: '18%', display: 'flex', gap: 4 }}>
      {[0,1,2].map(i => <div key={i} style={{ flex: 1, background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 3 }} />)}
    </Block>
    {/* footer */}
    <Block style={{ inset: 'auto 8% 8% 8%', height: '12%', background: Pal.navy, borderRadius: 3 }} />
  </>
);

const KindSectionPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '0 0 0 0', background: 'repeating-linear-gradient(45deg, rgba(0,0,0,.025) 0 6px, transparent 6px 12px)' }} />
    <Block style={{ inset: '28% 10% 28% 10%', background: Pal.band, borderRadius: 4, padding: '6px 8px' }}>
      <div style={{ width: '50%', height: 5, background: Pal.ink, borderRadius: 1, marginBottom: 4 }} />
      <div style={{ width: '80%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 3 }} />
      <div style={{ width: '60%', height: 3, background: Pal.mute, borderRadius: 1 }} />
    </Block>
    {/* corner labels */}
    <Block style={{ insetInlineStart: '10%', top: '20%', fontSize: 7, color: Pal.mute, fontFamily: 'monospace' }}>section</Block>
  </>
);

const KindHeroPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: 0, background: `linear-gradient(135deg, ${Pal.cream}, ${Pal.band})` }} />
    <Block style={{ insetInlineStart: '8%', top: '20%', width: '46%' }}>
      <div style={{ width: '80%', height: 6, background: Pal.ink, borderRadius: 1, marginBottom: 5 }} />
      <div style={{ width: '90%', height: 6, background: Pal.ink, borderRadius: 1, marginBottom: 8 }} />
      <div style={{ width: '70%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 4 }} />
      <div style={{ width: '60%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 8 }} />
      <div style={{ display: 'flex', gap: 4 }}>
        <div style={{ width: 28, height: 9, background: accent, borderRadius: 2 }} />
        <div style={{ width: 22, height: 9, background: 'transparent', border: `1px solid ${Pal.ink}`, borderRadius: 2 }} />
      </div>
    </Block>
    <Block style={{ insetInlineEnd: '8%', top: '15%', bottom: '15%', width: '32%', background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(45deg, ${accent}33, ${Pal.pink}33)` }} />
      <div style={{ position: 'absolute', insetInlineStart: '20%', top: '25%', width: '60%', height: '50%', borderRadius: '50%', background: `${accent}66` }} />
    </Block>
  </>
);

const KindCtaPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '15% 12% 15% 12%', background: Pal.navy, borderRadius: 4, padding: 8, color: '#fff' }}>
      <div style={{ width: '70%', height: 5, background: '#fff', borderRadius: 1, marginBottom: 4 }} />
      <div style={{ width: '50%', height: 3, background: '#ffffff77', borderRadius: 1, marginBottom: 8 }} />
      <div style={{ width: 36, height: 10, background: accent, borderRadius: 2 }} />
    </Block>
  </>
);

const KindCardPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '8% 20% 8% 20%', background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 4, boxShadow: '0 4px 12px rgba(0,0,0,.04)', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, top: 0, height: '45%', background: `linear-gradient(135deg, ${accent}22, ${Pal.pink}22)` }}>
        <div style={{ position: 'absolute', insetInlineStart: '30%', top: '20%', width: '40%', height: '60%', borderRadius: '50%', background: `${accent}55` }} />
      </div>
      <div style={{ position: 'absolute', insetInlineStart: 8, insetInlineEnd: 8, top: '50%' }}>
        <div style={{ width: '70%', height: 5, background: Pal.ink, borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '90%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />
        <div style={{ width: '60%', height: 3, background: Pal.mute, borderRadius: 1 }} />
      </div>
    </Block>
  </>
);

const KindFormPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '8% 18% 8% 18%', background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 4, padding: 8 }}>
      <div style={{ width: '50%', height: 5, background: Pal.ink, borderRadius: 1, marginBottom: 6 }} />
      {[1,2,3].map(i => (
        <div key={i} style={{ marginBottom: 4 }}>
          <div style={{ width: '30%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />
          <div style={{ width: '100%', height: 7, background: Pal.band, borderRadius: 2 }} />
        </div>
      ))}
      <div style={{ width: '100%', height: 9, background: accent, borderRadius: 2, marginTop: 4 }} />
    </Block>
  </>
);

const KindGalleryPreview = ({ accent = Pal.accent }) => {
  const tones = [`${accent}33`, `${Pal.pink}33`, `${Pal.amber}33`, `${Pal.teal}33`, `${accent}22`, `${Pal.rose}33`, `${Pal.amber}22`, `${Pal.teal}22`];
  return (
    <Block style={{ inset: '10% 10% 10% 10%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gridTemplateRows: '1fr 1fr', gap: 3 }}>
      {tones.map((t, i) => (
        <div key={i} style={{ background: t, borderRadius: 2, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', insetInlineStart: '25%', top: '20%', width: '50%', height: '50%', borderRadius: '50%', background: t.replace('33','66').replace('22','55') }} />
        </div>
      ))}
    </Block>
  );
};

const KindNavPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '40% 6% 40% 6%', background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 3, display: 'flex', alignItems: 'center', padding: '0 6px', gap: 4 }}>
      <div style={{ width: 10, height: 10, borderRadius: 2, background: accent }} />
      <div style={{ width: 18, height: 4, background: Pal.ink, borderRadius: 1 }} />
      <div style={{ flex: 1 }} />
      {['בית','אודות','שירותים','צור קשר'].map((_, i) => <div key={i} style={{ width: 14, height: 3, background: Pal.mute, borderRadius: 1 }} />)}
      <div style={{ width: 18, height: 8, background: accent, borderRadius: 2 }} />
    </Block>
  </>
);

const KindFooterPreview = ({ accent = Pal.accent }) => (
  <>
    <Block style={{ inset: '12% 8% 12% 8%', background: Pal.navy, borderRadius: 4, padding: 8, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
      {[0,1,2,3].map(i => (
        <div key={i}>
          <div style={{ width: '70%', height: 4, background: '#fff', borderRadius: 1, marginBottom: 4 }} />
          {[1,2,3].map(j => <div key={j} style={{ width: '80%', height: 2.5, background: '#ffffff66', borderRadius: 1, marginBottom: 2 }} />)}
        </div>
      ))}
    </Block>
  </>
);

const KindPricingPreview = ({ accent = Pal.accent }) => (
  <Block style={{ inset: '10% 8% 10% 8%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
    {[0,1,2].map(i => (
      <div key={i} style={{
        background: Pal.paper,
        border: `1px solid ${i === 1 ? accent : Pal.line}`,
        borderWidth: i === 1 ? 2 : 1,
        borderRadius: 3, padding: 6, position: 'relative',
      }}>
        <div style={{ width: '50%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '70%', height: 7, background: Pal.ink, borderRadius: 1, marginBottom: 6 }} />
        {[1,2,3].map(j => <div key={j} style={{ width: '80%', height: 2.5, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />)}
        <div style={{ width: '100%', height: 7, background: i === 1 ? accent : 'transparent', border: i === 1 ? 'none' : `1px solid ${Pal.ink}`, borderRadius: 2, marginTop: 4 }} />
      </div>
    ))}
  </Block>
);

const KindFaqPreview = ({ accent = Pal.accent }) => (
  <Block style={{ inset: '10% 12% 10% 12%', display: 'flex', flexDirection: 'column', gap: 3 }}>
    {[0,1,2,3].map(i => (
      <div key={i} style={{ background: Pal.paper, border: `1px solid ${Pal.line}`, borderRadius: 3, padding: '4px 6px', display: 'flex', alignItems: 'center', gap: 4 }}>
        <div style={{ flex: 1, height: 3, background: i === 1 ? Pal.ink : Pal.mute, borderRadius: 1, width: `${60 + i*5}%` }} />
        <div style={{ width: 6, height: 6, borderInlineStart: `1px solid ${Pal.mute}`, borderBottom: `1px solid ${Pal.mute}`, transform: i === 1 ? 'rotate(-45deg)' : 'rotate(45deg)' }} />
      </div>
    ))}
  </Block>
);

const KindBlankPreview = () => (
  <>
    <Block style={{ inset: '12% 12% 12% 12%', background: Pal.paper, border: `2px dashed ${Pal.line}`, borderRadius: 4, display: 'grid', placeItems: 'center' }}>
      <div style={{ fontSize: 22, color: Pal.line, fontWeight: 300 }}>+</div>
    </Block>
  </>
);

const KIND_RENDERERS = {
  page:    KindPagePreview,
  section: KindSectionPreview,
  hero:    KindHeroPreview,
  cta:     KindCtaPreview,
  card:    KindCardPreview,
  form:    KindFormPreview,
  gallery: KindGalleryPreview,
  nav:     KindNavPreview,
  footer:  KindFooterPreview,
  pricing: KindPricingPreview,
  faq:     KindFaqPreview,
  blank:   KindBlankPreview,
};

// Generic "by kind" preview, used by both create tiles and design cards.
const KindPreview = ({ kind, accent }) => {
  const R = KIND_RENDERERS[kind] || KindBlankPreview;
  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden' }}>
      <R accent={accent} />
    </div>
  );
};

// --- DESIGN-SPECIFIC PREVIEWS ------------------------------------------
// Slight variations / "skinned" versions of the kind previews, so the cards
// look like actual designs rather than identical templates.

const DesignPreviews = {
  'page-school': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#fff' }}>
      {/* nav */}
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, top: 0, height: '8%', background: '#fff', borderBottom: `1px solid ${Pal.line}`, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6 }}>
        <div style={{ width: 12, height: 12, borderRadius: 3, background: '#1d4ed8' }} />
        <div style={{ width: 32, height: 4, background: Pal.ink, borderRadius: 1 }} />
        <div style={{ flex: 1 }} />
        {[1,2,3,4].map(i => <div key={i} style={{ width: 14, height: 3, background: Pal.mute, borderRadius: 1 }} />)}
      </div>
      {/* hero band */}
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, top: '8%', height: '32%', background: 'linear-gradient(135deg, #1d4ed8, #6366f1)', padding: 12, color: '#fff' }}>
        <div style={{ width: '40%', height: 5, background: '#ffffffaa', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '70%', height: 8, background: '#fff', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '50%', height: 8, background: '#fff', borderRadius: 1, marginBottom: 8 }} />
        <div style={{ width: 40, height: 11, background: '#fbbf24', borderRadius: 3 }} />
      </div>
      {/* cards */}
      <div style={{ position: 'absolute', insetInlineStart: 12, insetInlineEnd: 12, top: '46%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
        {[Pal.amber, Pal.teal, Pal.rose].map((c, i) => (
          <div key={i} style={{ background: '#fff', border: `1px solid ${Pal.line}`, borderRadius: 3, height: 50, padding: 4 }}>
            <div style={{ width: '100%', height: '50%', background: `${c}33`, borderRadius: 2, marginBottom: 4 }} />
            <div style={{ width: '70%', height: 3, background: Pal.ink, borderRadius: 1, marginBottom: 2 }} />
            <div style={{ width: '90%', height: 2, background: Pal.mute, borderRadius: 1 }} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, bottom: 0, height: '12%', background: '#0f172a' }} />
    </div>
  ),

  'hero-school': () => (
    <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #fbbf24, #f59e0b)' }}>
      <div style={{ position: 'absolute', insetInlineStart: '7%', top: '20%', width: '50%' }}>
        <div style={{ width: '40%', height: 4, background: '#ffffffcc', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '90%', height: 9, background: '#1f1b16', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '70%', height: 9, background: '#1f1b16', borderRadius: 1, marginBottom: 8 }} />
        <div style={{ width: '60%', height: 3, background: '#1f1b16aa', borderRadius: 1, marginBottom: 8 }} />
        <div style={{ width: 36, height: 11, background: '#1f1b16', borderRadius: 3 }} />
      </div>
      <div style={{ position: 'absolute', insetInlineEnd: '6%', top: '15%', bottom: '15%', width: '32%', background: '#fff', borderRadius: 4, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', insetInlineStart: '15%', top: '15%', width: '70%', height: '50%', borderRadius: '50%', background: '#fb7185' }} />
        <div style={{ position: 'absolute', insetInlineStart: '20%', bottom: '15%', width: '60%', height: '20%', background: '#1f1b16', borderRadius: 2 }} />
      </div>
    </div>
  ),

  'form-contact': () => (
    <div style={{ position: 'absolute', inset: 0, background: Pal.cream }}>
      <div style={{ position: 'absolute', inset: '8% 18% 8% 18%', background: '#fff', border: `1px solid ${Pal.line}`, borderRadius: 4, padding: 10, boxShadow: '0 4px 12px rgba(0,0,0,.04)' }}>
        <div style={{ width: '60%', height: 6, background: Pal.ink, borderRadius: 1, marginBottom: 8 }} />
        <div style={{ width: '40%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 10 }} />
        {[ 'שם','אימייל','טלפון' ].map((_, i) => (
          <div key={i} style={{ marginBottom: 5 }}>
            <div style={{ width: '25%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />
            <div style={{ width: '100%', height: 8, background: Pal.band, borderRadius: 2 }} />
          </div>
        ))}
        <div style={{ width: '25%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />
        <div style={{ width: '100%', height: 16, background: Pal.band, borderRadius: 2, marginBottom: 8 }} />
        <div style={{ width: '100%', height: 10, background: '#1d4ed8', borderRadius: 2 }} />
      </div>
    </div>
  ),

  'cta-openday': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#0f172a', padding: 14, color: '#fff' }}>
      <div style={{ position: 'absolute', insetInlineStart: '8%', top: '28%' }}>
        <div style={{ width: 140, height: 8, background: '#fff', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: 110, height: 8, background: '#fff', borderRadius: 1, marginBottom: 6 }} />
        <div style={{ width: 80, height: 3, background: '#ffffff77', borderRadius: 1 }} />
      </div>
      <div style={{ position: 'absolute', insetInlineEnd: '8%', top: '40%', width: 60, height: 16, background: '#fbbf24', borderRadius: 3 }} />
      <div style={{ position: 'absolute', insetInlineEnd: '-15%', top: '-15%', width: '60%', height: '60%', borderRadius: '50%', background: '#fbbf2422' }} />
    </div>
  ),

  'card-teacher': () => (
    <div style={{ position: 'absolute', inset: 0, background: Pal.cream, display: 'grid', placeItems: 'center' }}>
      <div style={{ width: '60%', height: '85%', background: '#fff', border: `1px solid ${Pal.line}`, borderRadius: 6, boxShadow: '0 6px 18px rgba(0,0,0,.06)', padding: 8 }}>
        <div style={{ width: '100%', height: '50%', borderRadius: 4, background: 'linear-gradient(135deg, #fb718533, #fb718566)', position: 'relative', overflow: 'hidden', marginBottom: 6 }}>
          <div style={{ position: 'absolute', insetInlineStart: '30%', top: '20%', width: '40%', height: '60%', borderRadius: '50%', background: '#fb7185' }} />
          <div style={{ position: 'absolute', insetInlineStart: '20%', bottom: 0, width: '60%', height: '30%', background: '#1f1b16' }} />
        </div>
        <div style={{ width: '60%', height: 5, background: Pal.ink, borderRadius: 1, marginBottom: 3 }} />
        <div style={{ width: '40%', height: 3, background: Pal.mute, borderRadius: 1, marginBottom: 6 }} />
        <div style={{ width: '90%', height: 2.5, background: Pal.mute, borderRadius: 1, marginBottom: 2 }} />
        <div style={{ width: '70%', height: 2.5, background: Pal.mute, borderRadius: 1 }} />
      </div>
    </div>
  ),

  'nav-school': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', display: 'grid', placeItems: 'center' }}>
      <div style={{ width: '90%', height: '40%', background: '#fff', border: `1px solid ${Pal.line}`, borderRadius: 4, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6, boxShadow: '0 2px 6px rgba(0,0,0,.04)' }}>
        <div style={{ width: 14, height: 14, borderRadius: 3, background: '#1d4ed8' }} />
        <div style={{ width: 50, height: 5, background: Pal.ink, borderRadius: 1 }} />
        <div style={{ flex: 1 }} />
        {['בית','כיתות','חדשות','צוות','צור קשר'].map((_, i) => (
          <div key={i} style={{ width: 22, height: 3, background: Pal.mute, borderRadius: 1 }} />
        ))}
        <div style={{ width: 36, height: 12, background: '#fbbf24', borderRadius: 3, marginInlineStart: 4 }} />
      </div>
    </div>
  ),

  'gallery-grad': () => (
    <div style={{ position: 'absolute', inset: 8, display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gridTemplateRows: 'repeat(3, 1fr)', gap: 3 }}>
      {['#fb7185','#fbbf24','#0d9488','#6366f1','#ec4899','#f59e0b','#0891b2','#a855f7','#22c55e','#fb7185','#0d9488','#fbbf24'].map((c, i) => (
        <div key={i} style={{ background: `${c}33`, borderRadius: 2, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', inset: '15%', borderRadius: '50%', background: `${c}88` }} />
        </div>
      ))}
    </div>
  ),

  'page-bakery': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#fef3c7' }}>
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, top: 0, height: '8%', background: '#fff', display: 'flex', alignItems: 'center', padding: '0 8px', gap: 4 }}>
        <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#92400e' }} />
        <div style={{ width: 38, height: 4, background: '#92400e', borderRadius: 1 }} />
      </div>
      <div style={{ position: 'absolute', insetInlineStart: 10, insetInlineEnd: 10, top: '14%', height: '30%' }}>
        <div style={{ width: '60%', height: 8, background: '#92400e', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '40%', height: 8, background: '#92400e', borderRadius: 1, marginBottom: 6 }} />
        <div style={{ width: '70%', height: 3, background: '#92400e88', borderRadius: 1 }} />
      </div>
      <div style={{ position: 'absolute', insetInlineStart: 10, insetInlineEnd: 10, top: '50%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 4 }}>
        {['#fb7185','#fbbf24','#ec4899','#f97316'].map((c, i) => (
          <div key={i} style={{ aspectRatio: '1', background: `${c}55`, borderRadius: 4, position: 'relative' }}>
            <div style={{ position: 'absolute', inset: '20%', borderRadius: '50%', background: c }} />
          </div>
        ))}
      </div>
    </div>
  ),

  'section-about': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#ecfeff' }}>
      <div style={{ position: 'absolute', insetInlineStart: '8%', top: '20%', width: '45%' }}>
        <div style={{ width: '40%', height: 3, background: '#0891b2', borderRadius: 1, marginBottom: 4 }} />
        <div style={{ width: '90%', height: 7, background: '#0e7490', borderRadius: 1, marginBottom: 3 }} />
        <div style={{ width: '70%', height: 7, background: '#0e7490', borderRadius: 1, marginBottom: 8 }} />
        {[1,2,3].map(i => <div key={i} style={{ width: `${85 - i*8}%`, height: 3, background: '#0e749088', borderRadius: 1, marginBottom: 3 }} />)}
      </div>
      <div style={{ position: 'absolute', insetInlineEnd: '8%', top: '15%', bottom: '15%', width: '38%', background: '#0d9488', borderRadius: 6, overflow: 'hidden' }}>
        <div style={{ position: 'absolute', insetInlineStart: '-20%', top: '-10%', width: '70%', height: '70%', borderRadius: '50%', background: '#5eead455' }} />
      </div>
    </div>
  ),

  'pricing-lessons': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#fff' }}>
      <div style={{ position: 'absolute', insetInlineStart: 0, insetInlineEnd: 0, top: '6%', textAlign: 'center' }}>
        <div style={{ width: 60, height: 5, background: Pal.ink, borderRadius: 1, margin: '0 auto 4px' }} />
        <div style={{ width: 40, height: 3, background: Pal.mute, borderRadius: 1, margin: '0 auto' }} />
      </div>
      <div style={{ position: 'absolute', insetInlineStart: '8%', insetInlineEnd: '8%', top: '25%', bottom: '8%', display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 5 }}>
        {[0,1,2].map(i => (
          <div key={i} style={{ background: i === 1 ? '#1d4ed8' : '#fff', border: i === 1 ? 'none' : `1px solid ${Pal.line}`, color: i === 1 ? '#fff' : Pal.ink, borderRadius: 4, padding: 6 }}>
            <div style={{ width: '50%', height: 3, background: i === 1 ? '#ffffffaa' : Pal.mute, borderRadius: 1, marginBottom: 4 }} />
            <div style={{ width: '70%', height: 9, background: i === 1 ? '#fff' : Pal.ink, borderRadius: 1, marginBottom: 6 }} />
            {[1,2,3].map(j => <div key={j} style={{ width: '85%', height: 2.5, background: i === 1 ? '#ffffff88' : Pal.mute, borderRadius: 1, marginBottom: 2 }} />)}
            <div style={{ width: '100%', height: 8, background: i === 1 ? '#fbbf24' : 'transparent', border: i === 1 ? 'none' : `1px solid ${Pal.ink}`, borderRadius: 2, marginTop: 4 }} />
          </div>
        ))}
      </div>
    </div>
  ),

  'faq-parents': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#fff', padding: 10 }}>
      <div style={{ width: '50%', height: 5, background: Pal.ink, borderRadius: 1, margin: '0 auto 8px' }} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
        {[
          { open: false, w: 90 },
          { open: true,  w: 95 },
          { open: false, w: 85 },
          { open: false, w: 92 },
          { open: false, w: 80 },
        ].map((row, i) => (
          <div key={i} style={{ background: row.open ? '#eef2ff' : '#fff', border: `1px solid ${row.open ? '#6366f1' : Pal.line}`, borderRadius: 3, padding: '4px 6px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <div style={{ flex: 1, height: 3, background: row.open ? '#3730a3' : Pal.ink, borderRadius: 1, width: `${row.w}%` }} />
              <div style={{ width: 6, height: 6, borderInlineStart: `1px solid ${Pal.mute}`, borderBottom: `1px solid ${Pal.mute}`, transform: row.open ? 'rotate(135deg)' : 'rotate(-45deg)' }} />
            </div>
            {row.open && (
              <>
                <div style={{ width: '90%', height: 2, background: Pal.mute, borderRadius: 1, marginTop: 4 }} />
                <div style={{ width: '70%', height: 2, background: Pal.mute, borderRadius: 1, marginTop: 2 }} />
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  ),

  'footer-school': () => (
    <div style={{ position: 'absolute', inset: 0, background: '#0f172a', padding: 10 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr 1fr 1fr', gap: 8, color: '#fff', height: '70%' }}>
        <div>
          <div style={{ width: 12, height: 12, borderRadius: 3, background: '#fbbf24', marginBottom: 4 }} />
          <div style={{ width: '70%', height: 3, background: '#ffffffaa', borderRadius: 1, marginBottom: 2 }} />
          <div style={{ width: '90%', height: 2, background: '#ffffff66', borderRadius: 1, marginBottom: 2 }} />
          <div style={{ width: '80%', height: 2, background: '#ffffff66', borderRadius: 1 }} />
        </div>
        {[0,1,2].map(i => (
          <div key={i}>
            <div style={{ width: '60%', height: 3, background: '#fff', borderRadius: 1, marginBottom: 4 }} />
            {[1,2,3,4].map(j => <div key={j} style={{ width: `${80 - j*6}%`, height: 2, background: '#ffffff66', borderRadius: 1, marginBottom: 2 }} />)}
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', insetInlineStart: 10, insetInlineEnd: 10, bottom: 6, height: 1, background: '#ffffff22' }} />
    </div>
  ),
};

const DesignPreview = ({ design }) => {
  const Specific = DesignPreviews[design.preview];
  if (Specific) return <Specific />;
  // fall back to a kind-based preview
  return <KindPreview kind={design.kind} accent={Pal.accent} />;
};

window.KindPreview = KindPreview;
window.DesignPreview = DesignPreview;
window.Pal = Pal;
