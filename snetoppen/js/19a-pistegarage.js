/*
  Garagen til pistemaskinerne. Om dagen holder maskinerne i hallen, og om aftenen kører de ud til løjperne.
  En garage har 1 maskine fra starten, og up.maskine er dem, man har købt til. Hver maskine skal bruge 3 førere.
  Maskinens plads i verden er x, z og yaw. sted er, hvor den er: hal, ud, vej, løjpe eller ind.
*/

// Så mange pistemaskiner er der plads til i én garage.
const GROOMERS_PER_GARAGE = 6;

// Så mange førere skal hver pistemaskine bruge for at køre hele natten.
const DRIVERS_PER_GROOMER = 3;

// Hvor mange meter en pistemaskine kører på en time i spillet, når den er på vej.
const GROOMER_SPEED = 210;

// Hvor langt foran garagens midte maskinen er kommet helt ud af porten.
const GARAGE_EXIT = 13;

// Alle garager til pistemaskiner.
const groomerGarages = () => state.b.filter((b) => b.t === 'garage');

// Hvor mange pistemaskiner der hører til i en garage.
const groomersIn = (garage) => 1 + (garage.up.maskine || 0);

// Hvor mange pistemaskiner spilleren har i alt.
const ownedGroomers = () => groomerGarages().reduce((a, garage) => a + groomersIn(garage), 0);

// Hvor mange af førerne der har en maskine at køre i.
const groomingDrivers = () => Math.min(state.staff.prep, ownedGroomers() * DRIVERS_PER_GROOMER);

// Hvor meget førerne når tilsammen. Øvede førere når mere, og dem på kursus tæller ikke med.
function groomingPower() {
  // Nye førere skal kunne køre med det samme og ikke først næste dag
  if (state.folk.filter((employee) => employee.r === 'prep').length !== state.staff.prep) {
    syncStaffList();
  }
  const drivers = state.folk.filter((employee) => employee.r === 'prep' && !employee.k);
  const power = drivers.reduce((a, employee) => a + SKILL_POWER[skillLevel(employee)], 0);
  const withLeader = power * (drivers.some((employee) => employee.l) ? 1.1 : 1);
  return Math.min(withLeader, ownedGroomers() * DRIVERS_PER_GROOMER);
}

// Omregner et sted i garagen til et sted på bjerget. side er til højre, og frem er mod porten.
const garagePoint = (garage, side, frem) => {
  const sin = Math.sin(garage.r);
  const cos = Math.cos(garage.r);
  return [garage.x + side * cos + frem * sin, garage.z - side * sin + frem * cos];
};

// Maskinens bås: tre ved porten og tre bagved.
const groomerBay = (machine) => [((machine.bås % 3) - 1) * 5, machine.bås < 3 ? 3.3 : -3.2];

// Hvor langt maskinen er fra garagens midte, målt ud mod porten.
const distanceOutOfGarage = (machine) =>
  (machine.x - machine.garage.x) * Math.sin(machine.garage.r) +
  (machine.z - machine.garage.z) * Math.cos(machine.garage.r);

// Sørger for, at der er én maskine til hver købt plads, og fjerner dem, der er solgt.
function syncGroomers() {
  const bays = groomerGarages().flatMap((garage) =>
    Array.from({ length: groomersIn(garage) }, (_, bås) => ({ garage, bås })),
  );
  if (
    bays.length === groomers.length &&
    bays.every((bay, i) => groomers[i].garage === bay.garage && groomers[i].bås === bay.bås)
  ) {
    return;
  }
  const before = groomers;
  groomers = bays.map(
    ({ garage, bås }) =>
      before.find((machine) => machine.garage === garage && machine.bås === bås) || {
        mask: 1,
        garage,
        bås,
        sted: 'hal',
        x: garage.x,
        y: garage.y,
        z: garage.z,
        yaw: garage.r,
        p: null,
        f: 0,
        d: 0,
      },
  );
  groomers.forEach((machine, i) => (machine.navn = 'Pistemaskine ' + (i + 1)));
  for (const machine of before) {
    machine.dead = !groomers.includes(machine);
  }
}

// Drejer maskinen lidt ad gangen mod en ny retning.
const turnGroomer = (machine, yaw, amount) => {
  const turn = Math.atan2(Math.sin(yaw - machine.yaw), Math.cos(yaw - machine.yaw));
  machine.yaw += clamp(turn, -amount, amount);
};

// Flytter maskinen lige mod et sted. Giver sand, når den er fremme.
function driveStraight(machine, [x, z], step) {
  const distance = distanceBetween(machine.x, machine.z, x, z);
  const part = distance > step ? step / distance : 1;
  machine.x = lerp(machine.x, x, part);
  machine.z = lerp(machine.z, z, part);
  return part === 1;
}

// Hvor tæt på løjpens ender maskinen kører. Ved en lift skal den holde sig fra stationen og køen.
const groomerLimits = (piste) => [Math.min(4, piste.len / 4), piste.len - (piste.til ? 8 : 2)];

// Retninger, maskinen prøver, når der står et hus foran den. Først lige ud og så mere og mere til siden.
const DETOUR_ANGLES = [0, 0.45, 0.9, 1.35, 1.8, 2.3];

// Kører maskinen hen over sneen mod et sted og uden om husene. Giver sand, når den er fremme.
function driveAround(machine, target, step) {
  if (distanceBetween(machine.x, machine.z, ...target) < 3) {
    return true;
  }
  const isBlocked = (angle) => {
    const x = machine.x + Math.sin(angle) * 4;
    const z = machine.z + Math.cos(angle) * 4;
    return state.b.some((b) => {
      const ahead = distanceBetween(b.x, b.z, x, z);
      return ahead < BUILDING_TYPES[b.t].r + 2 && ahead < distanceBetween(b.x, b.z, machine.x, machine.z);
    });
  };
  const straight = Math.atan2(target[0] - machine.x, target[1] - machine.z);
  const side = machine.side || 1;
  let heading = straight;
  for (const angle of DETOUR_ANGLES.flatMap((a) => (a ? [a * side, -a * side] : [0]))) {
    if (!isBlocked(straight + angle)) {
      heading = straight + angle;
      machine.side = angle ? Math.sign(angle) : machine.side;
      break;
    }
  }
  machine.x += Math.sin(heading) * step;
  machine.z += Math.cos(heading) * step;
  turnGroomer(machine, heading, step * 0.35);
  return false;
}

// Kører maskinen på løjpen hen til det stykke, der bliver præpareret lige nu.
function driveOnPiste(machine, step) {
  const piste = machine.p;
  const goingUp = machine.f < 0.5;
  const along = clamp((goingUp ? 1 - machine.f * 2 : machine.f * 2 - 1) * piste.len, ...groomerLimits(piste));
  const gap = along - machine.d;
  machine.d += clamp(gap, -step, step);
  const direction = Math.abs(gap) > step * 2 ? Math.sign(gap) : goingUp ? -1 : 1;
  const offset = piste.up.puk ? -piste.w * 0.25 : direction * Math.min(piste.w * 0.25, 3);
  pointOnPiste(piste, clamp(machine.d, ...groomerLimits(piste)), curvePoint);
  driveStraight(
    machine,
    [curvePoint.x - curvePoint.tz * offset, curvePoint.z + curvePoint.tx * offset],
    step * 1.6,
  );
  turnGroomer(
    machine,
    Math.atan2(curvePoint.tx * direction, curvePoint.tz * direction),
    Math.max(0.05, step * 0.35),
  );
}

// Flytter én maskine et lille stykke: ud af hallen, hen til løjpen, op og ned ad den og hjem igen.
function moveGroomer(machine, step) {
  const garage = machine.garage;
  const [side, frem] = groomerBay(machine);
  const bay = garagePoint(garage, side, frem);
  const gate = garagePoint(garage, side, GARAGE_EXIT);
  if (machine.sted === 'hal') {
    [machine.x, machine.z] = bay;
    machine.yaw = garage.r;
    if (machine.p) {
      machine.sted = 'ud';
    }
  } else if (machine.sted === 'ud') {
    machine.yaw = garage.r;
    if (driveStraight(machine, gate, step)) {
      machine.sted = 'vej';
      machine.tid = 0;
    }
  } else if (machine.sted === 'ind') {
    // Maskinen bakker ind, så den står med skovlen mod porten
    turnGroomer(machine, garage.r, step * 0.5);
    if (machine.p && distanceOutOfGarage(machine) > 9) {
      machine.sted = 'ud';
    } else if (driveStraight(machine, bay, step * 0.6)) {
      machine.sted = 'hal';
    }
  } else if (machine.sted === 'løjpe' && machine.p === machine.på) {
    driveOnPiste(machine, step);
  } else {
    machine.sted = 'vej';
    machine.tid = (machine.tid || 0) + step;
    let target = gate;
    let nearest = null;
    if (machine.p) {
      const [firstMeter, lastMeter] = groomerLimits(machine.p);
      for (const q of machine.p.s.filter((point) => point.d >= firstMeter && point.d <= lastMeter)) {
        const distance = distanceBetween(q.x, q.z, machine.x, machine.z);
        if (!nearest || distance < nearest.distance) {
          nearest = { q, distance };
        }
      }
      target = [nearest.q.x, nearest.q.z];
    }
    // Kan den ikke finde uden om husene, kører den lige igennem til sidst i stedet for at sidde fast
    const arrived =
      machine.tid > 1500 ? driveStraight(machine, target, step) : driveAround(machine, target, step);
    if (arrived) {
      machine.tid = 0;
      machine.sted = machine.p ? 'løjpe' : 'ind';
      machine.på = machine.p;
      machine.d = nearest ? nearest.q.d : 0;
    }
  }
}

// Flytter alle maskinerne. Lange spring i tiden bliver delt op, så de ikke kører gennem husene.
function moveGroomers(hours) {
  const distance = Math.min(hours * GROOMER_SPEED, 90);
  const steps = Math.max(1, Math.ceil(distance / 2));
  for (const machine of groomers) {
    for (let i = 0; i < (machine.sted === 'hal' && !machine.p ? 1 : steps); i++) {
      moveGroomer(machine, distance / steps);
    }
  }
}

// Hvad maskinen laver, når den ikke er i gang med en løjpe.
const groomerRestText = (machine) =>
  ({ hal: 'Holder i garagen', ud: 'Kører ud af garagen', ind: 'Bakker ind i garagen' })[machine.sted] ||
  'Kører hjem til garagen';

// Siger med ord, om maskinerne kan nå alle løjper, og hvad man ellers skal gøre.
function groomingAdvice(pisteLength, nightLength) {
  if (isSummerNow() || !state.pistes.length) {
    return '';
  }
  const missingDrivers = staffNeeded().prep - state.staff.prep;
  if (missingDrivers > 0) {
    return `<p class="low">Du mangler ${missingDrivers} ${missingDrivers > 1 ? 'førere' : 'fører'}, så maskinerne når mindre. Ansæt flere under Ansatte.</p>`;
  }
  const missingLength = pisteLength - nightLength;
  if (missingLength < 50) {
    return '<p><b>Maskinerne kan nå alle dine løjper på en nat.</b></p>';
  }
  const machines = Math.ceil(missingLength / Math.max(500, nightLength / ownedGroomers()));
  const freeBays = groomerGarages().reduce((a, garage) => a + GROOMERS_PER_GARAGE - groomersIn(garage), 0);
  return (
    `<p class="low">De når ikke ca. ${formatNumber(Math.round(missingLength / 100) * 100)} m løjpe, som bliver slidt. ` +
    `Køb ${machines} ${machines > 1 ? 'maskiner' : 'maskine'} mere for at nå det hele` +
    (machines > freeBays ? ', og byg en garage til, så der er plads.' : '.') +
    '</p>'
  );
}

// Linjerne i panelet, når man trykker på en garage.
const garageInfo = (garage) => {
  // Antallet tages fra garagen, for en nykøbt maskine står der først i 3D, når uret går
  const total = groomersIn(garage);
  const outside = groomers.filter((machine) => machine.garage === garage && machine.sted !== 'hal').length;
  const pisteLength = state.pistes.reduce((a, p) => a + p.len, 0) * 10;
  const nightLength = groomingRate() * 140;
  const where = !outside
    ? 'holder i garagen'
    : outside === total
      ? 'er ude at køre'
      : `${outside} er ude at køre, ${total - outside} holder i garagen`;
  return (
    infoLine(
      'Lige nu',
      outside && outside < total
        ? where
        : `${total > 1 ? `Alle ${total} maskiner` : 'Maskinen'} ${where}`,
    ) +
    infoLine('Dine løjper i alt', `${formatNumber(Math.round(pisteLength / 100) * 100)} m`) +
    infoLine(
      'Maskinerne når på en nat',
      `ca. ${formatNumber(Math.round(nightLength / 100) * 100)} m`,
      groomerGarages().length > 1 ? 'Maskinerne fra alle dine garager tilsammen' : '',
    ) +
    groomingAdvice(pisteLength, nightLength) +
    infoLine('Førere', `${state.staff.prep} af ${staffNeeded().prep}`) +
    '<div class="act"><button class="go" data-open2="natten">Vælg nattens løjper</button></div>'
  );
};

// Om jorden er plan nok til en garage.
function isFlatForGarage(x, z) {
  let lowest = 1e9;
  let highest = -1e9;
  for (let angle = 0; angle < 6.2; angle += 0.8) {
    const reach = BUILDING_TYPES.garage.r * 0.75;
    const y = heightAt(x + Math.cos(angle) * reach, z + Math.sin(angle) * reach);
    lowest = Math.min(lowest, y);
    highest = Math.max(highest, y);
  }
  return highest - lowest < MAX_GARAGE_SLOPE;
}

// Så stor højdeforskel må der højst være under en garage.
const MAX_GARAGE_SLOPE = 1.5;

// Om en garage kan stå her med fri port, uden at røre huse, veje, lifte eller løjper.
function isGarageSpotFree(spot) {
  const { x, z } = spot;
  const radius = BUILDING_TYPES.garage.r;
  const gate = garagePoint(spot, 0, GARAGE_EXIT + 2);
  return (
    isInBuildArea([x, z]) &&
    Math.abs(z - 100) > 5 + radius * 0.75 &&
    distanceBetween(x, z, -7, 94) > radius + 14 &&
    !(state.tog && z > 160 - radius * 0.8) &&
    hasRoomFor(spot, 'garage') &&
    !isInsideTrack(x, z, streets(), radius * 0.85) &&
    !hitsPiste(x, z, radius * 0.85) &&
    plazaField(x, z) > radius &&
    !hitsBuilding(...gate, 2) &&
    isFlatForGarage(x, z)
  );
}

// Finder en ledig plads til en garage så tæt på byen som muligt, med porten mod den nærmeste vej.
function freeGarageSpot() {
  const spots = [];
  for (let x = -120; x <= 120; x += 4) {
    for (let z = 20; z <= 156; z += 4) {
      spots.push({ x, z, distance: distanceBetween(x, z, 0, 62) });
    }
  }
  spots.sort((a, b) => a.distance - b.distance);
  return spots.find((spot) => {
    spot.r = nearestRoadFacing(spot.x, spot.z, 'garage', 60)?.r || 0;
    return isGarageSpotFree(spot);
  });
}

// Giver garager til et bestemt antal maskiner. Er der ikke plads i byen, får man pengene i stedet.
function giveGarages(machineCount) {
  const placed = [];
  let compensation = 0;
  for (let left = machineCount; left > 0; left -= GROOMERS_PER_GARAGE) {
    const maskine = Math.min(left, GROOMERS_PER_GARAGE) - 1;
    const spot = freeGarageSpot();
    if (spot) {
      placed.push(addBuilding({ t: 'garage', x: spot.x, z: spot.z, r: spot.r, up: maskine ? { maskine } : {} }));
    } else {
      compensation += BUILDING_TYPES.garage.c + maskine * upgradeCost({ kind: 'b', t: 'garage' }, 'maskine');
    }
  }
  state.money += compensation;
  return { placed, compensation };
}

// Spil fra før garagen kom til: de maskiner, man allerede brugte, får en garage gratis.
function addGaragesToOldGame() {
  state.garager = 1;
  if (!state.staff.prep) {
    return;
  }
  const machineCount = clamp(Math.ceil(state.staff.prep / DRIVERS_PER_GROOMER), 1, MAX_GROOMERS);
  const { placed, compensation } = giveGarages(machineCount);
  setTimeout(() => {
    if (placed.length) {
      toast('Dine pistemaskiner har fået en garage. Den er gratis, og du kan flytte den', '', [
        'Se garagen',
        () => {
          cameraView.x = placed[0].x;
          cameraView.z = placed[0].z;
          cameraView.dist = 80;
          openSheet('obj', placed[0]);
        },
      ]);
    } else {
      toast(
        `Pistemaskiner skal nu have en garage. Der var ikke plads i byen, så du har fået ${formatKr(compensation)} til at bygge den`,
      );
    }
  }, 1200);
}
