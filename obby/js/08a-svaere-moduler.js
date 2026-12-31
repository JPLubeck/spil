/*
  Sværere forhindringer til bane 9-12 i de seks andre verdener. De bruges ligesom modulerne i 04-banemoduler.js.
*/

Object.assign(MODULES, {
  // Lange spring til små, runde plader.
  spring(n = 5, gap = 3.4, r = 1.1, side = 1.2, rise = 0.3) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + gap + r;
      const s = i === n - 1 ? 0 : side * (i % 2 ? -1 : 1);
      currentHeight += rise;
      addWaypointPlatform(addPiece({ f, s, u: currentHeight, r, t: 1, c: paletteColor(i) }));
      if (i % 2) {
        addStar(f, s, currentHeight);
      }
      frontEdge = f + r;
    }
    addRestPlatform();
  },

  // Meget smalle bomme med et hop imellem.
  linje(n = 4, w = 0.5, gap = 2.2) {
    for (let i = 0; i < n; i++) {
      const s = i === n - 1 ? 0 : 0.9 * (i % 2 ? -1 : 1);
      const f = frontEdge + gap + 2.4;
      addPiece({
        f,
        s,
        u: currentHeight,
        w,
        d: 4.8,
        t: 0.5,
        map: stripes('#ffffff', paletteColor(i), 1.6),
        side: paletteColor(i),
      });
      addWaypoint(f - 1.7, s);
      addWaypoint(f + 1.7, s);
      if (i % 2) {
        addStar(f, s, currentHeight);
      }
      frontEdge = f + 2.4;
    }
    addRestPlatform();
  },

  // Små plader, der glider fra side til side hver sin vej.
  glid(n = 3, a = 3, size = 2.2, gap = 2.4) {
    const r = rightDirection();
    for (let i = 0; i < n; i++) {
      const f = frontEdge + gap + size / 2;
      const o = addWaypointPlatform(addPiece({ f, u: currentHeight, w: size, d: size, c: paletteColor(i) }));
      o.move = (t) => {
        const k = Math.sin(t * 1.25 * speedFactor() + i * 2.4) * a;
        o.x = o.base.x + r.x * k;
        o.z = o.base.z + r.z * k;
      };
      addStar(f, 0, currentHeight, o);
      frontEdge = f + size / 2;
    }
    addRestPlatform();
  },

  // Små fliser, der blinker, og som ligger langt fra hinanden.
  glimt(n = 5, gap = 2.6, size = 2) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + gap + size / 2;
      const s = i === n - 1 ? 0 : i % 2 ? -0.8 : 0.8;
      const c = paletteColor(i % 2 ? 2 : 5);
      const o = addWaypointPlatform(addPiece({ f, s, u: currentHeight, w: size, d: size, t: 0.5, c }));
      o.blink = (i % 2) * 0.5;
      const shadow = makeMesh(
        boxGeometry(size, 0.5, size),
        new three.MeshLambertMaterial({ color: c, transparent: true, opacity: 0.22, depthWrite: false }),
        false,
        false,
      );
      shadow.position.copy(toWorld(f, s, currentHeight - 0.25));
      shadow.rotation.y = cursor.h;
      scene.add(shadow);
      if (i % 2) {
        addStar(f, s, currentHeight);
      }
      frontEdge = f + size / 2;
    }
    addRestPlatform();
  },

  // Runde sten, der falder kort efter, at man har rørt dem.
  smulder(n = 6, gap = 2, r = 1.05, rise = 0.3) {
    for (let i = 0; i < n; i++) {
      const f = frontEdge + gap + r;
      const s = i === n - 1 ? 0 : [1.2, -0.6, -1.4, 0.8][i % 4];
      currentHeight += rise;
      addWaypointPlatform(
        addPiece({ f, s, u: currentHeight, r, t: 0.45, c: paletteColor(i), own: true, vanish: true }),
      );
      if (i % 3 === 1) {
        addStar(f, s, currentHeight);
      }
      frontEdge = f + r;
    }
    addRestPlatform();
  },

  // Små trin, der snor sig op omkring en søjle.
  spiral(n = 9, rise = 1.4, r = 1.05) {
    const R = 4.4;
    const center = frontEdge + 1.7 + r + R;
    const start = currentHeight;
    // Halvanden omgang: man begynder foran søjlen og slutter bagved.
    for (let i = 0; i < n; i++) {
      const a = Math.PI + (i * 3 * Math.PI) / (n - 1);
      const f = center + Math.cos(a) * R;
      const s = Math.sin(a) * R;
      currentHeight += rise;
      addWaypointPlatform(addPiece({ f, s, u: currentHeight, r, t: 0.6, c: paletteColor(i) }));
      if (i % 3 === 1) {
        addStar(f, s, currentHeight);
      }
    }
    addPiece({
      f: center,
      u: currentHeight + 1.2,
      r: 1.5,
      t: currentHeight - start + 6,
      map: stripes(paletteColor(2), '#ffffff', 3),
      side: paletteColor(2),
    });
    frontEdge = center + R + r;
    addRestPlatform();
  },

  // Små hoppepuder skiftevis til højre og venstre.
  sving(n = 4, side = 1.7, up = 2) {
    let f = frontEdge + 3;
    for (let i = 0; i < n; i++) {
      const s = side * (i % 2 ? -1 : 1);
      addWaypointPlatform(
        addPiece({
          f,
          s,
          u: currentHeight,
          r: 1.25,
          t: 0.9,
          map: dots(paletteColor(i * 2), '#ffffff', 1.2),
          side: shade(paletteColor(i * 2), -0.08),
          bounce: 17,
        }),
      );
      addStar(f + 2.8, 0, currentHeight + 4.2);
      currentHeight += up;
      f += 5.8;
    }
    addWaypointPlatform(addPiece({ f, u: currentHeight, w: 3.4, d: 3.2, c: paletteColor(3) }));
    frontEdge = f + 1.6;
  },

  // Et bånd, der skubber baglæns, med spærringer, man skal hoppe over eller løbe udenom.
  strom(n = 3, speed = 3.2) {
    const d = n * 5.4 + 3;
    const q0 = frontEdge + 1;
    shared.belt(q0 + d / 2, d, -speed, paletteColor(2), currentHeight);
    for (let i = 0; i < n; i++) {
      const f = q0 + 3.6 + i * 5.4;
      if (i % 2) {
        const s = i % 4 === 1 ? 1 : -1;
        shared.kill(f, -s, 2.4, 2, currentHeight);
        addWaypoint(f - 1.6, s * 1.4);
        addWaypoint(f + 1.4, s * 1.4);
        addStar(f, s * 1.5, currentHeight);
      } else {
        shared.kill(f, 0, 4.2, 0.7, currentHeight);
        addWaypoint(f - 1.8, 0);
        addWaypoint(f + 1.6, 0);
      }
    }
    frontEdge = q0 + d;
    addRestPlatform();
  },
});
