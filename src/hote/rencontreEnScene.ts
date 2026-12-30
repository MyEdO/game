/**
 * LA RENCONTRE EN SCÈNE (MyEdO/game#7875) : qui le groupe croise au moment de choisir s'il l'attaque (`noyau/croisement.ts`), ou qui entre chez lui en son absence (`tourDeCampagne/defense.ts`), combien
 * ils sont, qui les mène et ce qu'ils font là, et le décor du lieu où cela se passe, pour un écran.
 */
import {
  bandesCroisees,
  bandesQuiEnvahissent,
  catalogueDu,
  chefDeBande,
  fenetreDuJeu,
  fouilleAuJournal,
  litLaReponse,
  membresDebout,
  rangeeDeSite,
  sceneDuLieu,
  type Catalogue,
  type Jeu,
  type PresenceAuCroisement,
} from '../noyau/index';
import { pluriel, t } from '../i18n';

/** Ce qu'on lit d'une bande d'un coup d'œil : un dessin, un mot, et la phrase que dit son survol. */
export interface SigneDeBande { icone: string; nom: string; dit: string }
/** Une bande croisée : son nom, ses combattants debout, celui qui la mène d'abord, et ses signes : combien ils sont, ce qu'elle fait là ; `neutre` : elle ne se bat pas avec le groupe. */
export interface BandeEnFace { id: string; nom: string; membres: string[]; neutre: boolean; signes: SigneDeBande[] }
/** `lieu` : où l'on se croise, absent quand chaque bande entre chez le groupe et dit où ; `siens` : les combattants du groupe, leur meneur d'abord, et `combien` ils sont ; `reponse` : ce que répond la bande à qui il a proposé l'alliance. */
export interface RencontreEnScene { lieu?: string; reponse: string | null; combien: SigneDeBande; siens: string[]; bandes: BandeEnFace[] }

const PRESENCES = {
  defend: 'action/se-defendre', envahit: 'drapeau/hostilite', garde: 'action/se-defendre', tient: 'action/se-defendre', fouille: 'interface/rechercher', passe: 'voyage/a-pied', neutre: 'marchand/marche-conclu',
} as const satisfies Record<PresenceAuCroisement, string>;

/** Ce que la bande fait là, au lieu `lieu`. */
const signeDePresence = (presence: PresenceAuCroisement, lieu: string): SigneDeBande =>
  ({ icone: PRESENCES[presence], nom: t(`ecran.rencontre.${presence}`, { lieu }), dit: t(`ecran.rencontre.${presence}.dit`, { lieu }) });

/** Combien ils sont, et qui les mène. */
const signeDuNombre = (n: number, dit: string): SigneDeBande => ({ icone: 'nautique/equipage', nom: String(n), dit });

/** Les combattants debout de la compagnie `compagnie`, son `chef` d'abord. */
const debout = (etat: Jeu, compagnie: string, chef: string | undefined): string[] =>
  membresDebout(etat, compagnie).map((h) => h.id).sort((a, b) => Number(b === chef) - Number(a === chef));

/** La rencontre dont la fenêtre de `etat` attend le choix ; `null` hors d'elle. PUR. */
export function rencontreEnScene(etat: Jeu): RencontreEnScene | null {
  const etape = fenetreDuJeu(etat)?.etape, croisee = bandesCroisees(etat, etape) ?? bandesQuiEnvahissent(etat, etape);
  return croisee ? {
    ...(croisee.bandes.some(({ presence }) => presence !== 'envahit') && { lieu: croisee.lieu }), reponse: etape && litLaReponse(etape) ? etape.label ?? null : null, combien: signeDuNombre(croisee.siens, t('ecran.rencontre.vous', { n: croisee.siens })), siens: debout(etat, etat.compagnieDuGroupe, chefDeBande(etat, etat.compagnieDuGroupe)?.id),
    bandes: croisee.bandes.map(({ lieu, bande, effectif, chef, presence }) => ({
      id: bande.id, nom: bande.label, membres: debout(etat, bande.id, chef?.id), neutre: presence === 'neutre',
      signes: [signeDuNombre(effectif, t(chef ? 'ecran.rencontre.chef' : 'ecran.rencontre.combien', { n: effectif, s: pluriel(effectif), chef: chef?.nom ?? '' })), signeDePresence(presence, lieu)],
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

/** La gravure de la rangée que le groupe fouille quand la fenêtre de `etat` demande qui ramasse ce qu'il y a trouvé ; `null` hors d'elle. PUR. */
export function gravureDeLaFouille(etat: Jeu & { readonly catalogue?: Catalogue }): string | null {
  const fouille = fenetreDuJeu(etat)?.etape?.kind === 'ramassage' ? fouilleAuJournal(etat.journal, etat.compagnieDuGroupe) : null;
  return (fouille && rangeeDeSite(fouille.fait.rangee.id, catalogueDu(etat))?.gravure) ?? null;
}
