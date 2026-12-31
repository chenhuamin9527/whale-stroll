import type { IslandSurface, Json } from '@minimax/mcode-plugin-extension';
import { Box, Svg } from '@minimax/mcode-plugin-extension/ui';
import {
  EAT_CENTER, FEAST_LINE, FEAST_MS, HIT, LEFT_EDGE, PAT_FX_MS, PAT_LINES, STRIP_H, TICK_MS,
  STAND_PHASE_MS, WALK_CENTER, WALK_CYCLE_MS, WALK_SPEED, effectSvg, feastSvg, idleSvg, restX, rightEdge,
  sceneWidth, walkSvg,
} from './whale-art';
import type { EffectKind, Facing } from './whale-art';

type Layer = IslandSurface<{ board?: Board }>;

interface Effect {
  id: number;
  at: number;
  svg: string;
}

type ActKind = 'walk' | 'stand' | 'eat' | 'sit' | 'yawn' | 'doze';

interface Act {
  id: number;
  kind: ActKind;
  start: number;
  until: number;
  fromX: number;
  toX: number;
  face: Facing;
}

interface Board {
  clock: number;
  width: number;
  act: Act;
  actSeq: number;
  lastEatAt: number;
  effects: Effect[];
  seq: number;
  pats: number;
  lastPatAt: number;
  lastFeed: number;
  targetOn: boolean;
  targetX: number;
  targetFace: Facing;
  reduced: boolean;
  sceneKey: string;
  sceneSvg: string;
}

// The art and interaction Islands of one conversation share this module instance.
// Only the interaction layer registers pointer listeners; the art layer stays click-through.
let active: Board | undefined;
let paintArt: (() => void) | undefined;

function readClock(board: Board): number {
  board.clock = Math.max(Date.now(), board.clock);
  return board.clock;
}

function widthOf(columns: number): number {
  return sceneWidth(columns);
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

function currentPose(board: Board, now: number): { x: number; face: Facing } {
  const act = board.act;
  if (act.kind !== 'walk') return { x: act.fromX, face: act.face };
  const span = Math.max(1, act.until - act.start);
  const progress = clamp((now - act.start) / span, 0, 1);
  return { x: act.fromX + (act.toX - act.fromX) * progress, face: act.face };
}

function makeAct(board: Board, kind: ActKind, fromX: number, toX: number, face: Facing, duration: number, now: number): Act {
  const id = board.actSeq + 1;
  board.actSeq = id;
  const dur = Math.max(120, duration);
  return { id, kind, start: now, until: now + dur, fromX, toX, face };
}

// Walk durations snap to the start of the feet-together frame slot (STAND_PHASE_MS, frame 5 of
// the 12-frame cycle) plus a whole number of frame cycles. The 60ms tick hands off to the next
// scene inside that 85ms slot, so the stop picture matches the standing pose; only the motion
// eases out.
function quantizedWalk(distance: number): number {
  const raw = (Math.abs(distance) / WALK_SPEED) * 1000;
  const n = Math.max(0, Math.round((raw - STAND_PHASE_MS) / WALK_CYCLE_MS));
  return STAND_PHASE_MS + n * WALK_CYCLE_MS;
}

function standAt(board: Board, now: number, x: number, face: Facing, lo: number, hi: number): Act {
  const duration = lo + Math.random() * (hi - lo);
  return makeAct(board, 'stand', x, x, face, duration, now);
}

// Pick the next activity after one finishes: after a stroll she rests a little, after resting she
// picks a random spot in the strip to stroll to, and now and then she treats herself to a rice
// meal on her own (with a cooldown so it stays occasional).
function nextAct(board: Board, now: number): Act {
  const width = board.width;
  const right = rightEdge(width);
  const prev = board.act;
  if (board.reduced) {
    const x = restX(width);
    return makeAct(board, 'stand', x, x, 1, 3600000, now);
  }
  const x = clamp(prev.kind === 'walk' ? prev.toX : prev.fromX, LEFT_EDGE, right);
  if (prev.kind === 'walk') {
    // Finishing a stroll: settle into a random rest, sometimes a self-chosen meal.
    const canEat = now - board.lastEatAt > 35000;
    if (canEat && Math.random() < 0.13) {
      board.lastEatAt = now;
      return makeAct(board, 'eat', x, x, prev.face, FEAST_MS, now);
    }
    const rest = Math.random();
    if (rest < 0.38) return makeAct(board, 'sit', x, x, 1, 2600 + Math.random() * 2000, now);
    if (rest < 0.70) return makeAct(board, 'yawn', x, x, prev.face, 2400 + Math.random() * 600, now);
    return makeAct(board, 'doze', x, x, 1, 3600 + Math.random() * 2000, now);
  }
  // Any resting pose (sit / yawn / doze) and a finished meal get up and stroll somewhere.
  const span = Math.max(30, right - LEFT_EDGE);
  const dir = Math.random() < 0.5 ? -1 : 1;
  const dist = Math.min(span, 70 + Math.random() * Math.min(300, span * 0.5));
  let target = x + dir * dist;
  if (target < LEFT_EDGE || target > right) target = x - dir * dist;
  target = clamp(target, LEFT_EDGE, right);
  if (Math.abs(target - x) < 36) target = x <= LEFT_EDGE + span / 2 ? right : LEFT_EDGE;
  const face: Facing = target >= x ? 1 : -1;
  return makeAct(board, 'walk', x, target, face, quantizedWalk(target - x), now);
}

function startFeast(board: Board, now: number): void {
  if (board.act.kind === 'eat') {
    board.act = { ...board.act, until: now + FEAST_MS };
    return;
  }
  const pose = currentPose(board, now);
  board.lastEatAt = now;
  board.act = makeAct(board, 'eat', pose.x, pose.x, pose.face, FEAST_MS, now);
}

function addEffect(board: Board, kind: EffectKind, line: string, now: number): void {
  const pose = currentPose(board, now);
  const id = board.seq + 1;
  board.seq = id;
  const center = pose.x + (board.act.kind === 'eat' ? EAT_CENTER : WALK_CENTER);
  const svg = effectSvg(board.width, { kind, line, center, age: 0 });
  board.effects.push({ id, at: now, svg });
  if (board.effects.length > 3) board.effects.shift();
}

function feedNow(board: Board, now: number): void {
  startFeast(board, now);
  addEffect(board, 'feast', FEAST_LINE, now);
}

function pat(board: Board, now: number): void {
  board.pats += 1;
  const line = PAT_LINES[(board.pats - 1) % PAT_LINES.length] ?? PAT_LINES[0] ?? '';
  addEffect(board, 'pat', line, now);
}

function createBoard(now: number, surface: Layer): Board {
  const width = widthOf(surface.columns);
  const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const x = restX(width);
  const right = rightEdge(width);
  const board: Board = {
    clock: now,
    width,
    act: { id: 0, kind: 'stand', start: now, until: now + 1000, fromX: x, toX: x, face: 1 },
    actSeq: 0,
    lastEatAt: -1000000,
    effects: [],
    seq: 0,
    pats: 0,
    lastPatAt: -1000000,
    lastFeed: -1,
    targetOn: false,
    targetX: 0,
    targetFace: 1,
    reduced,
    sceneKey: '',
    sceneSvg: '',
  };
  if (reduced) {
    board.act = makeAct(board, 'stand', x, x, 1, 3600000, now);
  } else {
    const firstTarget = Math.min(right, x + 130);
    if (firstTarget - x > 24) {
      board.act = makeAct(board, 'walk', x, firstTarget, 1, quantizedWalk(firstTarget - x), now);
    } else {
      board.act = standAt(board, now, x, 1, 500, 1500);
    }
  }
  return board;
}

function rebindWidth(board: Board, now: number, next: number): void {
  if (board.reduced) {
    board.width = next;
    const x = restX(next);
    board.act = makeAct(board, 'stand', x, x, 1, 3600000, now);
    board.sceneKey = '';
    return;
  }
  const pose = currentPose(board, now);
  const prev = board.act;
  board.width = next;
  const right = rightEdge(next);
  if (prev.kind === 'walk') {
    const from = clamp(pose.x, LEFT_EDGE, right);
    const to = clamp(prev.toX, LEFT_EDGE, right);
    if (Math.abs(to - from) < 20) {
      board.act = standAt(board, now, to, pose.face, 500, 1600);
    } else {
      const face: Facing = to >= from ? 1 : -1;
      board.act = makeAct(board, 'walk', from, to, face, quantizedWalk(to - from), now);
    }
  } else {
    const x = clamp(prev.fromX, LEFT_EDGE, right);
    board.act = prev.kind === 'eat'
      ? makeAct(board, 'eat', x, x, prev.face, Math.max(300, prev.until - now), now)
      : { ...prev, fromX: x, toX: x };
  }
  board.sceneKey = '';
}

function artwork(surface: Layer) {
  if (!surface.state) {
    let pending = false;
    // Merge repaint requests on the art layer's own clock; nothing polls while idle.
    paintArt = () => {
      if (pending) return;
      pending = true;
      const stop = surface.every(16, () => {
        stop();
        pending = false;
        surface.setState({});
      });
    };
    surface.setState({});
  }
  const board = active;
  if (!board) return null;
  const now = readClock(board);
  // The art layer is the single source of truth for the strip width: a zero-height interaction
  // layer can report a different column count, and alternating between the two would rebuild the
  // scene (restarting its animations) over and over.
  if (surface.columns > 0) {
    const next = widthOf(surface.columns);
    if (Math.abs(next - board.width) > 2) rebindWidth(board, now, next);
  }
  // Reuse the same SVG string across repaints so the host keeps the image and its CSS animation
  // running; regenerate only when a new activity starts or the width changed.
  const act = board.act;
  const sceneKey = act.kind + ':' + act.id + ':' + board.width;
  if (board.sceneKey !== sceneKey || !board.sceneSvg) {
    if (act.kind === 'eat') {
      board.sceneSvg = feastSvg(board.width, act.fromX, act.face, Math.max(0, now - act.start));
    } else if (act.kind === 'walk' || act.kind === 'stand') {
      const walking = act.kind === 'walk';
      board.sceneSvg = walkSvg(board.width, {
        from: act.fromX,
        to: walking ? act.toX : act.fromX,
        face: act.face,
        duration: walking ? Math.max(1, act.until - act.start) : 1000,
        age: walking ? Math.max(0, now - act.start) : 0,
        still: !walking,
      });
    } else {
      board.sceneSvg = idleSvg(board.width, {
        action: act.kind,
        x: act.fromX,
        face: act.face,
        age: Math.max(0, now - act.start),
        duration: Math.max(1, act.until - act.start),
      });
    }
    board.sceneKey = sceneKey;
  }
  const scene = board.sceneSvg;
  const effects = board.effects.map((fx) =>
    Svg({
      key: 'fx-' + fx.id,
      source: fx.svg,
      width: '100%',
      height: STRIP_H,
      position: 'absolute',
      bottom: 0,
      left: 0,
      alt: '',
    }),
  );
  return Box({
    position: 'relative',
    width: '100%',
    height: STRIP_H,
    children: [
      Svg({
        key: 'scene',
        source: scene,
        width: '100%',
        height: STRIP_H,
        position: 'absolute',
        bottom: 0,
        left: 0,
        alt: '',
      }),
      ...effects,
    ],
  });
}

export default function Stroll(props: Readonly<Record<string, Json>>, surface: Layer) {
  if (props.art === true) return artwork(surface);

  const initialNow = Date.now();
  const board: Board = surface.state?.board ?? createBoard(initialNow, surface);
  const redraw = () => surface.setState({ board });
  const now = readClock(board);

  if (!surface.state) {
    active = board;
    surface.onPointer((event) => {
      if (event.type !== 'down') return;
      if (event.button && event.button !== 'left') return;
      const time = readClock(board);
      if (time - board.lastPatAt <= 460) {
        board.lastPatAt = -1000000;
        feedNow(board, time);
      } else {
        board.lastPatAt = time;
        pat(board, time);
      }
      paintArt?.();
    });
    surface.every(TICK_MS, () => {
      const time = readClock(board);
      let dirty = false;
      if (time >= board.act.until) {
        board.act = nextAct(board, time);
        // A self-chosen meal gets its own "rice time!" bubble too.
        if (board.act.kind === 'eat') addEffect(board, 'feast', FEAST_LINE, time);
        paintArt?.();
        dirty = true;
      }
      const before = board.effects.length;
      board.effects = board.effects.filter((fx) => time - fx.at < PAT_FX_MS + 40);
      if (board.effects.length !== before) paintArt?.();
      const pose = currentPose(board, time);
      if (!board.targetOn || board.targetFace !== pose.face || Math.abs(board.targetX - pose.x) > 0.25) {
        board.targetOn = true;
        board.targetX = pose.x;
        board.targetFace = pose.face;
        dirty = true;
      }
      if (dirty) redraw();
    });
    redraw();
    paintArt?.();
  }

  const feed = typeof props.feed === 'number' ? props.feed : -1;
  if (feed > 0 && feed !== board.lastFeed) {
    board.lastFeed = feed;
    feedNow(board, readClock(board));
    paintArt?.();
  }

  const pose = currentPose(board, now);
  return Box({
    position: 'relative',
    width: '100%',
    height: 0,
    children: [
      Box({
        key: 'whale',
        position: 'absolute',
        left: Math.round(pose.x + HIT.left),
        bottom: HIT.bottom,
        width: HIT.width,
        height: HIT.height,
      }),
    ],
  });
}
