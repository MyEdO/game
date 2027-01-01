/** Une partie de Skeggi que l'on raconte à la main dans ses suites : la partie neuve d'un héros prêt, puis ses dialogues ouverts et répondus un à un.
 *  MyEdO/game#7827, MyEdO/game#7965 */
import { expect } from 'vitest';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { enScene } from '../../../src/hote/enScene';
import { flowFromEffects, paquetDuJeu } from '../../../src/noyau';
import { contenu, partie } from '../skeggi';

export const PAQUET = paquetDuJeu(contenu.campagnes[0]);
export const DEPART = PAQUET.worldMap!.places[0].id;

export type JoueurDeSkeggi = ReturnType<typeof ouvrirLaPartieJoueur>;

/** La partie neuve à la graine `graine`, ses compagnies de départ levées, telle que la reprend chaque héros. */
const neuves = new Map<number, ReturnType<typeof partie.sauver>>();
function neuve(graine: number) {
  let lue = neuves.get(graine);
  if (!lue) {
    const { o } = ouvrirLaPartieJoueur(partie, { depart: DEPART, graine });
    neuves.set(graine, (lue = partie.sauver(o, '2026-12-26')));
    o.partie.fermer();
  }
  return lue;
}

/** La partie neuve du héros prêt `id`, à la graine `graine`, fermée après `jouer`. */
export function avec<R>(id: string, jouer: (j: JoueurDeSkeggi, s: JoueurDeSkeggi['o']['partie']['etat']) => R, graine = 1): R {
  const j = ouvrirLaPartieJoueur(partie, { depart: DEPART, reprise: neuve(graine) });
  try {
    j.prendre(id, null);
    return jouer(j, () => j.o.partie.etat());
  } finally {
    j.o.partie.fermer();
  }
}

/** Joue l'histoire à la main : `parler` ouvre un dialogue dans sa scène et y répond ; `franchies` compte les étapes de l'Ambition. */
export function conteur(j: JoueurDeSkeggi, s: JoueurDeSkeggi['o']['partie']['etat'], envie: string, origine = j.origines().find((x) => !j.devantLOrigine(x.id).refus)!.id) {
  const prendre = () => {
    for (const { uid } of s().pendingLoot?.gear ?? []) j.o.partie.envoyer({ type: 'fenetreChoisir', args: ['butin', 'ligne', uid, s().party[0].id] } as never);
    if (s().pendingLoot) j.o.partie.envoyer({ type: 'fenetreFermer', args: ['butin'] } as never);
  };
  const flow = (...effets: NonNullable<Parameters<typeof flowFromEffects>[0]>) => {
    j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) });
    prendre();
  };
  const parler = (scene: string, dialogue: string, ...reponses: readonly string[]) => {
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === scene)! });
    flow({ type: 'startDialogue', dialogue: { id: dialogue } });
    for (const r of reponses) repondre(r);
  };
  const repondre = (r: string) => {
    expect(enScene(s())!.conversation?.reponses.map((x) => x.id), `${s().dialogue?.dialogue.id} : on peut y répondre ${r}`).toContain(r);
    j.o.partie.envoyer({ type: 'fenetreChoisir', args: ['dialogue', 'reponse', r] } as never);
    jouerLesGestesAttendus(j.o, [], {}, (e) => (e.pendingCascade ? null : true));
    prendre();
  };
  /** Répond ce qui reste à dire, jusqu'à ce que chacun se taise. */
  const clore = () => {
    for (let i = 0; i < 5 && enScene(s())!.conversation; i++) repondre(enScene(s())!.conversation!.reponses.slice(-1)[0].id);
    expect(enScene(s())!.conversation).toBeNull();
  };
  j.commencer(() => {}, origine);
  flow({ type: 'setFlag', flag: 'connu_a_skeggi' }, { type: 'setFlag', flag: envie }, { type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 9600 }, groupe: true }] });
  return { flow, parler, repondre, clore, franchies: (ambition: string) => s().etapesFranchies.filter((e) => e.id.startsWith(`${ambition}-`)).length };
}
