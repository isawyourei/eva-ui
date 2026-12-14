/**
 * Модель и раскладка карты системы (`eva-system-map`): типы данных, геометрия,
 * три раскладки (triad / clusters / ring), полосы связей и строки файлового блока.
 * Чистая логика без Angular: компонент только рисует результат.
 */

/* ---- публичные типы ------------------------------------------------------- */

/** Статус узла; `fail` рвёт связи, `offline` даёт пунктирный след. */
export type SystemMapStatus = 'ok' | 'warn' | 'fail' | 'offline' | 'idle';
/** Вердикт узла (верхний вертикальный плашка в раскладке triad). */
export type SystemMapVerdict = 'approve' | 'reject' | 'pending';
/** Раскладка карты; `auto` выбирается по данным. */
export type SystemMapLayout = 'auto' | 'triad' | 'clusters' | 'ring';
/** Уровень тревоги для генератора triad. */
export type SystemMapAlert = 'standby' | 'contact' | 'critical' | 'berserk';

/** Узел карты: плоский срезанный слэб с подписью `имя·код`. */
export interface SystemMapNode {
  id: string;
  label: string;
  /** Печатается после подписи: `CORTEX·2`, `API·7F9C`. */
  code?: string;
  /** Свободный тип: `chamber`, `node`, `pod`, `vehicle`… Выводится в `data-kind`. */
  kind?: string;
  status?: SystemMapStatus;
  verdict?: SystemMapVerdict;
  /** Идентификатор группы (кластера). */
  group?: string;
  /** Хаб группы в раскладке clusters (по умолчанию первый узел группы). */
  hub?: boolean;
  /** Короткое живое значение внутри слэба: `62%`, `CPU 41%`. */
  value?: string;
  /** Дополнительные строки файлового блока при выборе узла. */
  meta?: string[];
}

/** Связь между двумя узлами. */
export interface SystemMapLink {
  from: string;
  to: string;
  /** `fail` рвёт полосу; `offline` не рисует полосу, только пунктирный след. */
  status?: SystemMapStatus;
  label?: string;
  weight?: 1 | 2 | 3;
}

/** Группа (рамка вокруг кластера). */
export interface SystemMapGroup {
  id: string;
  label: string;
  code?: string;
}

/** Центральная табличка: код, строки файла, крупный заголовок и результат. */
export interface SystemMapPlate {
  /** `CODE : 204` */
  code?: string;
  /** Строки файлового блока под строкой кода. */
  lines?: string[];
  /** Крупный заголовок в противоположном углу, например `決議`. */
  title?: string;
  /** Блок результата рядом с заголовком. */
  result?: { label: string; tone?: SystemMapStatus };
}

/** Полные данные карты. */
export interface EvaSystemMapData {
  nodes: SystemMapNode[];
  links?: SystemMapLink[];
  groups?: SystemMapGroup[];
  /** Идентификатор узла, нарисованного центральной плашкой. */
  center?: string;
  plate?: SystemMapPlate;
  layout?: SystemMapLayout;
}

/* ---- геометрия ------------------------------------------------------------ */

/** Угол слэба, который срезается. */
export type SystemMapCorner = 'tl' | 'tr' | 'br' | 'bl';
/** Точка в координатах viewBox. */
export interface SystemMapPoint {
  x: number;
  y: number;
}

/** Узел, уже размещённый в координатах карты. */
export interface SystemMapPlaced {
  node: SystemMapNode;
  status: SystemMapStatus;
  x: number;
  y: number;
  w: number;
  h: number;
  cuts: SystemMapCorner[];
  cut: number;
  core: boolean;
  fs: number;
  /** triad: с какой стороны рисуется вертикальная плашка вердикта */
  verdictSide?: 'left' | 'right';
}

/** Рамка группы; `right` — подпись у правого края (дальше от связи с центром). */
export interface SystemMapFrame {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  right: boolean;
}

/** Полная раскладка карты в координатах viewBox. */
export interface SystemMapLayoutResult {
  kind: Exclude<SystemMapLayout, 'auto'>;
  vb: { x: number; y: number; w: number; h: number };
  placed: SystemMapPlaced[];
  frames: SystemMapFrame[];
  /** Полуширина полосы на единицу веса. */
  bar: number;
  file: { x: number; y: number; fs: number; max: number; width: number };
  title?: { x: number; y: number; fs: number };
}

/** Полоса связи, готовая к отрисовке. */
export interface SystemMapBar {
  key: string;
  link: SystemMapLink;
  state: 'ok' | 'warn' | 'severed' | 'offline';
  /** Полуширина полосы. */
  hw: number;
  /** Отрезок между центрами узлов. */
  full: SystemMapSeg;
  /** Видимый отрезок (от границы до границы). */
  vis: SystemMapSeg;
  /** Фаза пакетов, чтобы полосы не двигались синхронно. */
  phase: number;
}

/** Отрезок. */
export interface SystemMapSeg {
  a: SystemMapPoint;
  b: SystemMapPoint;
}

/** Строка файлового блока. */
export interface SystemMapFileLine {
  k: string;
  text: string;
  strong?: boolean;
}

/** Число шагов пакета вдоль полосы. */
export const SYSTEM_MAP_PACKET_STEPS = 9;
/** Число шагов мерцания при смене статуса. */
export const SYSTEM_MAP_FLICKER_STEPS = 6;
/** Длительность одного шага анимации, мс. */
export const SYSTEM_MAP_STEP_MS = 70;

/** Округление до десятых для SVG-координат. */
export const systemMapRound = (n: number): number => Math.round(n * 10) / 10;

/** Точки многоугольника слэба со срезанными углами. */
export function systemMapSlabPoints(
  p: Pick<SystemMapPlaced, 'x' | 'y' | 'w' | 'h' | 'cuts' | 'cut'>,
): string {
  const { x, y, w, h, cuts, cut: c } = p;
  const l = x - w / 2;
  const r = x + w / 2;
  const t = y - h / 2;
  const b = y + h / 2;
  const pts: [number, number][] = [];
  if (cuts.includes('tl')) pts.push([l, t + c], [l + c, t]);
  else pts.push([l, t]);
  if (cuts.includes('tr')) pts.push([r - c, t], [r, t + c]);
  else pts.push([r, t]);
  if (cuts.includes('br')) pts.push([r, b - c], [r - c, b]);
  else pts.push([r, b]);
  if (cuts.includes('bl')) pts.push([l + c, b], [l, b - c]);
  else pts.push([l, b]);
  return pts.map(([a, d]) => `${systemMapRound(a)},${systemMapRound(d)}`).join(' ');
}

/** Углы, которые слэб срезает, чтобы смотреть в сторону (dx, dy). */
export function systemMapFacing(dx: number, dy: number): SystemMapCorner[] {
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax < 1e-6 && ay < 1e-6) return ['br'];
  if (ay > ax * 2.2) return dy > 0 ? ['bl', 'br'] : ['tl', 'tr'];
  if (ax > ay * 2.2) return dx > 0 ? ['tr', 'br'] : ['tl', 'bl'];
  if (dx > 0) return dy > 0 ? ['br'] : ['tr'];
  return dy > 0 ? ['bl'] : ['tl'];
}

/** Точка, где луч из центра коробки к `to` выходит из коробки. */
export function systemMapExitPoint(p: SystemMapPlaced, to: SystemMapPoint): SystemMapPoint {
  const dx = to.x - p.x;
  const dy = to.y - p.y;
  const tx = Math.abs(dx) > 1e-6 ? p.w / 2 / Math.abs(dx) : Infinity;
  const ty = Math.abs(dy) > 1e-6 ? p.h / 2 / Math.abs(dy) : Infinity;
  const t = Math.min(tx, ty, 1);
  return { x: p.x + dx * t, y: p.y + dy * t };
}

/** Прямоугольник с границами l/t/r/b. */
export interface SystemMapBox {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Коробка вокруг центра, расширенная на `pad`. */
export function systemMapBoxOf(p: { x: number; y: number; w: number; h: number }, pad = 0): SystemMapBox {
  return {
    l: p.x - p.w / 2 - pad,
    t: p.y - p.h / 2 - pad,
    r: p.x + p.w / 2 + pad,
    b: p.y + p.h / 2 + pad,
  };
}

/** Пересекаются ли две коробки. */
export const systemMapOverlaps = (a: SystemMapBox, b: SystemMapBox): boolean =>
  a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;

/** Объединение коробок. */
export function systemMapUnionBox(bs: SystemMapBox[]): SystemMapBox {
  return bs.reduce<SystemMapBox>(
    (u, b) => ({ l: Math.min(u.l, b.l), t: Math.min(u.t, b.t), r: Math.max(u.r, b.r), b: Math.max(u.b, b.b) }),
    { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity },
  );
}

/* ---- раскладки ------------------------------------------------------------ */

/** Выбирает конкретную раскладку; `auto` — по данным. */
export function systemMapResolveLayout(data: EvaSystemMapData): Exclude<SystemMapLayout, 'auto'> {
  if (data.layout && data.layout !== 'auto') return data.layout;
  const outer = data.nodes.filter((n) => n.id !== data.center);
  if (outer.length === 3 && outer.every((n) => !n.group)) return 'triad';
  if (outer.some((n) => n.group)) return 'clusters';
  return 'ring';
}

/** Раскладка triad: три слэба вокруг центральной плашки. */
function layoutTriad(data: EvaSystemMapData, compact: boolean): SystemMapLayoutResult {
  const W = 720;
  const H = compact ? 244 : 400;
  const outer = data.nodes.filter((n) => n.id !== data.center).slice(0, 3);
  const core = data.nodes.find((n) => n.id === data.center);
  const cx = W / 2;
  const coreY = H * (compact ? 0.585 : 0.565);
  const lowY = H * (compact ? 0.775 : 0.76);
  const lowH = H * (compact ? 0.38 : 0.34);
  const topH = H * (compact ? 0.41 : 0.37);
  const topY = H * (compact ? 0.235 : 0.245);
  const slabW = W * 0.28;
  const lowX = W * 0.205;
  const fs = compact ? 20 : 24;
  const slots: { x: number; y: number; w: number; h: number; cuts: SystemMapCorner[]; side: 'left' | 'right' }[] = [
    { x: W - lowX, y: lowY, w: slabW, h: lowH, cuts: ['tl'], side: 'right' },
    { x: cx, y: topY, w: W * 0.33, h: topH, cuts: ['bl', 'br'], side: 'right' },
    { x: lowX, y: lowY, w: slabW, h: lowH, cuts: ['tr'], side: 'left' },
  ];
  const placed: SystemMapPlaced[] = outer.map((node, i) => {
    const s = slots[i];
    return {
      node,
      status: node.status ?? 'ok',
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      cuts: s.cuts,
      cut: Math.min(s.w, s.h) * 0.42,
      core: false,
      fs,
      verdictSide: s.side,
    };
  });
  if (core) {
    placed.push({
      node: core,
      status: core.status ?? 'ok',
      x: cx,
      y: coreY,
      w: W * 0.17,
      h: compact ? 30 : 38,
      cuts: [],
      cut: 0,
      core: true,
      fs: compact ? 17 : 21,
    });
  }
  return {
    kind: 'triad',
    vb: { x: 0, y: 0, w: W, h: H },
    placed,
    frames: [],
    bar: compact ? 3.6 : 4.2,
    file: { x: 14, y: compact ? 20 : 24, fs: compact ? 10.5 : 11.5, max: compact ? 4 : 6, width: W * 0.32 },
    title: { x: W - 14, y: compact ? 36 : 50, fs: compact ? 30 : 42 },
  };
}

/** Размер слэба по числу узлов. */
export function systemMapSlabSize(count: number): { w: number; h: number; fs: number } {
  if (count <= 12) return { w: 96, h: 40, fs: 13 };
  if (count <= 24) return { w: 84, h: 34, fs: 12 };
  return { w: 74, h: 30, fs: 11 };
}

/** Расставляет участников вокруг хаба на эллипсе, на дуге с углом `around`. */
export function systemMapRing(
  hub: SystemMapPoint & { w: number; h: number },
  count: number,
  size: { w: number; h: number },
  around: number,
  span: number,
): SystemMapPoint[] {
  if (count === 0) return [];
  const angles = (r: number): SystemMapPoint[] =>
    Array.from({ length: count }, (_, i) =>
      count === 1 ? around : around - span / 2 + (span * i) / (span >= Math.PI * 1.99 ? count : count - 1),
    ).map((a) => ({ x: hub.x + Math.cos(a) * r * 1.35, y: hub.y + Math.sin(a) * r * 0.78 }));
  const hubBox = systemMapBoxOf(hub, 10);
  for (let r = Math.max(hub.h, size.h) + 20; r < 900; r += 4) {
    const pts = angles(r);
    const boxes = pts.map((p) => systemMapBoxOf({ ...p, ...size }, 6));
    let ok = boxes.every((b) => !systemMapOverlaps(b, hubBox));
    for (let i = 0; ok && i < boxes.length; i++)
      for (let j = i + 1; ok && j < boxes.length; j++) if (systemMapOverlaps(boxes[i], boxes[j])) ok = false;
    if (ok) return pts;
  }
  return angles(900);
}

/** Раскладки clusters и ring. */
function layoutClusters(
  data: EvaSystemMapData,
  compact: boolean,
  mode: 'clusters' | 'ring',
): SystemMapLayoutResult {
  const core = data.nodes.find((n) => n.id === data.center);
  const outer = data.nodes.filter((n) => n.id !== data.center);
  const size = systemMapSlabSize(outer.length);
  const hubSize = { w: Math.round(size.w * 1.22), h: Math.round(size.h * 1.22) };
  const coreBox = core ? { x: 0, y: 0, w: Math.max(150, core.label.length * 13 + 40), h: 44 } : null;
  const placed: SystemMapPlaced[] = [];
  const frames: SystemMapFrame[] = [];

  const mk = (
    node: SystemMapNode,
    p: SystemMapPoint,
    s: { w: number; h: number },
    fs: number,
    toward: SystemMapPoint,
  ): SystemMapPlaced => ({
    node,
    status: node.status ?? 'ok',
    x: p.x,
    y: p.y,
    w: s.w,
    h: s.h,
    cuts: systemMapFacing(toward.x - p.x, toward.y - p.y),
    cut: Math.min(s.w, s.h) * 0.4,
    core: false,
    fs,
  });

  if (mode === 'ring') {
    const centre = { x: 0, y: 0, w: coreBox?.w ?? 20, h: coreBox?.h ?? 20 };
    const pts = systemMapRing(centre, outer.length, size, -Math.PI / 2, Math.PI * 2);
    outer.forEach((n, i) => placed.push(mk(n, pts[i], size, size.fs, { x: 0, y: 0 })));
  } else {
    // группы в объявленном порядке, затем необъявленные, затем без группы одной
    const ids: string[] = [];
    for (const g of data.groups ?? []) ids.push(g.id);
    for (const n of outer) if (n.group && !ids.includes(n.group)) ids.push(n.group);
    const UNGROUPED = '\u0000';
    if (outer.some((n) => !n.group)) ids.push(UNGROUPED);
    const G = ids.length;
    const start = -Math.PI / 2 + (G % 2 === 0 ? Math.PI / G : 0);

    interface Built {
      id: string;
      dir: number;
      items: { node: SystemMapNode; p: SystemMapPoint; hub: boolean }[];
      box: SystemMapBox;
    }
    const built: Built[] = ids.map((gid, gi) => {
      const members = outer.filter((n) => (gid === UNGROUPED ? !n.group : n.group === gid));
      const hubNode = gid === UNGROUPED ? undefined : (members.find((n) => n.hub) ?? members[0]);
      const rest = members.filter((n) => n !== hubNode);
      const dir = G === 1 && !core ? -Math.PI / 2 : start + (gi * Math.PI * 2) / G;
      const hubP = { x: 0, y: 0, w: hubNode ? hubSize.w : 8, h: hubNode ? hubSize.h : 8 };
      const span =
        G === 1 && !core ? Math.PI * 2 : Math.min(Math.PI * 1.6, Math.max(0, rest.length - 1) * 0.62);
      const pts = systemMapRing(hubP, rest.length, size, dir, span);
      const items = [
        ...(hubNode ? [{ node: hubNode, p: { x: 0, y: 0 }, hub: true }] : []),
        ...rest.map((node, i) => ({ node, p: pts[i], hub: false })),
      ];
      const box = systemMapUnionBox(
        items.map((it) => systemMapBoxOf({ ...it.p, ...(it.hub ? hubSize : size) }, 10)),
      );
      return { id: gid, dir, items, box };
    });

    // раздвигаем группы от центра, пока они не перестанут пересекаться
    const shifted = (b: Built, d: number): { ox: number; oy: number; box: SystemMapBox } => {
      const ox = Math.cos(b.dir) * d * 1.45;
      const oy = Math.sin(b.dir) * d;
      return { ox, oy, box: { l: b.box.l + ox, r: b.box.r + ox, t: b.box.t + oy, b: b.box.b + oy } };
    };
    const coreHit = coreBox ? systemMapBoxOf(coreBox, 26) : null;
    let d = G === 1 && !core ? 0 : 40;
    for (; d < 2000; d += 6) {
      const bs = built.map((b) => shifted(b, d).box);
      const pad = (x: SystemMapBox): SystemMapBox => ({ l: x.l - 14, t: x.t - 22, r: x.r + 14, b: x.b + 14 });
      let ok = !coreHit || bs.every((b) => !systemMapOverlaps(pad(b), coreHit));
      for (let i = 0; ok && i < bs.length; i++)
        for (let j = i + 1; ok && j < bs.length; j++)
          if (systemMapOverlaps(pad(bs[i]), pad(bs[j]))) ok = false;
      if (ok) break;
    }
    for (const b of built) {
      const { ox, oy, box } = shifted(b, d);
      const hubAt = { x: ox, y: oy };
      for (const it of b.items) {
        const p = { x: it.p.x + ox, y: it.p.y + oy };
        placed.push(
          it.hub
            ? mk(it.node, p, hubSize, size.fs + 1, coreBox ? { x: 0, y: 0 } : { x: p.x, y: p.y + 1 })
            : mk(it.node, p, size, size.fs, hubAt),
        );
      }
      const g = data.groups?.find((x) => x.id === b.id);
      if (b.id !== UNGROUPED)
        frames.push({
          id: b.id,
          label: g ? (g.code ? `${g.label} · ${g.code}` : g.label) : b.id.toUpperCase(),
          x: box.l,
          y: box.t,
          w: box.r - box.l,
          h: box.b - box.t,
          right: (box.l + box.r) / 2 > 1,
        });
    }
  }

  if (core && coreBox) {
    placed.push({
      node: core,
      status: core.status ?? 'ok',
      ...coreBox,
      cuts: [],
      cut: 0,
      core: true,
      fs: 20,
    });
  }

  // рамка всей карты; над ней полоса для файлового блока и заголовка
  const all = systemMapUnionBox([
    ...placed.map((p) => systemMapBoxOf(p, 4)),
    ...frames.map((f) => ({ l: f.x, t: f.y - 16, r: f.x + f.w, b: f.y + f.h })),
  ]);
  const fileMax = compact ? 3 : 5;
  const header = Math.round(11.5 * 1.45 + fileMax * 11.5 * 1.22 + 18);
  const pad = 18;
  const vb = {
    x: all.l - pad,
    y: all.t - pad - header,
    w: all.r - all.l + pad * 2,
    h: all.b - all.t + pad * 2 + header,
  };
  if (vb.w < 640) {
    vb.x -= (640 - vb.w) / 2;
    vb.w = 640;
  }
  return {
    kind: mode,
    vb,
    placed,
    frames,
    bar: 2.2,
    file: { x: vb.x + 14, y: vb.y + 22, fs: 11.5, max: fileMax, width: vb.w * 0.5 },
    title: { x: vb.x + vb.w - 14, y: vb.y + (compact ? 44 : 52), fs: compact ? 30 : 38 },
  };
}

/** Считает раскладку карты в координатах viewBox. */
export function systemMapLayout(data: EvaSystemMapData, compact: boolean): SystemMapLayoutResult {
  const kind = systemMapResolveLayout(data);
  return kind === 'triad' ? layoutTriad(data, compact) : layoutClusters(data, compact, kind);
}

/* ---- полосы и подписи ----------------------------------------------------- */

/** Полоса как многоугольник; `slantA` / `slantB` срезают конец под углом. */
export function systemMapBarPoints(a: SystemMapPoint, b: SystemMapPoint, hw: number, slantA = 0, slantB = 0): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy * hw;
  const ny = ux * hw;
  const pts: [number, number][] = [
    [a.x + nx + ux * slantA, a.y + ny + uy * slantA],
    [b.x + nx - ux * slantB, b.y + ny - uy * slantB],
    [b.x - nx, b.y - ny],
    [a.x - nx, a.y - ny],
  ];
  return pts.map(([x, y]) => `${systemMapRound(x)},${systemMapRound(y)}`).join(' ');
}

/** Точка на отрезке при параметре t (0..1). */
export const systemMapLerp = (s: SystemMapSeg, t: number): SystemMapPoint => ({
  x: s.a.x + (s.b.x - s.a.x) * t,
  y: s.a.y + (s.b.y - s.a.y) * t,
});

/** Детерминированный хэш строки (FNV-1a), для стабильного «разброса» декора. */
export function systemMapHash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Слова статусов для файлового блока и aria. */
export const SYSTEM_MAP_STATUS_WORD: Readonly<Record<SystemMapStatus, string>> = {
  ok: 'NOMINAL',
  warn: 'DEGRADED',
  fail: 'FAILED',
  offline: 'OFFLINE',
  idle: 'STANDBY',
};

/** Японские подписи вердиктов (вертикальная плашка). */
export const SYSTEM_MAP_VERDICT_JP: Readonly<Record<SystemMapVerdict, string>> = {
  approve: '可決',
  reject: '否決',
  pending: '審議',
};

/** Английские подписи вердиктов. */
export const SYSTEM_MAP_VERDICT_EN: Readonly<Record<SystemMapVerdict, string>> = {
  approve: 'APPROVE',
  reject: 'REJECT',
  pending: 'PENDING',
};

/** Подпись узла: `имя·код` или просто имя. */
export const systemMapNameOf = (n: SystemMapNode): string => (n.code ? `${n.label}·${n.code}` : n.label);

/** Обрезает строку по ширине с многоточием. */
export function systemMapFit(s: string, width: number, fs: number, k = 0.5): string {
  const max = Math.max(3, Math.floor(width / (fs * k)));
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

/** Полосы связей с учётом статусов концов; отсутствующие узлы пропускаются. */
export function systemMapBars(
  links: readonly SystemMapLink[],
  placed: readonly SystemMapPlaced[],
  barUnit: number,
): SystemMapBar[] {
  const byId = new Map(placed.map((p) => [p.node.id, p] as const));
  const out: SystemMapBar[] = [];
  links.forEach((link, i) => {
    const A = byId.get(link.from);
    const B = byId.get(link.to);
    if (!A || !B) return;
    const ends = [A.status, B.status];
    const state: SystemMapBar['state'] =
      link.status === 'fail' || ends.includes('fail')
        ? 'severed'
        : link.status === 'offline' || ends.includes('offline')
          ? 'offline'
          : link.status === 'warn'
            ? 'warn'
            : 'ok';
    const hw = barUnit * (link.weight ?? (A.core || B.core ? 3 : 2));
    out.push({
      key: `${link.from}>${link.to}#${i}`,
      link,
      state,
      hw,
      full: { a: { x: A.x, y: A.y }, b: { x: B.x, y: B.y } },
      vis: { a: systemMapExitPoint(A, B), b: systemMapExitPoint(B, A) },
      phase: systemMapHash(`${link.from}>${link.to}`) % (SYSTEM_MAP_PACKET_STEPS + 4),
    });
  });
  return out;
}

/** Строки файлового блока: выбранный узел или содержимое центральной плашки. */
export function systemMapFileLines(
  nodes: readonly SystemMapNode[],
  selectedId: string | null,
  plate: SystemMapPlate | undefined,
): SystemMapFileLine[] {
  const out: SystemMapFileLine[] = [];
  const selNode = selectedId ? nodes.find((n) => n.id === selectedId) : undefined;
  if (selNode) {
    out.push({ k: 'n', text: `NODE : ${systemMapNameOf(selNode)}`, strong: true });
    if (selNode.kind) out.push({ k: 'k', text: `KIND : ${selNode.kind.toUpperCase()}` });
    out.push({ k: 's', text: `STATUS : ${SYSTEM_MAP_STATUS_WORD[selNode.status ?? 'ok']}` });
    if (selNode.verdict) out.push({ k: 'v', text: `VERDICT : ${SYSTEM_MAP_VERDICT_EN[selNode.verdict]}` });
    if (selNode.value) out.push({ k: 'val', text: `VALUE : ${selNode.value}` });
    (selNode.meta ?? []).forEach((m, i) => out.push({ k: `m${i}`, text: m }));
  } else {
    if (plate?.code) out.push({ k: 'c', text: `CODE : ${plate.code}`, strong: true });
    (plate?.lines ?? []).forEach((m, i) => out.push({ k: `l${i}`, text: m }));
  }
  return out;
}
