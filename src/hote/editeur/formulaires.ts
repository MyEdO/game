import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { rangeeNommee } from '../../data/schemas/catalogue/effectTables';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { GENRES_DU_TERRAIN, ListeDuTerrain } from '../../data/schemas/grammaire/terrain';
import { fichesDePersonnage, BORNES_DE_LA_TROUPE, sceneMetresPerTile, tirageOffert, rangeesImposables, aLEchelleDesPonts } from '../../noyau/index';
import type { GesteDEdition, Scene, SessionDEdition } from '../../noyau/index';
import { t } from '../../i18n';
import { coupeAuMot } from '../../lib/coupeAuMot.mjs';
import { garanti } from '../../lib/garanti';
import { attenteDuChoix, choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne, Saisie } from '../elements';
import { boutonDEdition } from './champs';

/** Le formulaire qui nomme la sélection de la session `s` (`{ geste: 'nommer', nom }`), son champ prérempli de `nom`,
 *  vide sans nom d'auteur ; ou, les noms `noms` donnés, son choix parmi eux, `nom` pressé. */
export const formulaireDuNom = (nom: string | undefined, optionnel: boolean, noms?: readonly string[]): Formulaire => ({
  type: 'formulaire', id: 'nommer', libelle: t('ecran.editeur.entite.nommer'), verbe: 'nommer', focus: false, refus: null,
  champs: [noms
    ? { type: 'saisieChoix', id: 'nommer/nom', ton: 'neutre', nom: 'nom', optionnel, libelle: t('ecran.editeur.entite.nom'), attente: attenteDuChoix(t('ecran.editeur.entite.nom')), valeurs: noms.map((n) => ({ libelle: n, valeur: n, presse: n === nom, refus: null })) }
    : { type: 'saisieTexte', id: 'nommer/nom', ton: 'neutre', nom: 'nom', optionnel, libelle: t('ecran.editeur.entite.nom'), valeur: nom ?? '' }],
});

/** Le formulaire de verbe `verbe`, à un champ texte `nom` prérempli de `valeur`. */
export const formulaireAUnChamp = (verbe: string, libelle: string, nom: string, intitule: string, valeur: string, optionnel: boolean): Formulaire => ({
  type: 'formulaire', id: verbe, libelle, verbe, focus: false, refus: null,
  champs: [{ type: 'saisieTexte', id: `${verbe}/${nom}`, ton: 'neutre', nom, optionnel, libelle: intitule, valeur }],
});

/** Le formulaire qui pose une troupe du personnage sélectionné (`{ type: 'troupe', args: [nombre] }`), son nombre de
 *  copies entre `BORNES_DE_LA_TROUPE`. */
export const formulaireDeLaTroupe = (): Formulaire => ({
  type: 'formulaire', id: 'troupe', libelle: t('ecran.editeur.troupe'), verbe: 'troupe', focus: false, refus: null,
  champs: [{ type: 'saisieNombre', id: 'troupe/nombre', ton: 'neutre', nom: 'nombre', optionnel: false, libelle: t('ecran.editeur.troupe.nombre'), valeur: BORNES_DE_LA_TROUPE.min, ...BORNES_DE_LA_TROUPE, pas: 1 }],
});

/** Le libellé de la rangée que l'étape `etape` tire dans `rangees`, lu à la collection de sa table. */
function libelleDeLaRangeeTiree({ id, tirage }: EntreeDuDataset<'generateurs'>['etapes'][number], rangees: Readonly<Record<string, string>>, cat: Catalogue): string {
  const rangee = rangees[id];
  if (tirage.sur === 'carrieres') return garanti(entreeDe('careers', rangee, cat), rangee, 'carrière tirée').label;
  const table = tirage.sur === 'table' ? tirage.table : tirage.tables[rangees[tirage.etape.id]];
  if (table.type === 'especesAleatoires') return garanti(entreeDe('species', rangee, cat), rangee, 'espèce tirée').label;
  return rangeeNommee(table.id, rangee, cat)?.label ?? rangee;
}

/** Le formulaire qui tire du générateur `gen` en imposant la rangée de certaines étapes (`{ type: 'tirer', args:
 *  [etablissement?, generateur, des] }`), sous l'id `id` : le générateur et l'établissement `etablissement` posés, puis,
 *  par étape à rangées imposables (`rangeesImposables`), laissée au hasard ou choisie, son dé ; aucun sans une telle étape. */
function formulaireDuTirage(id: string, gen: EntreeDuDataset<'generateurs'>, etablissement: string | undefined, cat: Catalogue): Formulaire[] {
  const champs = gen.etapes.flatMap((e): Saisie[] => {
    const rangees = rangeesImposables(e, cat);
    return rangees.length ? [{
      type: 'saisieChoix', id: `${id}/des/${e.id}`, ton: 'neutre', nom: e.id, optionnel: true, libelle: e.label, attente: attenteDuChoix(e.label),
      valeurs: [
        { libelle: t('ecran.editeur.tirage.auHasard'), valeur: null, presse: true, refus: null },
        ...rangees.map((r) => ({ libelle: libelleDeLaRangeeTiree(e, { [e.id]: r.id }, cat), valeur: r.de, presse: false, refus: null })),
      ],
    }] : [];
  });
  return champs.length ? [{
    type: 'formulaire', id, libelle: t('ecran.editeur.tirage.imposer', { generateur: gen.label }), verbe: 'tirer', focus: false, refus: null,
    champs: [
      ...(etablissement === undefined ? [] : [{ type: 'fixe' as const, id: `${id}/etablissement`, nom: 'etablissement', optionnel: false, valeur: etablissement }]),
      { type: 'fixe', id: `${id}/generateur`, nom: 'generateur', optionnel: false, valeur: gen.id },
      { type: 'saisieObjet', id: `${id}/des`, ton: 'neutre', nom: 'des', optionnel: false, libelle: t('ecran.editeur.tirage.des'), champs },
    ],
  }] : [];
}

/** Le tirage de la session `s` sous l'id `prefixe` (`tirageOffert`), celui du personnage sélectionné ou de l'établissement
 *  `etablissement` du lieu sélectionné : le tirer de chaque générateur qui convient, toutes ses étapes au hasard ou
 *  certaines imposées (`formulaireDuTirage`) ; s'il porte un tirage, chaque rangée tirée et la relancer, s'il se relit,
 *  et le figer. */
export function elementsDuTirage(s: SessionDEdition, prefixe: string, etablissement?: string): (Ligne | Bouton | Formulaire)[] {
  const offert = tirageOffert(s, etablissement);
  if (!offert) return [];
  const { generateurs, tirage, lu } = offert;
  const cible = etablissement === undefined ? {} : { etablissement };
  return [
    ...generateurs.flatMap((g) => [
      boutonDEdition(`${prefixe}/tirer/${g.id}`, t('ecran.editeur.tirage.tirer', { generateur: g.label }), { geste: 'tirer', generateur: g.id, ...cible }),
      ...formulaireDuTirage(`${prefixe}/imposer/${g.id}`, g, etablissement, s.catalogue),
    ]),
    ...(lu ? lu.gen.etapes.filter((e) => lu.rangees[e.id] !== undefined).flatMap((e) => [
      ligne(`${prefixe}/etape/${e.id}`, t('ecran.editeur.tirage.etape', { etape: e.label, rangee: libelleDeLaRangeeTiree(e, lu.rangees, s.catalogue) })),
      boutonDEdition(`${prefixe}/etape/${e.id}/relancer`, t('ecran.editeur.tirage.relancer', { etape: e.label }), { geste: 'relancer', etape: e.id, ...cible }),
    ]) : []),
    ...(tirage ? [boutonDEdition(`${prefixe}/figer`, t('ecran.editeur.tirage.figer'), { geste: 'figer', ...cible })] : []),
  ];
}

/** Le formulaire qui change l'identifiant `id` de la sélection, ou du porteur singulier du document ouvert sans elle. */
export const formulaireDeLIdentifiant = (id: string): Formulaire =>
  formulaireAUnChamp('identifier', t('ecran.editeur.identifier'), 'id', t('ecran.editeur.identifiant'), id, false);

/** Le formulaire qui change l'identifiant de chaque élément d'identifiant `ids` de la sous-collection `famille` du porteur
 *  sélectionné (`renommerElement`), l'élément désigné par son identifiant en vigueur, précédé de son parent `parent`
 *  quand sa clé n'est unique que dans lui (la réponse, dans son nœud ; le quai ou le ponton, dans sa liste), chacun en saisie fixe, son champ prérempli de
 *  lui, libellé `libelle`. */
export const identifiantsDesElements = (famille: 'action' | 'offre' | 'siege' | 'noeud' | 'choix' | 'stade' | 'etape' | 'valeur' | 'repere' | 'emprise' | 'batiment' | 'quai' | 'ponton' | (typeof GENRES_DU_TERRAIN)[ListeDuTerrain], ids: readonly string[], libelle: (id: string) => string, parent?: string): Formulaire[] => ids.map((el) => {
  const id = `identifier/${famille}/${parent === undefined ? '' : `${parent}/`}${el}`;
  return {
    type: 'formulaire', id, libelle: libelle(el), verbe: 'identifier', focus: false, refus: null,
    champs: [
      ...(parent === undefined ? [] : [{ type: 'fixe' as const, id: `${id}/parent`, nom: 'parent', optionnel: false, valeur: parent }]),
      { type: 'fixe', id: `${id}/${famille}`, nom: famille, optionnel: false, valeur: el },
      { type: 'saisieTexte', id: `${id}/id`, ton: 'neutre', nom: 'id', optionnel: false, libelle: t('ecran.editeur.identifiant'), valeur: el },
    ],
  };
});

/** Le formulaire qui change l'identifiant de chaque action authorée du décor `ent` (`identifiantsDesElements`). */
export const identifiantsDesActions = (ent: Scene['entities'][number]): Formulaire[] =>
  identifiantsDesElements('action', (ent.usable?.actions ?? []).map((a) => a.id), (id) => t('ecran.editeur.action.identifier', { id }));

/** Par entrée des fiches que l'hôte sert à la session `s`, son texte coupé au mot. */
const courtDesEntrees = (s: SessionDEdition): ReadonlyMap<string, string> =>
  new Map(s.entreesDeFiche.map((e) => [e.id, coupeAuMot(e.libelle, 70)]));

/** La liste d'ids `poses` à l'id `id`, tirés du catalogue `catalogue` (le texte de chaque id), dite par les textes
 *  `ecran.editeur.<famille>.*` : une ligne par id posé, son texte, ou la ligne qui dit qu'il n'y en a aucun ; la liste
 *  des ids posés, chacun retiré à son choix ; la liste des ids du catalogue qui ne le sont pas, chacun ajouté à son
 *  choix ; chaque article joue `jeu` des ids posés après lui, `null` pour aucun. */
export function listeDIds(id: string, famille: 'zone.couvre' | 'scene.groupes', poses: readonly string[] = [], catalogue: ReadonlyMap<string, string>, jeu: (ids: string[] | null) => GesteDEdition): (Choix | Ligne)[] {
  const reste = (sans: string) => poses.filter((e) => e !== sans);
  return [
    ...(poses.length
      ? [
        ...poses.map((e) => ligne(`${id}/${e}`, t(`ecran.editeur.${famille}.entree`, { id: e, texte: catalogue.get(e) ?? t(`ecran.editeur.${famille}.introuvable`) }))),
        choix(`${id}/retirer`, t(`ecran.editeur.${famille}.retirer`), poses.map((e) => boutonDEdition(`${id}/retirer/${e}`, e, jeu(reste(e).length ? reste(e) : null), false)), 'liste'),
      ]
      : [ligne(id, t(`ecran.editeur.${famille}.aucune`))]),
    choix(`${id}/ajouter`, t(`ecran.editeur.${famille}.ajouter`), [...catalogue].filter(([e]) => !poses.includes(e)).map(([e, texte]) =>
      boutonDEdition(`${id}/ajouter/${e}`, `${e} — ${texte}`, jeu([...poses, e]), false)), 'liste'),
  ];
}

/** Les entrées de fiche couvertes (`couvre`), à l'id `id` (`listeDIds`), parmi les entrées des fiches que l'hôte sert
 *  à la session `s`. */
export const couverture = (s: SessionDEdition, id: string, couvre: readonly string[] | undefined, jeu: (couvre: string[] | null) => GesteDEdition): (Choix | Ligne)[] =>
  listeDIds(id, 'zone.couvre', couvre, courtDesEntrees(s), jeu);

/** Pourquoi l'outil ne pose pas de navire dans `scene` : elle n'est pas à l'échelle des ponts
 *  (`aLEchelleDesPonts`) ; `null` s'il s'y pose. */
export const refusDuNavire = (scene: Scene): string | null =>
  aLEchelleDesPonts(scene) ? null : t('ecran.editeur.navire.echelle', { m: sceneMetresPerTile(scene) });

/** Pourquoi l'outil ne pose pas de personnage sous le catalogue de la session `s` : il ne porte aucune fiche
 *  (`fichesDePersonnage`) ; `null` s'il en porte. */
export const refusDuPersonnage = (s: SessionDEdition): string | null =>
  fichesDePersonnage(s.catalogue).length ? null : t('ecran.editeur.personnage.sansFiche');
