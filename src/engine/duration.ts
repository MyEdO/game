/**
 * Durée d'un effet — représentation UNIQUE et discriminée. Remplace le couple `roundsLeft` +
 * `untilTime` (+ la sentinelle `COMBAT_PERSIST = 9999`) qui portait DEUX chemins d'expiration sur la
 * même structure : le type ci-dessous rend ce mélange impossible à la compilation.
 *
 *  - `rounds`     : échelle tactique — décrémentée à chaque frontière de Round (combat + entretien
 *                   hors combat au prorata). RAW : sorts « qui durent N Rounds ».
 *  - `clock`      : échéance d'HORLOGE en minutes `gameTime` absolues — purgée par l'horloge
 *                   (`purgeClockEffects`). RAW LDB 47 : « (Bonus de FM) heures », « lever du soleil ».
 *  - `permanent`  : ne s'éteint pas seul (retiré explicitement : repos, soin, dissipation).
 *  - `adventure`  : « pour votre prochaine aventure » (LDB 23 l.209/218/234 : Entraînement au Combat,
 *                   Observer une cible, Réputation) — posée à la clôture d'un interlude (`fenetreValider('interlude')`),
 *                   purgée à l'OUVERTURE de l'interlude SUIVANT (`purgeAdventureEffects`, appelée par
 *                   `ouvrirLInterlude`) : la borne « fin d'aventure » n'a pas d'échéance CHIFFRABLE
 *                   (Rounds/horloge) à la pose, contrairement à `clock`.
 *  - `tours`      : « jusqu'à la fin du prochain Turn de `par` » (CRB 021 l.63) — décrémentée à chaque fin d'un Turn de
 *                   `par`, joué ou sauté (`tickTurn`) ; 2 posée pendant son Turn, 1 sinon ; inerte au tick de Round.
 *                   `auDebut` : au début de ce Turn au lieu de sa fin (CRB 071 l.219).
 *
 *  - `penitences` : « jusqu'à ce que vous ayez effectué N Pénitences » (LDB 40 l.81, l.85-86) — décrémentée à chaque
 *                   Pénitence achevée (`tickPenitence`), inerte ailleurs.
 *
 * Les échelles sont MUTUELLEMENT EXCLUSIVES par construction (un sort a une durée en Rounds OU en
 * minutes/heures/jours, jamais les deux — cf. `combatFlow` : `clockMin` n'est calculé que si `rounds`
 * est absent), ce que l'union discriminée reflète exactement.
 */
export type Duration =
  | { scale: 'rounds'; left: number }
  | { scale: 'clock'; until: number }
  | { scale: 'permanent' }
  | { scale: 'adventure' }
  | { scale: 'tours'; par: string; left: number; auDebut?: true }
  | { scale: 'penitences'; left: number };

/** Libellé CANONIQUE d'un RESTE de durée d'HORLOGE, en minutes de `gameTime` — vocabulaire UNIQUE de
 *  l'échelle `clock`. L'unité suit la grandeur (minutes < 1 h, heures < 1 j, sinon jours), arrondie au cran SUPÉRIEUR : une
 *  fenêtre « moins d'une minute » reste « 1 min » tant qu'elle n'est pas échue. À échéance ou au-delà :
 *  `undefined` (il n'y a plus de reste à dire — la purge d'horloge va l'emporter).
 *
 *  `exact` : forme DÉCOMPOSÉE d'une durée ÉCOULÉE ou estimée (« 2 h 40 min », « 1 j 6 h », « 3 j »),
 *  arrondie à la minute, l'unité de chaque part toujours dite (« 1 j 22 h 10 » se lirait comme une
 *  heure) — mêmes unités que la forme courte (le voyage : estimation d'avant départ et durée réelle du
 *  récapitulatif). Une seule fonction porte les deux formes. */
export function clockLabel(minutesLeft: number, opts?: { exact?: boolean }): string | undefined {
  if (minutesLeft <= 0) return undefined;
  if (opts?.exact) return exactClockLabel(Math.max(1, Math.round(minutesLeft)));
  if (minutesLeft < 60) return `${Math.ceil(minutesLeft)} min`;
  if (minutesLeft < 24 * 60) return `${Math.ceil(minutesLeft / 60)} h`;
  return `${Math.ceil(minutesLeft / (24 * 60))} j`;
}

function exactClockLabel(minutes: number): string {
  const days = Math.floor(minutes / (24 * 60));
  const hours = Math.floor((minutes % (24 * 60)) / 60);
  const mins = minutes % 60;
  if (days === 0 && hours === 0) return `${mins} min`;
  const parts: string[] = [];
  if (days) parts.push(`${days} j`);
  if (hours) parts.push(`${hours} h`);
  if (mins) parts.push(`${mins} min`);
  return parts.join(' ');
}

/** Avance une durée d'UN Round. Toute autre échelle est inerte au tick de Round. */
export function tickRound(d: Duration): Duration {
  return d.scale === 'rounds' ? { scale: 'rounds', left: d.left - 1 } : d;
}

/** La durée posée par `par` « jusqu'à la fin de son prochain Turn » : deux fins de Turn de `par` à passer si elle se pose
 *  pendant son Turn, une sinon. CRB 021 l.63 */
export const jusquALaFinDuProchainTourDe = (par: string, pendantSonTour: boolean): Duration => ({ scale: 'tours', par, left: pendantSonTour ? 2 : 1 });

/** La durée qui court jusqu'à la fin du Turn de `par`. CRB 038 l.179-185 ; ADE II 04 l.466 */
export const jusquALaFinDuTourDe = (par: string): Duration => ({ scale: 'tours', par, left: 1 });

/** La durée qui court jusqu'au début du prochain Turn de `par`. CRB 071 l.219 */
export const jusquAuDebutDuProchainTourDe = (par: string): Duration => ({ scale: 'tours', par, left: 1, auDebut: true });

/** Avance une durée du début ou de la fin d'UN Turn de `parId`, joué ou sauté : seule l'échelle `tours` de ce `par`, comptée
 *  à ce moment, bouge. CRB 021 l.63 ; CRB 071 l.219 */
export function tickTurn(d: Duration, parId: string, moment: 'debut' | 'fin'): Duration {
  return d.scale === 'tours' && d.par === parId && (d.auDebut === true) === (moment === 'debut') ? { ...d, left: d.left - 1 } : d;
}

/** Avance une durée d'UNE Pénitence achevée : seule l'échelle `penitences` bouge. LDB 40 l.81, l.85-86 */
export function tickPenitence(d: Duration): Duration {
  return d.scale === 'penitences' ? { ...d, left: d.left - 1 } : d;
}
