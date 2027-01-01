/**
 * LA TABLE DES PRÉFÉRENCES de confort (#3041) : chaque entrée porte sa forme de contrôle (`flag` booléen, `mode` l'une
 * de ses `options`, `param` nombre entre `min` et `max`, mêmes formes que les règles optionnelles), son défaut, et la
 * lecture et l'écriture de sa valeur, qui vit dans son module feuille (`engine/cadence.ts`, `noyau/volumes.ts`…).
 * Leur persistance est à l'hôte (`hote/preferences.ts`) ; l'effet d'un changement JOUEUR sur l'affichage est à
 * l'hôte qui affiche.
 *
 * Ce n'est PAS le registre des règles optionnelles (`engine/policy.ts`, dont chaque entrée cite un folio d'un livre
 * autorisé et dont le moteur reconstruit l'état de combat) : ces réglages ne changent aucun état de jeu déjà
 * construit et restent donc modifiables pendant un combat. Ajouter un réglage = une entrée ICI (son id entre dans
 * `IdDePreference`), et son effet chez chaque hôte qui en déclare un (exhaustif par id) ; zéro
 * ligne d'UI (doctrine utilisateur 2026-07-26 : « "if (id=" n'est jamais une solution »).
 */
import { CADENCE_DEFAULT, CADENCE_MODES, cadence, setCadence, type Cadence } from '../engine/cadence';
import { DES_FIXES_DEFAULT, desFixes, setDesFixes } from '../engine/fixedDie';
import { valeurConforme, type FormeDeControle } from '../data/schemas/grammaire/formeDeControle';
import { CANAUX_DE_SON, type CanalDeSon } from '../data/schemas/sons/types';
import { TUTORIEL_DEFAUT, reglerLeTutoriel, tutorielJoue } from './tutoriel';
import { REGARD_DEFAUT, VITESSES_DU_REGARD, regardDuVisiteur, reglerLeRegard, type VitesseDuRegard } from './regardDuVisiteur';
import { VITESSES_DU_COMBAT, VITESSE_DU_COMBAT_DEFAUT, reglerLaVitesseDuCombat, vitesseDuCombat, type VitesseDuCombat } from './vitesseDuCombat';
import { SON_COUPE_DEFAUT, VOLUME_DEFAUT, couperLeSon, reglerLeVolume, sonCoupe, volumeDuCanal } from './volumes';

export type PrefValue = boolean | number | string;

/** Les volets des préférences : le son, la conduite du jeu. */
export type VoletDePreference = 'son' | 'jeu';

/** La forme d'une entrée de la table : ses champs, et la forme de son contrôle. */
type FormeDePreference = FormeDeControle & {
  id: string;
  /** Libellé affiché. */
  label: string;
  /** Aide courte (infobulle). */
  hint?: string;
  /** L'aide de chaque choix d'un `mode`, par sa valeur : celle du choix tenu se lit à la place de `hint`. */
  aides?: Readonly<Record<string, string>>;
  /** Le libellé affiché de chaque choix d'un `mode`, par sa valeur (l'id stable). */
  libelles?: Readonly<Record<string, string>>;
  /** Le volet des préférences où elle se range. */
  volet: VoletDePreference;
  default: PrefValue;
  /** Lecture de la valeur effective, dans son module feuille. */
  get(): PrefValue;
  /** Écriture de la valeur, sans effet de bord. */
  set(value: PrefValue): void;
};

const LIBELLES_DES_VOLUMES: Record<CanalDeSon, string> = {
  musique: 'Volume de la musique',
  ambiance: 'Volume des ambiances',
  effets: 'Volume des effets',
  interface: 'Volume de l’interface',
};

/** L'entrée du volume du canal `canal` (`noyau/volumes.ts`). */
const volume = <C extends CanalDeSon>(canal: C) => ({
  id: `volume-${canal}` as const,
  label: LIBELLES_DES_VOLUMES[canal],
  volet: 'son' as const,
  kind: 'param' as const,
  min: 0,
  max: 1,
  step: 0.05,
  default: VOLUME_DEFAUT,
  get: () => volumeDuCanal(canal),
  set: (v: PrefValue) => reglerLeVolume(canal, v as number),
});

const TABLE = [
  {
    id: 'son-coupe',
    label: 'Couper le son',
    volet: 'son',
    kind: 'flag',
    default: SON_COUPE_DEFAUT,
    get: sonCoupe,
    set: (v) => couperLeSon(v === true),
  },
  ...CANAUX_DE_SON.map(volume),
  {
    id: 'combat-cadence',
    label: 'Cadence de combat',
    volet: 'jeu',
    kind: 'mode',
    options: CADENCE_MODES,
    libelles: { manuel: 'Manuel', essentiel: 'L’essentiel', rapide: 'Rapide', auto: 'Auto' } satisfies Record<Cadence, string>,
    default: CADENCE_DEFAULT,
    aides: {
      manuel: 'Chaque jet d’un héros attend votre geste.',
      essentiel: 'Les jets défilent seuls. Ils s’arrêtent pour un échec que la Chance peut sauver, un coup qui peut mettre un des vôtres hors de combat, ou un vrai choix.',
      rapide: 'Les jets se lancent et s’appliquent seuls, sans dépenser Chance, Résilience ni Sombre Pacte ; vos choix, dont le sauvetage par le Destin, vous restent demandés.',
      auto: 'L’IA joue aussi les héros et dépense le Destin pour leur éviter la mort.',
    } satisfies Record<Cadence, string>,
    get: cadence,
    set: (v) => setCadence(v as Cadence),
  },
  {
    id: 'combat-vitesse',
    label: 'Vitesse du combat',
    volet: 'jeu',
    kind: 'mode',
    options: VITESSES_DU_COMBAT,
    libelles: { 1: '×1', 2: '×2', 4: '×4' } satisfies Record<VitesseDuCombat, string>,
    default: VITESSE_DU_COMBAT_DEFAUT,
    get: vitesseDuCombat,
    set: (v) => reglerLaVitesseDuCombat(v as VitesseDuCombat),
  },
  {
    id: 'regard-vitesse',
    label: 'Vitesse du regard',
    volet: 'jeu',
    kind: 'mode',
    options: VITESSES_DU_REGARD,
    libelles: { 0.5: '×0,5', 1: '×1', 2: '×2' } satisfies Record<VitesseDuRegard, string>,
    default: REGARD_DEFAUT.vitesse,
    hint: 'Dans une visite à pied, au clavier, à la souris comme au doigt.',
    get: () => regardDuVisiteur().vitesse,
    set: (v) => reglerLeRegard({ vitesse: v as VitesseDuRegard }),
  },
  {
    id: 'regard-inverse',
    label: 'Regard inversé',
    volet: 'jeu',
    kind: 'flag',
    default: REGARD_DEFAUT.inverse,
    hint: 'Dans une visite à pied, tirer vers soi lève les yeux.',
    get: () => regardDuVisiteur().inverse,
    set: (v) => reglerLeRegard({ inverse: v === true }),
  },
  {
    id: 'des-fixes',
    label: 'Dés fixés',
    volet: 'jeu',
    kind: 'flag',
    default: DES_FIXES_DEFAULT,
    hint: 'Un champ pour saisir vous-même la valeur du d100, sur les jets que vous contrôlez.',
    get: desFixes,
    set: (v) => setDesFixes(v === true),
  },
  {
    id: 'tutoriel',
    label: 'Tutoriel',
    volet: 'jeu',
    kind: 'flag',
    default: TUTORIEL_DEFAUT,
    hint: 'La première semaine guidée et les bulles d’aide, dans les jeux qui en ont ; le remettre les redit toutes.',
    get: tutorielJoue,
    set: (v) => reglerLeTutoriel(v === true),
  },
] as const satisfies readonly FormeDePreference[];

/** Les ids des préférences, dérivés de la table : la clé de persistance, et la clé des effets qu'un hôte déclare par
 *  entrée. */
export type IdDePreference = (typeof TABLE)[number]['id'];

export type Preference = FormeDePreference & { id: IdDePreference };

export const PREFERENCES: readonly Preference[] = TABLE;

export const preferenceDef = (id: string): Preference | undefined => PREFERENCES.find((p) => p.id === id);

/** La valeur que l'entrée `v` d'un hôte donne à la préférence `id` : son défaut si `v` est absente, `v` si elle est
 *  conforme à la forme de l'entrée (`valeurConforme`), `undefined` sinon. */
export function valeurDEntree(id: IdDePreference, v: unknown): PrefValue | undefined {
  const def = preferenceDef(id)!;
  if (v === undefined) return def.default;
  return valeurConforme(def, v) ? v : undefined;
}

/** Pose le dictionnaire `persiste` (venu d'un stockage) : une valeur non conforme à la forme de son entrée
 *  (`valeurConforme`) est ignorée, l'entrée garde sa valeur (#2404). */
export function poserLesPreferencesPersistees(persiste: Readonly<Record<string, unknown>>): void {
  for (const p of PREFERENCES) {
    const v = persiste[p.id];
    if (valeurConforme(p, v)) { p.set(v); retenirLeChoix(p.id); }
  }
}

/** Les préférences dont le joueur a choisi la valeur. */
const choisies = new Set<IdDePreference>();

/** Le joueur a choisi la valeur de la préférence `id` : le défaut d'un jeu ne la remplace plus (`preferenceChoisie`). MyEdO/game#7875 */
export const retenirLeChoix = (id: IdDePreference): void => { choisies.add(id); };

/** Le joueur n'a plus rien choisi, comme à sa première visite. @internal */
export const oublierLesChoix = (): void => { choisies.clear(); };

/** Le joueur a-t-il choisi la valeur de la préférence `id`, dans cette page ou à une visite d'avant ? MyEdO/game#7875 */
export const preferenceChoisie = (id: IdDePreference): boolean => choisies.has(id);
