/** Les bandes du projet malepierre composées par les gestes du noyau : le brouillon de création mené, et deux bandes
 *  recrutées, le chef puis ses membres à gages (MyEdO/game#5202, MyEdO/game#5203). */
import {
  apresLeGeste,
  brouillonDeLaPartie,
  pagesDeCreation,
  refusDeLaPage,
  rubriquesDeLaPage,
  type CreatorDraft,
  type GesteDuBrouillon,
  type PageDeCreation,
  horlogeVirtuelle,
  type AdversaireDuCombat,
  type Intention,
} from '../../../src/noyau';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { ouvrir } from '../partie';

/** Les gestes que la page `p` du brouillon `d` offre : ses boutons non refusés et non pressés, puis les options non
 *  refusées et non choisies de ses choix. */
function gestesOfferts(d: CreatorDraft, p: PageDeCreation): GesteDuBrouillon[] {
  const rubriques = rubriquesDeLaPage(d, p);
  return [
    ...rubriques.flatMap((r) => (r.genre === 'geste' && !r.refus && !r.presse ? [r.geste] : [])),
    ...rubriques.flatMap((r) => (r.genre === 'choix' ? r.options.filter((o) => !o.refus && !o.choisie).map((o) => o.geste) : [])),
  ];
}

/** Le brouillon `d` mené page après page, chacune par le premier geste offert qu'elle n'a pas encore joué, jusqu'à ce
 *  qu'elle se quitte. */
export function brouillonMene(d: CreatorDraft): CreatorDraft {
  let mene = d;
  for (const p of pagesDeCreation(mene)) {
    const joues = new Set<string>();
    while (refusDeLaPage(mene, p) !== null) {
      const geste = gestesOfferts(mene, p).find((g) => !joues.has(JSON.stringify(g)));
      if (!geste) throw new Error(`page ${p} : ${refusDeLaPage(mene, p)}`);
      joues.add(JSON.stringify(geste));
      mene = apresLeGeste(mene, geste);
    }
  }
  return mene;
}

/** La partie de la graine `graine` et ses deux bandes : `groupe` recrues au groupe, puis `adverses` dans la compagnie
 *  « Bande adverse », chaque bande par son chef puis ses membres à gages, liés à lui (`affecterAuPatron`) ;
 *  `adversaire`, la bande adverse entière telle qu'une rencontre la nomme. */
export function deuxBandes(graine: number, [groupe, adverses]: readonly [number, number]): { o: PartieAuGroupe; adversaire: AdversaireDuCombat } {
  const o = ouvrir(graine);
  /** Le geste `intention` joué, puis les jetons qu'il programme repris jusqu'au dernier, comme l'hôte vide son horloge
   *  après chaque geste ; il lève si le noyau ne l'applique pas. */
  const exiger = (intention: Intention, quoi: string) => {
    const r = o.partie.envoyer(intention);
    if (r.issue !== 'appliquee') throw new Error(`${quoi} : ${r.issue}`);
    horlogeVirtuelle((id) => o.jetons.programmes(o.jetons.reprendre(id)), o.jetons.programmes(r)).vider();
  };
  exiger({ type: 'creerLaCompagnie', args: ['Bande adverse'] }, 'compagnie adverse');
  const compagnie = o.partie.etat().compagnies.find((c) => c.id !== o.partie.etat().compagnieDuGroupe)!.id;
  const recruter = (i: number, chef: boolean, dans?: string) => exiger({
    type: 'recruterLeHeros', args: [{ brouillon: brouillonMene(brouillonDeLaPartie(graine, i)) }, dans, chef ? {} : { aGages: true }],
  }, `recrue ${i}`);
  for (let i = 0; i < groupe; i++) recruter(i, i === 0);
  for (let i = groupe; i < groupe + adverses; i++) recruter(i, i === groupe, compagnie);
  const membres = o.partie.etat().compagnies.find((c) => c.id === compagnie)!.reserve.map((m) => m.heros.id);
  for (const [chef, ...suite] of [o.partie.etat().party.map((h) => h.id), membres]) {
    for (const id of suite) exiger({ type: 'affecterAuPatron', args: [id, chef!] }, `lien de ${id}`);
  }
  return { o, adversaire: { compagnie, membres } };
}
