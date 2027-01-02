/**
 * LES TIRAGES DE PERSONNAGE : ce que la fiche d'un porteur montre des générateurs tirés sur lui (`Combatant.tirages`), et le
 * geste qui les tire, un par générateur à sortie « héros » dont la règle optionnelle est active, et par compagnon quand il
 * les lie. GMB 36 l.154-209 ; GMI 01 l.38-64
 */
import type { TirageDePersonnage } from '../data/schemas/grammaire/generateur';
import { collectionDuCatalogue, entreeDe, regle, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { apparenceDuFamilier } from '../engine/possession';
import { findTableEntry } from '../engine/tables';
import type { Combatant } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { PlayerText } from '../i18n/playerText';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { placeDuHeros } from './compagnies';
import { etapesLues, etapeTue, rangeesDuTirage, type RangeeDuTirage } from './engendrer';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { decidingSeat } from './netOwnership';
import { estLeMJ, seatOwns } from './sieges';
import { refusDuTirageDeFiche, refuseSi } from './verrousDeFiche';
import { nomDuMembre, nomEnVue } from './visionDuGroupe';

type Partie = Jeu & Partial<CatalogueDeLaPartie>;
type Generateur = EntreeDuDataset<'generateurs'>;

/** Une rangée de ce que montre le porteur, le nom du compagnon qui la partage, et le texte du livre quand elle n'a pas de cible au Codex. */
export type RangeeDeCaractere = Omit<RangeeDuTirage, 'cible'> & { cible: RangeeDuTirage['cible'] | null; avec: PlayerText | null; texte?: string };

/** Les tirages que porte `c`, sans ses liens à qui n'est plus d'aucune compagnie, et ceux d'un membre du groupe qui le lient à lui, sous l'id de ce membre. GMB 36 l.154-156 */
const tiragesDe = (s: Partie, c: Combatant): TirageDePersonnage[] => [
  ...(c.tirages ?? []).filter(({ avec }) => avec === undefined || placeDuHeros(s, avec)),
  ...s.party.filter((h) => h.id !== c.id).flatMap((h) => (h.tirages ?? []).filter((x) => x.avec === c.id).map((x) => ({ ...x, avec: h.id }))),
];

/** Ce que montre un familier de sa création : l'apparence que lui donne son Domaine, et sa personnalité. VDM 82 l.47-63, l.112-179 */
function rangeesDeCreation(s: Partie, { id }: Combatant): RangeeDeCaractere[] {
  const cat = catalogueDu(s);
  const bete = s.possessions.find((p) => p.uid === id);
  if (bete?.nature !== 'bete') return [];
  const forme = apparenceDuFamilier(bete, cat), de = bete.creation?.personnalite;
  const table = de === undefined ? undefined : entreeDe('domains', bete.creation?.domaine, cat)?.tables?.personnaliteDuFamilier;
  const trait = table === undefined ? undefined : findTableEntry(findEffectTableById(table, cat).entries, de!);
  const idDuTrait = trait && garanti(trait.id, table!, 'rangée de personnalité');
  return [
    ...(forme ? [{ etape: { id: 'apparence', label: t('familier.apparence') }, cible: null, libelle: dataLabel(forme.label), avec: null, ...(forme.desc ? { texte: forme.desc } : {}) }] : []),
    ...(idDuTrait ? [{ etape: { id: 'personnalite', label: t('familier.personnalite') }, cible: { category: 'effectTableRows' as const, id: idDuTrait }, libelle: refLabel('effectTableRows', { id: idDuTrait }, undefined, cat), avec: null }] : []),
  ];
}

/** Ce que la fiche de `c` montre de lui : d'un familier, ce qu'il doit à sa création ; de ses tirages, d'un héros, chaque étape ; d'un PNJ, celles que son générateur déclare
 *  vues, et au siège MJ toutes celles que son profil ne lit pas. PUR. GMI 01 l.38-64 */
export function rangeesDeCaractere(s: Partie, c: Combatant): RangeeDeCaractere[] {
  const cat = catalogueDu(s);
  return [...rangeesDeCreation(s, c), ...tiragesDe(s, c).flatMap((tirage) => {
    const gen = entreeDe('generateurs', tirage.generateur.id, cat);
    if (!gen) return [];
    const { sortie } = gen;
    const lues = etapesLues(sortie);
    const avec = tirage.avec === undefined ? null : nomEnVue(s, tirage.avec);
    return rangeesDuTirage(gen, tirage, (etape) => !lues.has(etape) && (estLeMJ(s) || !etapeTue(sortie, etape)), cat).map((r) => ({ ...r, avec }));
  })];
}

/** Refus de tirer `gen` sur le héros `heroId`, avec le compagnon `avec` : combat ou jets en cours, pas de héros, autre siège, règle éteinte ou
 *  générateur d'une autre sortie ou des seuls engagés, compagnon hors du groupe. */
function refusDeTirer(s: Partie, heroId: string, gen: Generateur | undefined, avec: string | undefined): RaisonDuRefus | null {
  if (gen?.sortie.genre !== 'heros' || gen.sortie.aGages) return { motif: 'champFerme' };
  const { rule: { id }, avec: lie } = gen.sortie;
  const compagnon = avec !== undefined && avec !== heroId && s.party.some((h) => h.id === avec);
  return refusDuTirageDeFiche(s)
    ?? (placeDuHeros(s, heroId) ? null : { motif: 'horsDesPlaces' })
    ?? (seatOwns(s, decidingSeat(s), heroId) ? null : { motif: 'heroOfAnotherSeat' })
    ?? (regle(id, catalogueDu(s)) ? null : { motif: 'regleEteinte', regle: { id } })
    ?? (compagnon === (lie === true) ? null : { motif: 'horsDesPlaces' });
}

/** Les tirages offerts sur la fiche du héros `heroId` : un par générateur à sortie « héros » dont la règle est active, et par
 *  compagnon quand il les lie ; un tirage déjà fait se retire et se remplace. GMB 36 l.154-156 */
export function gestesDesTirages(s: Partie, heroId: string): (GesteFermable & { id: string; libelle: PlayerText })[] {
  const cat = catalogueDu(s);
  const heros = placeDuHeros(s, heroId)?.heros;
  if (!heros || heros.dead) return [];
  return collectionDuCatalogue('generateurs', cat).flatMap((gen) => {
    if (gen.sortie.genre !== 'heros' || gen.sortie.aGages || !regle(gen.sortie.rule.id, cat)) return [];
    const compagnons = gen.sortie.avec ? s.party.filter((h) => h.id !== heroId) : [undefined];
    return compagnons.map((h) => {
      const fait = tiragesDe(s, heros).some((x) => x.generateur.id === gen.id && x.avec === h?.id);
      const quoi = h ? t('ecran.tirage.avec', { quoi: gen.label, nom: nomDuMembre(s, h) }) : gen.label;
      return {
        id: h ? `${gen.id}/${h.id}` : gen.id,
        libelle: t(fait ? 'ecran.tirage.retirer' : 'ecran.tirage.tirer', { quoi }),
        geste: { verbe: 'tirerSurLaFiche' as const, args: [heroId, gen.id, ...(h ? [h.id] : [])] },
        refus: refusDeTirer(s, heroId, gen, h?.id),
      };
    });
  });
}

/** Tire le générateur `generateur` sur le héros `heroId`, avec le compagnon `avec` quand il les lie. GMB 36 l.154-156 */
export function tirerSurLaFiche(get: Get, set: Set, heroId: string, generateur: string, avec: string | undefined): void {
  const gen = entreeDe('generateurs', generateur, get().catalogue);
  if (refuseSi(get, set, () => refusDeTirer(get(), heroId, gen, avec)) || !gen) return;
  jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'engendrer', generateur: { id: gen.id }, ...(avec === undefined ? {} : { avec }) } }, gen.label, { heroId }));
}
