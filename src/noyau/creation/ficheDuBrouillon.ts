/**
 * LA FICHE DE HÉROS D'UN BROUILLON DE CRÉATION (MyEdO/game#5744) : la part mécanique (`ficheDeHerosSchema`) du héros que
 * le brouillon bâtit (`buildHero`), porté le long d'un parcours de carrière par les achats de progression du noyau.
 */
import { buildHero, ID_D_APERCU } from './choixDuBrouillon';
import { draftSpecies, type CreatorDraft, prisesDuBrouillon } from './tiragesDuBrouillon';
import { withCareerTalentSpec, withSortsParDefaut } from './brouillon';
import { poseDeLaVariante, talentDeLaTaille, type ReferenceDeVariante } from '../../engine/character';
import { buildAdvancementView } from '../monde/advancement';
import { divinitesDeLaCarriere, diviniteDuTalentDePriere, estUnTalentDePriere, HORS_COMBAT, porterAuNiveau, type SelectionDuJeu } from '../monde/planDuNiveau';
import { sourceDeLaGraine } from '../rollSeam';
import { simulerAchatsDeProgression } from '../progressionDuHeros';
import { referenceDeLaPrise, type ReferenceDOption } from '../../engine/optionsDeCreation';
import { prolongementManquant } from '../../engine/advancement';
import { fabriqueLocale, type FabriqueDId } from '../../engine/fabriqueDId';
import { unitesDeLObjet } from '../../engine/items/inventaire';
import { caracInitiale } from '../../engine/characteristics';
import type { ParcoursDeCarriere } from '../../engine/pnjDeCarriere';
import { CHAR_KEYS, type Combatant, type ItemInstance } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { qualityInstance } from '../../data/schemas/catalogue/objets';
import { premierNiveau } from '../../data/schemas/catalogue/porteurs';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { ficheDeHerosSchema, type FicheDeHerosEcrite } from '../../data/schemas/grammaire/ficheDeHeros';

/** `c` pris au premier Niveau de la carrière `carriere`, hors partie : le coût du changement (`changeCostFor`) crédité puis
 *  dépensé par le geste `changerDeCarriere` (`simulerAchatsDeProgression`). Lève sur son refus. LDB 07 l.144 ;
 *  CRB 048 l.72 */
function prendreLaCarriere(c: Combatant, carriere: string, cat: Catalogue): Combatant {
  const etat = { ...HORS_COMBAT, catalogue: cat };
  const cout = buildAdvancementView(etat, c).changeCostFor(carriere);
  const r = simulerAchatsDeProgression(etat, { ...c, xp: (c.xp ?? 0) + cout }, [{ verbe: 'changerDeCarriere', args: [c.id, carriere, garanti(premierNiveau(carriere, cat), carriere, 'premier niveau de la carrière').niveau] }]);
  if (r.refus !== null) throw new Error(`Fiche du brouillon : ${carriere} refusée (${JSON.stringify(r.refus)})`);
  return r.heros;
}

/** Les possessions de `c` en dotations : un objet du catalogue par son id, sa précision et les Atouts que sa fiche ne
 *  porte pas, à sa `place` dans un contenant du catalogue, un objet hors catalogue par son libellé ; les dotations égales
 *  comptées ensemble (`unitesDeLObjet`), les contenants d'abord (`listeDeDotations`). */
function possessionsDe(c: Combatant, cat: Catalogue): unknown[] {
  const attaches = (i: ItemInstance & { trappingId: string }) => {
    const reste = (entreeDe('trappings', i.trappingId, cat)?.qualities ?? []).map((q) => JSON.stringify(qualityInstance(q)));
    return i.qualities.filter((q) => {
      const k = reste.indexOf(JSON.stringify(q));
      if (k < 0) return true;
      reste.splice(k, 1);
      return false;
    });
  };
  const lignes = new Map<string, { dotation: object; n: number }>();
  const objets = c.items ?? [];
  for (const i of [...objets.filter((o) => o.container), ...objets.filter((o) => !o.container)]) {
    const contenant = i.inside && objets.find((o) => o.uid === i.inside)?.trappingId;
    const qualities = i.trappingId ? attaches({ ...i, trappingId: i.trappingId }) : [];
    const dotation = i.trappingId
      ? { id: i.trappingId, ...(i.spec ? { spec: i.spec } : {}), ...(qualities.length ? { qualities } : {}), ...(contenant ? { place: { id: contenant } } : {}) }
      : { texte: i.label };
    const cle = JSON.stringify(dotation);
    const ligne = lignes.get(cle) ?? { dotation, n: 0 };
    ligne.n += unitesDeLObjet(i);
    lignes.set(cle, ligne);
  }
  return [...lignes.values()].map(({ dotation, n }) => (n === 1 ? dotation : { ...dotation, count: { fixed: n } }));
}

/** La fiche de héros du héros `c` au parcours `carrieres` et à la variante d'espèce `variante` : ses Initiales
 *  (`caracInitiale`), sans les Traits de sa variante, que la fiche écrit à part ; le Talent de Taille de la variante
 *  (`talentDeLaTaille`) n'est pas écrit, la variante en est la seule source (#6003) ; ses options de création `options`. */
function ficheDuHeros(c: Combatant, carrieres: ParcoursDeCarriere['carrieres'], variante: { ref: ReferenceDeVariante; talentDeTaille?: string } | undefined, options: readonly ReferenceDOption[], cat: Catalogue): FicheDeHerosEcrite {
  const charAdvances = c.charAdvances ?? {};
  const sansTraits = { ...c, liveTraits: [] };
  const talents = c.talents.flatMap((t) => {
    const times = t.talentId === variante?.talentDeTaille && !t.spec ? t.times - 1 : t.times;
    return times ? [{ ...t, times }] : [];
  });
  const lu = parserSousCatalogue(ficheDeHerosSchema, {
    ...(c.progression ? { progression: c.progression } : {}),
    species: { id: c.species },
    carrieres,
    initiales: tableTotale(CHAR_KEYS, (k) => caracInitiale(sansTraits, k, cat)),
    charAdvances: Object.fromEntries(Object.entries(charAdvances).filter(([, n]) => n)),
    skills: c.skills.map(({ id, spec, advances }) => ({ id, ...(spec ? { spec } : {}), advances })),
    talents: talents.map(({ talentId, spec, times }) => ({ id: talentId, ...(spec ? { spec } : {}), times })),
    trappings: possessionsDe(c, cat),
    spells: c.spells ?? [],
    ...(c.sortsParDomaine ? { sortsParDomaine: c.sortsParDomaine } : {}),
    fate: c.fate ?? 0,
    resilience: c.resilience ?? 0,
    ...(variante ? { variante: variante.ref } : {}),
    ...(options.length ? { options } : {}),
  }, cat);
  if (!lu.success) throw new Error(`Fiche du brouillon : ${lu.error.message}`);
  return lu.data;
}

/** La fiche de héros du brouillon `d` (`ficheDeHerosSchema`), au parcours `carrieres` (absent : la carrière du brouillon
 *  au Niveau 1) : le héros qu'il bâtit (`buildHero`), porté au Niveau de sa carrière (`porterAuNiveau`, sous `selection`),
 *  puis chaque carrière suivante prise à son premier Niveau (`changerDeCarriere`) et portée à son Niveau ; le Niveau dont une
 *  carrière suivante exige l'achèvement (`prolongementManquant`) est achevé avant d'en changer. Lève sur un parcours
 *  qui ne commence pas par la carrière du brouillon, ou que la progression refuse. #7492 */
export function ficheDeHerosDuBrouillon(
  d: CreatorDraft,
  carrieres: ParcoursDeCarriere['carrieres'] = { [d.careerId]: 1 },
  cat: Catalogue = catalogueDuProcessus(),
  selection: SelectionDuJeu = () => true,
): FicheDeHerosEcrite {
  const etapes = Object.entries(carrieres);
  if (etapes[0]?.[0] !== d.careerId) throw new Error(`Fiche du brouillon : le parcours commence par ${etapes[0]?.[0]}, pas par la carrière du brouillon ${d.careerId}`);
  const idNeuf: FabriqueDId = fabriqueLocale(ID_D_APERCU);
  let c = buildHero(d, idNeuf, ID_D_APERCU, cat);
  for (const [rang, [carriere, niveau]] of etapes.entries()) {
    c = porterAuNiveau(rang ? prendreLaCarriere(c, carriere, cat) : c, niveau, idNeuf, sourceDeLaGraine, cat, selection);
    if (etapes.slice(rang + 1).some(([suivante]) => prolongementManquant(c, suivante, cat)?.carriere.id === carriere)) c = porterAuNiveau(c, niveau, idNeuf, sourceDeLaGraine, cat, selection, true);
  }
  const sp = draftSpecies(d, cat);
  const pose = d.variante && sp ? poseDeLaVariante(sp, d.variante, cat) : undefined;
  const talentDeTaille = pose && talentDeLaTaille(pose, cat);
  return ficheDuHeros(c, carrieres, d.variante ? { ref: d.variante, ...(talentDeTaille ? { talentDeTaille } : {}) } : undefined, prisesDuBrouillon(d, cat).map(referenceDeLaPrise), cat);
}

/** La divinité du brouillon `d` que porte son Talent de carrière, s'il est un Talent de Prière (`estUnTalentDePriere`). */
export function diviniteDuTalentDeCarriere(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  return d.careerTalent && estUnTalentDePriere(d.careerTalent.id, cat) ? d.careerTalent.spec : undefined;
}

/** Le brouillon `d` à la divinité `dieu` de sa carrière (`divinitesDeLaCarriere`) : posée à son Talent de carrière s'il
 *  nomme un dieu (`diviniteDuTalentDeCarriere`, `diviniteDuTalentDePriere`), ses Prières au choix par défaut (`withSortsParDefaut`) ; rendue à part, que la fiche suit par
 *  sélection (`selectionDeLaDivinite`), si ce Talent ne la nomme pas elle-même. Lève sur un dieu que la carrière n'offre pas. LDB 06 l.219 ; LDB 10 l.109 ; LDB 10 l.623 ;
 *  MyEdO/game#6622 */
export function brouillonALaDivinite(d: CreatorDraft, dieu: string, cat: Catalogue = catalogueDuProcessus()): { brouillon: CreatorDraft; divinite?: string } {
  if (!divinitesDeLaCarriere(d.careerId, d.speciesId, cat).includes(dieu)) throw new Error(`Fiche du brouillon : ${dieu} n'est pas une divinité de ${d.careerId} pour ${d.speciesId}`);
  if (diviniteDuTalentDeCarriere(d, cat) === undefined) return { brouillon: d, divinite: dieu };
  const nommee = diviniteDuTalentDePriere(d.careerTalent!.id, dieu, cat);
  return { brouillon: withSortsParDefaut(withCareerTalentSpec(d, d.careerTalent!, nommee), cat), ...(nommee === dieu ? {} : { divinite: dieu }) };
}
