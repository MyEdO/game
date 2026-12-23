type Point = { x: number; z: number };
type Passage = (de: Point, vers: Point) => boolean;

const PAS_EN_VILLE_M = 0.25;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export function passageEnVille(hauteur: (x: number, z: number, depuis?: number) => number | null, libre: Passage): Passage {
  return (de, vers) => {
    let sol = hauteur(de.x, de.z);
    if (sol === null) return false;
    const n = Math.max(1, Math.ceil(distance(de, vers) / PAS_EN_VILLE_M));
    let precedent = de;
    for (let i = 1; i <= n; i++) {
      const point = i === n ? vers : { x: de.x + (vers.x - de.x) * i / n, z: de.z + (vers.z - de.z) * i / n };
      sol = hauteur(point.x, point.z, sol);
      if (sol === null || !libre(precedent, point)) return false;
      precedent = point;
    }
    return true;
  };
}

export function* itineraireDeVille(depart: Point, but: Point, passe: Passage): Generator<void, Point[]> {
  if (passe(depart, but)) return [but];
  if (distance(depart, but) < 12) {
    const local = yield* chercherSurGrille(depart, but, passe, PAS_EN_VILLE_M, 1200);
    if (local.length) return local;
    yield;
  }
  return yield* chercherSurGrille(depart, but, passe, 1, 16000);
}

function* chercherSurGrille(depart: Point, but: Point, passe: Passage, pas: number, budget: number): Generator<void, Point[]> {
  type Etape = Point & { cout: number; estimation: number; avant?: Etape };
  const heuristique = (ici: Point, cible: Point) => 1.65 * distance(ici, cible);
  function front(source: Point, cible: Point) {
    const racine: Etape = { x: source.x, z: source.z, cout: 0, estimation: heuristique(source, cible) };
    return { racine, cible, file: [racine], etapes: new Map([[source.x + ',' + source.z, racine]]) };
  }
  function joindre(finAller: Etape, debutRetour: Etape): Point[] {
    const chaine: Etape[] = [];
    for (let p: Etape | undefined = finAller; p; p = p.avant) chaine.push(p);
    chaine.reverse();
    const commune = finAller.x === debutRetour.x && finAller.z === debutRetour.z;
    for (let p: Etape | undefined = commune ? debutRetour.avant : debutRetour; p; p = p.avant) chaine.push(p);
    const parcours: Point[] = [{ x: but.x, z: but.z }];
    for (let i = chaine.length - 2; i > 0; i--) {
      const vers = parcours[parcours.length - 1], de = chaine[i - 1];
      if ((i === 1 && parcours.length === 1) || distance(de, vers) > 12 || !passe(de, vers))
        parcours.push({ x: chaine[i].x, z: chaine[i].z });
    }
    return parcours.reverse();
  }
  const aller = front(depart, but), retour = front(but, depart);
  for (let n = 0; (aller.file.length || retour.file.length) && n < budget; n++) {
    if (n && n % 24 === 0) yield;
    const inverse = !aller.file.length || (n % 2 === 1 && retour.file.length > 0);
    const { file, cible, etapes } = inverse ? retour : aller;
    const autre = inverse ? aller : retour;
    const ici = file.pop()!;
    if (ici !== etapes.get(ici.x + ',' + ici.z)) continue;
    if (ici.avant && distance(ici, cible) < 2 && (inverse ? passe(cible, ici) : passe(ici, cible))) {
      return inverse ? joindre(autre.racine, ici) : joindre(ici, autre.racine);
    }
    const centreX = Math.round(ici.x / pas) * pas, centreZ = Math.round(ici.z / pas) * pas;
    for (let x = centreX - pas; x <= centreX + pas; x += pas) {
      for (let z = centreZ - pas; z <= centreZ + pas; z += pas) {
        const point = { x, z }, cle = x + ',' + z;
        const cout = ici.cout + distance(ici, point);
        if (cout >= (etapes.get(cle)?.cout ?? Infinity) || !(inverse ? passe(point, ici) : passe(ici, point))) continue;
        const estimation = cout + heuristique(point, cible);
        const prochaine = { x, z, cout, estimation, avant: ici };
        const commune = autre.etapes.get(cle);
        if (commune) return inverse ? joindre(commune, prochaine) : joindre(prochaine, commune);
        etapes.set(cle, prochaine);
        let gauche = 0, droite = file.length;
        while (gauche < droite) {
          const milieu = (gauche + droite) >> 1;
          if (file[milieu].estimation > estimation) gauche = milieu + 1;
          else droite = milieu;
        }
        file.splice(gauche, 0, prochaine);
      }
    }
  }
  return [];
}
