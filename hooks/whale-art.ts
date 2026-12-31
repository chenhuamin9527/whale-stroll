// Scene artwork and motion for the whale-girl stroll plugin.
// The walking scene plays twelve baseline-aligned frame illustrations (six originals plus six
// flow-interpolated in-betweens); position and facing come from
// the activity the interaction layer schedules (random strolls, pauses and meals).

import { EAT_SPRITE, IDLE_DOZE, IDLE_SIT, IDLE_YAWN, WALK_FRAMES, WALK_SPACE } from './whale-sprites';

export const STRIP_H = 96;
export const GROUND = 8;
export const FEAST_MS = 4200;
export const PAT_FX_MS = 2800;
export const TICK_MS = 60;
export const WALK_SPEED = 34; // px per second, matched to the frame cycle stride length
export const LEFT_EDGE = 14;

export type Facing = 1 | -1;
export type EffectKind = 'pat' | 'feast';
export type EffectSpec = { kind: EffectKind; line: string; center: number; age?: number };
export type WalkOptions = { from: number; to: number; face: Facing; duration: number; age: number; still?: boolean };

export const PAT_LINES = [
  '鱼片~ 摸摸头',
  '咕噜咕噜…',
  '不是胖，是鲸鱼！',
  '白饭呢？',
  '摸鱼中，勿扰',
  '尾巴不可以乱摸啦',
];
export const FEAST_LINE = '白饭！开饭啦！';

const STEP_MS = 85; // one walk frame (twelve frames per 1.02s cycle)
const FRAMES = WALK_FRAMES.length;
const CYCLE_MS = STEP_MS * FRAMES;
// 1-based index of the feet-together pose (original frame 3) inside the 12-frame cycle.
export const STAND_FRAME = 5;
export const STAND_PHASE_MS = (STAND_FRAME - 1) * STEP_MS;
export const WALK_CYCLE_MS = CYCLE_MS;
const RIGHT_PAD = 16;

const WALK_H = 88;
const WALK_SCALE = WALK_H / WALK_SPACE.h;
const WALK_W = Math.round(WALK_SPACE.w * WALK_SCALE * 10) / 10;
const EAT_H = 86;
const EAT_W = Math.round((EAT_H * EAT_SPRITE.w * 10) / EAT_SPRITE.h) / 10;
export const WALK_CENTER = WALK_SPACE.centerX * WALK_SCALE;
export const EAT_CENTER = EAT_W / 2;
const WALK_Y = STRIP_H - GROUND - WALK_H;
const EAT_Y = STRIP_H - GROUND - EAT_H;

export const HIT = { left: 11, bottom: 6, width: 37, height: WALK_H } as const;

type FrameBox = { uri: string; x: number; y: number; w: number; h: number };

export function sceneWidth(columns: number): number {
  return columns > 0 ? Math.round((columns + 0.5) * 8) : 720;
}

export function rightEdge(width: number): number {
  return Math.max(LEFT_EDGE, width - WALK_W - RIGHT_PAD);
}

export function restX(width: number): number {
  return LEFT_EDGE + (rightEdge(width) - LEFT_EDGE) / 2;
}

function xml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function textWidth(text: string, size: number): number {
  let w = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    w += code > 0x2e80 ? size : size * 0.58;
  }
  return w;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

const FONT = "'PingFang SC','Microsoft YaHei','Noto Sans SC','Hiragino Sans GB',system-ui,sans-serif";
const FIX = (n: number) => (Math.round(n * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
const NUM = (n: number) => (Math.round(n * 100) / 100).toFixed(2);

function frameImage(f: FrameBox, i: number): string {
  return '<image class="wf wf' + i + '" href="' + f.uri + '" x="' + FIX(f.x * WALK_SCALE) + '" y="' + FIX(f.y * WALK_SCALE) +
    '" width="' + FIX(f.w * WALK_SCALE) + '" height="' + FIX(f.h * WALK_SCALE) + '" preserveAspectRatio="none"/>';
}

export function walkSvg(width: number, o: WalkOptions): string {
  const W = Math.max(160, width);
  const from = clamp(o.from, LEFT_EDGE, rightEdge(W));
  const to = clamp(o.to, LEFT_EDGE, rightEdge(W));
  const still = o.still === true;
  const age = Math.max(0, o.age);
  const duration = Math.max(1, o.duration);
  const span = to - from;
  // Short ease-in at departure and ease-out on arrival around a linear cruise.
  const tIn = Math.min(160, duration * 0.2);
  const tOut = Math.min(220, duration * 0.25);
  const pIn = (tIn / duration) * 100;
  const pOut = (1 - tOut / duration) * 100;
  const xIn = from + span * (tIn / duration) * 0.45;
  const xOut = to - span * (tOut / duration) * 0.45;
  const delays = WALK_FRAMES.map((_, i) => '    .wf' + (i + 1) + '{animation-delay:calc(var(--seek) + ' + (i * STEP_MS) + 'ms)}').join('\n');
  const passX = still
    ? '.pass-x{transform:translateX(' + FIX(from) + 'px)}'
    : '.pass-x{animation:passX var(--dur) linear both;animation-delay:var(--seek)}\n    @keyframes passX{\n' +
      '      0%{transform:translateX(' + FIX(from) + 'px);animation-timing-function:cubic-bezier(.35,.15,.55,.95)}\n' +
      '      ' + pIn.toFixed(2) + '%{transform:translateX(' + FIX(xIn) + 'px);animation-timing-function:linear}\n' +
      '      ' + pOut.toFixed(2) + '%{transform:translateX(' + FIX(xOut) + 'px);animation-timing-function:cubic-bezier(.25,.55,.35,1)}\n' +
      '      100%{transform:translateX(' + FIX(to) + 'px)}\n    }';
  const css = `
    svg{--seek:${(-age).toFixed(1)}ms;--dur:${duration.toFixed(1)}ms}
    .shadow{fill:#16335d;opacity:.16}
    .sprite{transform-box:fill-box;transform-origin:50% 100%}
    .still .sprite{animation:idle 2.6s ease-in-out infinite alternate}
    .wf{opacity:0;animation:chow ${(CYCLE_MS / 1000).toFixed(3)}s step-end infinite}
${delays}
    .still .wf{animation:none;opacity:0}
    .still .wf${STAND_FRAME}{opacity:1}
    ${passX}
    @keyframes chow{0%{opacity:1}${(100 / FRAMES).toFixed(4)}%{opacity:0}}
    @keyframes idle{from{transform:translateY(0) rotate(-.5deg)}to{transform:translateY(-1.3px) rotate(.5deg)}}
    @media(prefers-reduced-motion:reduce){
      .pass-x,.wf,.sprite{animation:none!important}
      .pass-x{transform:translateX(${FIX(from)}px)}
      .wf{opacity:0}
      .wf${STAND_FRAME}{opacity:1}
    }
  ` ;
  const frames = WALK_FRAMES.map((f, i) => frameImage(f, i + 1)).join('\n            ');
  const sprite = o.face === -1
    ? '<g transform="translate(' + FIX(2 * WALK_CENTER) + ' 0) scale(-1 1)">\n            ' + frames + '\n            </g>'
    : frames;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${STRIP_H}"${still ? ' class="still"' : ''}>
    <style>${css}</style>
    <g transform="translate(0 ${FIX(WALK_Y)})">
      <g class="pass-x">
        <ellipse class="shadow" cx="${FIX(WALK_CENTER)}" cy="${FIX(WALK_H + 1.3)}" rx="${FIX(WALK_W * 0.25)}" ry="3.1"/>
        <g class="sprite">
          <rect x="-3" y="-2" width="${FIX(WALK_W + 6)}" height="${FIX(WALK_H + 3)}" fill="none"/>
          ${sprite}
        </g>
      </g>
    </g>
  </svg>`;
}

export function feastSvg(width: number, x: number, face: Facing, elapsed = 0): string {
  const W = Math.max(160, width);
  const safeX = clamp(x, LEFT_EDGE, rightEdge(W));
  const cx = safeX + EAT_CENTER;
  const flip = face === -1 ? `translate(${FIX(2 * cx)} 0) scale(-1 1)` : '';
  const css = `
    .shadow{fill:#16335d;opacity:.17}
    .bob{transform-box:fill-box;transform-origin:50% 100%;animation:munch .44s ease-in-out infinite alternate}
    .note{font-family:${FONT};fill:#7fb0e6;font-weight:700;animation:note 1.7s ease-out infinite;animation-delay:${(-Math.min(1600, Math.max(0, elapsed))).toFixed(0)}ms}
    .n2{animation-delay:-.85s}
    @keyframes munch{from{transform:translateY(0) rotate(-0.8deg)}to{transform:translateY(-1.5px) rotate(0.8deg)}}
    @keyframes note{0%{opacity:0;transform:translate(0,2px)}20%{opacity:1}100%{opacity:0;transform:translate(5px,-9px)}}
    @media(prefers-reduced-motion:reduce){.bob,.note{animation:none!important}.note{opacity:.7}}
  ` ;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${STRIP_H}">
    <style>${css}</style>
    <g transform="translate(0 ${EAT_Y})">
      <ellipse class="shadow" cx="${FIX(cx)}" cy="${FIX(EAT_H + 1.4)}" rx="${FIX(EAT_W * 0.24)}" ry="3.1"/>
      <g transform="${flip}">
        <g transform="translate(${NUM(safeX)} 0)">
          <g class="bob">
            <image href="${EAT_SPRITE.uri}" x="0" y="0" width="${FIX(EAT_W)}" height="${EAT_H}" preserveAspectRatio="none"/>
            <text class="note n1" x="${FIX(EAT_W * 0.84)}" y="${FIX(EAT_H * 0.70)}" font-size="8">♪</text>
            <text class="note n2" x="${FIX(EAT_W * 0.93)}" y="${FIX(EAT_H * 0.78)}" font-size="6.5">♫</text>
          </g>
        </g>
      </g>
    </g>
  </svg>`;
}

export type IdleAction = 'sit' | 'yawn' | 'doze';
export type IdleOptions = { action: IdleAction; x: number; face: Facing; age: number; duration: number };

function placedImage(f: FrameBox, cls: string): string {
  return '<image class="pose ' + cls + '" href="' + f.uri + '" x="' + FIX(f.x * WALK_SCALE) + '" y="' + FIX(f.y * WALK_SCALE) +
    '" width="' + FIX(f.w * WALK_SCALE) + '" height="' + FIX(f.h * WALK_SCALE) + '" preserveAspectRatio="none"/>';
}

// Resting scenes: sit down and breathe, yawn (stretch frame then relaxed frame), or hug the tail
// and doze off with drifting "z" letters. The character stays anchored where the stroll stopped.
export function idleSvg(width: number, o: IdleOptions): string {
  const W = Math.max(160, width);
  const x = clamp(o.x, LEFT_EDGE, rightEdge(W));
  const age = Math.max(0, o.age);
  const duration = Math.max(1, o.duration);
  const flip = o.face === -1 ? 'translate(' + FIX(2 * WALK_CENTER) + ' 0) scale(-1 1)' : '';
  let body = '';
  let extra = '';
  if (o.action === 'sit') {
    body = placedImage(IDLE_SIT, 'breath');
  } else if (o.action === 'doze') {
    body = placedImage(IDLE_DOZE, 'doze');
    extra = '<text class="zz z1" x="' + FIX(WALK_CENTER + 17) + '" y="27">z</text>' +
      '<text class="zz z2" x="' + FIX(WALK_CENTER + 23) + '" y="18">Z</text>';
  } else {
    body = placedImage(IDLE_YAWN[0], 'yawn-a') + placedImage(IDLE_YAWN[1], 'yawn-b');
  }
  const css = `
    svg{--seek:${(-age).toFixed(1)}ms;--dur:${duration.toFixed(1)}ms}
    .shadow{fill:#16335d;opacity:.16}
    .pose{transform-box:fill-box;transform-origin:50% 100%}
    .breath{animation:breathe 2.8s ease-in-out infinite alternate}
    .doze{animation:nod 2.9s ease-in-out infinite alternate}
    .yawn-a{opacity:1;animation:yawnA var(--dur) linear both;animation-delay:var(--seek)}
    .yawn-b{opacity:0;animation:yawnB var(--dur) linear both;animation-delay:var(--seek)}
    .zz{font-family:${FONT};font-weight:700;fill:#8fb2dc;opacity:0}
    .z1{font-size:9px;animation:zfloat 3.1s ease-out infinite}
    .z2{font-size:10.5px;animation:zfloat 3.1s ease-out infinite;animation-delay:-1.55s}
    @keyframes breathe{from{transform:translateY(0) rotate(-.35deg)}to{transform:translateY(-1.2px) rotate(.35deg)}}
    @keyframes nod{from{transform:rotate(-.6deg)}to{transform:translateY(.8px) rotate(1.3deg)}}
    @keyframes yawnA{0%{opacity:1}54.99%{opacity:1}55%{opacity:0}100%{opacity:0}}
    @keyframes yawnB{0%{opacity:0}54.99%{opacity:0}55%{opacity:1}100%{opacity:1}}
    @keyframes zfloat{0%{opacity:0;transform:translate(0,2px) scale(.8)}22%{opacity:.95}100%{opacity:0;transform:translate(6px,-12px) scale(1.15)}}
    @media(prefers-reduced-motion:reduce){
      .breath,.doze,.yawn-a,.yawn-b,.zz{animation:none!important}
      .yawn-a{opacity:0}
      .yawn-b{opacity:1}
      .zz{display:none}
    }
  ` ;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${STRIP_H}">
    <style>${css}</style>
    <g transform="translate(0 ${FIX(WALK_Y)})">
      <g class="pass-x" transform="translate(${NUM(x)} 0)">
        <ellipse class="shadow" cx="${FIX(WALK_CENTER)}" cy="${FIX(WALK_H + 1.3)}" rx="${FIX(WALK_W * 0.30)}" ry="3.1"/>
        ${flip ? '<g transform="' + flip + '">' + body + extra + '</g>' : body + extra}
      </g>
    </g>
  </svg>`;
}

export function effectSvg(width: number, spec: EffectSpec): string {
  const W = Math.max(160, width);
  const age = Math.max(0, spec.age ?? 0);
  const size = 10.5;
  const tw = textWidth(spec.line, size);
  const bw = Math.max(46, Math.ceil(tw + 18));
  const bh = 22;
  const bx = clamp(spec.center, bw / 2 + 6, W - bw / 2 - 6);
  const top = 1;
  const bottom = top + bh;
  const left = bx - bw / 2;
  const tail = `M${FIX(bx - 5)} ${FIX(bottom - 1)} L${FIX(bx)} ${FIX(bottom + 5)} L${FIX(bx + 5)} ${FIX(bottom - 1)} Z`;
  const hx = spec.center;
  const spots = [
    { x: hx - 22, y: 46, d: 60, tx: -7, s: 0.95, c: '#ff8fb1' },
    { x: hx + 20, y: 43, d: 240, tx: 6, s: 0.8, c: '#ffadc6' },
    { x: hx + 27, y: 51, d: 420, tx: 10, s: 0.68, c: '#ffd08a' },
  ];
  const hearts = spots
    .map((sp) => {
      const px = clamp(sp.x, 12, W - 12);
      return `<g transform="translate(${FIX(px)} ${sp.y}) scale(${sp.s})"><g class="heart" style="--tx:${sp.tx}px;--d:${sp.d}ms"><use href="#hrt" fill="${sp.c}"/></g></g>`;
    })
    .join('');
  const css = `
    svg{--seek:${(-age).toFixed(1)}ms}
    .fxb{transform-box:fill-box;transform-origin:50% 100%;animation:bubble ${PAT_FX_MS}ms ease-out both;animation-delay:var(--seek)}
    .heart{transform-box:fill-box;transform-origin:50% 50%;animation:float 1500ms ease-out both;animation-delay:calc(var(--seek) + var(--d))}
    .bubble-text{font-family:${FONT};font-size:${size}px;font-weight:600;fill:#223a60}
    @keyframes bubble{0%{opacity:0;transform:translateY(4px) scale(.72)}7%{opacity:1;transform:translateY(0) scale(1.04)}11%{transform:scale(1)}82%{opacity:1;transform:scale(1)}100%{opacity:0;transform:translateY(-3px) scale(.98)}}
    @keyframes float{0%{opacity:0;transform:translate(0,0) scale(.3)}15%{opacity:1;transform:scale(1.06)}100%{opacity:0;transform:translate(var(--tx),-22px) scale(.9)}}
    @media(prefers-reduced-motion:reduce){.fxb,.heart{animation:none!important}.fxb{opacity:1}.heart{display:none}}
  ` ;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="${STRIP_H}">
    <style>${css}</style>
    <defs><path id="hrt" d="M0 3 C -4.4 -1.2 -7.6 2.2 -4 5.8 L0 9.4 L4 5.8 C 7.6 2.2 4.4 -1.2 0 3 Z"/></defs>
    ${hearts}
    <g class="fxb">
      <path d="${tail}" fill="#fffdf5" stroke="#3d5d8f" stroke-width="1.1" stroke-linejoin="round"/>
      <rect x="${FIX(left)}" y="${FIX(top + 1.4)}" width="${bw}" height="${bh}" rx="9" fill="#1a3b6b" opacity=".12"/>
      <rect x="${FIX(left)}" y="${FIX(top)}" width="${bw}" height="${bh}" rx="9" fill="#fffdf5" stroke="#3d5d8f" stroke-width="1.2"/>
      <circle cx="${FIX(left + 8)}" cy="${FIX(top + 6)}" r="1.3" fill="#e3b864" opacity=".9"/>
      <text class="bubble-text" x="${FIX(bx + 3)}" y="${FIX(top + 14.6)}" text-anchor="middle">${xml(spec.line)}</text>
    </g>
  </svg>`;
}
