// App — top-level DesignCanvas presenting three layout/style variations
// of the visual CMS editor.

const { useState: useApp } = React;

const themes = {
  light: {
    name: 'Studio Light',
    bg: '#f3f4f6',
    panelBg: '#ffffff',
    canvasBg: '#e9eaee',
    border: '#e5e7eb',
    borderSoft: '#f3f4f6',
    text: '#0f172a',
    textMute: '#64748b',
    textDim: '#94a3b8',
    accent: '#6366f1',
    accentSoft: '#eef2ff',
    radius: 6,
    font: '"Heebo", "Helvetica Neue", system-ui, sans-serif',
    siteFont: '"Heebo", "Helvetica Neue", system-ui, sans-serif',
    siteAccent: '#1d4ed8',
    siteBorder: '#e5e7eb',
  },
  pro: {
    name: 'Studio Pro',
    bg: '#0b0e14',
    panelBg: '#11151c',
    canvasBg: '#070a10',
    border: '#1f2533',
    borderSoft: '#161b25',
    text: '#e6e9ef',
    textMute: '#9aa3b2',
    textDim: '#5d6675',
    accent: '#818cf8',
    accentSoft: 'rgba(129,140,248,0.14)',
    radius: 4,
    font: '"Heebo", "Helvetica Neue", system-ui, sans-serif',
    siteFont: '"Heebo", "Helvetica Neue", system-ui, sans-serif',
    siteAccent: '#1d4ed8',
    siteBorder: '#e5e7eb',
  },
  soft: {
    name: 'Studio Soft',
    bg: '#f7f4ec',
    panelBg: '#ffffff',
    canvasBg: '#ece6d8',
    border: '#e8e2d2',
    borderSoft: '#f3eee0',
    text: '#1f1b16',
    textMute: '#7a6e60',
    textDim: '#b7ad9c',
    accent: '#6366f1',
    accentSoft: '#eef2ff',
    radius: 10,
    font: '"Rubik", "Heebo", system-ui, sans-serif',
    siteFont: '"Rubik", "Heebo", system-ui, sans-serif',
    siteAccent: '#1d4ed8',
    siteBorder: '#e5e7eb',
  },
};

const App = () => (
  <DesignCanvas initialZoom={0.4}>
    <DCSection id="variants" title="Visual CMS · 3 וריאציות עיצוב" subtitle="עורך ויזואלי בעברית RTL · ליאאוט שונה לכל וריאציה · קליק על אלמנט להחלפת ההגדרות בצד">
      <DCArtboard id="v-light" label="A · Studio Light — לבן נקי, ליאאוט קלאסי" width={1440} height={900}>
        <Editor theme={themes.light} variant="light" />
      </DCArtboard>
      <DCArtboard id="v-pro" label="B · Studio Pro — Dark mode, מסילת אייקונים" width={1440} height={900}>
        <Editor theme={themes.pro} variant="pro" />
      </DCArtboard>
      <DCArtboard id="v-soft" label="C · Studio Soft — חמים בסגנון Canva, פינות מעוגלות" width={1440} height={900}>
        <Editor theme={themes.soft} variant="soft" />
      </DCArtboard>
    </DCSection>
  </DesignCanvas>
);

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
