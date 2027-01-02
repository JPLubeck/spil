/*
  Hegn for enden af løjper, der fører til en lift
  Højdekortet, skilte med højder og bjerget set fra siden
  Finder og retter steder, hvor en løjpe går opad
*/

// Højdekort
// De hegn og skilte, der står nu ved løjper, som ender ved en lift.
let funnelMeshes = [];

// Sætter hegn og et gult skilt for enden af løjper, der fører til en lift.
function updateFunnels() {
  const wanted = state.pistes
    .filter((p) => p.til && p.len > 30 && !p.t)
    .map((p) => ({ p, k: p.len.toFixed(1) + p.w + p.til.type + p.til.a + p.til.b }));
  funnelMeshes = funnelMeshes.filter((h) => {
    if (wanted.some((q) => q.p === h.p && q.k === h.k)) {
      return true;
    }
    removeFromScene(h.m);
    return false;
  });
  for (const q of wanted) {
    if (!funnelMeshes.some((h) => h.p === q.p)) {
      const p = q.p;
      const lift = p.til;
      const builder = new ModelBuilder();
      const halfWidth = p.w / 2;
      const otherPistes = state.pistes.filter((o) => o !== p);
      const addNet = (A, C, k) => {
        const n = Math.max(1, Math.round(distanceBetween(...A, ...C) / 2.2));
        let prevPost = null;
        for (let i = 0; i <= n; i++) {
          const x = lerp(A[0], C[0], i / n);
          const z = lerp(A[1], C[1], i / n);
          if (isInsideTrack(x, z, otherPistes, 1.2) || isInsideStation(lift, x, z) || plazaField(x, z) < 0.3) {
            prevPost = null;
            continue;
          }
          const y = heightAt(x, z);
          builder.cyl(0.05, 0.05, 1.35, x, y, z, k, 5);
          if (prevPost) {
            for (const h of [0.35, 0.75, 1.15]) {
              builder.beam(
                vector3(prevPost[0], prevPost[1] + h, prevPost[2]),
                vector3(x, y + h, z),
                0.028,
                k,
              );
            }
          }
          prevPost = [x, y, z];
        }
      };
      for (const e of [-1, 1]) {
        let prevPost = null;
        for (let d = p.len - 20; d < p.len - 8; d += 5.5) {
          pointOnPiste(p, d, curvePoint);
          const o = e * (halfWidth + 0.5);
          const c = [curvePoint.x - curvePoint.tz * o, curvePoint.z + curvePoint.tx * o];
          if (prevPost) {
            addNet(prevPost, c, 0xe8791c);
          }
          prevPost = c;
        }
      }
      pointOnPiste(p, p.len - 22, curvePoint);
      {
        const heading = Math.atan2(curvePoint.tx, curvePoint.tz);
        for (const e of [-1, 1]) {
          const x = curvePoint.x - curvePoint.tz * e * (halfWidth + 0.9);
          const z = curvePoint.z + curvePoint.tx * e * (halfWidth + 0.9);
          if (isInsideTrack(x, z, otherPistes, -0.3)) {
            continue;
          }
          const y = heightAt(x, z);
          builder.cyl(0.07, 0.07, 2.7, x, y, z, 0x39424a, 6);
          builder.rb(1.5, 0.95, 0.12, x, y + 1.75, z, 0xf0b323, 0.06, heading);
          builder.box(1.05, 0.2, 0.18, x, y + 2.22, z, 0x23272d, heading);
          builder.box(0.7, 0.14, 0.18, x, y + 1.95, z, 0x23272d, heading);
        }
      }
      if (builder.p.length) {
        const m = new three.Mesh(builder.geo(), modelMaterial);
        m.castShadow = true;
        scene.add(m);
        funnelMeshes.push({ ...q, m });
      }
    }
  }
}

// Er højdekortet slået til, når man bare kigger.
let heightMapOn = false;

// Skal højderne vises, mens man bygger lifte, løjper og veje.
let heightMapInTool = true;

// Skiltene med højder på toppe og lifte.
let heightSigns = [];

// Kendetegn for skiltene, så de kun laves om, når liftene ændrer sig.
let heightSignsKey = '';

try {
  heightMapOn = localStorage.getItem('snetoppen-kort') === '1';
  heightMapInTool = localStorage.getItem('snetoppen-kortv') !== '0';
} catch {}

// Slår højdekortet til eller fra og husker valget.
const toggleHeightMap = () => {
  heightMapOn = !heightMapOn;
  try {
    localStorage.setItem('snetoppen-kort', heightMapOn ? '1' : '0');
  } catch {}
};

// Skriver en højde i meter. Ét mål i spillet er 10 meter.
const heightText = (y) => formatNumber(Math.max(0, y) * 10) + ' m';

// Skal højdekortet vises lige nu.
const isHeightMapVisible = () =>
  playing &&
  !(race && race.mode) &&
  (tool && ['lift', 'piste', 'vej'].includes(tool.k) ? heightMapInTool : heightMapOn);

// Skilte, der allerede er tegnet, så samme tekst ikke tegnes igen.
const textSignCache = {};

// Laver et lille hvidt skilt med tekst, eventuelt med et bjerg foran.
function makeTextSign(text, color = '#1c2b2a', withPeakIcon) {
  const cacheKey = text + color + (withPeakIcon ? 1 : 0);
  let entry = textSignCache[cacheKey];
  if (!entry) {
    const canvasEl = document.createElement('canvas');
    const ctx = canvasEl.getContext('2d');
    const font = '700 34px "Barlow",sans-serif';
    ctx.font = font;
    const b = Math.ceil(ctx.measureText(text).width) + (withPeakIcon ? 62 : 32);
    canvasEl.width = b;
    canvasEl.height = 56;
    ctx.fillStyle = '#ffffffee';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(2, 2, b - 4, 52, 16) : ctx.rect(2, 2, b - 4, 52);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color;
    if (withPeakIcon) {
      ctx.beginPath();
      ctx.moveTo(14, 41);
      ctx.lineTo(29, 15);
      ctx.lineTo(44, 41);
      ctx.fill();
    }
    ctx.font = font;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, withPeakIcon ? 52 : 16, 30);
    const texture = new three.CanvasTexture(canvasEl);
    texture.colorSpace = three.SRGBColorSpace;
    entry = textSignCache[cacheKey] = {
      m: new three.SpriteMaterial({
        toneMapped: false,
        map: texture,
        sizeAttenuation: false,
        depthTest: false,
        transparent: true,
      }),
      b,
    };
  }
  const sprite = new three.Sprite(entry.m);
  sprite.scale.set((entry.b / 56) * 0.024, 0.024, 1);
  sprite.center.set(0.5, -0.9);
  sprite.renderOrder = 29;
  return sprite;
}

// Viser eller skjuler højdekortet roligt og sætter skilte på toppe og lifte.
function drawHeightMap(dt) {
  drawOlympics();
  animateSnowLine(dt);
  updateSnowPiles();
  const showMap = isHeightMapVisible();
  const targetValue = showMap ? 1 : 0;
  HEIGHT_OVERLAY.v.value =
    Math.abs(HEIGHT_OVERLAY.v.value - targetValue) < 0.02
      ? targetValue
      : lerp(HEIGHT_OVERLAY.v.value, targetValue, clamp(dt * 7));
  HEIGHT_OVERLAY.o.value = tool?.k === 'piste' || tool?.k === 'vej' ? 0.26 : 0.5;
  const signsKey = showMap
    ? state.slot +
      state.lifts.map((l) => l.b.map(Math.round) + LIFT_TYPES[l.type].k + l.a.map(Math.round)).join('|') +
      (tool?.edit?.name || '')
    : '';
  if (signsKey !== heightSignsKey) {
    heightSignsKey = signsKey;
    heightSigns.forEach((s) => scene.remove(s));
    heightSigns = [];
    if (showMap) {
      const addSign = (x, z, t, f, top) => {
        const s = makeTextSign(t, f, top);
        s.position.set(x, heightAt(x, z) + 1.5, z);
        scene.add(s);
        heightSigns.push(s);
      };
      for (const p of peaks) {
        if (
          isInBuildArea([p.x, p.z]) &&
          !state.lifts.some(
            (l) => distanceBetween(p.x, p.z, ...l.b) < 20 || distanceBetween(p.x, p.z, ...l.a) < 14,
          )
        ) {
          addSign(p.x, p.z, heightText(p.y), '#8a1650', true);
        }
      }
      for (const l of state.lifts) {
        if (l !== tool?.edit) {
          addSign(...l.b, heightText(heightAt(...l.b)), '#1c6fd0');
          if (heightAt(...l.a) > 3) {
            addSign(...l.a, heightText(heightAt(...l.a)), '#1f8f4d');
          }
        }
      }
    }
  }
}

// Farveskalaen for højder og knappen, der slår højderne til og fra.
const heightLegendHtml = () =>
  `<div class="hk"><button data-t="kort" ${pressedAttribute(heightMapInTool, true)}>Højder</button>` +
  `<div><i></i><span><b>0 m</b><b>${heightText(highestPoint / 2)}</b><b>${heightText(highestPoint)}</b>` +
  '</span></div></div>';

// Snit gennem bjerget, set fra siden
// Tegner bjerget set fra siden langs en løjpe eller lift, med højder under.
function profileSvg(points, showLine) {
  const pointCount = points.length;
  if (pointCount < 2) {
    return '';
  }
  const svgWidth = 300;
  const svgHeight = 64;
  const minY = Math.min(...points.map((p) => p.y));
  const maxY = Math.max(...points.map((p) => p.y), minY + 3);
  const totalDist = points[pointCount - 1].d || 1;
  const toX = (d) => 4 + (d / totalDist) * (svgWidth - 8);
  const toY = (y) => svgHeight - 6 - ((y - minY) / (maxY - minY)) * (svgHeight - 22);
  const startPoint = points[0];
  const endPoint = points[pointCount - 1];
  return (
    `<svg class="snit" viewBox="0 0 ${svgWidth} ${svgHeight}" role="img"` +
    ` aria-label="Bjerget set fra siden, fra ${heightText(startPoint.y)} til ${heightText(endPoint.y)}">` +
    `<path d="M${toX(0)} ${svgHeight}` +
    points.map((p) => 'L' + toX(p.d).toFixed(1) + ' ' + toY(p.y).toFixed(1)).join('') +
    `L${toX(totalDist)} ${svgHeight}Z" fill="#cfe0ee"/><path d="M${points.map((p) => toX(p.d).toFixed(1) + ' ' + toY(p.y).toFixed(1)).join('L')}" fill="none" stroke="#1c2b2a" stroke-width="2"/>` +
    (showLine
      ? `<path d="M${toX(0)} ${toY(startPoint.y) - 7}L${toX(totalDist)} ${toY(endPoint.y) - 7}" stroke="#d3222c" stroke-width="2" stroke-dasharray="5 4"/>`
      : '') +
    `<circle cx="${toX(0)}" cy="${toY(startPoint.y)}" r="4" fill="#1f8f4d"/>` +
    `<circle cx="${toX(totalDist)}" cy="${toY(endPoint.y)}" r="4" fill="#d3222c"/>` +
    `</svg><div class="hx"><span>${showLine ? 'Start' : 'Top'} <b>${heightText(startPoint.y)}</b>` +
    `</span><span>${showLine ? 'Op' : 'Ned'} <b>${heightText(Math.abs(endPoint.y - startPoint.y))}</b></span><span>${showLine ? 'Top' : 'Slut'} <b>${heightText(endPoint.y)}</b>` +
    '</span></div>'
  );
}

// Laver tegningen af bjerget fra siden til det, man er ved at bygge.
function toolHeightHtml(draft) {
  if (!['lift', 'piste', 'vej'].includes(draft.k)) {
    return '';
  }
  let html = heightLegendHtml();
  if (draft.k === 'lift') {
    if (draft.a && draft.b) {
      const liftLength = distanceBetween(...draft.a, ...draft.b);
      const points = [];
      for (let i = 0; i <= 60; i++) {
        const u = i / 60;
        const x = lerp(draft.a[0], draft.b[0], u);
        const z = lerp(draft.a[1], draft.b[1], u);
        points.push({ d: u * liftLength, y: heightAt(x, z) });
      }
      html += profileSvg(points, true);
    } else if (draft.a) {
      html += `<div class="hx"><span>Start <b>${heightText(heightAt(...draft.a))}</b></span></div>`;
    }
  } else if (draft.k === 'piste' && draft.sm && draft.pts.length > 1) {
    const s = draft.sm.s;
    const e = Math.max(1, (s.length / 90) | 0);
    html += profileSvg(
      s.filter((q, i) => i % e === 0 || i === s.length - 1).map((q) => ({ d: q.d, y: heightAt(q.x, q.z) })),
    );
  }
  return html;
}

// Flyt liftens top til det højeste sted i nærheden, som liften kan nå
// Flytter liftens top til det højeste sted i nærheden, som den kan nå.
function moveLiftToHighest() {
  const draft = tool;
  const maxLength = LIFT_TYPES[draft.t].max;
  const canStandAt = (x, z) =>
    isInBuildArea([x, z]) &&
    distanceBetween(x, z, ...draft.a) <= maxLength &&
    !hitsBuilding(x, z, 3) &&
    !state.lifts.some(
      (l) =>
        l !== draft.edit &&
        (distanceBetween(x, z, ...l.a) <
          (LIFT_TYPES[l.type].g === 'xl' || LIFT_TYPES[draft.t].g === 'xl' ? 14 : 9) ||
          distanceBetween(x, z, ...l.b) <
            (LIFT_TYPES[l.type].g === 'xl' || LIFT_TYPES[draft.t].g === 'xl' ? 14 : 9)),
    );
  let bestSpot = null;
  let bestHeight = heightAt(...draft.b) + 0.3;
  for (let angleStep = 0; angleStep < 40; angleStep++) {
    for (let searchRadius = 2; searchRadius <= 40; searchRadius += 2) {
      const x = draft.b[0] + Math.cos(angleStep * 0.15708) * searchRadius;
      const z = draft.b[1] + Math.sin(angleStep * 0.15708) * searchRadius;
      const y = heightAt(x, z);
      if (y > bestHeight && canStandAt(x, z)) {
        bestHeight = y;
        bestSpot = [x, z];
      }
    }
  }
  if (!bestSpot) {
    return toast('Den står allerede på det højeste sted i nærheden');
  }
  const gain = bestHeight - heightAt(...draft.b);
  draft.b = bestSpot;
  refreshTool();
  toast(`Toppen er flyttet ${formatNumber(gain * 10)} m højere op`);
}

// Hvor går løjpen opad? Giver de to prikker og hvor meget den stiger
// Finder de stykker mellem to punkter, hvor løjpen stiger mere end 25 meter.
const findUphillParts = (pts) => {
  const o = [];
  for (let i = 1; i < pts.length; i++) {
    const u = heightAt(...pts[i]) - heightAt(...pts[i - 1]);
    if (u > 2.5) {
      o.push({ i, u });
    }
  }
  return o;
};

// Stedet, en fejl handler om, så den kan vises på bjerget
// Finder stedet på bjerget, som fejlen handler om, så det kan vises.
function findErrorSpot(draft) {
  const errorText = draft.err;
  draft.op = null;
  if (
    !errorText ||
    errorText.startsWith('Du mangler') ||
    (draft.k !== 'piste' && draft.k !== 'vej') ||
    !draft.sm ||
    draft.pts.length < 2
  ) {
    return null;
  }
  const samples = draft.sm.s;
  const toSpot = (q) => (q ? [q.x, q.z] : null);
  if (errorText.includes('opad')) {
    const a = findUphillParts(draft.pts).sort((a, b) => b.u - a.u)[0];
    if (!a) {
      return null;
    }
    draft.op = a;
    const p = draft.pts[a.i - 1];
    const q = draft.pts[a.i];
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  }
  if (errorText.includes('ikke plads til broen')) {
    return toSpot(draft.sm.trang);
  }
  if (errorText.includes('bygning')) {
    const w = draft.k === 'vej' ? PATH_TYPES[draft.t].w / 2 - 1 : (draft.w || PISTE_WIDTH) / 2 - 0.5;
    return toSpot(samples.find((q) => hitsBuilding(q.x, q.z, w)));
  }
  if (errorText.includes('krydse')) {
    return toSpot(samples.find((q) => hitsPiste(q.x, q.z, 0)));
  }
  if (errorText.includes('stejlt')) {
    return toSpot([...samples].sort((a, b) => Math.abs(b.sl) - Math.abs(a.sl))[0]);
  }
  if (errorText.includes('lift står')) {
    return toSpot(
      samples.find((q) =>
        state.lifts.some(
          (l) => distanceBetween(q.x, q.z, ...l.a) < 4 || distanceBetween(q.x, q.z, ...l.b) < 4,
        ),
      ),
    );
  }
  if (errorText.includes('Før den til')) {
    return [...draft.pts[draft.pts.length - 1]];
  }
  if (errorText.includes('starte')) {
    return [...draft.pts[0]];
  }
  if (errorText.includes('stejl til')) {
    return toSpot([...samples].sort((a, b) => b.sl - a.sl)[0]);
  }
  return null;
}

// Retter selv en løjpe, der går opad: dykket flyttes op ad siden, og toppen flyttes ned
// Flytter løjpens punkter lidt ad gangen, til den går nedad hele vejen.
function fixUphill() {
  const draft = tool;
  const points = draft.pts.map((p) => [...p]);
  const lastIndex = points.length - 1;
  for (let attempt = 0; attempt < 260; attempt++) {
    const climbs = findUphillParts(points);
    if (!climbs.length) {
      draft.pts = points;
      draft.sel = null;
      refreshTool();
      toast('Rettet. Løjpen går nu nedad hele vejen');
      return;
    }
    for (const { i } of climbs) {
      const movePoint = (p, s) => {
        const a = downhillDirection(...p);
        const q = [p[0] + Math.sin(a) * s, p[1] + Math.cos(a) * s];
        if (
          isInBuildArea(q) &&
          !state.lifts.some((l) => distanceBetween(...q, ...l.a) < 9 || distanceBetween(...q, ...l.b) < 9)
        ) {
          p[0] = q[0];
          p[1] = q[1];
        }
      };
      if (i < lastIndex) {
        movePoint(points[i], 1);
      }
      if (i > 1) {
        movePoint(points[i - 1], -1);
      }
      if (i === lastIndex && i === 1) {
        attempt = 999;
      }
    }
  }
  toast('Det kunne jeg ikke rette. Flyt den ene af de lilla prikker', 'bad');
}
