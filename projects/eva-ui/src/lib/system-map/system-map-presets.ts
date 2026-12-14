/**
 * Готовые данные для карты системы: триада решений, кластер Kubernetes,
 * автопарк, отказ узлов и каскад отказа. Чистые функции, без Angular.
 */
import {
  EvaSystemMapData,
  SystemMapAlert,
  SystemMapLink,
  SystemMapNode,
  SystemMapStatus,
} from './system-map-model';

/** Пара `[id, подпись, машины]` для генерации автопарка. */
type FleetRegion = [string, string, [string, SystemMapStatus, string, SystemMapStatus?][]];

/* ---- отказ узлов ---------------------------------------------------------- */

/**
 * Отказ узлов: каждый становится `fail` (вердикт — `reject`), а если он хаб
 * группы, остальные узлы группы уходят в `offline`. Связи с отказавшими
 * узлами рвутся сами.
 */
export function systemMapFail(data: EvaSystemMapData, ids: readonly string[]): EvaSystemMapData {
  if (!ids.length) return data;
  const failed = new Set(ids);
  const hubOf = new Map<string, string>();
  for (const n of data.nodes) {
    if (!n.group) continue;
    const members = data.nodes.filter((m) => m.group === n.group);
    const hub = members.find((m) => m.hub) ?? members[0];
    hubOf.set(n.id, hub.id);
  }
  const darkGroups = new Set(
    data.nodes.filter((n) => failed.has(n.id) && n.group && hubOf.get(n.id) === n.id).map((n) => n.group),
  );
  return {
    ...data,
    nodes: data.nodes.map((n): SystemMapNode => {
      if (failed.has(n.id))
        return { ...n, status: 'fail', verdict: n.verdict ? 'reject' : undefined };
      if (n.group && darkGroups.has(n.group)) return { ...n, status: 'offline' };
      return n;
    }),
  };
}

/* ---- триада --------------------------------------------------------------- */

const TRIAD_LOAD: Readonly<Record<SystemMapAlert, [number, number, number]>> = {
  standby: [22, 18, 26],
  contact: [48, 41, 57],
  critical: [71, 88, 79],
  berserk: [94, 97, 0],
};

/**
 * Экран решения из трёх камер для уровня тревоги. Berserk: третья камера
 * отказывает и отклоняет. `failed` отказывает камеры по id
 * (`thalamus`, `cortex`, `medulla`); плашка результата считает голоса.
 */
export function systemMapTriad(
  alert: SystemMapAlert = 'standby',
  failed: readonly string[] = [],
): EvaSystemMapData {
  const load = TRIAD_LOAD[alert];
  const rejectThird = alert === 'berserk';
  const base: SystemMapNode[] = [
    {
      id: 'thalamus',
      label: 'THALAMUS',
      code: '1',
      kind: 'chamber',
      status: 'ok',
      verdict: 'approve',
      value: `LOAD ${load[0]}%`,
      meta: ['ROLE : SENSORY RELAY', 'CYCLE : 4.1 MS'],
    },
    {
      id: 'cortex',
      label: 'CORTEX',
      code: '2',
      kind: 'chamber',
      status: alert === 'critical' ? 'warn' : 'ok',
      verdict: 'approve',
      value: `LOAD ${load[1]}%`,
      meta: ['ROLE : REASONING', 'CYCLE : 3.8 MS'],
    },
    {
      id: 'medulla',
      label: 'MEDULLA',
      code: '3',
      kind: 'chamber',
      status: rejectThird ? 'fail' : 'ok',
      verdict: rejectThird ? 'reject' : 'approve',
      value: rejectThird ? 'NO CARRIER' : `LOAD ${load[2]}%`,
      meta: ['ROLE : AUTONOMIC', 'CYCLE : 4.4 MS'],
    },
  ];
  const chambers = systemMapFail({ nodes: base }, failed).nodes.map((c) =>
    failed.includes(c.id) ? { ...c, value: 'NO CARRIER' } : c,
  );
  const approvals = chambers.filter((c) => c.verdict === 'approve').length;
  return {
    layout: 'triad',
    center: 'triad',
    nodes: [
      ...chambers,
      { id: 'triad', label: 'TRIAD', kind: 'core', meta: ['ARBITER : 2 OF 3', 'UNIT : KESTREL-04'] },
    ],
    links: chambers.map((c): SystemMapLink => ({ from: c.id, to: 'triad', weight: 3 })),
    plate: {
      code: '204',
      lines: [
        'FILE : TRIAD_SYS',
        'EXTENSION : 4004',
        `EX_MODE : ${alert === 'berserk' ? 'ON' : 'OFF'}`,
        'PRIORITY : AAA',
      ],
      title: '決議',
      result:
        approvals === 3
          ? { label: '可決 3/3', tone: 'ok' }
          : { label: `否決 ${3 - approvals}/3`, tone: 'fail' },
    },
  };
}

/* ---- кластер Kubernetes --------------------------------------------------- */

/**
 * Кластер Kubernetes: control plane в центре, четыре рабочих узла как хабы
 * групп, их поды вокруг них. `failed` по умолчанию — один рабочий узел лёг:
 * его связи рвутся, поды уходят в offline.
 */
export function systemMapKubernetes(failed: readonly string[] = ['node-c']): EvaSystemMapData {
  const pods: Record<string, [string, string, SystemMapStatus?, string?][]> = {
    'node-a': [
      ['api', '7F9C', 'ok', 'CPU 41%'],
      ['api', '2B1D', 'ok', 'CPU 38%'],
      ['web', 'C4E0', 'ok', 'CPU 12%'],
      ['auth', '91AA', 'ok', 'CPU 9%'],
      ['dns', '0D3E', 'ok', 'CPU 3%'],
    ],
    'node-b': [
      ['api', '5E72', 'ok', 'CPU 44%'],
      ['worker', 'A13F', 'warn', 'RESTART 6'],
      ['worker', 'D920', 'ok', 'CPU 61%'],
      ['queue', '88B1', 'ok', 'LAG 40MS'],
    ],
    'node-c': [
      ['pg', '0', 'ok', 'PRIMARY'],
      ['cache', '4C2A', 'ok', 'HIT 97%'],
      ['web', '1F7B', 'ok', 'CPU 15%'],
      ['ingest', 'E05C', 'ok', '120/S'],
    ],
    'node-d': [
      ['pg', '1', 'ok', 'REPLICA'],
      ['cache', 'B7D3', 'ok', 'HIT 95%'],
      ['metrics', '3A90', 'ok', 'CPU 22%'],
      ['batch', '6612', 'idle', 'PENDING'],
    ],
  };
  const workers = Object.keys(pods);
  const nodes: SystemMapNode[] = [
    {
      id: 'cp',
      label: 'CONTROL PLANE',
      kind: 'control-plane',
      meta: ['API : 1.31', 'ETCD : 3 MEMBERS', 'REGION : K4-WEST'],
    },
  ];
  const links: SystemMapLink[] = [];
  workers.forEach((w, wi) => {
    const podList = pods[w] ?? [];
    nodes.push({
      id: w,
      label: w.toUpperCase(),
      kind: 'node',
      group: w,
      hub: true,
      value: `${podList.length} PODS`,
      meta: [`ZONE : K4-${String.fromCharCode(97 + wi).toUpperCase()}`, 'KUBELET : 1.31', 'CPU : 8 CORES'],
    });
    links.push({ from: 'cp', to: w, weight: 3 });
    podList.forEach(([app, code, status, value]) => {
      const id = `${w}/${app}-${code}`;
      nodes.push({
        id,
        label: app.toUpperCase(),
        code,
        kind: 'pod',
        group: w,
        status: status ?? 'ok',
        value,
        meta: [`NAMESPACE : ${app === 'dns' ? 'KUBE-SYSTEM' : 'PROD'}`, `NODE : ${w.toUpperCase()}`],
      });
      links.push({ from: w, to: id, weight: 1 });
    });
  });
  links.push({ from: 'node-c/pg-0', to: 'node-d/pg-1', weight: 1, label: 'REPL' });
  return systemMapFail(
    {
      layout: 'clusters',
      center: 'cp',
      nodes,
      links,
      groups: workers.map((w, i) => ({ id: w, label: w.toUpperCase(), code: `ZONE ${String.fromCharCode(65 + i)}` })),
      plate: {
        code: 'K8S-31',
        lines: ['CLUSTER : KESTREL-PROD', 'NODES : 4 · PODS : 17', 'SCHED : SPREAD'],
        title: '系統図',
      },
    },
    failed,
  );
}

/* ---- автопарк ------------------------------------------------------------- */

const FLEET_REGIONS = ['NORTH', 'EAST', 'SOUTH', 'WEST', 'HARBOR', 'RIDGE', 'MESA', 'TUNDRA'];
const FLEET_VALUES = ['92 KM/H', '88 KM/H', 'PARKED', '71 KM/H', '64 KM/H', '58 KM/H', '80 KM/H', '44 KM/H', '77 KM/H'];

/** Сгенерированный автопарк: `regions` ретрансляторов (2–8), `units` машин, все исправны. */
function fleetRegions(regions: number, units: number): FleetRegion[] {
  const n = Math.max(2, Math.min(FLEET_REGIONS.length, Math.round(regions)));
  const total = Math.max(n, Math.round(units));
  return FLEET_REGIONS.slice(0, n).map((name, ri): FleetRegion => {
    const count = Math.floor(total / n) + (ri < total % n ? 1 : 0);
    return [
      name.toLowerCase(),
      name,
      Array.from({ length: count }, (_, j) => [
        `K4-${ri + 1}${String(j + 1).padStart(2, '0')}`,
        'ok' as const,
        FLEET_VALUES[(ri * 5 + j * 3) % FLEET_VALUES.length] ?? '',
      ] as [string, SystemMapStatus, string]),
    ];
  });
}

/** Ручной набор регионов по умолчанию. */
const DEFAULT_FLEET: FleetRegion[] = [
  ['north', 'NORTH', [
    ['K4-11', 'ok', '92 KM/H'],
    ['K4-12', 'ok', '88 KM/H'],
    ['K4-13', 'warn', 'LOW FUEL'],
    ['K4-14', 'ok', 'PARKED'],
    ['K4-15', 'ok', '64 KM/H', 'warn'],
  ]],
  ['east', 'EAST', [
    ['K4-21', 'ok', '71 KM/H'],
    ['K4-22', 'ok', 'PARKED'],
    ['K4-23', 'offline', 'NO SIGNAL', 'offline'],
    ['K4-24', 'ok', '58 KM/H'],
    ['K4-25', 'ok', '80 KM/H'],
    ['K4-26', 'ok', '44 KM/H'],
  ]],
  ['south', 'SOUTH', [
    ['K4-31', 'ok', '77 KM/H'],
    ['K4-32', 'ok', '93 KM/H'],
    ['K4-33', 'ok', 'PARKED'],
    ['K4-34', 'idle', 'DOCKED'],
  ]],
  ['west', 'WEST', [
    ['K4-41', 'ok', '66 KM/H'],
    ['K4-42', 'ok', '70 KM/H', 'warn'],
    ['K4-43', 'ok', '52 KM/H'],
    ['K4-44', 'ok', 'PARKED'],
    ['K4-45', 'ok', '81 KM/H'],
  ]],
];

/**
 * Автопарк: наземный хаб в центре, ретранслятор на регион, машины вокруг своего
 * ретранслятора. Связь читается из ссылок: деградировавшие — янтарные, потерянные —
 * пунктирный след. `failed` по умолчанию пуст. Без `size` — ручной набор регионов.
 */
export function systemMapFleet(
  failed: readonly string[] = [],
  size?: { regions?: number; units?: number },
): EvaSystemMapData {
  const regions: FleetRegion[] = size
    ? fleetRegions(size.regions ?? 6, size.units ?? 40)
    : DEFAULT_FLEET;
  const nodes: SystemMapNode[] = [
    { id: 'hub', label: 'GROUND HUB', kind: 'hub', meta: ['SITE : K4 DEPOT', 'UPLINK : 2 × 10 GBIT'] },
  ];
  const links: SystemMapLink[] = [];
  regions.forEach(([rid, name, vehicles], ri) => {
    const relay = `relay-${rid}`;
    nodes.push({
      id: relay,
      label: `RELAY ${name.slice(0, 1)}`,
      code: String(ri + 1),
      kind: 'relay',
      group: rid,
      hub: true,
      value: `${vehicles.length} UNITS`,
      meta: [`REGION : ${name}`, 'BACKHAUL : FIBRE'],
    });
    links.push({ from: 'hub', to: relay, weight: 3, label: ri === 1 ? '38 MS' : undefined });
    vehicles.forEach(([vid, status, value, link]) => {
      nodes.push({
        id: vid,
        label: vid,
        kind: 'vehicle',
        group: rid,
        status,
        value,
        meta: [`REGION : ${name}`, `LINK : ${link === 'warn' ? 'DEGRADED' : link === 'offline' ? 'LOST' : 'LTE'}`],
      });
      links.push({ from: relay, to: vid, weight: 1, status: link });
    });
  });
  const vehicleCount = nodes.length - 1 - regions.length;
  return systemMapFail(
    {
      layout: 'clusters',
      center: 'hub',
      nodes,
      links,
      groups: regions.map(([rid, name], i) => ({ id: rid, label: name, code: `R${i + 1}` })),
      plate: {
        code: `FLT-${vehicleCount}`,
        lines: [
          'FLEET : KESTREL GROUND',
          `UNITS : ${vehicleCount} · RELAYS : ${regions.length}`,
          'POLL : 1 S',
        ],
        title: '通信網',
      },
    },
    failed,
  );
}

/* ---- каскад отказа ------------------------------------------------------- */

/** Узел, с которого начинается каскад: первый `relay`, иначе первый узел. */
export function systemMapCascadeOrigin(data: EvaSystemMapData): string | undefined {
  return (data.nodes.find((n) => n.kind === 'relay') ?? data.nodes[0])?.id;
}

/**
 * Момент, когда волна доходит до каждого узла (мс от старта). Переходы
 * весят по-разному (магистраль медленнее хопа до машины), соседи сдвинуты,
 * а расписание растянуто, чтобы закончиться за `duration`.
 */
export function systemMapCascadeArrival(
  data: EvaSystemMapData,
  origin: string | undefined,
  duration = 2500,
  stage = 300,
): Map<string, number> {
  const nbr = new Map<string, { to: string; w: number }[]>();
  const add = (a: string, b: string, w: number): void => {
    nbr.set(a, [...(nbr.get(a) ?? []), { to: b, w }]);
  };
  (data.links ?? []).forEach((l) => {
    const w = (l.weight ?? 2) >= 3 ? 3 : 1;
    add(l.from, l.to, w);
    add(l.to, l.from, w);
  });
  const at = new Map<string, number>();
  if (!origin) return at;
  at.set(origin, 0);
  const queue = [origin];
  while (queue.length) {
    queue.sort((a, b) => (at.get(a) ?? 0) - (at.get(b) ?? 0));
    const id = queue.shift();
    if (id === undefined) break;
    const t = at.get(id) ?? 0;
    (nbr.get(id) ?? []).forEach((e, j) => {
      const next = t + (e.w === 3 ? 4 : 1.2) + j * 0.55;
      if (next < (at.get(e.to) ?? Infinity)) {
        at.set(e.to, next);
        queue.push(e.to);
      }
    });
  }
  const last = Math.max(1, ...at.values());
  const k = Math.max(0, duration - stage) / last;
  return new Map([...at].map(([id, t]) => [id, t * k] as const));
}

/**
 * Карта на момент `elapsed` каскада: узел amber, как только до него дошла
 * волна, затем red через `stage` мс. Связи к красным узлам рвутся сами.
 */
export function systemMapCascadeFrame(
  data: EvaSystemMapData,
  arrive: ReadonlyMap<string, number>,
  elapsed: number,
  stage = 300,
): EvaSystemMapData {
  return {
    ...data,
    nodes: data.nodes.map((n): SystemMapNode => {
      const a = arrive.get(n.id);
      if (a === undefined || elapsed < a) return n;
      if (elapsed < a + stage) return { ...n, status: 'warn' };
      return { ...n, status: 'fail', verdict: n.verdict ? 'reject' : undefined };
    }),
  };
}
