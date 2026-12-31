/*
  Værkstedet, hvor man bygger og retter sine egne baner.
*/

// De gemte baner: n = navn, w = verden, p = dele.
let ownCourses = store.get('works', []);

if (!Array.isArray(ownCourses)) {
  ownCourses = [];
}

// Tjekker, at en gemt del ikke er ødelagt.
const isValidPart = (p) =>
  Array.isArray(p) &&
  p.length === 6 &&
  (p[0] === 'start' || BUILD_PARTS[p[0]]) &&
  p.slice(1).every(Number.isFinite);

const isValidCourse = (w) =>
  w && typeof w.n === 'string' && Array.isArray(w.p) && w.p.length && w.p.every(isValidPart);

ownCourses = ownCourses.filter(isValidCourse);

let editor = null;
const selectionBox = new three.BoxHelper(new three.Object3D(), '#2b1a5a');

selectionBox.visible = false;

scene.add(selectionBox);

const raycaster = new three.Raycaster();
const saveOwnCourses = () => store.set('works', ownCourses);
const MAX_PARTS = 90;

// Viser listen over ens egne baner.
function openWorkshop() {
  previousScreen = 'menu';
  showScreen('builds');
  byId('blist').innerHTML =
    (ownCourses.length ? '' : '<p>Du har ingen baner endnu. Tryk på "Ny bane" for at gå i gang.</p>') +
    ownCourses
      .map(
        (w, i) =>
          `<div class="bw"><strong>${escapeHtml(w.n)}</strong><span>${w.p.length - 1} ting${w.done ? ', klaret' : ''}</span>` +
          `<div><button class="hat" id="be-${i}">Byg</button><button` +
          ` class="hat pl" id="bp-${i}">Spil</button><button` +
          ` class="hat" id="bx-${i}" aria-label="Slet ${escapeHtml(w.n)}">Slet</button>` +
          '</div></div>',
      )
      .join('');
  byId('bnew').disabled = ownCourses.length >= 12;
}

// Laver en ny tom bane.
function createOwnCourse() {
  ownCourses.push({ n: 'Min bane ' + (ownCourses.length + 1), w: -1, p: [['start', 0, 0, 0, 0, 7]] });
  saveOwnCourses();
  openEditor(ownCourses.length - 1);
}

// Bygger banen igen efter en ændring.
function refreshEditor() {
  buildOwnCourse(editor.d);
  worldCourses = WORLDS[OWN_WORLD].st;
  worldStars = stars.filter((q) => q.stg === OWN_GROUP);
  updateNearby();
  const g = groupFor(OWN_GROUP).children[editor.sel];
  selectionBox.visible = !!g;
  if (g) {
    selectionBox.setFromObject(g);
  }
  saveOwnCourses();
  updateEditorUi();
}

// Gør en hjemmelavet bane klar.
function activateOwnCourse(number, givenCourse) {
  setWorld(-1);
  const course = givenCourse || ownCourses[number];
  world = OWN_WORLD;
  courseIndex = 0;
  highestCourse = 0;
  crystalCourse = null;
  buildOwnCourse(course);
  worldCourses = WORLDS[OWN_WORLD].st;
  worldStars = stars.filter((q) => q.stg === OWN_GROUP);
  updateNearby();
}

// Åbner en bane i værkstedet.
function openEditor(number) {
  activateOwnCourse(number);
  const course = ownCourses[number];
  editor = {
    i: number,
    d: course,
    sel: course.p.length - 1,
    undo: [],
    yaw: 0.55,
    pitch: 0.62,
    dist: 19,
    t: new three.Vector3(),
    ptr: {},
    pin: 0,
  };
  const part = course.p[editor.sel];
  editor.t.set(OWN_X + part[1], part[2], OWN_Z + part[3]);
  showScreen('edit');
  byId('bname').value = course.n;
  fillPartsBar();
  refreshEditor();
  updateSky(1);
  if (course.p.length === 1) {
    showToast('Tryk på en ting forneden, så lægger den sig på banen', 4000);
  }
}

// Husker banen, så man kan fortryde.
const rememberUndo = () => {
  editor.undo.push(JSON.stringify(editor.d.p));
  if (editor.undo.length > 60) {
    editor.undo.shift();
  }
  editor.d.done = 0;
};

const directionVector = (r) => [Math.sin((r * Math.PI) / 2), -Math.cos((r * Math.PI) / 2)];
const roundToHalf = (v) => Math.round(v * 2) / 2;

// Finder den plade, den næste del skal sættes efter.
const findBasePart = () => {
  const P0 = editor.d.p;
  let k = editor.sel < 0 ? P0.length - 1 : editor.sel;
  if (!BUILD_PARTS[P0[k][0]]?.on) {
    return k;
  }
  const q = P0[k];
  for (let i = k; i >= 0; i--) {
    if (!BUILD_PARTS[P0[i][0]]?.on && Math.hypot(P0[i][1] - q[1], P0[i][3] - q[3]) < 5) {
      return i;
    }
  }
  return 0;
};

// Lægger en ny del på banen.
function addPart(type) {
  const placed = editor.d.p;
  const newPart = BUILD_PARTS[type];
  if (placed.length >= MAX_PARTS) {
    showToast('Banen er fuld. Der er plads til 90 ting');
    sounds.no();
    return;
  }
  rememberUndo();
  const previous = placed[findBasePart()];
  const previousInfo = BUILD_PARTS[previous[0]] || { bk: 2.5, fr: 2.5 };
  const [directionX, directionZ] = directionVector(previous[4]);
  let x = previous[1];
  let y = previous[2];
  let z = previous[3];
  let colour = newPart.on ? 0 : (placed.length - 1) % 8;
  if (!newPart.on) {
    const distance = previousInfo.nx || previousInfo.fr + 1.8 + newPart.bk;
    x += directionX * distance;
    z += directionZ * distance;
    y += previousInfo.dy || 0;
    let tries = 0;
    while (
      tries++ < 30 &&
      placed.some(
        (p) => !BUILD_PARTS[p[0]]?.on && Math.hypot(p[1] - x, p[3] - z) < 1.6 && Math.abs(p[2] - y) < 1,
      )
    ) {
      x += directionX * 2;
      z += directionZ * 2;
    }
  } else if (previous[0] !== 'start' && type !== 'stjerne' && previousInfo.fr > 3) {
    let tries = 0;
    while (tries++ < 4 && placed.some((p) => BUILD_PARTS[p[0]]?.on && Math.hypot(p[1] - x, p[3] - z) < 1.2)) {
      x += directionX * 1.5;
      z += directionZ * 1.5;
    }
  }
  placed.push([
    type,
    roundToHalf(x),
    roundToHalf(y),
    roundToHalf(z),
    previous[4],
    type === 'maal' ? 2 : colour,
  ]);
  editor.sel = placed.length - 1;
  sounds.pop();
  refreshEditor();
  if (type === 'maal') {
    showToast('Så er der et mål. Tryk på "Prøv banen"');
  }
}

// Ændrer den valgte del.
function editPart(change) {
  const part = editor.d.p[editor.sel];
  if (!part) {
    return;
  }
  rememberUndo();
  change(part);
  refreshEditor();
  sounds.click();
}

// Sletter den valgte del.
function deletePart() {
  if (editor.sel <= 0) {
    showToast('Startpladen kan ikke slettes');
    sounds.no();
    return;
  }
  rememberUndo();
  editor.d.p.splice(editor.sel, 1);
  editor.sel = Math.min(editor.sel, editor.d.p.length) - 1;
  sounds.fall();
  refreshEditor();
}

// Fortryder den sidste ændring.
function undoEdit() {
  const previousParts = editor.undo.pop();
  if (!previousParts) {
    sounds.no();
    return;
  }
  editor.d.p = JSON.parse(previousParts);
  editor.sel = Math.min(editor.sel, editor.d.p.length - 1);
  sounds.click();
  refreshEditor();
}

function updateEditorUi() {
  const p = editor.d.p[editor.sel];
  byId('ename').textContent = p ? (p[0] === 'start' ? 'Start' : BUILD_PARTS[p[0]].n) : 'Tryk på en ting';
  for (const b of document.querySelectorAll('#etool button')) {
    b.disabled = !p;
  }
  byId('eund').disabled = !editor.undo.length;
  byId('eth').textContent = 'Verden: ' + (editor.d.w < 0 ? 'Himlen' : WORLDS[editor.d.w].n);
  byId('ecol').innerHTML =
    p && !BUILD_PARTS[p[0]]?.on
      ? OWN_COLORS.map(
          (c, i) =>
            `<button class="sw" id="ec-${i}" style="background:${c}"` +
            ` aria-label="${COLOR_NAMES[i]}" aria-pressed="${i === p[5]}"></button>`,
        ).join('')
      : '';
}

const partPictures = {};

// Tager et billede af en del til knappen.
function drawPartPicture(type) {
  if (partPictures[type]) {
    return partPictures[type];
  }
  const picture = document.createElement('canvas');
  picture.width = picture.height = 150;
  const g = picture.getContext('2d');
  const partGroup = buildPart(
    [
      type,
      0,
      0,
      0,
      0,
      {
        blok: 0,
        lang: 4,
        rund: 3,
        bom: 7,
        trap: 5,
        pude: 6,
        baand: 3,
        smuld: 1,
        blink: 4,
        flyv: 5,
        lift: 2,
        snur: 4,
        kanon: 0,
        flag: 7,
        maal: 3,
        kugle: 7,
      }[type] || 0,
    ],
    0,
    OWN_GROUP + 5,
  );
  for (const q of ticks) {
    if (q.stg === OWN_GROUP + 5) {
      q(1.05);
    }
  }
  for (const h of hazards) {
    if (h.stg === OWN_GROUP + 5) {
      h.m.visible = true;
    }
  }
  thumbnailScene.add(partGroup);
  const box = new three.Box3().setFromObject(partGroup);
  const center = box.getCenter(new three.Vector3());
  const radius = Math.min(9, box.getSize(new three.Vector3()).length() / 2);
  thumbnailCamera.position.set(center.x + radius * 1.5, center.y + radius * 1.9, center.z + radius * 2.7);
  thumbnailCamera.lookAt(center);
  thumbnailCamera.far = 90;
  thumbnailCamera.updateProjectionMatrix();
  const pictureSize = Math.min(150, innerWidth, innerHeight);
  const pixelRatio = renderer.getPixelRatio();
  renderer.shadowMap.autoUpdate = false;
  renderer.setViewport(0, 0, pictureSize, pictureSize);
  renderer.setScissor(0, 0, pictureSize, pictureSize);
  renderer.setScissorTest(true);
  renderer.render(thumbnailScene, thumbnailCamera);
  g.drawImage(
    canvas,
    0,
    canvas.height - pictureSize * pixelRatio,
    pictureSize * pixelRatio,
    pictureSize * pixelRatio,
    0,
    0,
    150,
    150,
  );
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, innerWidth, innerHeight);
  renderer.shadowMap.autoUpdate = true;
  thumbnailScene.remove(partGroup);
  disposeMeshes(partGroup, sharedGeometries());
  removeGroupObjects(OWN_GROUP + 5);
  ownFlags = ownFlags.filter((q) => q.o.stg !== OWN_GROUP + 5);
  return (partPictures[type] = picture);
}

// Fylder rækken med dele nederst.
function fillPartsBar() {
  if (byId('epal').children.length) {
    return;
  }
  byId('epal').replaceChildren(
    ...Object.keys(BUILD_PARTS).map((t) => {
      const b = document.createElement('button');
      b.className = 'card';
      b.id = 'ep-' + t;
      b.append(drawPartPicture(t));
      b.insertAdjacentHTML('beforeend', `<span>${BUILD_PARTS[t].n}</span>`);
      return b;
    }),
  );
}

// Prøver banen.
function playOwnCourse(number, back) {
  activateOwnCourse(number);
  returnAfterOwn = back;
  startRun(false);
  if (!ownCourses[number].p.some((p) => p[0] === 'maal')) {
    showToast('Banen har ikke noget mål endnu', 3500);
  }
}

let returnAfterOwn = 'edit';

function returnToEditor() {
  const i =
    ownCourses.findIndex((w) => w === editor?.d) >= 0 ? ownCourses.indexOf(editor.d) : playedOwnCourse;
  openEditor(i);
}

let playedOwnCourse = 0;

byId('mbu').onclick = openWorkshop;

byId('bx').onclick = () => showScreen('menu');

byId('bnew').onclick = createOwnCourse;

byId('blist').addEventListener('click', (e) => {
  const m = /^b([epx])-(\d+)$/.exec(e.target.id);
  if (!m) {
    return;
  }
  const i = +m[2];
  if (m[1] === 'e') {
    openEditor(i);
  } else if (m[1] === 'p') {
    playedOwnCourse = i;
    editor = null;
    playOwnCourse(i);
  } else if (e.target.dataset.s) {
    ownCourses.splice(i, 1);
    saveOwnCourses();
    sounds.fall();
    openWorkshop();
  } else {
    e.target.dataset.s = 1;
    e.target.textContent = 'Slet helt?';
    e.target.classList.add('no');
  }
});

byId('epal').addEventListener('click', (e) => {
  const t = e.target.id?.slice(3);
  if (BUILD_PARTS[t]) {
    addPart(t);
    e.target.blur();
  }
});

byId('etry').onclick = () => {
  document.activeElement?.blur();
  playedOwnCourse = editor.i;
  const d = editor.d;
  playOwnCourse(editor.i);
};

byId('eback').onclick = () => {
  editor = null;
  selectionBox.visible = false;
  showScreen('menu');
  openWorkshop();
};

byId('bname').addEventListener('input', (e) => {
  if (editor) {
    editor.d.n = e.target.value.trim().slice(0, 24) || 'Min bane';
    saveOwnCourses();
  }
});

byId('bname').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.target.blur();
  }
});

byId('eund').onclick = (e) => {
  undoEdit();
  e.currentTarget.blur();
};

byId('eth').onclick = (e) => {
  editor.d.w = editor.d.w + 1 >= OWN_WORLD ? -1 : editor.d.w + 1;
  refreshEditor();
  sounds.click();
  e.currentTarget.blur();
};

byId('etool').addEventListener('click', (e) => {
  const k = e.target.closest('button')?.id;
  if (!k || !editor) {
    return;
  }
  ({
    eup: () => editPart((p) => (p[2] = Math.min(400, p[2] + 0.5))),
    edn: () => editPart((p) => (p[2] = Math.max(-14, p[2] - 0.5))),
    ero: () => editPart((p) => (p[4] = (p[4] + 1) % 4)),
    edl: deletePart,
  })[k]?.();
  document.activeElement?.blur();
});

byId('ecol').addEventListener('click', (e) => {
  const m = /^ec-(\d)$/.exec(e.target.id);
  if (m) {
    editPart((p) => (p[5] = +m[1]));
    document.activeElement?.blur();
  }
});

byId('pbuild').onclick = byId('wbuild').onclick = () => openEditor(playedOwnCourse);

// Mus og fingre: træk i en del for at flytte den, og træk i himlen for at se rundt
// Finder den del, man peger på.
const partAtPoint = (x, y) => {
  raycaster.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
  const h = raycaster.intersectObject(groupFor(OWN_GROUP), true)[0];
  let o = h?.object;
  while (o && o.userData.k === undefined) {
    o = o.parent;
  }
  return o ? { k: o.userData.k, p: h.point } : null;
};

const pointOnPlane = (x, y, h) => {
  raycaster.setFromCamera({ x: (x / innerWidth) * 2 - 1, y: 1 - (y / innerHeight) * 2 }, camera);
  const r = raycaster.ray;
  const t = (h - r.origin.y) / r.direction.y;
  return t > 0 && t < 220 ? r.at(t, new three.Vector3()) : null;
};

canvas.addEventListener('pointerdown', (e) => {
  if (mode !== 'edit') {
    return;
  }
  document.activeElement?.blur();
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {}
  const h = Object.keys(editor.ptr).length ? null : partAtPoint(e.clientX, e.clientY);
  const q = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
  if (h) {
    const p = editor.d.p[h.k];
    editor.sel = h.k;
    q.k = h.k;
    q.h = h.p.y;
    q.ox = OWN_X + p[1] - h.p.x;
    q.oz = OWN_Z + p[3] - h.p.z;
    const g = groupFor(OWN_GROUP).children[h.k];
    selectionBox.visible = true;
    selectionBox.setFromObject(g);
    updateEditorUi();
  }
  editor.ptr[e.pointerId] = q;
  editor.pin = 0;
});

canvas.addEventListener('pointermove', (e) => {
  const q = editor && mode === 'edit' && editor.ptr[e.pointerId];
  if (!q) {
    return;
  }
  const L = Object.values(editor.ptr);
  if (L.length > 1) {
    q.x = e.clientX;
    q.y = e.clientY;
    const d = Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y);
    if (editor.pin) {
      editor.dist = Math.max(7, Math.min(60, (editor.dist * editor.pin) / d));
    }
    editor.pin = d;
    return;
  }
  if (q.k > 0) {
    if (!q.mv && Math.hypot(e.clientX - q.sx, e.clientY - q.sy) < 7) {
      return;
    }
    const v = pointOnPlane(e.clientX, e.clientY, q.h);
    if (!v) {
      return;
    }
    const p = editor.d.p[q.k];
    const x = Math.max(-600, Math.min(600, roundToHalf(v.x + q.ox - OWN_X)));
    const z = Math.max(-800, Math.min(400, roundToHalf(v.z + q.oz - OWN_Z)));
    if (x !== p[1] || z !== p[3]) {
      if (!q.mv) {
        rememberUndo();
        q.mv = 1;
      }
      const dx = x - p[1];
      const dz = z - p[3];
      if (!BUILD_PARTS[p[0]]?.on) {
        for (const o of editor.d.p) {
          if (
            BUILD_PARTS[o[0]]?.on &&
            Math.abs(o[2] - p[2]) < 0.3 &&
            Math.hypot(o[1] - p[1], o[3] - p[3]) <= (BUILD_PARTS[p[0]]?.fr || 1.5)
          ) {
            o[1] += dx;
            o[3] += dz;
          }
        }
      }
      p[1] = x;
      p[3] = z;
      refreshEditor();
    }
  } else {
    editor.yaw -= (e.clientX - q.x) * 0.006;
    editor.pitch = Math.max(0.12, Math.min(1.5, editor.pitch + (e.clientY - q.y) * 0.005));
  }
  q.x = e.clientX;
  q.y = e.clientY;
});

for (const v of ['pointerup', 'pointercancel']) {
  canvas.addEventListener(v, (e) => {
    if (editor) {
      delete editor.ptr[e.pointerId];
      editor.pin = 0;
    }
  });
}

canvas.addEventListener(
  'wheel',
  (e) => {
    if (mode !== 'edit') {
      return;
    }
    e.preventDefault();
    editor.dist = Math.max(7, Math.min(60, editor.dist * (1 + Math.sign(e.deltaY) * 0.09)));
  },
  { passive: false },
);

addEventListener('keydown', (e) => {
  if (mode !== 'edit' || e.target.tagName === 'INPUT') {
    return;
  }
  const k = e.code;
  if ((e.ctrlKey || e.metaKey) && k === 'KeyZ') {
    e.preventDefault();
    undoEdit();
    return;
  }
  const a = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 }[k];
  if (a !== undefined) {
    e.preventDefault();
    if (editor.sel > 0) {
      const [x, z] = directionVector((a - Math.round(editor.yaw / (Math.PI / 2)) + 8) % 4);
      editPart((p) => {
        p[1] += Math.round(x) * 0.5;
        p[3] += Math.round(z) * 0.5;
      });
    }
  } else if (k === 'KeyR') {
    editPart((p) => (p[4] = (p[4] + 1) % 4));
  } else if (k === 'Delete' || k === 'Backspace') {
    e.preventDefault();
    deletePart();
  } else if (k === 'PageUp' || k === 'PageDown') {
    e.preventDefault();
    editPart((p) => (p[2] += k === 'PageUp' ? 0.5 : -0.5));
  }
});

// Tegner værkstedet.
function drawEditor(dt) {
  hero.visible = heroShadow.visible = petGroup.visible = rainbow.visible = false;
  updateConfetti(dt);
  updateSky(Math.min(1, dt * 3));
  rainbow.visible = editor.d.w < 0;
  const p = editor.d.p[Math.max(0, editor.sel)] || editor.d.p[0];
  if (!Object.values(editor.ptr).some((q) => q.mv)) {
    editor.t.lerp(tmpVector.set(OWN_X + p[1], p[2], OWN_Z + p[3]), Math.min(1, dt * 4));
  }
  const c = Math.cos(editor.pitch) * editor.dist;
  camera.position.set(
    editor.t.x + Math.sin(editor.yaw) * c,
    editor.t.y + Math.sin(editor.pitch) * editor.dist,
    editor.t.z + Math.cos(editor.yaw) * c,
  );
  camera.lookAt(editor.t);
  if (innerHeight > 500) {
    camera.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.09, innerWidth, innerHeight);
  }
  sky.position.copy(camera.position);
  sun.target.position.copy(editor.t);
  sun.position.set(editor.t.x + 22, editor.t.y + 42, editor.t.z + 17);
  rainbow.position.set(editor.t.x, -30, editor.t.z - 170);
  rainbow.rotation.y = 0;
  drawGround(dt, editor.t.x, editor.t.z);
  for (const q of nearby.s) {
    if (q.blink !== undefined) {
      q.m.visible = true;
    }
  }
  renderer.render(scene, camera);
  camera.clearViewOffset();
  hero.visible = heroShadow.visible = true;
}
