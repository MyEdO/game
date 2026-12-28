/**
 * Schéma de `methodes-d-intrigue.json` — les méthodes d'intrigue : complexités, tactiques, leviers, actes et
 * complications que joue `src/engine/intrigues.ts`. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 */
import type { z } from 'zod';
import { cleDuTeste, type TestDesigne } from '../../../../engine/skills';
import { estDansLaBande } from '../../../../engine/tables';
import { avecSigne } from '../../../../lib/avecSigne';
import { ouvrirPortees } from '../../grammaire/collection-cle';
import { document } from '../../grammaire/document';
import {
  actesDIntrigueSchema, adhesionsDIntrigueSchema, ADHESIONS_D_INTRIGUE, complexitesDIntrigueSchema, COMPLEXITES_D_INTRIGUE,
  complicationsDIntrigueSchema, leviersDIntrigueSchema, opsDeLIntrigantSchema, rivalDIntrigueSchema, tactiquesDIntrigueSchema, TACTIQUES_D_INTRIGUE,
} from '../../grammaire/intrigue';
import { ecartsDeCouverture } from '../../grammaire/ecarts-de-couverture';

export const file = 'methodes-d-intrigue.json';
export const famille = 'entite';

const champs = {
  complexites: complexitesDIntrigueSchema,
  adhesions: adhesionsDIntrigueSchema,
  tactiques: tactiquesDIntrigueSchema,
  leviers: leviersDIntrigueSchema,
  rival: rivalDIntrigueSchema,
  actes: actesDIntrigueSchema,
  complications: complicationsDIntrigueSchema,
  demasque: opsDeLIntrigantSchema,
};
type Methode = { [K in keyof typeof champs]: z.output<(typeof champs)[K]> };
type Acte = Methode['actes'][number];
type Dire = (chemin: (string | number)[], message: string) => void;

/** Les fautes de couverture des issues de `acte` : un DR entier, ou l'un des deux verdicts du DR 0, que lisent zéro ou
 *  plusieurs issues, pour une complexité et une tactique. HEPG 51 l.151-219 */
function issuesDUnSeulTenant(acte: Acte, chemin: (string | number)[], { complexites, tactiques }: Methode, dire: Dire): void {
  const bornes = acte.issues.flatMap(({ drMin, drMax }) => [drMin ?? 0, drMax ?? 0]);
  const [bas, haut] = [Math.min(...bornes) - 1, Math.max(...bornes) + 1];
  const jets = Array.from({ length: haut - bas + 1 }, (_, i) => bas + i).flatMap((sl) => (sl === 0 ? [false, true] : [sl > 0]).map((reussi) => ({ sl, reussi })));
  for (const { id: complexite } of complexites) {
    for (const tactique of acte.parTactique ? tactiques.map((t) => t.id) : [undefined]) {
      for (const jet of jets) {
        const n = acte.issues.filter((i) => estDansLaBande(i, jet) && (!i.complexite || i.complexite.id === complexite)
          && (!i.tactiques || (tactique !== undefined && i.tactiques.includes(tactique)))).length;
        if (n === 1) continue;
        const dr = `DR ${jet.sl || jet.reussi ? avecSigne(jet.sl) : '−0'}`;
        dire([...chemin, 'issues'], `${n ? `${n} issues` : 'aucune issue'} au ${dr}, complexité « ${complexite} »${tactique ? `, tactique « ${tactique} »` : ''} : chaque DR en a une seule`);
        return;
      }
    }
  }
}

/** Les fautes d'une méthode que ses références ne voient pas. */
function methodeJouable(methode: Methode, dire: Dire): void {
  const porteurs = new Map<string, string>();
  methode.tactiques.forEach(({ id, tests }, i) => tests.forEach((sujet, j) => {
    if (!sujet.skill && !sujet.characteristic) return dire(['tactiques', i, 'tests', j], 'un Test désigne sa Compétence ou sa Caractéristique');
    const cle = cleDuTeste(sujet as TestDesigne);
    const autre = porteurs.get(cle);
    if (autre) dire(['tactiques', i, 'tests', j], `Test « ${cle} » déjà pris par la tactique « ${autre} » : le Test joué désigne sa tactique`);
    porteurs.set(cle, id);
  }));
  const surLeD100 = (table: string, rangees: readonly { id: string; min: number; max: number }[]): void => {
    const ecarts = ecartsDeCouverture(rangees, 1, 100, (r) => `la rangée « ${r.id} »`);
    if (ecarts.length) dire([table], `les rangées ne couvrent pas le d100 d’un seul tenant : ${ecarts.join(' ; ')}`);
  };
  surLeD100('leviers', methode.leviers);
  surLeD100('complications', methode.complications);
  methode.actes.forEach((acte, i) => issuesDUnSeulTenant(acte, ['actes', i], methode, dire));
}

const doc = document(
  'methodes-d-intrigue',
  famille,
  champs,
  {
    complexites: { label: 'Complexités', hint: 'Dans l’ordre, de la plus simple à la plus ardue' },
    adhesions: { label: 'Adhésions', hint: 'Dans l’ordre, de la plus légère à la plus forte' },
    tactiques: { label: 'Tactiques' },
    leviers: { label: 'Leviers', hint: 'La table au d100 des faiblesses d’une cible' },
    rival: { label: 'Rival' },
    actes: { label: 'Actes', hint: 'Ce que l’intrigant peut faire' },
    complications: { label: 'Complications', hint: 'La table au d100 tirée quand l’intrigue continue' },
    demasque: { label: 'Démasqué', hint: 'Les opérations jouées sur l’intrigant démasqué' },
  },
  {
    codex: { keys: ['methodesDIntrigue'] },
    edit: { dataset: 'methodesDIntrigue' },
  },
  {
    affinerEntree: (entree) => ouvrirPortees(
      entree.superRefine((valeur, ctx) => methodeJouable(valeur as unknown as Methode, (path, message) => ctx.addIssue({ code: 'custom', path, message }))),
      [COMPLEXITES_D_INTRIGUE, ADHESIONS_D_INTRIGUE, TACTIQUES_D_INTRIGUE],
    ),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
