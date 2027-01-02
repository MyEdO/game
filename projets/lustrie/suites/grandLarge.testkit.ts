/** Une partie de Lustrie menée loin de l'isthme : le groupe posé où l'on veut, embarqué, écouté. MyEdO/game#8124 */
import { enScene } from '../../../src/hote/enScene';
import { bourseDeLaCompagnie, idDeLieuSchema, lieuDuGroupe, toBrass, trajetsDepuis } from '../../../src/noyau';
import { jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET, type JoueurDeSkeggi } from './conteur.testkit';
import { rechargerAvec } from './skeggi.testkit';

export const lieu = (id: string) => PAQUET.worldMap!.places.find((p) => p.id === id)!;

/** Une partie que l'on mène au grand large : la bourse garnie, le groupe posé où l'on veut. */
export function auLarge<R>(jouer: (x: ReturnType<typeof meneur>) => R, heros = partie.prets[0].id, graine = 1): R {
  return avec(heros, (j, s) => jouer(meneur(j, s)), graine);
}
function meneur(j: JoueurDeSkeggi, s: JoueurDeSkeggi['o']['partie']['etat']) {
  const c = conteur(j, s, 'envie_riche');
  const jouer = (...effets: object[]) => c.flow(...(effets as Parameters<typeof c.flow>));
  const poser = (id: string) => {
    j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === lieu(id).scene.id)! });
    jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id } } }] });
  };
  const trajet = (de: string, route: string) => trajetsDepuis(s(), s().worldMap!, lieu(de)).find((t) => t.route === route);
  const bourse = () => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
  const envoyer = (type: string, ...args: unknown[]) => { j.o.partie.envoyer({ type, args } as never); jouerLesGestesAttendus(j.o, [], {}, (e) => (e.pendingCascade ? null : true)); };
  return {
    ...c, j, s, jouer, envoyer, poser, trajet, bourse,
    recevoir: (id: string, count = 1) => jouer({ type: 'giveTrapping', objet: { id }, count }),
    ici: () => lieuDuGroupe(s())?.id,
    reponses: () => enScene(s())?.conversation?.reponses.map((r) => r.id) ?? [],
    porte: (id: string) => s().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0),
    /** Ce que `geste` ajoute à la bourse, ou lui ôte. */
    gain: (geste: () => void) => { const avant = bourse(); geste(); return bourse() - avant; },
    /** Sauve la partie, change ses données par `changer`, et la reprend. */
    reprendre: (changer: Parameters<typeof rechargerAvec>[1]) => { j.o = { ...j.o, ...rechargerAvec(j.o, changer) }; },
    /** Prend `route` jusqu'à `vers`, seul au pays, `drainer` répondant à ce qui arrête les semaines du trajet. */
    aller: (drainer: (o: JoueurDeSkeggi['o'], jouer: () => void) => void, route: string, vers: string, mode = 'knarr') => {
      j.o.partie.envoyer({ type: 'ordonner', args: [s().compagnieDuGroupe, { verbe: 'deplacer', route, vers: { lieu: idDeLieuSchema.parse(vers) }, mode }] } as never);
      j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
      seulsAuPays(j.o.partie);
      for (let n = 0; n < 4 && lieuDuGroupe(s())?.id !== vers; n++) drainer(j.o, () => partie.jouerLeTour(j.o));
    },
  };
}
