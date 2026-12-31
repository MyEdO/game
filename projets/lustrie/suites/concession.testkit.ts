/** La partie d'un groupe à la Concession, que racontent ses suites. MyEdO/game#7026 */
import { enScene } from '../../../src/hote/enScene';
import { garanti } from '../../../src/lib/garanti';
import { bourseDeLaCompagnie, idDeLieuSchema, toBrass } from '../../../src/noyau';
import { partie } from '../skeggi';
import { avec, conteur, type JoueurDeSkeggi } from './conteur.testkit';

export const ICI = idDeLieuSchema.parse('la-concession'), TEMPLE = 'temple-du-fleuve';
export const PLACE = 'la-concession-place', RUINES = 'la-concession-rasee-place', PRIX = 9600, SEMAINE = 8 * 24 * 60;
type Ops = Extract<Parameters<ReturnType<typeof conteur>['flow']>[number], { type: 'ops' }>['ops'];
export type Raconte = ReturnType<typeof conteur> & { j: JoueurDeSkeggi; s: JoueurDeSkeggi['o']['partie']['etat']; ops: (...ops: Ops) => void; allerA: (lieu: string) => void; menacer: () => void };

/** La partie d'un héros prêt à Swamp Town, de quoi fonder deux fois en bourse. */
export const aSwampTown = (jouer: (r: Raconte) => void): void => avec(partie.prets[0].id, (j, s) => {
  const c = conteur(j, s, 'envie_riche');
  const ops = (...liste: Ops) => c.flow({ type: 'ops', on: 'groupe', ops: liste });
  const allerA = (lieu: string) => ops({ op: 'deplacerCompagnie', vers: { lieu: { id: lieu as never } } });
  const menacer = () => { allerA(ICI); ops({ op: 'annoncerLaRuine' }); };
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

/** Le groupe paie à Griet ce qui manque aux familles, puis la quitte. */
export function fonder(r: Raconte): void {
  r.parler('swamp-town-place', 'griet', 'r3', 'r1');
  r.clore();
}
