/** La séquence de poursuite EN COURS d'un test : le groupe d'un côté, ses figurants `foes` (`foe-1`, …) de l'autre. */
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs';
import type { PursuitFoe } from '../engine/pursuit';
import type { CoureurDePoursuite } from './coureurs';
import type { Jeu } from './etat';
import { PURSUIT_POLICY_DEFAUT, type PursuitPayload } from './pursuitFlow';
import type { EtatDeFamille } from './sequenceContract';

export function poursuiteEnCours(s: Pick<Jeu, 'party'>, { role = 'fleeing', foes, ...p }: Partial<PursuitPayload> & { role?: RoleDansLaPoursuite; foes: PursuitFoe[] }): EtatDeFamille<'pursuit'> {
  const groupe: CoureurDePoursuite[] = s.party.map(({ id }) => ({ id }));
  const figurants = foes.map((figurant, i) => ({ id: `foe-${i + 1}`, figurant }));
  const [fuyards, poursuivants] = role === 'fleeing' ? [groupe, figurants] : [figurants, groupe];
  return {
    definition: 'pursuit', manche: p.manche ?? 1, cumuls: {},
    parametres: { score: { fleeing: 'min', pursuers: 'max' } },
    chargeUtile: {
      fuyards, poursuivants, abandonnes: [], distance: 4, escapeAt: 10, skill: 'athletisme',
      policy: { ...PURSUIT_POLICY_DEFAUT }, manche: 1, phase: 'course', ...p,
    },
  };
}

/** Les figurants d'un camp de coureurs. */
export const figurantsDe = (camp: readonly CoureurDePoursuite[]): PursuitFoe[] => camp.flatMap((c) => c.figurant ?? []);
