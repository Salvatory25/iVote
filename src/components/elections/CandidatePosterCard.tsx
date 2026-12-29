import { useState } from 'react';
import { Download, Fingerprint, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';

export interface CandidatePosterData {
  fullName: string;
  runningMateName?: string | null;
  photoUrl?: string | null;
  runningMatePhotoUrl?: string | null;
  positionTitle: string;
  electionTitle: string;
  institutionName: string;
  institutionLogoUrl?: string | null;
  ballotNumber?: number;
  registrationNumber?: string | null;
}

/**
 * Studio-quality auto-filled official candidate poster matching iVote's
 * Deep Forest Green (#133D36) + Electric Lime (#D9F95B) identity.
 */
export function CandidatePosterCard({
  data,
  compact = false,
}: {
  data: CandidatePosterData;
  compact?: boolean;
}) {
  const hasRunningMate = Boolean(data.runningMateName);

  return (
    <div
      className={`relative flex w-full flex-col overflow-hidden bg-white select-none ${
        compact ? 'rounded-t-2xl' : 'rounded-2xl border border-border-subtle shadow-lg'
      }`}
    >
      {/* Subtle light diagonal sheen background */}
      <div
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(circle at 20% 20%, #EEF3F1 0%, #FFFFFF 55%, #F4F8F6 100%)',
        }}
      />

      {/* Top Brand Strip: Two Deep Forest Green blocks + Electric Lime Institution Banner */}
      <div className="relative z-10 flex items-stretch gap-1.5 px-3 pt-3">
        <div className="w-3.5 shrink-0 bg-brand-primary" />
        <div className="w-3.5 shrink-0 bg-brand-primary" />
        <div className="flex min-w-0 flex-1 items-center justify-center gap-2 bg-brand-accent px-3 py-1.5">
          {data.institutionLogoUrl ? (
            <img
              src={data.institutionLogoUrl}
              alt={data.institutionName}
              className="h-5 w-5 shrink-0 rounded-sm bg-white object-contain p-0.5"
            />
          ) : null}
          <span className="truncate text-[11px] font-extrabold uppercase tracking-wider text-brand-primary">
            {data.institutionName}
          </span>
        </div>
      </div>

      {/* Giant Bold "VOTE" Backdrop + Crisp Candidate Portrait(s) */}
      <div className={`relative z-10 flex flex-col items-center px-3 pt-2 ${compact ? 'pb-2' : 'pb-3'}`}>
        {/* Giant VOTE typography behind portrait */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1 flex justify-center overflow-hidden"
        >
          <span
            className={`font-black uppercase leading-none tracking-tighter text-brand-primary/90 ${
              compact ? 'text-[76px] sm:text-[84px]' : 'text-[108px] sm:text-[124px]'
            }`}
          >
            VOTE
          </span>
        </div>

        {/* Portrait Showcase (Single or Joint President & Vice Ticket) */}
        <div className={`relative z-10 mt-5 w-full ${compact ? 'h-56 sm:h-60' : 'h-72 sm:h-80'}`}>
          {hasRunningMate ? (
            <div className="grid h-full w-full grid-cols-2 gap-1.5">
              <div className="relative h-full overflow-hidden rounded-xl border-2 border-white bg-surface-muted shadow-md">
                {data.photoUrl ? (
                  <img
                    src={data.photoUrl}
                    alt={data.fullName}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-brand-primary text-2xl font-black text-brand-accent">
                    {data.fullName.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="absolute bottom-1.5 left-1.5 rounded bg-brand-primary/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-brand-accent">
                  Candidate
                </span>
              </div>
              <div className="relative h-full overflow-hidden rounded-xl border-2 border-white bg-surface-muted shadow-md">
                {data.runningMatePhotoUrl ? (
                  <img
                    src={data.runningMatePhotoUrl}
                    alt={data.runningMateName ?? 'Vice'}
                    loading="lazy"
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-brand-navySoft text-2xl font-black text-white">
                    {(data.runningMateName ?? 'VP').slice(0, 2).toUpperCase()}
                  </div>
                )}
                <span className="absolute bottom-1.5 left-1.5 rounded bg-brand-primary/90 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-white">
                  Vice
                </span>
              </div>
            </div>
          ) : (
            <div className="mx-auto h-full w-4/5 overflow-hidden rounded-xl border-2 border-white bg-surface-muted shadow-md">
              {data.photoUrl ? (
                <img
                  src={data.photoUrl}
                  alt={data.fullName}
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-brand-primary text-3xl font-black text-brand-accent">
                  {data.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Bottom Deep Forest Nameplate + Fingerprint Emblem + Electric Lime Position Pill */}
        <div className="relative z-20 -mt-5 w-full">
          <div className="rounded-xl bg-brand-primary px-3.5 pb-4 pt-3 text-white shadow-md">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-brand-accent">
                <Fingerprint className="h-7 w-7" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <p
                  className={`truncate font-black uppercase leading-tight tracking-tight text-white ${
                    compact ? 'text-sm sm:text-base' : 'text-lg sm:text-xl'
                  }`}
                >
                  {data.fullName}
                </p>
                {hasRunningMate ? (
                  <p className="truncate text-xs font-bold uppercase tracking-wide text-brand-accent">
                    &amp; {data.runningMateName} (VICE)
                  </p>
                ) : null}
                <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-white/75">
                  {data.electionTitle}
                  {data.ballotNumber ? ` • #${data.ballotNumber}` : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Electric Lime Position Ribbon */}
          <div className="-mt-2.5 mx-3 rounded-lg bg-brand-accent px-3 py-1 text-center shadow-sm">
            <p className="truncate text-[11px] font-black uppercase tracking-wider text-brand-primary">
              {data.positionTitle}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function loadImageCors(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const boxRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > boxRatio) {
    sw = img.naturalHeight * boxRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / boxRatio;
    sy = 0; // Keep top aligned so faces/heads are never clipped
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export async function downloadCandidatePosterPng(data: CandidatePosterData): Promise<void> {
  const W = 1080;
  const H = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');

  // 1. Clean Light Background
  const bg = ctx.createRadialGradient(W * 0.25, H * 0.2, 80, W * 0.5, H * 0.5, H * 0.9);
  bg.addColorStop(0, '#EEF3F1');
  bg.addColorStop(0.55, '#FFFFFF');
  bg.addColorStop(1, '#F2F7F5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 2. Top Brand Strip (Two Forest Blocks + Lime Institution Bar)
  ctx.fillStyle = '#133D36';
  ctx.fillRect(72, 56, 62, 112);
  ctx.fillRect(154, 56, 62, 112);

  ctx.fillStyle = '#D9F95B';
  ctx.fillRect(236, 56, W - 236, 112);

  // Institution Name inside top lime bar
  ctx.fillStyle = '#133D36';
  ctx.font = '900 38px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.institutionName.toUpperCase(), 236 + (W - 236) / 2, 114, W - 300);

  // 3. Giant "VOTE" Typography Backdrop
  ctx.fillStyle = '#133D36';
  ctx.font = '900 320px Impact, "Arial Black", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText('VOTE', W / 2, 195, W - 80);

  // 4. Candidate Portrait(s)
  const hasRunningMate = Boolean(data.runningMateName);
  const frameY = 365;
  const frameH = 650;

  if (hasRunningMate) {
    const gap = 24;
    const colW = (W - 144 - gap) / 2;
    const boxes = [
      { x: 72, url: data.photoUrl, name: data.fullName, tag: 'CANDIDATE' },
      { x: 72 + colW + gap, url: data.runningMatePhotoUrl, name: data.runningMateName ?? 'VICE', tag: 'VICE' },
    ];
    for (const box of boxes) {
      ctx.save();
      drawRoundedRect(ctx, box.x, frameY, colW, frameH, 28);
      ctx.fillStyle = '#EEF3F1';
      ctx.fill();
      ctx.clip();
      if (box.url) {
        try {
          const img = await loadImageCors(box.url);
          drawCoverTop(ctx, img, box.x, frameY, colW, frameH);
        } catch {
          ctx.fillStyle = '#133D36';
          ctx.fillRect(box.x, frameY, colW, frameH);
        }
      } else {
        ctx.fillStyle = '#133D36';
        ctx.fillRect(box.x, frameY, colW, frameH);
      }
      ctx.restore();

      // White border around portrait
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#FFFFFF';
      drawRoundedRect(ctx, box.x, frameY, colW, frameH, 28);
      ctx.stroke();
    }
  } else {
    const boxW = 680;
    const boxX = (W - boxW) / 2;
    ctx.save();
    drawRoundedRect(ctx, boxX, frameY, boxW, frameH, 32);
    ctx.fillStyle = '#EEF3F1';
    ctx.fill();
    ctx.clip();
    if (data.photoUrl) {
      try {
        const img = await loadImageCors(data.photoUrl);
        drawCoverTop(ctx, img, boxX, frameY, boxW, frameH);
      } catch {
        ctx.fillStyle = '#133D36';
        ctx.fillRect(boxX, frameY, boxW, frameH);
      }
    } else {
      ctx.fillStyle = '#133D36';
      ctx.fillRect(boxX, frameY, boxW, frameH);
    }
    ctx.restore();

    ctx.lineWidth = 10;
    ctx.strokeStyle = '#FFFFFF';
    drawRoundedRect(ctx, boxX, frameY, boxW, frameH, 32);
    ctx.stroke();
  }

  // 5. Bottom Deep Forest Nameplate
  const plateX = 72;
  const plateY = 980;
  const plateW = W - 144;
  const plateH = 220;
  ctx.fillStyle = '#133D36';
  drawRoundedRect(ctx, plateX, plateY, plateW, plateH, 28);
  ctx.fill();

  // Stylized Lime Fingerprint Concentric Arcs Emblem
  const fpX = plateX + 125;
  const fpY = plateY + 108;
  ctx.strokeStyle = '#D9F95B';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let r = 18; r <= 72; r += 13) {
    ctx.beginPath();
    ctx.arc(fpX, fpY, r, Math.PI * 0.85, Math.PI * 2.15);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(fpX, fpY + 10, r - 4, Math.PI * 0.15, Math.PI * 0.72);
    ctx.stroke();
  }

  // Candidate Name + Election Title
  const textX = plateX + 235;
  const maxTextW = plateW - 265;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 56px Inter, Arial, sans-serif';
  ctx.fillText(data.fullName.toUpperCase(), textX, hasRunningMate ? plateY + 68 : plateY + 84, maxTextW);

  if (hasRunningMate) {
    ctx.fillStyle = '#D9F95B';
    ctx.font = '800 34px Inter, Arial, sans-serif';
    ctx.fillText(`& ${(data.runningMateName ?? '').toUpperCase()} (VICE)`, textX, plateY + 122, maxTextW);
  }

  ctx.fillStyle = '#C8D8D4';
  ctx.font = '700 28px Inter, Arial, sans-serif';
  ctx.fillText(
    `${data.electionTitle.toUpperCase()}${data.ballotNumber ? `  •  #${data.ballotNumber}` : ''}`,
    textX,
    hasRunningMate ? plateY + 168 : plateY + 144,
    maxTextW
  );

  // 6. Bottom Electric Lime Position Ribbon
  const pillX = 112;
  const pillY = 1175;
  const pillW = W - 224;
  const pillH = 74;
  ctx.fillStyle = '#D9F95B';
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 18);
  ctx.fill();

  ctx.fillStyle = '#133D36';
  ctx.font = '900 36px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.positionTitle.toUpperCase(), W / 2, pillY + pillH / 2 + 1, pillW - 40);

  // 7. Subtle iVote Footer Credit
  ctx.fillStyle = '#5B6B67';
  ctx.font = '600 22px Inter, Arial, sans-serif';
  ctx.fillText('OFFICIAL CANDIDATE CARD  •  POWERED BY iVOTE', W / 2, 1295);

  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  const slug = data.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  a.href = dataUrl;
  a.download = `${slug || 'candidate'}-ivote-poster.png`;
  a.click();
}

export function CandidatePosterModal({
  data,
  onClose,
}: {
  data: CandidatePosterData;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadCandidatePosterPng(data);
      toast.success('Official campaign poster downloaded (1080×1350 PNG)!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not export poster');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-ink-primary">Official Candidate Poster</h2>
            <p className="text-xs text-ink-secondary">
              Auto-generated in your brand colors — ready for WhatsApp &amp; campus noticeboards
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-secondary hover:bg-surface-muted"
            aria-label="Close poster preview"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <CandidatePosterCard data={data} />

        <div className="mt-4 flex items-center justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
          <Button size="sm" disabled={downloading} onClick={() => void handleDownload()}>
            <Download className="h-4 w-4" />
            {downloading ? 'Generating PNG...' : 'Download Poster (PNG)'}
          </Button>
        </div>
      </div>
    </div>
  );
}
