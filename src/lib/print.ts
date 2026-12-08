import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';

import { getSpecies } from '@/catalog';
import { TYPE_COLORS } from '@/components/reward-art';
import { qrSvg, rewardName, type GameCode } from './codes';

export type PrintLayout = 'mystery' | 'named' | 'illustrated';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/**
 * A4 sheets, 3 x 4 cards per page. Every layout encodes the same QR value; layouts differ only in the
 * printed text. Private notes are never printed.
 */
async function buildHtml(codes: GameCode[], layout: PrintLayout) {
  const cards = await Promise.all(
    codes.map(async (c) => {
      const svg = await qrSvg(c.qr_codes.token, 220);
      const name = rewardName(c);
      const species = c.species_id ? getSpecies(c.species_id) : undefined;
      const art =
        layout === 'illustrated'
          ? `<div class="art" style="background:${species ? TYPE_COLORS[species.types[0]] : '#8C6BB1'}">${species ? species.id : ''}</div>`
          : '';
      const label = layout === 'mystery' ? '' : `<div class="name">${esc(name)}</div>`;
      return `<div class="card">${art}<div class="qr">${svg}</div>${label}<div class="id">${esc(c.qr_codes.short_code)}</div></div>`;
    }),
  );
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
    @page { size: A4; margin: 10mm; }
    body { font-family: -apple-system, Roboto, sans-serif; margin: 0; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6mm; }
    .card { border: 1px dashed #999; border-radius: 4mm; padding: 4mm; height: 62mm; box-sizing: border-box;
            display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2mm;
            break-inside: avoid; page-break-inside: avoid; }
    .qr svg { width: 38mm; height: 38mm; }
    .name { font-weight: 700; font-size: 13pt; }
    .id { font-family: monospace; font-size: 11pt; letter-spacing: 1px; color: #333; }
    .art { width: 12mm; height: 12mm; border-radius: 6mm; color: #fff; font-weight: 800; display: flex;
           align-items: center; justify-content: center; font-size: 9pt; }
  </style></head><body><div class="grid">${cards.join('')}</div></body></html>`;
}

/** Builds a PDF and opens the share sheet (save, send, or print from there). */
export async function printCodes(codes: GameCode[], layout: PrintLayout) {
  const html = await buildHtml(codes, layout);
  const { uri } = await Print.printToFileAsync({ html });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', UTI: 'com.adobe.pdf' });
  } else {
    await Print.printAsync({ uri });
  }
}
