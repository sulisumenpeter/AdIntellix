import { jsPDF } from 'jspdf';
import {
  buildExecutiveDigest,
  fmtDate,
  formatStructuredItem,
  safeText,
  truncateText,
  type ActionPlanRow,
  type ExecutiveAnalyticsDigest,
  type ExecutiveReportPayload,
  type RankedLabelCount,
} from './executive-analytics';

export * from './executive-analytics';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN_X = 15;
const CONTENT_W = PAGE_W - MARGIN_X * 2; // 180mm
const TOP_CHROME_Y = 14;
const CONTENT_START_Y = 21;
const FOOTER_Y = 285;
const TOTAL_MAIN_PAGES = 5;

type RGB = [number, number, number];

const PALETTE = {
  white: [255, 255, 255] as RGB,
  surface: [248, 250, 252] as RGB, // #F8FAFC
  surfaceAlt: [241, 245, 249] as RGB, // #F1F5F9
  border: [226, 232, 240] as RGB, // #E2E8F0
  navy: [15, 23, 42] as RGB, // #0F172A
  slate: [51, 65, 85] as RGB, // #334155
  muted: [100, 116, 139] as RGB, // #64748B
  accent: [79, 70, 229] as RGB, // #4F46E5 (consistent brand indigo)
  accentSoft: [238, 242, 255] as RGB, // #EEF2FF
  healthy: [5, 150, 105] as RGB, // #059669
  healthySoft: [236, 253, 245] as RGB, // #ECFDF5
  warning: [217, 119, 6] as RGB, // #D97706
  warningSoft: [255, 251, 235] as RGB, // #FFFBEB
  critical: [220, 38, 38] as RGB, // #DC2626
  criticalSoft: [254, 242, 242] as RGB, // #FEF2F2
  neutralBar: [148, 163, 184] as RGB, // #94A3B8
};

function toneColors(tone: 'critical' | 'warning' | 'healthy' | 'neutral'): { fg: RGB; bg: RGB } {
  if (tone === 'critical') return { fg: PALETTE.critical, bg: PALETTE.criticalSoft };
  if (tone === 'warning') return { fg: PALETTE.warning, bg: PALETTE.warningSoft };
  if (tone === 'healthy') return { fg: PALETTE.healthy, bg: PALETTE.healthySoft };
  return { fg: PALETTE.muted, bg: PALETTE.surfaceAlt };
}

function drawChrome(doc: jsPDF, pageNum: number, totalPages: number, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest, isAppendix = false) {
  // Pure white canvas background
  doc.setFillColor(...PALETTE.white);
  doc.rect(0, 0, PAGE_W, PAGE_H, 'F');

  // Subtle top bar accent dot + header text
  doc.setFillColor(...PALETTE.accent);
  doc.circle(MARGIN_X + 1.5, 9.2, 1.4, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.navy);
  doc.text(
    isAppendix ? 'ADINTELLIX  |  TECHNICAL INTELLIGENCE APPENDIX' : 'ADINTELLIX  |  EXECUTIVE INTELLIGENCE BRIEF',
    MARGIN_X + 5,
    10.2
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.muted);
  const rightHdr = truncateText(`${digest.scopeLabel}  •  ${digest.reportingPeriodLabel}`, 85);
  doc.text(rightHdr, PAGE_W - MARGIN_X, 10.2, { align: 'right' });

  doc.setDrawColor(...PALETTE.border);
  doc.setLineWidth(0.3);
  doc.line(MARGIN_X, TOP_CHROME_Y, PAGE_W - MARGIN_X, TOP_CHROME_Y);

  // Subtle footer
  doc.line(MARGIN_X, FOOTER_Y - 4, PAGE_W - MARGIN_X, FOOTER_Y - 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...PALETTE.muted);
  doc.text(
    isAppendix
      ? `Supporting Technical Records • Scope: ${truncateText(safeText(payload.project.name), 36)}`
      : 'Confidential — Prepared for Executive Leadership  •  Detailed records available in Appendix PDF',
    MARGIN_X,
    FOOTER_Y
  );
  doc.text(`Page ${pageNum} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y, { align: 'right' });
}

function drawPageTitle(
  doc: jsPDF,
  kicker: string,
  title: string,
  subtitle: string,
  y: number
): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.accent);
  doc.text(kicker.toUpperCase(), MARGIN_X, y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...PALETTE.navy);
  doc.text(title, MARGIN_X, y + 6.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.muted);
  const subLines = doc.splitTextToSize(subtitle, CONTENT_W) as string[];
  doc.text(subLines.slice(0, 2), MARGIN_X, y + 12.6);

  return y + 13 + Math.min(subLines.length, 2) * 4.2 + 3;
}

function drawNarrativeBox(
  doc: jsPDF,
  label: string,
  bodyText: string,
  y: number,
  accent: RGB = PALETTE.accent,
  bg: RGB = PALETTE.surface
): number {
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const lines = (doc.splitTextToSize(safeText(bodyText), CONTENT_W - 12) as string[]).slice(0, 4);
  const boxH = 11 + lines.length * 4.4;

  doc.setFillColor(...bg);
  doc.setDrawColor(...PALETTE.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 2, 2, 'FD');

  doc.setFillColor(...accent);
  doc.rect(MARGIN_X, y, 2.2, boxH, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...accent);
  doc.text(label.toUpperCase(), MARGIN_X + 6, y + 5.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.slate);
  doc.text(lines, MARGIN_X + 6, y + 11);

  return y + boxH + 5;
}

function drawKpiCardsRow(
  doc: jsPDF,
  cards: { label: string; value: string; note: string; tone?: RGB }[],
  y: number,
  cardHeight = 25
): number {
  const gap = 4;
  const colW = (CONTENT_W - gap * (cards.length - 1)) / cards.length;

  cards.forEach((card, idx) => {
    const x = MARGIN_X + idx * (colW + gap);
    doc.setFillColor(...PALETTE.surface);
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, y, colW, cardHeight, 2, 2, 'FD');

    const topAccent = card.tone || PALETTE.accent;
    doc.setFillColor(...topAccent);
    doc.rect(x, y, colW, 1.4, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...PALETTE.muted);
    doc.text(truncateText(card.label.toUpperCase(), 24), x + 4, y + 6.5);

    doc.setFont('helvetica', 'bold');
    const isLongVal = card.value.length > 12;
    doc.setFontSize(isLongVal ? 11.5 : 15);
    doc.setTextColor(...PALETTE.navy);
    doc.text(truncateText(card.value, 20), x + 4, y + 14.5);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.muted);
    const noteLines = (doc.splitTextToSize(card.note, colW - 8) as string[]).slice(0, 2);
    doc.text(noteLines, x + 4, y + 19.8);
  });

  return y + cardHeight + 6;
}

function drawHorizontalBarChart(
  doc: jsPDF,
  opts: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    emptyMessage: string;
    items: RankedLabelCount[];
    barColor?: RGB;
  }
) {
  const { x, y, width, height, title, emptyMessage, items, barColor = PALETTE.accent } = opts;

  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, width, height, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.navy);
  doc.text(title, x + 5, y + 7);

  if (items.length === 0) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.setTextColor(...PALETTE.muted);
    const lines = doc.splitTextToSize(emptyMessage, width - 10) as string[];
    doc.text(lines, x + 5, y + 18);
    return;
  }

  const maxCount = Math.max(...items.map((i) => i.count), 1);
  const trackW = width - 10;
  let rowY = y + 13.5;
  const maxRows = Math.min(items.length, 5);
  const rowStep = Math.min(13.5, (height - 17) / Math.max(maxRows, 1));

  for (let i = 0; i < maxRows; i += 1) {
    const item = items[i];
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...PALETTE.slate);
    const labelText = item.category
      ? `[${item.category}] ${truncateText(item.label, 30)}`
      : truncateText(item.label, 36);
    doc.text(labelText, x + 5, rowY);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(...PALETTE.muted);
    doc.text(item.displayValue ?? `${item.count} (${item.sharePct}%)`, x + width - 5, rowY, { align: 'right' });

    const barY = rowY + 1.8;
    doc.setFillColor(...PALETTE.surfaceAlt);
    doc.roundedRect(x + 5, barY, trackW, 3.6, 1, 1, 'F');

    if (item.count > 0) {
      const fillW = Math.max(2.5, (item.count / maxCount) * trackW);
      doc.setFillColor(...barColor);
      doc.roundedRect(x + 5, barY, fillW, 3.6, 1, 1, 'F');
    }

    rowY += rowStep;
  }
}

function drawDonutSector(
  doc: jsPDF,
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
  color: RGB
) {
  const sweep = endDeg - startDeg;
  if (sweep <= 0.1) return;
  const steps = Math.max(8, Math.ceil(sweep / 4));
  const points: [number, number][] = [];
  for (let i = 0; i <= steps; i += 1) {
    const rad = ((startDeg + (sweep * i) / steps) * Math.PI) / 180;
    points.push([cx + radius * Math.cos(rad), cy + radius * Math.sin(rad)]);
  }

  const vectors: [number, number][] = [];
  vectors.push([points[0][0] - cx, points[0][1] - cy]);
  for (let i = 1; i < points.length; i += 1) {
    vectors.push([points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]]);
  }
  vectors.push([cx - points[points.length - 1][0], cy - points[points.length - 1][1]]);

  doc.setFillColor(...color);
  doc.lines(vectors, cx, cy, [1, 1], 'F', true);
}

function drawCreativeHealthDonut(
  doc: jsPDF,
  x: number,
  y: number,
  width: number,
  height: number,
  digest: ExecutiveAnalyticsDigest['creativeHealth']
) {
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, width, height, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Creative Health Distribution', x + 5, y + 7);

  const cx = x + width / 2;
  const cy = y + 34;
  const outerR = 20;
  const innerR = 12;

  if (digest.totalEvaluated === 0) {
    doc.setFillColor(...PALETTE.surfaceAlt);
    doc.circle(cx, cy, outerR, 'F');
    doc.setFillColor(...PALETTE.white);
    doc.circle(cx, cy, innerR, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...PALETTE.muted);
    doc.text('Not yet', cx, cy - 0.8, { align: 'center' });
    doc.text('analyzed', cx, cy + 3.2, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text('Run creative lifecycle evaluation to chart asset health.', x + 6, y + 63);
    return;
  }

  const slices: { label: string; count: number; pctVal: number; color: RGB }[] = [
    { label: 'Healthy', count: digest.healthyCount, pctVal: digest.healthyPct, color: PALETTE.healthy },
    { label: 'Needs Attention', count: digest.attentionCount, pctVal: digest.attentionPct, color: PALETTE.warning },
    { label: 'Fatigued', count: digest.fatiguedCount, pctVal: digest.fatiguedPct, color: PALETTE.critical },
  ];

  // Start at top (-90 degrees)
  let angle = -90;
  const total = Math.max(digest.totalEvaluated, 1);
  for (const s of slices) {
    if (s.count <= 0) continue;
    const sweep = (s.count / total) * 360;
    if (sweep >= 359.5) {
      doc.setFillColor(...s.color);
      doc.circle(cx, cy, outerR, 'F');
    } else {
      drawDonutSector(doc, cx, cy, outerR, angle, angle + sweep, s.color);
    }
    angle += sweep;
  }

  doc.setFillColor(...PALETTE.white);
  doc.circle(cx, cy, innerR, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...PALETTE.navy);
  doc.text(String(digest.totalEvaluated), cx, cy + 0.5, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.8);
  doc.setTextColor(...PALETTE.muted);
  doc.text('EVALUATED', cx, cy + 4.5, { align: 'center' });

  // Clean vertical legend underneath donut
  let ly = y + 61;
  for (const s of slices) {
    doc.setFillColor(...s.color);
    doc.roundedRect(x + 7, ly - 2.6, 3, 3, 0.5, 0.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...PALETTE.slate);
    doc.text(s.label, x + 12.5, ly);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...PALETTE.muted);
    doc.text(`${s.count} (${s.pctVal}%)`, x + width - 7, ly, { align: 'right' });
    ly += 5.5;
  }
}

// ---------------------------------------------------------------------------
// PAGE 1: THE EXECUTIVE BRIEF (Understandable in < 60 seconds)
// ---------------------------------------------------------------------------
function renderPage1ExecutiveBrief(doc: jsPDF, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest) {
  drawChrome(doc, 1, TOTAL_MAIN_PAGES, payload, digest);

  let y = CONTENT_START_Y;
  y = drawPageTitle(
    doc,
    'Page 1  •  Executive Brief',
    'Executive Marketing & Competitive Intelligence Report',
    `Reporting Scope: ${digest.scopeLabel}   |   Reporting Period: ${digest.reportingPeriodLabel}`,
    y
  );

  // Overall Marketing Intelligence Status Banner
  const statusPalette = toneColors(digest.overallStatus.tone);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  const statusLines = (doc.splitTextToSize(digest.overallStatus.narrative, CONTENT_W - 12) as string[]).slice(0, 3);
  const statusH = 19 + statusLines.length * 4.3;

  doc.setFillColor(...statusPalette.bg);
  doc.setDrawColor(...PALETTE.border);
  doc.setLineWidth(0.3);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, statusH, 2.5, 2.5, 'FD');

  // Badge pill
  doc.setFillColor(...statusPalette.fg);
  doc.roundedRect(MARGIN_X + 5, y + 4.5, 38, 5.5, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...PALETTE.white);
  doc.text(digest.overallStatus.badge, MARGIN_X + 24, y + 8.3, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...PALETTE.navy);
  doc.text(truncateText(digest.overallStatus.headline, 76), MARGIN_X + 46, y + 8.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.slate);
  doc.text(statusLines, MARGIN_X + 5, y + 15.5);

  y += statusH + 6;

  // 4 Large Readable Plain-Language KPI Cards
  const m = payload.metrics;
  const competitorsCount = digest.competitive.advertiserBreakdown.length;
  const compValue = payload.ads.length > 0 ? `${payload.ads.length} Ads` : 'Data not avail.';
  const compNote =
    payload.ads.length > 0
      ? `Across ${competitorsCount} competitor(s)`
      : 'No competitor ads tracked';

  const healthValue =
    digest.creativeHealth.totalEvaluated > 0
      ? `${digest.creativeHealth.healthyPct}% Healthy`
      : 'Not analyzed';
  const healthNote =
    digest.creativeHealth.totalEvaluated > 0
      ? `${digest.creativeHealth.fatiguedCount} fatigued, ${digest.creativeHealth.attentionCount} attention`
      : 'Creative lifecycle not scored';

  const leadValue =
    digest.leadQuality.totalLeads > 0
      ? `${digest.leadQuality.highPotentialCount} High-Fit`
      : 'Data not avail.';
  const leadNote =
    digest.leadQuality.totalLeads > 0
      ? `${digest.leadQuality.highPotentialPct}% of ${digest.leadQuality.totalLeads} evaluated leads`
      : 'No leads imported yet';

  const searchValue =
    m.googleAdsConnectionsCount === 0 && m.totalSearchTerms === 0
      ? 'Not connected'
      : m.totalSearchTerms === 0
        ? 'Not analyzed'
        : `$${m.wastedSpend.toFixed(0)} Waste`;
  const searchNote =
    m.googleAdsConnectionsCount === 0 && m.totalSearchTerms === 0
      ? 'Google Ads account disconnected'
      : m.totalSearchTerms === 0
        ? 'No search terms imported yet'
        : `${m.wastedTermsCount} of ${m.totalSearchTerms} terms flagged`;

  y = drawKpiCardsRow(
    doc,
    [
      { label: 'Competitors Tracked', value: compValue, note: compNote, tone: PALETTE.accent },
      {
        label: 'Creative Health',
        value: healthValue,
        note: healthNote,
        tone:
          digest.creativeHealth.fatiguedCount > digest.creativeHealth.healthyCount
            ? PALETTE.critical
            : digest.creativeHealth.totalEvaluated > 0
              ? PALETTE.healthy
              : PALETTE.neutralBar,
      },
      {
        label: 'High-Potential Leads',
        value: leadValue,
        note: leadNote,
        tone: digest.leadQuality.totalLeads > 0 ? PALETTE.healthy : PALETTE.neutralBar,
      },
      {
        label: 'Paid Search Spend',
        value: searchValue,
        note: searchNote,
        tone: m.wastedSpend > 0 ? PALETTE.warning : PALETTE.neutralBar,
      },
    ],
    y,
    27
  );

  // Two-column Executive Decision Grid: Top Findings vs. Top Risks & Opportunities
  const colGap = 6;
  const colW = (CONTENT_W - colGap) / 2;
  const gridH = 98;

  // Left card: Most Important Findings
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, colW, gridH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Most Important Findings', MARGIN_X + 5, y + 7.5);

  let fy = y + 14;
  for (const finding of digest.keyFindings.slice(0, 5)) {
    doc.setFillColor(...PALETTE.accent);
    doc.circle(MARGIN_X + 6.5, fy - 1.1, 1, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(...PALETTE.slate);
    const lines = (doc.splitTextToSize(finding, colW - 14) as string[]).slice(0, 3);
    doc.text(lines, MARGIN_X + 10, fy);
    fy += lines.length * 4 + 3.4;
    if (fy > y + gridH - 5) break;
  }

  // Right card: Top 3 Opportunities & Risks
  const rx = MARGIN_X + colW + colGap;
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(rx, y, colW, gridH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Key Opportunities & Risks', rx + 5, y + 7.5);

  let ry = y + 14;
  for (const item of digest.risksAndOpportunities.slice(0, 3)) {
    const isRisk = item.kind === 'Risk';
    const pillFg = isRisk ? PALETTE.critical : PALETTE.healthy;
    const pillBg = isRisk ? PALETTE.criticalSoft : PALETTE.healthySoft;

    doc.setFillColor(...pillBg);
    doc.roundedRect(rx + 5, ry - 3.4, 21, 4.6, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(...pillFg);
    doc.text(item.kind.toUpperCase(), rx + 15.5, ry - 0.3, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.slate);
    const rLines = (doc.splitTextToSize(item.text, colW - 10) as string[]).slice(0, 3);
    doc.text(rLines, rx + 5, ry + 4.4);
    ry += 5.5 + rLines.length * 4.2 + 5;
  }

  y += gridH + 6;

  // Recommended Management Actions Strip (Bottom of Page 1)
  const actionBoxH = Math.max(46, FOOTER_Y - 10 - y);
  doc.setFillColor(...PALETTE.surface);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, actionBoxH, 2.5, 2.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.8);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Recommended Management Actions (Next 14 Days)', MARGIN_X + 5, y + 7.5);

  let ay = y + 14;
  digest.immediateDecisions.slice(0, 3).forEach((decision, idx) => {
    doc.setFillColor(...PALETTE.accent);
    doc.circle(MARGIN_X + 7.5, ay - 1, 2.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...PALETTE.white);
    doc.text(String(idx + 1), MARGIN_X + 7.5, ay - 0.1, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.7);
    doc.setTextColor(...PALETTE.slate);
    const dLines = (doc.splitTextToSize(decision, CONTENT_W - 18) as string[]).slice(0, 2);
    doc.text(dLines, MARGIN_X + 13, ay);
    ay += dLines.length * 4.2 + 3.5;
  });
}

// ---------------------------------------------------------------------------
// PAGE 2: COMPETITIVE INTELLIGENCE
// ---------------------------------------------------------------------------
function renderPage2Competitive(doc: jsPDF, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest) {
  doc.addPage();
  drawChrome(doc, 2, TOTAL_MAIN_PAGES, payload, digest);

  let y = CONTENT_START_Y;
  y = drawPageTitle(
    doc,
    'Page 2  •  Competitive Intelligence',
    'Competitor Advertising Activity & Messaging Themes',
    'Monitored advertisers, recurring value propositions, offers, and white-space differentiation opportunities',
    y
  );

  y = drawNarrativeBox(doc, 'Executive Interpretation', digest.competitive.narrative, y);

  // Side-by-side visual charts
  const chartGap = 6;
  const chartW = (CONTENT_W - chartGap) / 2;
  const chartH = 84;

  drawHorizontalBarChart(doc, {
    x: MARGIN_X,
    y,
    width: chartW,
    height: chartH,
    title: 'Monitored Competitors (Ad Volume)',
    emptyMessage: 'Data not available — ingest competitor creatives to monitor advertiser share.',
    items: digest.competitive.advertiserBreakdown,
    barColor: PALETTE.accent,
  });

  drawHorizontalBarChart(doc, {
    x: MARGIN_X + chartW + chartGap,
    y,
    width: chartW,
    height: chartH,
    title: 'Top Advertising Messages, Offers & CTAs',
    emptyMessage:
      payload.ads.length > 0
        ? 'Not yet analyzed — run creative pattern analysis to rank competitor themes.'
        : 'Data not available — no competitor ad copy available yet.',
    items: digest.competitive.topMessagesAndOffers,
    barColor: [99, 102, 241],
  });

  y += chartH + 6;

  // What Competitors Emphasize vs. Differentiation Opportunity (2 cards)
  const cardW = (CONTENT_W - chartGap) / 2;
  const cardH = 44;

  doc.setFillColor(...PALETTE.surface);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, cardW, cardH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.navy);
  doc.text('What Competitors Are Emphasizing', MARGIN_X + 5, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...PALETTE.slate);
  const emphLines = (doc.splitTextToSize(digest.competitive.whatCompetitorsEmphasize, cardW - 10) as string[]).slice(0, 6);
  doc.text(emphLines, MARGIN_X + 5, y + 13.5);

  const dx = MARGIN_X + cardW + chartGap;
  doc.setFillColor(...PALETTE.accentSoft);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(dx, y, cardW, cardH, 2, 2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.accent);
  doc.text('Differentiation Opportunity', dx + 5, y + 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.6);
  doc.setTextColor(...PALETTE.navy);
  const diffLines = (doc.splitTextToSize(digest.competitive.differentiationOpportunity, cardW - 10) as string[]).slice(0, 6);
  doc.text(diffLines, dx + 5, y + 13.5);

  y += cardH + 6;

  // Top 5 Significant Findings Card
  const findingsH = Math.max(48, FOOTER_Y - 10 - y);
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, findingsH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Top Competitive Findings & Notable Activity', MARGIN_X + 5, y + 7.5);

  let cy = y + 14;
  digest.competitive.topFindings.slice(0, 5).forEach((item, idx) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.3);
    doc.setTextColor(...PALETTE.accent);
    doc.text(`${idx + 1}.`, MARGIN_X + 5, cy);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...PALETTE.slate);
    const fLines = (doc.splitTextToSize(item, CONTENT_W - 16) as string[]).slice(0, 2);
    doc.text(fLines, MARGIN_X + 11, cy);
    cy += fLines.length * 4.1 + 3.2;
  });
}

// ---------------------------------------------------------------------------
// PAGE 3: ADVERTISING CREATIVE HEALTH
// ---------------------------------------------------------------------------
function renderPage3CreativeHealth(doc: jsPDF, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest) {
  doc.addPage();
  drawChrome(doc, 3, TOTAL_MAIN_PAGES, payload, digest);

  let y = CONTENT_START_Y;
  y = drawPageTitle(
    doc,
    'Page 3  •  Advertising Creative Health',
    'Creative Lifecycle Condition & Refresh Priorities',
    'System-generated creative fatigue indicators separated clearly from verified campaign conversion outcomes',
    y
  );

  const ch = digest.creativeHealth;
  y = drawNarrativeBox(
    doc,
    'Executive Interpretation (System Assessment vs. Live Results)',
    ch.narrative,
    y,
    ch.fatiguedCount > ch.healthyCount && ch.totalEvaluated > 0 ? PALETTE.warning : PALETTE.accent
  );

  // Left: Donut chart (78mm) | Right: 3 Plain-Language Condition Cards (96mm)
  const gap = 6;
  const leftW = 78;
  const rightW = CONTENT_W - leftW - gap;
  const panelH = 82;

  drawCreativeHealthDonut(doc, MARGIN_X, y, leftW, panelH, ch);

  const categories: { title: string; countLabel: string; meaning: string; fg: RGB; bg: RGB }[] = [
    {
      title: 'Healthy Creatives',
      countLabel: ch.totalEvaluated > 0 ? `${ch.healthyCount} (${ch.healthyPct}%)` : 'Not analyzed',
      meaning: 'Assets remain fresh in rotation with low audience repetition signals. Safe to retain or scale.',
      fg: PALETTE.healthy,
      bg: PALETTE.healthySoft,
    },
    {
      title: 'Creatives Requiring Attention',
      countLabel: ch.totalEvaluated > 0 ? `${ch.attentionCount} (${ch.attentionPct}%)` : 'Not analyzed',
      meaning: 'Showing early longevity or repetitive messaging signals. Prepare backup variations proactively.',
      fg: PALETTE.warning,
      bg: PALETTE.warningSoft,
    },
    {
      title: 'Creatives Flagged as Fatigued',
      countLabel: ch.totalEvaluated > 0 ? `${ch.fatiguedCount} (${ch.fatiguedPct}%)` : 'Not analyzed',
      meaning: 'High lifecycle wear-out indicators detected. Review live conversion data before pausing or replacing.',
      fg: PALETTE.critical,
      bg: PALETTE.criticalSoft,
    },
  ];

  const rx = MARGIN_X + leftW + gap;
  let ry = y;
  const catH = 25;
  for (const cat of categories) {
    doc.setFillColor(...PALETTE.surface);
    doc.setDrawColor(...PALETTE.border);
    doc.roundedRect(rx, ry, rightW, catH, 2, 2, 'FD');

    doc.setFillColor(...cat.fg);
    doc.rect(rx, ry, 2.2, catH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(...PALETTE.navy);
    doc.text(cat.title, rx + 5.5, ry + 7);

    doc.setFillColor(...cat.bg);
    doc.roundedRect(rx + rightW - 31, ry + 3.2, 27, 5.2, 1.2, 1.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...cat.fg);
    doc.text(cat.countLabel, rx + rightW - 17.5, ry + 6.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    doc.setTextColor(...PALETTE.slate);
    const mLines = (doc.splitTextToSize(cat.meaning, rightW - 10) as string[]).slice(0, 2);
    doc.text(mLines, rx + 5.5, ry + 13.5);

    ry += catH + 3.5;
  }

  y += panelH + 6;

  // Business Implication & Next Action Card
  const actionBoxH = 44;
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, actionBoxH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Business Implication & Recommended Next Action', MARGIN_X + 5, y + 7.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.accent);
  doc.text('Why It Matters:', MARGIN_X + 5, y + 14.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PALETTE.slate);
  const impLines = (doc.splitTextToSize(ch.implication, CONTENT_W - 35) as string[]).slice(0, 2);
  doc.text(impLines, MARGIN_X + 32, y + 14.5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...PALETTE.navy);
  doc.text('Next Action:', MARGIN_X + 5, y + 27);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PALETTE.slate);
  const recLines = (doc.splitTextToSize(ch.recommendedAction, CONTENT_W - 35) as string[]).slice(0, 2);
  doc.text(recLines, MARGIN_X + 32, y + 27);

  y += actionBoxH + 6;

  // Compact Secondary Modules Readiness Note (never letting empty modules dominate a page)
  const noteH = Math.max(38, FOOTER_Y - 10 - y);
  doc.setFillColor(...PALETTE.surface);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, noteH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Supporting Creative & Campaign Connection Status', MARGIN_X + 5, y + 7);

  const notes = [ch.googleAdsStatusNote, ch.briefStatusNote, ch.landingPageStatusNote];
  let ny = y + 13.5;
  for (const n of notes) {
    doc.setFillColor(...PALETTE.muted);
    doc.circle(MARGIN_X + 6.5, ny - 1, 0.9, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.4);
    doc.setTextColor(...PALETTE.slate);
    const nLines = (doc.splitTextToSize(n, CONTENT_W - 16) as string[]).slice(0, 2);
    doc.text(nLines, MARGIN_X + 10, ny);
    ny += nLines.length * 4 + 2.8;
  }
}

// ---------------------------------------------------------------------------
// PAGE 4: AUDIENCE AND LEAD QUALITY
// ---------------------------------------------------------------------------
function renderPage4LeadQuality(doc: jsPDF, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest) {
  doc.addPage();
  drawChrome(doc, 4, TOTAL_MAIN_PAGES, payload, digest);

  let y = CONTENT_START_Y;
  y = drawPageTitle(
    doc,
    'Page 4  •  Audience & Lead Quality',
    'Lead Potential Breakdown & Data Completeness',
    'Separating genuine target-market fit from incomplete inbound records — no technical rules or profile IDs',
    y
  );

  const lq = digest.leadQuality;
  y = drawNarrativeBox(doc, 'Executive Interpretation', lq.narrative, y);

  y = drawKpiCardsRow(
    doc,
    [
      {
        label: 'Leads Evaluated',
        value: lq.totalLeads > 0 ? String(lq.totalLeads) : 'Data not avail.',
        note: lq.totalLeads > 0 ? `${lq.scoredLeads} scored, ${lq.unscoredLeads} pending` : 'No inbound leads imported',
        tone: PALETTE.accent,
      },
      {
        label: 'High Potential',
        value: lq.totalLeads > 0 ? `${lq.highPotentialCount}` : '—',
        note: lq.totalLeads > 0 ? `${lq.highPotentialPct}% of total leads` : 'Strong fit tier',
        tone: PALETTE.healthy,
      },
      {
        label: 'Moderate Potential',
        value: lq.totalLeads > 0 ? `${lq.moderatePotentialCount}` : '—',
        note: lq.totalLeads > 0 ? `${lq.moderatePotentialPct}% of total leads` : 'Partial profile match',
        tone: PALETTE.warning,
      },
      {
        label: 'Low Potential',
        value: lq.totalLeads > 0 ? `${lq.lowPotentialCount}` : '—',
        note:
          lq.totalLeads > 0
            ? `${lq.lowFitFromMissingDataCount} missing info, ${lq.lowFitGenuineCount} poor fit`
            : 'Mismatch or incomplete',
        tone: PALETTE.critical,
      },
    ],
    y,
    25
  );

  // Visual Comparison Row: Lead Tiers vs. Missing Field Impact
  const gap = 6;
  const chartW = (CONTENT_W - gap) / 2;
  const chartH = 74;

  const tierItems: RankedLabelCount[] =
    lq.totalLeads > 0
      ? [
          { label: 'High-Potential Leads', count: lq.highPotentialCount, sharePct: lq.highPotentialPct },
          { label: 'Moderate-Potential Leads', count: lq.moderatePotentialCount, sharePct: lq.moderatePotentialPct },
          { label: 'Low-Potential (Incomplete Info)', count: lq.lowFitFromMissingDataCount, sharePct: Math.round((lq.lowFitFromMissingDataCount / lq.totalLeads) * 100) },
          { label: 'Low-Potential (Genuine Mismatch)', count: lq.lowFitGenuineCount, sharePct: Math.round((lq.lowFitGenuineCount / lq.totalLeads) * 100) },
        ]
      : [];

  drawHorizontalBarChart(doc, {
    x: MARGIN_X,
    y,
    width: chartW,
    height: chartH,
    title: 'Lead Potential & Fit Quality',
    emptyMessage: 'Data not available — import leads to visualize pipeline quality.',
    items: tierItems,
    barColor: PALETTE.healthy,
  });

  const missingItems: RankedLabelCount[] =
    lq.totalLeads > 0
      ? [...lq.missingFields]
          .sort((a, b) => b.missingPct - a.missingPct)
          .slice(0, 5)
          .map((mf) => ({
            label: `Missing ${mf.field}`,
            count: mf.missingCount,
            sharePct: mf.missingPct,
          }))
      : [];

  drawHorizontalBarChart(doc, {
    x: MARGIN_X + chartW + gap,
    y,
    width: chartW,
    height: chartH,
    title: 'Missing Information Impacting Scoring',
    emptyMessage: 'Data not available — lead field completeness is evaluated once leads exist.',
    items: missingItems,
    barColor: PALETTE.warning,
  });

  y += chartH + 6;

  // Bottom 2 cards: Why Leads Classified Here + Intended Customer Profile & Recommendations
  const botH = Math.max(66, FOOTER_Y - 10 - y);
  doc.setFillColor(...PALETTE.white);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, chartW, botH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Why Leads Were Classified Into Each Group', MARGIN_X + 5, y + 7.5);

  let ly = y + 14;
  for (const line of lq.classificationSummary.slice(0, 3)) {
    doc.setFillColor(...PALETTE.accent);
    doc.circle(MARGIN_X + 6.5, ly - 1, 0.9, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...PALETTE.slate);
    const wrapped = (doc.splitTextToSize(line, chartW - 15) as string[]).slice(0, 3);
    doc.text(wrapped, MARGIN_X + 10, ly);
    ly += wrapped.length * 4 + 3;
  }

  const rx = MARGIN_X + chartW + gap;
  doc.setFillColor(...PALETTE.surface);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(rx, y, chartW, botH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Intended Customer Profile & Data Actions', rx + 5, y + 7.5);

  let py = y + 14;
  for (const trait of lq.profileTraits.slice(0, 2)) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(...PALETTE.slate);
    const pLines = (doc.splitTextToSize(trait, chartW - 10) as string[]).slice(0, 3);
    doc.text(pLines, rx + 5, py);
    py += pLines.length * 4 + 2.8;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...PALETTE.accent);
  doc.text('Recommended Improvement:', rx + 5, py + 1.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...PALETTE.slate);
  const recLines = (doc.splitTextToSize(lq.dataQualityRecommendation, chartW - 10) as string[]).slice(0, 4);
  doc.text(recLines, rx + 5, py + 6);
}

// ---------------------------------------------------------------------------
// PAGE 5: OPPORTUNITIES AND MANAGEMENT ACTION PLAN
// ---------------------------------------------------------------------------
function drawActionTable(doc: jsPDF, rows: ActionPlanRow[], startY: number): number {
  const cols = [
    { header: 'Priority', width: 25 },
    { header: 'Finding', width: 49 },
    { header: 'Business Implication', width: 52 },
    { header: 'Recommended Action', width: 54 },
  ];

  // Header
  doc.setFillColor(...PALETTE.navy);
  doc.roundedRect(MARGIN_X, startY, CONTENT_W, 8.5, 1.5, 1.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...PALETTE.white);
  let cx = MARGIN_X + 3;
  for (const col of cols) {
    doc.text(col.header, cx, startY + 5.7);
    cx += col.width;
  }

  let y = startY + 8.5;
  rows.forEach((row, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    const fLines = (doc.splitTextToSize(row.finding, cols[1].width - 4) as string[]).slice(0, 4);
    const iLines = (doc.splitTextToSize(row.implication, cols[2].width - 4) as string[]).slice(0, 4);
    const aLines = (doc.splitTextToSize(row.action, cols[3].width - 4) as string[]).slice(0, 4);
    const maxLines = Math.max(fLines.length, iLines.length, aLines.length, 2);
    const rowH = Math.max(15, maxLines * 4 + 6.5);

    if (y + rowH > FOOTER_Y - 40) return;

    doc.setFillColor(...(idx % 2 === 0 ? PALETTE.white : PALETTE.surface));
    doc.rect(MARGIN_X, y, CONTENT_W, rowH, 'F');
    doc.setDrawColor(...PALETTE.border);
    doc.setLineWidth(0.2);
    doc.line(MARGIN_X, y + rowH, PAGE_W - MARGIN_X, y + rowH);

    // Priority pill
    const pillColors =
      row.priority === 'Immediate'
        ? { fg: PALETTE.critical, bg: PALETTE.criticalSoft }
        : row.priority === 'Short-Term'
          ? { fg: PALETTE.warning, bg: PALETTE.warningSoft }
          : { fg: PALETTE.accent, bg: PALETTE.accentSoft };

    doc.setFillColor(...pillColors.bg);
    doc.roundedRect(MARGIN_X + 2.5, y + 4, 20, 5.2, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...pillColors.fg);
    doc.text(row.priority, MARGIN_X + 12.5, y + 7.6, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.1);
    doc.setTextColor(...PALETTE.navy);
    doc.text(fLines, MARGIN_X + cols[0].width + 2.5, y + 6.5);

    doc.setTextColor(...PALETTE.slate);
    doc.text(iLines, MARGIN_X + cols[0].width + cols[1].width + 2.5, y + 6.5);
    doc.text(aLines, MARGIN_X + cols[0].width + cols[1].width + cols[2].width + 2.5, y + 6.5);

    y += rowH;
  });

  return y + 6;
}

function renderPage5ActionPlan(doc: jsPDF, payload: ExecutiveReportPayload, digest: ExecutiveAnalyticsDigest) {
  doc.addPage();
  drawChrome(doc, 5, TOTAL_MAIN_PAGES, payload, digest);

  let y = CONTENT_START_Y;
  y = drawPageTitle(
    doc,
    'Page 5  •  Management Action Plan',
    'Prioritized Opportunities & Next Decisions',
    'Actions grouped into Immediate, Short-Term, and Strategic horizons — supported strictly by observed evidence',
    y
  );

  y = drawNarrativeBox(
    doc,
    'Decision Governance Standard',
    'Every recommendation below is tied directly to observed workspace evidence. Where connected metrics or conversion tracking are unavailable, recommendations prioritize closing blind spots before making broad budget shifts.',
    y
  );

  y = drawActionTable(doc, digest.actionPlan, y);

  // Evidence & Appendix Reference Card at bottom of Page 5
  const noteH = 42;
  doc.setFillColor(...PALETTE.surface);
  doc.setDrawColor(...PALETTE.border);
  doc.roundedRect(MARGIN_X, y, CONTENT_W, noteH, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  doc.setTextColor(...PALETTE.navy);
  doc.text('Evidence Standards & Detailed Technical Appendix', MARGIN_X + 5, y + 7.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.4);
  doc.setTextColor(...PALETTE.slate);
  const footNote =
    'This 5-page brief presents executive decisions in plain business language. Individual advertisement records, system fatigue scores, creative brief breakdowns, landing-page audit URLs, search-term lists, ICP scoring weights, and row-level lead scores are preserved in the separate downloadable Technical Appendix PDF and CSV Export.';
  const fLines = (doc.splitTextToSize(footNote, CONTENT_W - 10) as string[]).slice(0, 3);
  doc.text(fLines, MARGIN_X + 5, y + 14);

  const coverageSummary =
    `Scope Coverage: ${payload.ads.length} Competitor Ads  •  ${payload.fatigueReports.length} Creative Checks  •  ${payload.leads.length} Leads  •  Briefs: ${payload.briefs.length || 'Not analyzed'}  •  LP Audits: ${payload.matches.length || 'Not analyzed'}  •  Google Ads: ${payload.metrics.googleAdsConnectionsCount > 0 ? `${payload.metrics.totalSearchTerms} Terms` : 'Not connected'}`;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  doc.setTextColor(...PALETTE.accent);
  const covLines = (doc.splitTextToSize(coverageSummary, CONTENT_W - 10) as string[]).slice(0, 2);
  doc.text(covLines, MARGIN_X + 5, y + 31);
}

export function generateExecutiveReportPdf(payload: ExecutiveReportPayload): string {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const digest = buildExecutiveDigest(payload);

  renderPage1ExecutiveBrief(doc, payload, digest);
  renderPage2Competitive(doc, payload, digest);
  renderPage3CreativeHealth(doc, payload, digest);
  renderPage4LeadQuality(doc, payload, digest);
  renderPage5ActionPlan(doc, payload, digest);

  return doc.output('datauristring');
}

// ---------------------------------------------------------------------------
// SEPARATE DOWNLOADABLE TECHNICAL APPENDIX (Detailed Records & Internal IDs)
// ---------------------------------------------------------------------------
class AppendixWriter {
  public readonly doc: jsPDF;
  public y: number;

  constructor() {
    this.doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    this.y = CONTENT_START_Y;
  }

  ensureSpace(neededMm: number) {
    if (this.y + neededMm > FOOTER_Y - 8) {
      this.doc.addPage();
      this.y = CONTENT_START_Y;
    }
  }

  drawSection(title: string, subtitle: string) {
    this.ensureSpace(16);
    this.doc.setFillColor(...PALETTE.surfaceAlt);
    this.doc.roundedRect(MARGIN_X, this.y, CONTENT_W, 10, 1.5, 1.5, 'F');
    this.doc.setFillColor(...PALETTE.accent);
    this.doc.rect(MARGIN_X, this.y, 2.2, 10, 'F');

    this.doc.setFont('helvetica', 'bold');
    this.doc.setFontSize(10);
    this.doc.setTextColor(...PALETTE.navy);
    this.doc.text(title, MARGIN_X + 5, this.y + 4.5);

    this.doc.setFont('helvetica', 'normal');
    this.doc.setFontSize(7.8);
    this.doc.setTextColor(...PALETTE.muted);
    this.doc.text(subtitle, MARGIN_X + 5, this.y + 8.5);
    this.y += 13;
  }

  drawTable(columns: { header: string; width: number }[], rows: string[][], emptyMsg: string) {
    if (rows.length === 0) {
      this.ensureSpace(10);
      this.doc.setFont('helvetica', 'italic');
      this.doc.setFontSize(8.2);
      this.doc.setTextColor(...PALETTE.muted);
      this.doc.text(emptyMsg, MARGIN_X + 2, this.y + 4);
      this.y += 9;
      return;
    }

    const drawHeader = () => {
      this.doc.setFillColor(...PALETTE.navy);
      this.doc.rect(MARGIN_X, this.y, CONTENT_W, 6.8, 'F');
      this.doc.setFont('helvetica', 'bold');
      this.doc.setFontSize(7.2);
      this.doc.setTextColor(...PALETTE.white);
      let x = MARGIN_X + 2;
      for (const col of columns) {
        this.doc.text(col.header, x, this.y + 4.6);
        x += col.width;
      }
      this.y += 6.8;
    };

    this.ensureSpace(15);
    drawHeader();

    rows.forEach((row, idx) => {
      this.doc.setFont('helvetica', 'normal');
      this.doc.setFontSize(7.2);
      const wrappedCols = columns.map((col, ci) =>
        (this.doc.splitTextToSize(safeText(row[ci], '—'), col.width - 3) as string[]).slice(0, 4)
      );
      const maxLines = Math.max(...wrappedCols.map((c) => c.length), 1);
      const rowH = Math.max(6.2, maxLines * 3.5 + 2.6);

      if (this.y + rowH > FOOTER_Y - 8) {
        this.doc.addPage();
        this.y = CONTENT_START_Y;
        drawHeader();
      }

      this.doc.setFillColor(...(idx % 2 === 0 ? PALETTE.white : PALETTE.surface));
      this.doc.rect(MARGIN_X, this.y, CONTENT_W, rowH, 'F');
      this.doc.setDrawColor(...PALETTE.border);
      this.doc.line(MARGIN_X, this.y + rowH, PAGE_W - MARGIN_X, this.y + rowH);

      this.doc.setTextColor(...PALETTE.slate);
      let x = MARGIN_X + 2;
      wrappedCols.forEach((lines, ci) => {
        this.doc.text(lines, x, this.y + 4.1);
        x += columns[ci].width;
      });
      this.y += rowH;
    });

    this.y += 5;
  }
}

export function generateExecutiveAppendixPdf(payload: ExecutiveReportPayload): string {
  const writer = new AppendixWriter();
  const digest = buildExecutiveDigest(payload);
  const toArray = (val: unknown): string[] => {
    if (!val) return [];
    if (Array.isArray(val)) return val.map((v) => formatStructuredItem(v)).filter(Boolean);
    const single = formatStructuredItem(val);
    return single ? [single] : [];
  };

  writer.drawSection(
    'Appendix A: Reporting Scope & Workspace Projects',
    `Organization: ${safeText(payload.organization.name)} (${payload.organization.id}) | Scope: ${digest.scopeLabel}`
  );
  writer.drawTable(
    [
      { header: 'Project Name', width: 52 },
      { header: 'Description', width: 58 },
      { header: 'Scope', width: 22 },
      { header: 'Project ID', width: 48 },
    ],
    payload.allProjects.map((p) => [
      safeText(p.name),
      truncateText(safeText(p.description, 'No description'), 65),
      p.id === payload.project.id ? 'SELECTED' : 'Workspace',
      p.id,
    ]),
    'No projects recorded.'
  );

  writer.drawSection(
    'Appendix B: Competitor Ads & Recurring Patterns',
    `${payload.ads.length} tracked advertisement(s) | ${payload.patterns.length} pattern record(s)`
  );
  writer.drawTable(
    [
      { header: 'Type', width: 28 },
      { header: 'Pattern Value', width: 90 },
      { header: 'Count', width: 18 },
      { header: 'Observed Window', width: 44 },
    ],
    payload.patterns.slice(0, 35).map((p) => [
      safeText(p.pattern_type).toUpperCase(),
      truncateText(safeText(p.pattern_value), 110),
      String(p.occurrence_count || 0),
      `${fmtDate(p.first_observed)} to ${fmtDate(p.last_observed)}`,
    ]),
    'No extracted ad patterns recorded.'
  );
  writer.drawTable(
    [
      { header: 'Advertiser', width: 38 },
      { header: 'Platform', width: 20 },
      { header: 'Status', width: 18 },
      { header: 'Headline / Copy Snippet', width: 78 },
      { header: 'Start Date', width: 26 },
    ],
    payload.ads.slice(0, 40).map((ad) => [
      safeText(ad.advertiser_name, 'Unknown'),
      safeText(ad.platform, 'meta').toUpperCase(),
      ad.is_active === false ? 'Inactive' : 'Active',
      truncateText(safeText(ad.headline || ad.ad_text, 'No copy stored'), 90),
      fmtDate(ad.start_date),
    ]),
    'No competitor advertisements recorded.'
  );

  writer.drawSection(
    'Appendix C: Creative Lifecycle & Fatigue Diagnostics',
    `${payload.fatigueReports.length} evaluated creative(s)`
  );
  writer.drawTable(
    [
      { header: 'Advertiser', width: 34 },
      { header: 'Score', width: 16 },
      { header: 'Status', width: 20 },
      { header: 'Signals Detected', width: 56 },
      { header: 'Recommendation', width: 54 },
    ],
    payload.fatigueReports.slice(0, 35).map((f) => [
      safeText(f.advertiser_name, 'Unknown'),
      `${f.fatigue_score}/100`,
      safeText(f.fatigue_status).toUpperCase(),
      truncateText((f.signals_detected || []).map((s) => safeStrFallback(s)).join('; ') || 'Fresh lifecycle', 70),
      truncateText(safeText(f.recommendation, 'Continue monitoring'), 65),
    ]),
    'No creative fatigue diagnostics recorded.'
  );

  writer.drawSection(
    'Appendix D: Creative Briefs, Landing Pages & Paid Search Terms',
    `${payload.briefs.length} brief(s) | ${payload.matches.length} LP audit(s) | ${payload.searchTerms.length} search term(s)`
  );
  writer.drawTable(
    [
      { header: 'Brief Concept / Hook', width: 64 },
      { header: 'Audience', width: 32 },
      { header: 'Overall', width: 18 },
      { header: 'H / O / C', width: 26 },
      { header: 'Notes', width: 40 },
    ],
    payload.briefs.slice(0, 25).map((b) => [
      truncateText(safeText(b.concept || b.hook, 'Untitled Brief'), 75),
      truncateText(safeText(b.target_audience, 'General'), 34),
      b.overall_score !== null ? `${b.overall_score}/100` : 'Pending',
      `${b.hook_score ?? '-'} / ${b.offer_score ?? '-'} / ${b.cta_score ?? '-'}`,
      truncateText(toArray(b.recommendations).join('; ') || 'None', 48),
    ]),
    'No creative briefs evaluated.'
  );
  writer.drawTable(
    [
      { header: 'Destination URL', width: 62 },
      { header: 'Overall', width: 18 },
      { header: 'H / O / C / M', width: 32 },
      { header: 'Key Mismatches / Notes', width: 68 },
    ],
    payload.matches.slice(0, 25).map((m) => [
      truncateText(safeText(m.destination_url), 60),
      `${m.overall_score}/100`,
      `${m.hook_alignment}/${m.offer_alignment}/${m.cta_alignment}/${m.messaging_alignment}`,
      truncateText(toArray(m.mismatches).join('; ') || toArray(m.recommendations).join('; ') || 'Aligned', 76),
    ]),
    'No landing-page audits recorded.'
  );
  writer.drawTable(
    [
      { header: 'Search Term', width: 46 },
      { header: 'Campaign', width: 34 },
      { header: 'Clicks / Cost', width: 26 },
      { header: 'Classification', width: 28 },
      { header: 'Waste / Negative KW', width: 46 },
    ],
    payload.searchTerms.slice(0, 35).map((t) => [
      truncateText(safeText(t.search_term), 48),
      truncateText(safeText(t.campaign, 'Default'), 34),
      `${t.clicks ?? 0} / $${Number(t.cost || 0).toFixed(2)}`,
      safeText(t.classification, 'unclassified'),
      t.waste_indicator ? `WASTE: -${safeText(t.suggested_negative_keyword, 'review')}` : 'Relevant',
    ]),
    'No Google Ads search terms recorded.'
  );

  writer.drawSection(
    'Appendix E: ICP Configuration Rules & Lead Scoreboard',
    `${payload.icpProfiles.length} ICP profile(s) | ${payload.leads.length} lead(s)`
  );
  writer.drawTable(
    [
      { header: 'Profile Name', width: 48 },
      { header: 'Profile ID', width: 38 },
      { header: 'Target Attributes', width: 44 },
      { header: 'Configured Scoring Rules', width: 50 },
    ],
    payload.icpProfiles.map((prof) => [
      safeText(prof.name),
      prof.id.slice(0, 18),
      [prof.industry, prof.company_size, prof.revenue_range, prof.geography].filter(Boolean).join(' | ') || 'Custom',
      truncateText(
        prof.rules.map((r) => `${r.rule_type} ${r.operator} "${r.value}" (w:${r.weight})`).join('; ') || 'No rules',
        80
      ),
    ]),
    'No ICP profiles configured.'
  );
  writer.drawTable(
    [
      { header: 'Lead / Email', width: 38 },
      { header: 'Company / Title', width: 36 },
      { header: 'Industry / Rev / Geo', width: 36 },
      { header: 'Score & Fit', width: 24 },
      { header: 'Matched / Failed Criteria', width: 46 },
    ],
    payload.leads.slice(0, 60).map((l) => [
      truncateText([safeText(l.name, ''), safeText(l.email, '')].filter(Boolean).join(' | ') || `ID ${l.id.slice(0, 8)}`, 44),
      truncateText([safeText(l.company, ''), safeText(l.job_title, '')].filter(Boolean).join(' / ') || 'Unspecified', 42),
      truncateText([safeText(l.industry, ''), safeText(l.revenue, ''), safeText(l.geography, '')].filter(Boolean).join(' / ') || 'Unspecified', 42),
      `${l.overall_score}/100 (${safeText(l.qualification_status)})`,
      truncateText(
        [
          l.matched_criteria.length > 0 ? `Matched: ${l.matched_criteria.join(', ')}` : '',
          l.failed_criteria.length > 0 ? `Failed: ${l.failed_criteria.join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' | ') || (l.is_scored ? 'No rule matches' : 'Awaiting scoring'),
        70
      ),
    ]),
    'No leads recorded.'
  );

  // Stamp running chrome over all generated appendix pages
  const totalPages = writer.doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p += 1) {
    writer.doc.setPage(p);
    // Only redraw header/footer lines cleanly without erasing body
    writer.doc.setFillColor(...PALETTE.white);
    writer.doc.rect(0, 0, PAGE_W, TOP_CHROME_Y + 0.5, 'F');
    writer.doc.rect(0, FOOTER_Y - 4.5, PAGE_W, PAGE_H - (FOOTER_Y - 4.5), 'F');

    writer.doc.setFillColor(...PALETTE.accent);
    writer.doc.circle(MARGIN_X + 1.5, 9.2, 1.4, 'F');
    writer.doc.setFont('helvetica', 'bold');
    writer.doc.setFontSize(8);
    writer.doc.setTextColor(...PALETTE.navy);
    writer.doc.text('ADINTELLIX  |  TECHNICAL INTELLIGENCE APPENDIX', MARGIN_X + 5, 10.2);

    writer.doc.setFont('helvetica', 'normal');
    writer.doc.setFontSize(7.8);
    writer.doc.setTextColor(...PALETTE.muted);
    writer.doc.text(truncateText(`${digest.scopeLabel}  •  ${digest.reportingPeriodLabel}`, 85), PAGE_W - MARGIN_X, 10.2, { align: 'right' });

    writer.doc.setDrawColor(...PALETTE.border);
    writer.doc.setLineWidth(0.3);
    writer.doc.line(MARGIN_X, TOP_CHROME_Y, PAGE_W - MARGIN_X, TOP_CHROME_Y);
    writer.doc.line(MARGIN_X, FOOTER_Y - 4, PAGE_W - MARGIN_X, FOOTER_Y - 4);
    writer.doc.setFontSize(7.5);
    writer.doc.text(`Supporting Technical Records • Scope: ${truncateText(safeText(payload.project.name), 36)}`, MARGIN_X, FOOTER_Y);
    writer.doc.text(`Appendix Page ${p} of ${totalPages}`, PAGE_W - MARGIN_X, FOOTER_Y, { align: 'right' });
  }

  return writer.doc.output('datauristring');
}

function safeStrFallback(val: string): string {
  return safeText(val, '');
}

export function buildExecutiveFindings(payload: ExecutiveReportPayload): string[] {
  return buildExecutiveDigest(payload).keyFindings;
}
