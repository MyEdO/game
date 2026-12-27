/**
 * LE VOILE D'UN PASSAGE (MyEdO/game#7827) : le noir qui couvre la page quand le groupe quitte une scène, en gagne une
 * autre, entre en combat ou en sort, et le nom du lieu où il arrive. Un hôte sans `Worker` (jsdom) passe sur-le-champ.
 */

/** Ce que dure (ms) chaque temps d'un passage : le noir qui tombe, tenu sans carton, tenu avec, puis qui se lève. */
const TEMPS = { tombe: 320, noir: 90, carton: 1150, leve: 520 };

export interface CartonDePassage { titre: string; sous: string }

export function monterLeVoile(racine: HTMLElement) {
  const voile = Object.assign(document.createElement('div'), { className: 'gs-voile', hidden: true });
  racine.append(voile);
  let suite: ReturnType<typeof setTimeout> | undefined;
  let tenu = false;
  const immediat = () => typeof Worker === 'undefined';
  const ecrire = (carton?: CartonDePassage) => voile.replaceChildren(...(carton ? [
    Object.assign(document.createElement('h1'), { textContent: carton.titre }),
    Object.assign(document.createElement('p'), { textContent: carton.sous }),
  ] : []));
  const teindre = (opacite: 0 | 1, ms: number) => {
    voile.style.transition = ms ? `opacity ${ms}ms linear` : 'none';
    voile.style.opacity = String(opacite);
  };
  /** Pose le noir, `carton` écrit dessus, puis le lève. */
  const lever = (carton?: CartonDePassage): void => {
    if (immediat()) return;
    clearTimeout(suite);
    voile.hidden = false;
    tenu = true;
    teindre(1, 0);
    ecrire(carton);
    suite = setTimeout(() => {
      tenu = false;
      teindre(0, TEMPS.leve);
      suite = setTimeout(() => { voile.hidden = true; }, TEMPS.leve);
    }, carton ? TEMPS.carton : TEMPS.noir);
  };
  /** Joue `agir` et couvre de noir ce qu'il change, s'il ne l'a pas couvert lui-même. */
  const couvrir = (agir: () => void): void => {
    agir();
    if (!tenu) lever();
  };
  return {
    lever, couvrir,
    /** Le noir couvre la page : aucun geste ne part. */
    tenu: () => tenu,
    /** Fait tomber le noir, `attente` écrite dessus, puis joue `agir` dessous (`couvrir`). */
    passer(agir: () => void, attente?: CartonDePassage): void {
      if (immediat()) return agir();
      clearTimeout(suite);
      ecrire(attente);
      voile.hidden = false;
      tenu = true;
      teindre(0, 0);
      void voile.offsetWidth;
      teindre(1, TEMPS.tombe);
      suite = setTimeout(() => {
        tenu = false;
        couvrir(agir);
      }, TEMPS.tombe);
    },
  };
}
