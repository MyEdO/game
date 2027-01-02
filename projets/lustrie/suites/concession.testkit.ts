/** La partie d'un groupe à la Concession, que racontent ses suites. MyEdO/game#7026 */
import { enScene } from '../../../src/hote/enScene';
import { garanti } from '../../../src/lib/garanti';
import { bourseDeLaCompagnie, idDeLieuSchema, toBrass } from '../../../src/noyau';
import { partie } from '../skeggi';
import { seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { avec, conteur, type JoueurDeSkeggi } from './conteur.testkit';
import { poserLesBlessures } from '../../../src/engine/characteristics';

export const ICI = idDeLieuSchema.parse('la-concession'), TEMPLE = 'temple-du-fleuve';
export const PLACE = 'la-concession-place', RUINES = 'la-concession-rasee-place', PRIX = 9600, SEMAINE = 8 * 24 * 60;
type Ops = Extract<Parameters<ReturnType<typeof conteur>['flow']>[number], { type: 'ops' }>['ops'];
export type Raconte = ReturnType<typeof conteur> & { j: JoueurDeSkeggi; s: JoueurDeSkeggi['o']['partie']['etat']; ops: (...ops: Ops) => void; allerA: (lieu: string) => void; menacer: () => void };

/** La partie d'un héros prêt à Swamp Town, de quoi fonder deux fois en bourse, seul au pays ; `peuple` : avec toutes ses bandes. */
export const aSwampTown = (jouer: (r: Raconte) => void, peuple = false): void => avec(partie.prets[0].id, (j, s) => {
  if (!peuple) seulsAuPays(j.o.partie);
  const c = conteur(j, s, 'envie_riche');
  const ops = (...liste: Ops) => c.flow({ type: 'ops', on: 'groupe', ops: liste });
  const allerA = (lieu: string) => ops({ op: 'deplacerCompagnie', vers: { lieu: { id: lieu as never } } });
  const menacer = () => { allerA(ICI); ops({ op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' }); };
  ops({ op: 'money', montant: { brass: 2 * PRIX } });
  allerA('swamp-town');
  jouer({ ...c, j, s, ops, allerA, menacer });
});
export const lieu = ({ s }: Raconte) => garanti(s().worldMap!.places.find((p) => p.id === ICI), ICI, 'lieu de Skeggi');
export const bois = ({ s }: Raconte) => (s().fretDesLieux[ICI] ?? []).filter((l) => l.cargoId === 'bois-mer').reduce((n, l) => n + l.enc, 0);
export const bourse = ({ s }: Raconte) => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
export const tenue = ({ s }: Raconte) => s().tenants[ICI];
export const nous = ({ s }: Raconte) => ({ compagnie: { id: s().compagnieDuGroupe } });

/** Les habitants du lieu mis à l'abattage. */
export const auBois = ({ s }: Raconte) => (s().postesDesLieux[ICI]?.travaux?.abattage?.equipe?.milice ?? []).reduce((n, l) => n + l.count, 0);
export const reponses = ({ s }: Raconte) => enScene(s())!.conversation!.reponses.map((x) => x.id);

/** Le groupe soigné et reposé, dix jours de vivres au sac. */
export function nourrir({ s, ops }: Raconte): void {
  for (const h of s().party) poserLesBlessures(h, { ...h.wounds, current: h.wounds.max });
  ops({ op: 'cureDisease', count: 9 }, { op: 'removeCondition', id: { id: 'extenue' as never }, all: true }, ...Array.from({ length: 10 }, () => ({ op: 'giveTrapping' as const, objet: { id: 'ration' as never } })));
}

/** Le tour passe à la Concession, le groupe soigné et nourri, ce qui l'arrête joué par `drainer` ; rend ses faits. */
export function unTour(r: Raconte, drainer: (o: Raconte['j']['o'], jouer: () => void) => void) {
  const vus = r.s().faitsDuTour.length;
  nourrir(r);
  r.j.o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] } as never);
  drainer(r.j.o, () => partie.jouerLeTour(r.j.o));
  r.j.o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] } as never);
  return r.s().faitsDuTour.slice(vus).map(({ fait }) => fait);
}

/** Le groupe paie à Griet ce qui manque aux familles, puis la quitte. */
export function fonder(r: Raconte): void {
  r.parler('swamp-town-place', 'griet', 'r3', 'r1');
  r.clore();
}
