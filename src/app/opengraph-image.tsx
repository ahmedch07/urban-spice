import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { SITE_NAME, SITE_TAGLINE } from '@/lib/site';

export const alt = `${SITE_NAME} — pizza, burgers and wings, order online`;
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Picture shown when the site is shared on WhatsApp, Facebook, X and others. */
export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), 'public/logo.png'));
  const logoSrc = `data:image/jpeg;base64,${logo.toString('base64')}`;

  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        gap: 64,
        padding: '0 96px',
        background: 'linear-gradient(135deg, #4a0a18 0%, #78001b 60%, #9a0a2a 100%)',
        color: 'white',
      }}
    >
      <img
        src={logoSrc}
        width={340}
        height={340}
        alt=""
        style={{ borderRadius: 9999, border: '10px solid #d7b56d' }}
      />
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
        <div style={{ fontSize: 34, color: '#d7b56d', letterSpacing: 6, fontWeight: 700 }}>
          ORDER ONLINE
        </div>
        <div style={{ fontSize: 92, fontWeight: 800, lineHeight: 1.05, marginTop: 12 }}>
          {SITE_NAME}
        </div>
        <div style={{ fontSize: 40, marginTop: 20, color: '#f6e6d6' }}>
          Pizza · Burgers · Wings · Pasta
        </div>
        <div style={{ fontSize: 30, marginTop: 28, color: '#e8c9ce' }}>{SITE_TAGLINE}</div>
      </div>
    </div>,
    size,
  );
}
