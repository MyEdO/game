/**
 * LA RENCONTRE EN SCÈNE (MyEdO/game#7875) : qui le groupe croise au moment de choisir s'il l'attaque (`noyau/croisement.ts`), combien
 * ils sont, qui les mène et ce qu'ils font là, et le décor du lieu où cela se passe, pour un écran.
 */
import { bandesCroisees, fenetreDuJeu, sceneDuLieu, type Jeu, type PresenceAuCroisement } from '../noyau/index';
import { pluriel, t } from '../i18n';

/** Une bande croisée : son nom, le combattant qui la mène, ses hommes et ce qu'elle fait là. */
export interface BandeEnFace { id: string; nom: string; chef: string | null; combien: string; presence: string }
export interface RencontreEnScene { lieu: string; vous: string; bandes: BandeEnFace[] }

const PRESENCES = {
  garde: 'ecran.rencontre.garde', tient: 'ecran.rencontre.tient', fouille: 'ecran.rencontre.fouille', passe: 'ecran.rencontre.passe',
  neutre: 'ecran.rencontre.neutre',
} as const satisfies Record<PresenceAuCroisement, string>;

/** La rencontre dont la fenêtre de `etat` attend le choix ; `null` hors d'elle. PUR. */
export function rencontreEnScene(etat: Jeu): RencontreEnScene | null {
  const croisee = bandesCroisees(etat, fenetreDuJeu(etat)?.etape);
  return croisee ? {
    lieu: croisee.lieu, vous: t('ecran.rencontre.vous', { n: croisee.siens }),
    bandes: croisee.bandes.map(({ bande, effectif, chef, presence }) => ({
      id: bande.id, nom: bande.label, chef: chef?.id ?? null, presence: t(PRESENCES[presence]),
      combien: t(chef ? 'ecran.rencontre.chef' : 'ecran.rencontre.combien', { n: effectif, s: pluriel(effectif), chef: chef?.nom ?? '' }),
    })),
  } : null;
}

/** La scène où se passe ce que montre `etat`, autre que la scène jouée : le lieu `lieu`, ou à défaut celui où l'étape de la fenêtre met
 *  une compagnie aux prises (`CascadeStepMeta.lieu`, `compagnies`) ; `null` : la scène jouée. PUR. */
export function decorDuLieu(etat: Jeu, lieu?: string): NonNullable<Jeu['scene']> | null {
  const meta = fenetreDuJeu(etat)?.etape?.meta;
  const ou = lieu ?? (meta?.compagnies && meta.lieu);
  const scene = ou === undefined ? null : sceneDuLieu(etat.scene, etat.worldMap?.places.find((p) => p.id === ou));
  return scene && scene.id !== etat.scene?.id ? scene : null;
}
