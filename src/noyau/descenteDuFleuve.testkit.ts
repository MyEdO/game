/** Le banc d’une descente du fleuve : son lancement, sa Détection et ses enjeux. */
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { appliquerEnChaine } from './cascade.testkit';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { RULE_REF } from '../engine/ruleRefs';
import type { CascadeStep } from './pendings/cascade';
import { deMin } from '../engine/dice.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { mettreAQuai, type TrajetDuBanc } from './descente.testkit';

/**
 * VOYAGE FLUVIAL (MSRC 26) — la descente du Reik en barge JOUÉE jour par jour. Depuis la Phase B, TOUS
 * les jets du JOUR (Agilité, Navigation, Louvoyage, sauvegardes de vent, évitement des périls)
 * passent par la MÊME cascade influençable (Chance/Pacte/Résilience) que la nuit — aucune auto-résolution
 * inline. La cascade du jour (`purpose:'travelDay'`) se clôt sur le calcul des km puis enchaîne la
 * halte de nuit / l'arrivée ; la nuit reste la cascade de repos (Phase A).
 */
export let banc: Banc;
/** Rouvre le banc de l'essai, au contenu `contenu`. */
export const rouvrirLeBanc = (contenu?: Parameters<typeof ouvrirLeBanc>[0]): void => { banc = ouvrirLeBanc(contenu); };
export const get = () => banc.getState();
export const set: Banc['setState'] = (e) => banc.setState(e);


/** La ligne de DR du Savoir (Voies fluviales). MSRC 27 l.7 */
export const savoirFluvial = (dr: number) => ({ label: refLabel('skills', { id: 'savoir', spec: 'voies-fluviales' }, undefined, get().catalogue), famille: 'jet', dr, ref: { category: 'skills', id: 'savoir' } });

export const launch = (...trajet: TrajetDuBanc) => mettreAQuai(banc, ...trajet);

/** L'Évitement Détection ratée du péril `eaux-peu-profondes` par le premier héros : rend ce qui s'ensuit, dés du monde au plus bas. MSRC 31 l.25-27 */
export function rateLEvitement(): ReturnType<typeof appliquerEnChaine> {
  const detect = {
    id: 'river-peril-0', kind: 'fleuveEvitementDEcueil' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const, label: fixtureText('Évitement'),
    result: { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) }, meta: { perilId: 'eaux-peu-profondes' },
  };
  return appliquerEnChaine(get, set, detect, deMin);
}

/** Le péril `check` du jour, sa chance tombée au plus bas, derrière les étapes `avant` : ce que ses appliers ont dit, et le
 *  Test qui attend un joueur. MSRC 31 l.3-33, MSRC 32 l.3-17 */
export const survenir = (check: CascadeStep, avant: CascadeStep[] = [], lire = get) => appliquerEnChaine(lire, set, check, deMin, { avant });

/** Le Bonus d'Endurance de la coque de la barge fluviale, déduit de chaque Dégât qu'elle subit. MSRC 29 l.5 */
export const BE_DE_LA_BARGE = 4;

/** Lignes de mod d'une étape hors LIGNE DU JETEUR (Soutien, États, passifs) : ces cas jugent les
 *  malus de NAVIGATION, pas la décomposition de la valeur du barreur. Le tri se fait par RÈGLE/
 *  provenance, jamais par libellé — les chips de navigation portent leur `RULE_REF` dédiée. */
const NAV_RULE_IDS = new Set([RULE_REF['navigation-derive'].id, RULE_REF['navigation-greement'].id, RULE_REF['navigation-chavirage'].id]);
export const malus = (s: CascadeStep) => (s.mods ?? []).filter((m) => m.ref && NAV_RULE_IDS.has(m.ref.id));
