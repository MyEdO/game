import { objetsAuMonde } from '../../engine/capabilities';
import { atelierDansLaVille } from '../ateliersDeLaVille';
import { lieuDuHeros, atteintLaColonne, villeDuLieu } from '../worldMap';
import { poolDeSpecs } from '../../data/schemas/catalogue/ids';
import { settlementSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { cleDeProgression } from '../../engine/modeleDeProgression';
import { prixDeLaFiche } from '../../engine/qualities/craftEconomy';
import { parseRefKey, refKey } from '../../engine/careerSlots';
import { collectionDuCatalogue, entreeDe, offertASonEdition as offertSousLeCatalogue, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { refusDAccesDuPreneur } from '../interactionsDExploration';
import type { IdDeSort, IdDeGroupe } from '../designations';
import { modDeLAtelier } from '../entreprises';
import type { EtatDeLAtelier } from '../entreprises';
import { memeVille } from '../../engine/factions';
import { testValue } from '../../engine/skills';
import type { TestDesigne } from '../../engine/skills';
import { atelierDuHeros, travailAOptions } from '../../engine/brassage';
import { easeDifficulty } from '../../engine/tests';
import { testDeRegle } from '../../engine/reglesChiffrees';
import type { ModLine } from '../../engine/combat';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { Combatant, Difficulty, ItemInstance, OuvrageEnCours } from '../../engine/types';
import { refusDuRituel } from '../rituelFlow';
import { sortsLiables } from '../../engine/lecture';
import { ciblesDeRancune } from '../../engine/psych/ciblesAcquises';
import { fromBrass, toBrass } from '../../engine/money';
import { activityById, cransDeLIngredient, creationDArtefact, estUnArtefact, porteUnSort, viseUnGroupe } from '../../engine/activities';
import type { ActivityDef } from '../../engine/equipageDEtape';
import { coteDeLOuvrage, fabriqueDuCatalogue, optionsPrises, ouvrageFixeDe, ouvragesPoursuivis, ouvrageDeRuneDe } from '../../engine/ouvrages';
import type { GroupeDOptions, OuvrageFixe, ValeurDOption } from '../../data/schemas/grammaire/ouvrage';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { conditionCtxDe } from '../bourseFlow';
import { cleDuSortAApprendre } from '../depenseDePx';
import type { IdDeLieu } from '../../lib/idDeLieu';
import { garanti } from '../../lib/garanti';
import { nomDe } from '../../engine/nom';
import type { EffetDInterlude } from '../../data/schemas/defs-scenes/effetsDInterlude';
import { joue } from '../../engine/effetsDActivite';
import type { EtatDInterlude } from './etat';
import type { CiblesChoisies, CiblesDActivite } from './cibles';
import type { CompositionDActivite } from './composition';
import { herosDe } from './etat';
import { savoirDeLaMagie } from './specialisations';
import { modificateursDeLActivite } from './periode';
import { refusDeCible } from './cibles';
import { refusDeDressage, refusDuTravail } from './ouverture';

/** Un ouvrage en cours et le héros qui l'a engagé. LSS 42 l.15 */
export interface Chantier { proprietaire: Combatant; ouvrage: OuvrageEnCours }

/** Ce que l'axe `chantier` pose pour en commencer un, au lieu d'en poursuivre un. */
export const NOUVEAU_CHANTIER = 'nouveau';

/** Les ouvrages que `h` peut poursuivre par `def` (`ouvragesPoursuivis`) : les siens, puis, d'une équipe, ceux des autres héros
 *  du groupe ; de ceux qui se mènent sur place, les seuls de sa ville. LDB 23 l.100 ; CRB 048 l.127 ; LSS 42 l.15 */
export function chantiersDe(s: EtatDInterlude, h: Combatant, def: ActivityDef): Chantier[] {
  if (!def.ouvrage) return [];
  const ici = lieuDuHeros(s, h.id)?.id;
  const monde = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(s.worldMap, l) };
  const equipe = ouvrageFixeDe(def)?.equipe ? s.party.filter((x) => x.id !== h.id) : [];
  return [h, ...equipe].flatMap((proprietaire) => ouvragesPoursuivis(proprietaire, def)
    .filter(({ lieu }) => lieu === undefined || (ici !== undefined && memeVille(monde, lieu, ici)))
    .map((ouvrage) => ({ proprietaire, ouvrage })));
}

/** L'ouvrage que `h` poursuit par `def` : celui que désigne la composition, sinon le dernier qu'il a engagé, sinon le premier de
 *  son équipe ; `undefined` : il en commence un. */
export function chantierVise(s: EtatDInterlude, h: Combatant, def: ActivityDef, { chantier }: Pick<CiblesChoisies, 'chantier'>): Chantier | undefined {
  const ouverts = chantiersDe(s, h, def);
  if (chantier !== undefined) return ouverts.find(({ ouvrage }) => ouvrage.uid === chantier);
  return ouverts.filter(({ proprietaire }) => proprietaire.id === h.id).slice(-1)[0] ?? ouverts[0];
}

/** L'objet du catalogue que fait l'ouvrage poursuivi, ou que compose `c`. */
export const objetDuChantier = (chantier: Chantier | undefined, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts'>): { id?: string; atouts: readonly string[] } =>
  chantier?.ouvrage.objet ?? { id: c.ouvrage, atouts: c.atouts };

/** Cet objet est-il un artefact (`estUnArtefact`) ? ADE II 21 l.92-94 */
export const creeUnArtefact = ({ id, atouts }: ReturnType<typeof objetDuChantier>, cat: Catalogue): boolean =>
  estUnArtefact(entreeDe('trappings', id, cat), atouts, cat);

/** Les options que prend la composition `c` de l'ouvrage `o` de `h` (`optionsPrises`) : l'option imposée d'un groupe à choix
 *  unique est la première que son accès lui ouvre. LSS 42 l.17-41, l.50-73 */
export const optionsDuChantier = (s: EtatDInterlude, h: Combatant, o: OuvrageFixe, c: Pick<CompositionDActivite, 'options'>, refusDe: RefusDUneOption = (v) => refusDAccesDuPreneur(s, v, h)): ReturnType<typeof optionsPrises> =>
  optionsPrises(o, c.options ?? {}, (v) => refusDe(v) === null);

/** Le refus de prendre une option d'un ouvrage. LSS 42 l.17-40 ; VDM 75 l.238-255 */
type RefusDUneOption = (v: ValeurDOption) => RaisonDuRefus | null;

/** Le groupe et l'option que nomme la valeur `cle` des axes d'option (`cleDeLOption`). */
const optionDeLaCle = (o: OuvrageFixe, cle: string): { groupe: GroupeDOptions; valeur: ValeurDOption } | undefined =>
  (o.options ?? []).flatMap((groupe) => groupe.valeurs.map((valeur) => ({ groupe, valeur }))).find(({ groupe, valeur }) => cleDeLOption(groupe, valeur) === cle);

/** La valeur que posent les axes d'option : le groupe, puis l'option. */
export const cleDeLOption = (groupe: Pick<GroupeDOptions, 'id'>, valeur: Pick<ValeurDOption, 'id'>): string => refKey(groupe.id, valeur.id);

/** La composition `c` où s'ajoute l'option `cle` : elle remplace celle d'un groupe à choix unique. LSS 42 l.17-41, l.50-73 */
export function avecLOption(c: CompositionDActivite, cle: string, cat: Catalogue): CompositionDActivite {
  const o = garanti(travailAOptions(garanti(activityById(c.activite, cat), c.activite, 'Activité composée'), cat), c.activite, 'ouvrage à options');
  const { groupe, valeur } = garanti(optionDeLaCle(o, cle), cle, 'option de l’ouvrage');
  const prises = groupe.auPlus === undefined ? [] : c.options?.[groupe.id] ?? [];
  return { ...c, options: { ...c.options, [groupe.id]: [...prises, valeur.id] } };
}

/** La composition `c` sans l'option `cle`. */
export function sansLOption(c: CompositionDActivite, cle: string): CompositionDActivite {
  const { id: groupe, spec: valeur } = parseRefKey(cle);
  return { ...c, options: { ...c.options, [groupe]: (c.options?.[groupe] ?? []).filter((x) => x !== valeur) } };
}

/** Une option à prendre ou à quitter d'un ouvrage qui se commence, et le refus de la prendre. */
export interface OptionOfferte { cle: string; groupe: GroupeDOptions; valeur: ValeurDOption; refus: RaisonDuRefus | null }

/** Les options que `h` peut encore prendre (`aPrendre`) et quitter (`aQuitter`) en commençant l'ouvrage `o` que compose `c`, et les
 *  DR à réunir sous celles qu'il a prises, `null` d'un ouvrage qu'un seul Test achève. LSS 42 l.17-41, l.50-73 ; VDM 21 l.42-58 */
export function optionsOffertes(s: EtatDInterlude, h: Combatant, o: OuvrageFixe, c: Pick<CompositionDActivite, 'options'>, refusDe: RefusDUneOption = (v) => refusDAccesDuPreneur(s, v, h)): { aPrendre: OptionOfferte[]; aQuitter: OptionOfferte[]; dr: number | null } {
  const prises = optionsDuChantier(s, h, o, c, refusDe);
  const offertes = (o.options ?? []).flatMap((groupe) => {
    const tenues = garanti(prises.find((x) => x.groupe === groupe.id), groupe.id, 'groupe d’options').valeurs;
    return groupe.valeurs.map((valeur) => ({
      cle: cleDeLOption(groupe, valeur), groupe, valeur, tenue: tenues.some((v) => v.id === valeur.id), complet: groupe.auPlus !== undefined && tenues.length >= groupe.auPlus,
      refus: refusDe(valeur),
    }));
  });
  return {
    aPrendre: offertes.filter((x) => !x.tenue && !x.complet), aQuitter: offertes.filter((x) => x.tenue && x.groupe.auPlus !== undefined),
    dr: o.dr === undefined ? null : coteDeLOuvrage(o.dr, prises.flatMap(({ valeurs }) => valeurs)),
  };
}

/** Le Sort que porte l'ouvrage composé `c` (`porteUnSort`). ADE II 21 l.398 */
export const sortDeLOuvrage = (c: Pick<CompositionDActivite, 'ouvrage' | 'cibles'>, cat: Catalogue): IdDeSort | undefined =>
  (porteUnSort(entreeDe('trappings', c.ouvrage, cat)) ? c.cibles.spellId : undefined);

/** Le Groupe que vise l'ouvrage composé `c` (`viseUnGroupe`). ADE II 21 l.466 */
export const groupeDeLOuvrage = (c: Pick<CompositionDActivite, 'ouvrage' | 'cibles'>, cat: Catalogue): IdDeGroupe | undefined =>
  (viseUnGroupe(entreeDe('trappings', c.ouvrage, cat)) ? c.cibles.groupId : undefined);

/** Les Groupes que peut viser l'ouvrage `ouvrage` (`viseUnGroupe`), aucun d'un autre. ADE II 21 l.466 */
export function groupesAViser(ouvrage: string | undefined, cat: Catalogue): IdDeGroupe[] {
  const t = entreeDe('trappings', ouvrage, cat);
  return t?.specsSource && viseUnGroupe(t) ? poolDeSpecs({ specsSource: t.specsSource }, cat) : [];
}

/** Les arguments entre lesquels le graveur `h` choisit pour la rune `rune`, `undefined` d'une rune qui n'en porte pas : ses
 *  Rancunes de sang (`ciblesDeRancune`) quand la Cible se renomme (`cibleRenommable`), sinon ceux de sa source
 *  (`specsSource`). DPG 34 l.53, l.103, l.295 */
export function argumentsDeLaRune(h: Combatant, rune: string | undefined, cat: Catalogue): IdDeGroupe[] | undefined {
  const q = entreeDe('qualities', rune, cat);
  if (!q?.specsSource) return undefined;
  return q.capabilities?.cibleRenommable ? ciblesDeRancune(h, cat) : poolDeSpecs({ specsSource: q.specsSource }, cat);
}

/** Les Groupes entre lesquels choisit la composition `c` de `def` par `h` : les arguments de la rune à graver
 *  (`argumentsDeLaRune`), ou ce que vise l'ouvrage (`groupesAViser`). ADE II 21 l.466 ; DPG 34 l.53, l.295 */
export const groupesDeLaComposition = (h: Combatant, def: Pick<ActivityDef, 'ouvrage'>, c: Pick<CompositionDActivite, 'ouvrage' | 'atouts'>, cat: Catalogue): IdDeGroupe[] =>
  (ouvrageDeRuneDe(def) ? argumentsDeLaRune(h, c.atouts[0], cat) ?? [] : groupesAViser(c.ouvrage, cat));

/** La rune que grave la composition `c` de `def` retient-elle une phrase (`rune.message`) ? DPG 34 l.271 */
export const demandeUnePhrase = (def: Pick<ActivityDef, 'ouvrage'>, c: Pick<CompositionDActivite, 'atouts'>, cat: Catalogue): boolean =>
  !!ouvrageDeRuneDe(def) && entreeDe('qualities', c.atouts[0], cat)?.rune?.message !== undefined;

/** Refus du Groupe `groupe` que vise l'ouvrage `ouvrage` : à choisir quand la composition se conclut, puis hors de
 *  `groupesAViser`. */
export const refusDuGroupeAViser = (ouvrage: string, groupe: IdDeGroupe | undefined, conclue: boolean, cat: Catalogue): RaisonDuRefus | null =>
  (groupe === undefined ? conclue ? { motif: 'choixAFaire', choix: 'groupe' } : null
    : groupesAViser(ouvrage, cat).includes(groupe) ? null : { motif: 'artefactSansCeGroupe', objet: { id: ouvrage } });

/** Les Sorts que `h`, ou l'associé `associe`, peut lier à un ouvrage : ceux de qui tient le Savoir (Magie) de l'artefact
 *  (`sortsLiables`). VDM 74 l.19-21 ; ADE II 21 l.398 */
export function sortsALier(h: Combatant, associe: Combatant | undefined, cat: Catalogue): EntreeDuDataset<'spells'>[] {
  const savants = [h, ...(associe && associe.id !== h.id ? [associe] : [])].filter((x) => refusDuSavoir(x, cat) === null);
  return [...new Set(savants.flatMap((x) => sortsLiables(x, cat)))];
}

/** Refus du Sort `spellId` que porte l'ouvrage composé `c` par `h` : à choisir quand la composition se conclut, puis hors de
 *  `sortsALier`. */
export function refusDuSortALier(s: EtatDInterlude, h: Combatant, spellId: IdDeSort | undefined, c: Pick<CompositionDActivite, 'associe'>, conclue: boolean): RaisonDuRefus | null {
  if (spellId === undefined) return conclue ? { motif: 'choixAFaire', choix: 'sort' } : null;
  const associe = c.associe === undefined ? undefined : herosDe(s, c.associe);
  return sortsALier(h, associe, catalogueDu(s)).some((x) => x.id === spellId) ? null : { motif: 'spellUnknown', qui: nomDe(h), sort: { id: spellId } };
}

/** Refus de tenir le Savoir (Magie) d'un artefact : la Compétence, puis le Talent de la fiche. ADE II 21 l.92, l.98 ; ZI 49 l.17 */
export function refusDuSavoir(h: Combatant, cat: Catalogue): RaisonDuRefus | null {
  if (!savoirDeLaMagie(h, cat)) return { motif: 'noSavoirMagie', qui: nomDe(h) };
  const { talent } = creationDArtefact(cat);
  return h.talents.some((x) => x.talentId === talent.id) ? null : { motif: 'talentManquant', qui: nomDe(h), talent };
}

/** Le Test de l'Activité `def` sous la composition `c` se fait-il à l'atelier de l'Entreprise du héros : le plan d'une invention, ou les
 *  Revenus d'une de ses Sources ? ADE3 11 l.19 */
export const seFaitALAtelier = (def: Pick<ActivityDef, 'flow'>, { cibles }: Pick<CompositionDActivite, 'cibles'>): boolean =>
  joue('planifierLInvention')(def) || cibles.sourceId !== undefined;

/** La voie d'un Test `test` de `h`, sous les modificateurs `mods` et celui de l'atelier de son Entreprise (`modDeLAtelier`).
 *  ADE3 11 l.19 */
export const voieALAtelier = <T extends TestDesigne>(s: EtatDeLAtelier, h: Combatant, test: T, mods: readonly ModLine[] = []): { test: T; surLaCible: ModLine[] } =>
  ({ test, surLaCible: [...mods, modDeLAtelier(s, h.id, test) ?? []].flat() });

/** La valeur de `h` sur la voie `voie`, ses modificateurs comptés. ZI 47 l.15, l.25 */
export const valeurDeLaVoie = (h: Combatant, { test, surLaCible }: { test: TestDesigne; surLaCible: readonly ModLine[] }, cat: Catalogue): number =>
  surLaCible.reduce((n, m) => n + m.value, testValue(h, test, undefined, cat));

/** L'atelier du Métier `metier` où le héros `h` fait l'Activité `activiteId` : `libre`, le sien, où qu'il soit, ou celui du maître
 *  qui l'accueille (`atelierOffert`) ; `dAutrui`, dans la ville où il se tient, celui d'un établissement bâti en fonction (`ateliers` de sa sorte), ou d'un lieu de la Taille que fixe la règle
 *  `atelier-a-la-taille` ; `null`, aucun ; hors de tout lieu, l'atelier ne se juge pas et reste `libre`.
 *  LDB 23 l.74 ; CRB 048 l.100 ; DPG 33 l.7 */
export function atelierAccessible(s: EtatDInterlude, h: Combatant, activiteId: string, metier: RefDesignee): 'libre' | 'dAutrui' | null {
  const cat = catalogueDu(s);
  const ici = lieuDuHeros(s, h.id);
  const ctx = conditionCtxDe(s);
  const { monde } = ctx;
  if (!ici || !monde || atelierDuHeros(h, metier, cat)) return 'libre';
  if (modificateursDeLActivite(s, h.id, activiteId).some((m) => m.atelierOffert)) return 'libre';
  const seuil = settlementSchema.parse(regle('atelier-a-la-taille', cat));
  const places = s.worldMap?.places ?? [];
  return places.some((p) => memeVille(monde, p.id, ici.id) && atteintLaColonne(p, ctx, seuil, cat)) || atelierDansLaVille(places, ici.id, monde, metier, cat) ? 'dAutrui' : null;
}

/** Les ingrédients exotiques que `h` peut verser à une séance de son artefact (`cransDeLIngredient`). ADE II 21 l.98 ; HEPG 45 l.169 */
export const ingredientsDeLaSeance = (h: Pick<Combatant, 'items'>, cat: Catalogue): ItemInstance[] =>
  objetsAuMonde(h).filter((piece) => cransDeLIngredient(piece, cat) !== undefined);

/** La Difficulté du Savoir (Magie) d'une séance où `h` verse l'`ingredient`, ou aucun. ADE II 21 l.94, l.98 */
export function difficulteDuSavoir(h: Pick<Combatant, 'items'>, ingredient: string | undefined, cat: Catalogue): Difficulty {
  const { difficulty } = testDeRegle('creation-d-artefact', 'enchanter', cat);
  const piece = objetsAuMonde(h).find((i) => i.uid === ingredient);
  return piece ? easeDifficulty(difficulty, cransDeLIngredient(piece, cat) ?? 0) : difficulty;
}

/** L'Activité que dépense l'associé `h` d'un artefact créé par `def` : celle qui fabrique un objet du catalogue
 *  (`fabriqueDuCatalogue`) à son édition. ADE II 21 l.98 */
export const activiteDeLAssocie = (h: Combatant, def: ActivityDef, cat: Catalogue): ActivityDef =>
  collectionDuCatalogue('activities', cat).find((d) => fabriqueDuCatalogue(d) && offertSousLeCatalogue(d, cleDeProgression(h), cat)) ?? def;

/** Les composants de la recette d'invention de `plan` qui produit la Trapping `resultat`. CRB 048 l.163 */
export const recetteDe = (plan: Pick<Extract<EffetDInterlude, { type: 'planifierLInvention' }>, 'recettes'>, resultat: string) =>
  Object.entries(plan.recettes).find(([id]) => id === resultat)?.[1];

/** Le prix cumulé des `composants`, en sous de cuivre (`prixDeLaFiche`). CRB 048 l.169-170 */
export const prixDesComposants = (composants: readonly string[], cat: Catalogue): number =>
  composants.reduce((n, c) => n + toBrass(prixDeLaFiche(garanti(entreeDe('trappings', c, cat), c, 'composant d’invention'), undefined, cat) ?? fromBrass(0)), 0);

/** Refus de la cible que visent les Effets de l'Activité `def`, ou son ouvrage. LDB 23 l.72-74 ; ADE II 21 l.43 ; ACE 93 l.17-65 ;
 *  ADE3 24 l.26-30 ; VDM 13 l.13 */
export function refusDeCibleDesEffets(s: EtatDInterlude, h: Combatant, def: ActivityDef, cibles: CiblesDActivite, opts: CiblesChoisies, choisie: boolean): RaisonDuRefus | null {
  const qui = nomDe(h);
  if (fabriqueDuCatalogue(def) && !chantierVise(s, h, def, opts)) return { motif: 'craftNone', qui };
  if (def.armeAuChoix) return refusDeCible(cibles.armes.map((i) => i.uid), opts.itemUid, { motif: 'sansArme', qui }, { motif: 'choixAFaire', choix: 'arme' }, choisie);
  if (joue('dresserLaBete')(def)) return refusDeDressage(s, h, def, opts, choisie);
  if (joue('maitriserLArme')(def)) return refusDeCible(cibles.armes.map((i) => i.uid), opts.itemUid, { motif: 'noWeaponToMaster', qui }, { motif: 'weaponNotTarget', qui }, choisie);
  if (joue('identifierLObjet')(def)) return refusDeCible(cibles.artefacts.map((i) => i.uid), opts.itemUid, { motif: 'noArtefact', qui }, { motif: 'artefactNotTarget', qui }, choisie);
  if (joue('reparerLArmure')(def)) return refusDeCible(cibles.armures.map((x) => x.cle), opts.itemUid, { motif: 'noArmourToRepair', qui }, { motif: 'armourNotTarget', qui }, choisie)
    ?? refusDuTravail(s, h, cibles.armures.find((x) => x.cle === opts.itemUid));
  if (joue('memoriserLeSort')(def)) return refusDeCible(cibles.sorts.map(cleDuSortAApprendre), opts.spellId, { motif: 'noSpellToMemorize', qui }, { motif: 'spellNotTarget', qui }, choisie);
  if (joue('accomplirLeRituel')(def)) {
    const rituel = cibles.sorts.find((x) => x.spell.id === opts.spellId)?.spell;
    return refusDeCible(cibles.sorts.map((x) => x.spell.id), opts.spellId, { motif: 'rituelNoSelection', qui }, opts.spellId === undefined ? { motif: 'rituelNoSelection', qui } : { motif: 'rituelNonAppris', sort: { id: opts.spellId } }, choisie)
      ?? (rituel && (choisie || opts.animalUid !== undefined) ? refusDuRituel(s, h, rituel, opts.animalUid, def.id) : null);
  }
  if (!joue('rendreLeMecenat')(def)) return null;
  const dep = (s.bank ?? []).find((d) => d.uid === opts.depotId);
  return dep?.kind === 'mecenat' && dep.heroId === h.id ? null : { motif: 'mecenatDepotKo', qui };
}
