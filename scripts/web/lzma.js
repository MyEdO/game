// Le dépliage d'un flux LZMA brut (`xz --format=raw --lzma1=lc=0,lp=0,pb=0`), que le navigateur ne sait pas lire : un cinquième de moins
// que gzip sur une ville. Lu par `sac.js`. MyEdO/game#7949

const DEPART = 1024, ETATS = 12;
/** Un jeu de probabilités, toutes à une chance sur deux. */
const chances = (n) => new Uint16Array(n).fill(DEPART);
const longueurs = () => ({ choix: chances(2), courtes: chances(8), moyennes: chances(8), longues: chances(256) });

/** Les `taille` octets que porte `flux`. */
export function deplierLzma(flux, taille) {
  const sortie = new Uint8Array(taille);
  let lu = 5, plage = 0xffffffff, code = 0, ecrit = 0, etat = 0, r0 = 0, r1 = 0, r2 = 0, r3 = 0;
  for (let i = 1; i < 5; i++) code = ((code << 8) | flux[i]) >>> 0;
  const litteraux = chances(0x300), estCopie = chances(ETATS), estReprise = chances(ETATS), estR0 = chances(ETATS), estR1 = chances(ETATS), estR2 = chances(ETATS), estLongue = chances(ETATS);
  const cases = chances(4 * 64), fines = chances(128), alignement = chances(16), neuves = longueurs(), reprises = longueurs();

  function bit(p, i) {
    const v = p[i], borne = (plage >>> 11) * v;
    let b = 0;
    if (code < borne) {
      plage = borne;
      p[i] = v + ((2048 - v) >> 5);
    } else {
      plage -= borne;
      code -= borne;
      p[i] = v - (v >> 5);
      b = 1;
    }
    if (plage < 0x1000000) {
      plage = (plage << 8) >>> 0;
      code = ((code << 8) | flux[lu++]) >>> 0;
    }
    return b;
  }
  const arbre = (p, debut, bits) => {
    let m = 1;
    for (let i = 0; i < bits; i++) m = (m << 1) | bit(p, debut + m);
    return m - (1 << bits);
  };
  const aRebours = (p, debut, bits) => {
    let m = 1, v = 0;
    for (let i = 0; i < bits; i++) {
      const b = bit(p, debut + m);
      m = (m << 1) | b;
      v |= b << i;
    }
    return v;
  };
  const egaux = (bits) => {
    let v = 0;
    for (let i = 0; i < bits; i++) {
      plage >>>= 1;
      const b = code >= plage ? 1 : 0;
      if (b) code -= plage;
      v = (v << 1) | b;
      if (plage < 0x1000000) {
        plage = (plage << 8) >>> 0;
        code = ((code << 8) | flux[lu++]) >>> 0;
      }
    }
    return v;
  };
  const longueur = ({ choix, courtes, moyennes, longues }) => bit(choix, 0) ? (bit(choix, 1) ? 18 + arbre(longues, 0, 8) : 10 + arbre(moyennes, 0, 3)) : 2 + arbre(courtes, 0, 3);
  function distance(long) {
    const rang = arbre(cases, 64 * Math.min(long - 2, 3), 6);
    if (rang < 4) return rang;
    const bits = (rang >> 1) - 1, base = (2 | (rang & 1)) << bits;
    return rang < 14 ? base + aRebours(fines, base - rang, bits) : (base + (egaux(bits - 4) << 4) + aRebours(alignement, 0, 4)) >>> 0;
  }

  while (ecrit < taille) {
    if (!bit(estCopie, etat)) {
      let m = 1;
      if (etat >= 7) {
        // après une copie, l'octet qui l'aurait prolongée prédit le suivant
        let modele = sortie[ecrit - r0 - 1];
        while (m < 256) {
          const attendu = (modele >> 7) & 1, b = bit(litteraux, ((1 + attendu) << 8) + m);
          modele <<= 1;
          m = (m << 1) | b;
          if (attendu !== b) break;
        }
      }
      while (m < 256) m = (m << 1) | bit(litteraux, m);
      sortie[ecrit++] = m;
      etat = etat < 4 ? 0 : etat < 10 ? etat - 3 : etat - 6;
      continue;
    }
    let long;
    if (bit(estReprise, etat)) {
      if (!bit(estR0, etat)) {
        if (!bit(estLongue, etat)) {
          etat = etat < 7 ? 9 : 11;
          sortie[ecrit] = sortie[ecrit - r0 - 1];
          ecrit++;
          continue;
        }
      } else if (!bit(estR1, etat)) [r0, r1] = [r1, r0];
      else if (!bit(estR2, etat)) [r0, r1, r2] = [r2, r0, r1];
      else [r0, r1, r2, r3] = [r3, r0, r1, r2];
      long = longueur(reprises);
      etat = etat < 7 ? 8 : 11;
    } else {
      long = longueur(neuves);
      etat = etat < 7 ? 7 : 10;
      [r0, r1, r2, r3] = [distance(long), r0, r1, r2];
    }
    const source = ecrit - r0 - 1;
    if (source < 0) throw new Error('Un dessin de la ville est abîmé.');
    for (let i = 0; i < long; i++) sortie[ecrit + i] = sortie[source + i];
    ecrit += long;
  }
  return sortie;
}
