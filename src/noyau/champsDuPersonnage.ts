/** Les champs d’un personnage de la scène : profil, fiche, variante et poste. */
import { memeActeur, acteursOfferts, idsDesActeurs } from './monde/acteurDeScene';
import { dialoguesDeLaScene, type Scene, type SceneEntity } from './monde/scene';
import { CLES_DU_CORPS, PROFILS_D_AUTEUR, HORS_DE_LA_FICHE_DE_HEROS, optionalDeSceneSchema, sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { type NarratifBlock } from '../data/schemas/defs-scenes/narratif';
import { noeudsAuChemin } from '../data/schemas/grammaire/descente';
import { traitInstanceSchema } from '../data/schemas/grammaire/reference';
import { champsDeclares, choixDuNoeud, type ChoixDuContexte } from './codex/editFields';
import { variantesAChoisir } from './valeursNeuves';
import { cleDuTrait, isOptionalNote } from '../engine/statEntry';
import { chargeLArme } from '../engine/items/munitions';
import { gabaritDObjet } from '../engine/items/gabarit';
import { estUnAeronef } from '../engine/airNavigation';
import { voieDePlongee } from '../engine/coque';
import { hullNavalTraits } from '../engine/navalTraits';
import { stationOuverte } from '../engine/shipCritical';
import { memeJsonCanonique } from '../lib/jsonCanonique.mjs';
import { libelleDAuteur } from '../data/schemas/catalogue/libelles';
import { listesDeSorts, refusDesSortsChoisis, sortsImprimes } from '../engine/sortsDuPnj';
import { choixOuvertsDuGabarit, choixParDefautDuGabarit, libelleDeLOption, refusDesGabarits } from '../engine/gabaritsDeCreature';
import {
  emplacementsDeDotation,
  emplacementsOuverts,
  libelleDeLEmplacement,
  libelleDeLaValeur,
  porteurDuProfil,
  valeursDeLEmplacement,
} from '../engine/trappingChoices';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import { ficheNommee, nomDEntite } from './monde/sceneNpc';
import { statblockDeLaCreature } from './monde/spawn';
import { t } from '../i18n';
import { objetDuNarratif, presetDuNarratif, type ResolveurDePreset } from './monde/resolveursDuNarratif';
import { humanizeRefus } from './codex/refus';
import { emptyStatblock, ficheDeHerosDuPretire } from '../data/schemas/catalogue/valeursNeuves';
import { partDeLaFiche, type FicheDeHerosEcrite } from '../data/schemas/grammaire/ficheDeHeros';
import { especeDeLaFiche, refusDeLaFiche } from '../engine/heroDeFiche';
import { poseDeLaVariante, variantesDeLEspece, type ReferenceDeVariante } from '../engine/character';
import { garanti } from '../lib/garanti';
import { traitLisible } from '../engine/traits/dispatch';
import { mutationsFeuillesDeLaTable } from '../data/schemas/catalogue/mutations';
import { optionsOffertes, sujetDesOptions, tableDeMutation } from '../engine/optionsDeCreation';
import { customStatblockSchema, type ActeurDeScene } from '../data/schemas/defs-scenes/communs';
import { parcoursDe } from '../engine/pnjDeCarriere';
import { entityAppearanceSchema } from '../data/schemas/grammaire/valeurs/apparence';
import { armesDEntite, equipementDAuteurDe } from './equipementDessine';
import { type CheminsOfferts, type Segment } from './edition/formulaire';
import { collectionDuCatalogue, entreeDe, libelleDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import { sourceDeLaGraine } from './rollSeam';
import { type CadreDuPorteur, champDeLEtablissement, choixDeLEtablissement, choixDesApparencesDObjets, ficheEditee } from './sceneEditLecture';

/** Ce que le formulaire d'un PNJ créé façon PJ (`heros`) n'offre pas : les champs de combat que sa fiche ne lit pas
 *  (`HORS_DE_LA_FICHE_DE_HEROS`, `refusDeLEntite`). */
const HORS_DU_FORMULAIRE_DU_HEROS: CheminsOfferts = HORS_DE_LA_FICHE_DE_HEROS.map((k) => ['combat', k]);

/** Les champs que le formulaire d'un personnage offre : de son rôle au combat, ceux que seul le profil d'un corps ou d'un
 *  statbloc lit (`HORS_DU_FORMULAIRE_DU_HEROS`), ses emplacements rapides et son embuscade ; son profil personnalisé, sa fiche de héros ; ses mutations choisies ; ses objets hors catalogue ; sa contrepartie d'amateur
 *  des arts, son marchand, son jeu de taverne, sa veille des malades, sa faction, son importance, l'issue de sa Mort subite, son apparence, son animation, l'identité
 *  de ses tirages. */
const CHAMPS_DU_PERSONNAGE: CheminsOfferts = [...HORS_DU_FORMULAIRE_DU_HEROS, ['combat', 'barre'], ['combat', 'hiddenUntilCombat'], ['statblock'], ['heros'], ['mutations'], ['objetsLibres'], ['amateur'], ['merchant'], ['tavernGame'], ['veilleLesMalades'], ['faction'], ['important'], ['meurtSubitement'], ['nemesis'], ['appearance'], ['anim'], ['individu']];

/** Ce qu'exclut la fiche de héros écrite d'un personnage : ses corps (`CLES_DU_CORPS`), ses autres profils d'auteur
 *  (`PROFILS_D_AUTEUR`) et ce que son formulaire n'offre plus (`HORS_DU_FORMULAIRE_DU_HEROS`), refusés à côté d'elle
 *  (`refusDeLEntite`). */
const EXCLUS_PAR_LA_FICHE_DE_HEROS: CheminsOfferts = [...CLES_DU_CORPS.map((k) => [k]), ...PROFILS_D_AUTEUR.flatMap((k) => (k === 'heros' ? [] : [[k]])), ...HORS_DU_FORMULAIRE_DU_HEROS];

/** Le Facultatif de la variante d'une fiche de héros, dont l'écriture exclut la mutation tirée pour le précédent. #6048 */
const FACULTATIF_DE_LA_VARIANTE = ['heros', 'variante', 'facultatif'] as const;

/** Ce qu'exclut l'écriture de `valeur` au chemin `chemin` d'une entité : de sa fiche de héros, ce qu'elle exclut
 *  (`EXCLUS_PAR_LA_FICHE_DE_HEROS`) ; d'un autre profil d'auteur (`PROFILS_D_AUTEUR`), sa fiche de héros ; du Facultatif
 *  de sa variante, sa mutation ; rien d'un retrait. Seul le personnage porte ces champs : d'une autre entité, l'écriture
 *  qu'elles précèdent est refusée. */
export function exclusDeLEntite(chemin: readonly Segment[], valeur: unknown): CheminsOfferts {
  if (valeur !== undefined && chemin.length === FACULTATIF_DE_LA_VARIANTE.length && FACULTATIF_DE_LA_VARIANTE.every((cle, i) => chemin[i] === cle)) return [['heros', 'variante', 'mutation']];
  if (chemin.length !== 1 || valeur === undefined || !PROFILS_D_AUTEUR.includes(chemin[0])) return [];
  return chemin[0] === 'heros' ? EXCLUS_PAR_LA_FICHE_DE_HEROS : [['heros']];
}

/** L'apparence d'un PNJ de carrière : chacune de ses clés (`entityAppearanceSchema`), hors de la tenue, que sa carrière
 *  actuelle habille (`refusDuPnjDeCarriere`). */
const APPARENCE_DU_PNJ_DE_CARRIERE: CheminsOfferts = champsDeclares(entityAppearanceSchema)!.flatMap(([cle]) => (cle === 'tenue' ? [] : [['appearance', cle]]));

/** Les sorts que l'auteur choisit pour un personnage. */
const SORTS_CHOISIS = ['combat', 'spells'] as const;

/** Les Caractéristiques aléatoires d'un personnage (LDB 77 l.107). */
const CARACTERISTIQUES_ALEATOIRES = ['combat', 'randomChars'] as const;

/** Les choix que le contexte du personnage `ent` pose à ses Caractéristiques aléatoires : sur la fiche d'un individu
 *  nommé (`ficheNommee`), ceux du nœud, le tirage refusé, sans objet ; `undefined` : ceux du nœud. LDB 77 l.83,
 *  MyEdO/game#5883 */
function choixDuTirage(ent: SceneEntity, { projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  if (!ficheNommee(ent, presetDuNarratif(narratif), catalogue)) return undefined;
  const valeurs = choixDuNoeud(noeudsAuChemin(sceneEntitySchema, ent, CARACTERISTIQUES_ALEATOIRES)[0], catalogue) ?? [];
  return valeurs.map((c) => ({ ...c, refus: c.valeur === true ? t('ecran.editeur.combat.tirageDuNomme') : null }));
}

/** Les champs que le formulaire du personnage `ent` offre (`CHAMPS_DU_PERSONNAGE`), dans son cadre : son preset s'il en
 *  porte un ou si son narratif en déclare ; son dialogue s'il en porte un ou si sa scène en déclare
 *  (`dialoguesDeLaScene`) ; l'établissement qu'il tient (`champDeLEtablissement`) ; chaque objet de son inventaire d'auteur, à son port, son nombre et sa somme
 *  (`objetDAuteurSchema`, MyEdO/game#5816) ; ses sorts choisis s'il en porte, ou si sa fiche (`ficheEditee`)
 *  ouvre une liste de sorts (`listesDeSorts`) sans imprimer les siens (`sortsImprimes`) ; d'une coque, son véhicule,
 *  ses Améliorations, ses postes (MDG 54-58) et, d'un aéronef ou s'il en porte une, son altitude ; d'un membre d'équipage, sa station ; d'un PNJ créé façon PJ, sa fiche de héros, sans ce qui en est exclu
 *  (`HORS_DU_FORMULAIRE_DU_HEROS`) ; d'un PNJ de carrière (`parcoursDe`), aucun de ses profils d'auteur (`PROFILS_D_AUTEUR`),
 *  et son apparence sans tenue (`APPARENCE_DU_PNJ_DE_CARRIERE`). */
export function champsDuPersonnage(ent: SceneEntity, cadre: CadreDuPorteur): CheminsOfferts {
  const { scene, projet: { narratif }, catalogue } = cadre;
  const preset = ent.presetId !== undefined || narratif.presetsPnj.length ? [['presetId']] : [];
  const dialogue = ent.dialogueId !== undefined || dialoguesDeLaScene(scene).size ? [['dialogueId']] : [];
  const fiche = ent.combat?.spells?.length ? undefined : ficheEditee(ent, narratif, catalogue);
  const sorts = ent.combat?.spells?.length || (fiche && !sortsImprimes(fiche.porteurDeFiche, catalogue) && listesDeSorts(fiche, catalogue).length) ? [SORTS_CHOISIS] : [];
  const vol = ent.vehicule && (ent.altitude !== undefined || estUnAeronef(ent.vehicule.id, catalogue) || voieDePlongee(ent.vehicule.id, catalogue)) ? [['altitude']] : [];
  const coque = ent.vehicule ? [['vehicule'], ['upgrades'], ['postes'], ...vol] : [];
  const bord = ent.station || coqueABord(scene, ent) ? [['station']] : [];
  const tenus = Object.keys(ent.inventaire ?? {}).map((id) => ['inventaire', id]);
  const champs = [...preset, ...dialogue, ...champDeLEtablissement(ent, cadre), ...CHAMPS_DU_PERSONNAGE, ...tenus, ...sorts, ...coque, ...bord];
  if (ent.heros) return champs.filter((c) => !HORS_DU_FORMULAIRE_DU_HEROS.some((h) => memeJsonCanonique(h, c)));
  if (!parcoursDe(ent)) return champs;
  return champs.flatMap((c) => (PROFILS_D_AUTEUR.includes(c[0]) ? [] : c[0] === 'appearance' ? APPARENCE_DU_PNJ_DE_CARRIERE : [c]));
}

/** Les choix que le contexte d'un personnage pose à ses sorts choisis (`combat.spells`) : d'un élément au rang `rang`, ou
 *  de l'élément neuf qui suit le dernier, chaque sort d'une liste que sa fiche ouvre (`listesDeSorts`), hors des autres
 *  choisis, la courante restant offerte, refusé par ce que dit `refusDesSortsChoisis` des choisis où il prend ce rang ;
 *  sans fiche (`ficheEditee`, sous le catalogue `cat`), la courante seule. */
function choixDesSorts(ent: SceneEntity, rang: number, narratif: NarratifBlock, cat: Catalogue): readonly ChoixDuContexte[] {
  const choisis = ent.combat?.spells ?? [];
  const fiche = ficheEditee(ent, narratif, cat);
  const listes = fiche ? listesDeSorts(fiche, cat) : [];
  const avec = (id: string) => [...choisis.slice(0, rang), id, ...choisis.slice(rang + 1)];
  return collectionDuCatalogue('spells', cat)
    .filter((sp) => sp.id === choisis[rang] || (!choisis.includes(sp.id) && listes.some((l) => l.admet(sp))))
    .map((sp) => ({ valeur: sp.id, libelle: sp.label, refus: humanizeRefus((fiche && refusDesSortsChoisis(fiche, avec(sp.id), cat, ent.combat?.gabarits)) ?? null, cat) }));
}

/** Le nœud de l'identifiant d'un Trait posé. */
const noeudDuTrait = () => champsDeclares(traitInstanceSchema)!.find(([cle]) => cle === 'id')![1];

/** Le rang d'offre de chaque Trait au personnage de fiche `fiche` (LDB 76 l.11, l.35) : ses Traits facultatifs, dans
 *  l'ordre de sa fiche, puis les Traits standard (drapeau `standard`), puis le reste. */
function rangDOffreDuTrait(fiche: EntreeDuDataset<'creatures'> | undefined, cat: Catalogue): (id: unknown) => number {
  const facultatifs = (fiche?.optionals ?? []).flatMap((o) => (isOptionalNote(o) ? [] : [o.id]));
  const standard = new Set<string>(collectionDuCatalogue('traits', cat).filter((t) => t.standard).map((t) => t.id));
  return (id) => {
    const rang = facultatifs.indexOf(id as string);
    return rang >= 0 ? rang : facultatifs.length + (standard.has(id as string) ? 0 : 1);
  };
}

/** Les choix que le contexte d'un personnage pose à ses options (`combat.optionals`, LDB 76), sa fiche lue sous `cat` : d'un élément présent, sa variante,
 *  le Trait, ou l'une des notes du Bestiaire de sa fiche, posée entière, verbatim (la courante restant offerte) ; de
 *  l'identifiant d'un Trait, tous les Traits, dans leur rang d'offre (`rangDOffreDuTrait`). */
function choixDesOptions(ent: SceneEntity, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [combat, optionals, rang, cle, ...reste] = chemin;
  if (combat !== 'combat' || optionals !== 'optionals' || typeof rang !== 'number' || rang >= (ent.combat?.optionals?.length ?? 0) || reste.length) return undefined;
  const fiche = entreeDe('creatures', ent.creature?.id, cat);
  if (cle === 'id') {
    const rangDOffre = rangDOffreDuTrait(fiche, cat);
    return choixDuNoeud(noeudDuTrait(), cat)!.map((o) => ({ valeur: o.valeur, libelle: o.libelle, refus: null })).sort((a, b) => rangDOffre(a.valeur) - rangDOffre(b.valeur));
  }
  if (cle !== undefined) return undefined;
  const actuelle = ent.combat?.optionals?.[rang];
  return variantesAChoisir(optionalDeSceneSchema, actuelle, cat)!.flatMap((v) => {
    if (v.cle === '') return [{ valeur: v.valeur, libelle: v.libelle, refus: null }];
    const notes = (fiche?.optionals ?? []).filter((o) => isOptionalNote(o) && o.note === v.cle);
    const courante = v.courante && !notes.some((n) => memeJsonCanonique(n, actuelle)) ? [actuelle] : [];
    return [...notes, ...courante].map((n) => ({ valeur: n, libelle: (n as { label: string }).label, refus: null }));
  });
}

/** Les gabarits de créature d'un personnage (`combat.gabarits`). */
const GABARITS = ['combat', 'gabarits'] as const;

/** Les choix que le contexte d'un personnage pose à ses gabarits de créature (`combat.gabarits`, CRB 113), au chemin
 *  `chemin` sous eux, sous `cat` : à un rang, chaque gabarit du catalogue que sa créature n'exclut pas, à ses choix par
 *  défaut (`choixParDefautDuGabarit`) ; à son id, chaque gabarit ; à une Compétence ou un Talent retenu, les options de
 *  son choix ouvert (`choixOuvertsDuGabarit`), à son id leurs ids, à sa spécialisation celles de son id ; aux dotations
 *  d'un gabarit qui en ouvre, l'adresse de chaque emplacement que leurs choix ouvrent (`emplacementsOuverts`) ; à une
 *  dotation, les valeurs de son emplacement (`valeursDeLEmplacement`) ; à une option prise, les options du gabarit
 *  (`libelleDeLOption`, MyEdO/game#6016). Chacun refusé de la première faute des gabarits
 *  qu'il ferait (`refusDesGabarits`) ; aucun à une fiche de héros ou un parcours de carrière, qui tirent leur profil de
 *  leur parcours. MyEdO/game#6005 */
function choixDesGabarits(ent: SceneEntity, chemin: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [rang, champ, sorte, cle, sous, ...reste] = chemin;
  if (typeof rang !== 'number' || reste.length) return undefined;
  if (ent.heros || ent.carrieres) return [];
  const gabarits = ent.combat?.gabarits ?? [];
  const porteur = porteurDuProfil(entreeDe('creatures', ent.creature?.id, cat) ?? {}, cat);
  const refus = (g: GabaritApplique): string | null =>
    refusDesGabarits(gabarits.map((x, i) => (i === rang ? g : x)).concat(rang === gabarits.length ? [g] : []), ent.creature?.id, cat)[0] ?? null;
  const tous = collectionDuCatalogue('creatureTemplates', cat);
  const neuf = (id: GabaritApplique['id']): GabaritApplique => {
    const choix = choixParDefautDuGabarit(id, porteur, cat);
    return { id, ...(Object.keys(choix).length ? { choix } : {}) };
  };
  if (champ === undefined) return tous.map((d) => { const g = neuf(d.id); return { valeur: g, libelle: d.label, refus: refus(g) }; });
  const actuel = gabarits[rang];
  if (!actuel) return undefined;
  if (champ === 'id' && sorte === undefined) return tous.map((d) => ({ valeur: d.id, libelle: d.label, refus: refus({ ...actuel, id: d.id }) }));
  if (champ !== 'choix') return undefined;
  if ((sorte === 'skills' || sorte === 'talents') && typeof cle === 'number') {
    const options = choixOuvertsDuGabarit(actuel.id, cat, porteur.groups).filter((o) => o.sorte === sorte)[cle]?.options ?? [];
    const retenu = actuel.choix?.[sorte]?.[cle];
    const refusDe = (o: { id: string; spec?: string }) => {
      const liste = [...(actuel.choix?.[sorte] ?? [])];
      liste[cle] = o;
      return refus({ ...actuel, choix: { ...actuel.choix, [sorte]: liste } });
    };
    const label = (id: string) => libelleDe(sorte, id, cat);
    if (sous === undefined) return options.map((o) => ({ valeur: o, libelle: o.spec ? `${label(o.id)} (${o.spec})` : label(o.id), refus: refusDe(o) }));
    if (sous === 'id') return [...new Set(options.map((o) => o.id))].map((id) => ({ valeur: id, libelle: label(id), refus: refusDe({ ...retenu, id }) }));
    if (sous !== 'spec' || !retenu) return undefined;
    return options.flatMap((o) => (o.id === retenu.id && o.spec !== undefined ? [{ valeur: o.spec, libelle: o.spec, refus: refusDe(o) }] : []));
  }
  if (sorte === 'options' && typeof cle === 'number' && sous === undefined) {
    return (entreeDe('creatureTemplates', actuel.id, cat)?.options ?? []).map((o) => {
      const prises = [...(actuel.choix?.options ?? [])];
      prises[cle] = o.id;
      return { valeur: o.id, libelle: libelleDeLOption(o, cat), refus: refus({ ...actuel, choix: { ...actuel.choix, options: prises } }) };
    });
  }
  if (sorte !== 'dotations' || sous !== undefined) return undefined;
  const dotations = entreeDe('creatureTemplates', actuel.id, cat)?.dotations ?? [];
  if (cle === undefined) {
    const ouverts = emplacementsOuverts(dotations, actuel.choix?.dotations ?? {}, cat);
    return ouverts.length ? ouverts.map((e) => ({ valeur: e.adresse, libelle: libelleDeLEmplacement(e, cat), refus: null })) : undefined;
  }
  const e = typeof cle === 'string' ? emplacementsDeDotation(dotations, cat).find((x) => x.adresse === cle) : undefined;
  return e && valeursDeLEmplacement(e, porteur, cat).map((v) => ({
    valeur: v, libelle: libelleDeLaValeur(e, v, cat), refus: refus({ ...actuel, choix: { ...actuel.choix, dotations: { ...actuel.choix?.dotations, [cle]: v } } }),
  }));
}

/** Les profils personnalisés qu'un personnage reçoit (`statblock`) : un profil neuf à son nom (`emptyStatblock`), puis la
 *  copie de sa créature de `cat` (`statblockDeLaCreature`), s'il en porte une, refusée du premier message de son
 *  schéma (`customStatblockSchema`) qu'elle viole. */
function choixDuProfil(ent: SceneEntity, presetDe: ResolveurDePreset, cat: Catalogue): readonly ChoixDuContexte[] {
  const creature = entreeDe('creatures', ent.creature?.id, cat);
  const copie = creature && statblockDeLaCreature(creature, ent.id, sourceDeLaGraine, cat);
  const lue = copie && parserSousCatalogue(customStatblockSchema, copie, cat);
  return [
    { valeur: emptyStatblock(nomDEntite(ent, presetDe, sourceDeLaGraine, cat), cat), libelle: t('ecran.editeur.profil.neuf'), refus: null },
    ...(creature && lue ? [{ valeur: copie, libelle: t('ecran.editeur.profil.copie', { fiche: creature.label }), refus: lue.success ? null : lue.error.issues[0].message }] : []),
  ];
}

/** Les fiches de héros qu'un personnage reçoit (`heros`) : la copie de chaque prétiré de `cat` (`ficheDeHerosDuPretire`),
 *  refusée de la faute qui empêche de l'assembler (`refusDeLaFiche`). */
function choixDeLaFicheDeHeros(cat: Catalogue): readonly ChoixDuContexte[] {
  return collectionDuCatalogue('pregens', cat).map((p) => {
    const fiche = ficheDeHerosDuPretire(p);
    return { valeur: fiche, libelle: t('ecran.editeur.profil.copie', { fiche: p.label }), refus: humanizeRefus(refusDeLaFiche(partDeLaFiche(fiche), cat) ?? null, cat) };
  });
}

/** Les choix que la fiche de héros `heros` d'un personnage pose à sa variante (`ficheDeHerosSchema.variante`), sous `cat`,
 *  au chemin `reste` sous elle : absente, chaque variante offerte par son espèce (`variantesDeLEspece`), celle d'un Trait de
 *  mutation à chaque mutation feuille de son Tableau (`mutationAtSpawn`, `mutationsFeuillesDeLaTable`) ; de son Facultatif,
 *  chaque clé offerte (`cleDuTrait`), posée sans la mutation du précédent (`exclusDeLEntite`) ; de sa mutation, chaque
 *  feuille du Tableau du Facultatif choisi, aucune s'il n'en porte pas ; chacun refusé de la faute qui refuse la fiche qui
 *  le porte (`refusDeLaFiche`). #6003 ; #6048 */
function choixDeLaVariante(heros: FicheDeHerosEcrite, reste: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [cle, ...plus] = reste;
  if (plus.length || (cle !== undefined && cle !== 'facultatif' && cle !== 'mutation')) return undefined;
  const espece = especeDeLaFiche(partDeLaFiche(heros), cat);
  const offertes = espece ? variantesDeLEspece(espece, cat) : [];
  const tableDe = (facultatif: string | undefined) => {
    const pose = offertes.find((p) => cleDuTrait(p) === facultatif);
    return pose && entreeDe('traits', pose.id, cat)?.capabilities?.mutationAtSpawn;
  };
  const choixDe = (variante: ReferenceDeVariante, valeur: unknown): ChoixDuContexte => {
    const pose = espece && poseDeLaVariante(espece, variante, cat);
    return { valeur, libelle: pose ? traitLisible(pose, undefined, cat) : variante.facultatif, refus: humanizeRefus(refusDeLaFiche({ ...partDeLaFiche(heros), variante }, cat) ?? null, cat) };
  };
  if (cle === 'mutation') {
    const facultatif = heros.variante?.facultatif ?? '';
    const table = tableDe(facultatif);
    return table ? mutationsFeuillesDeLaTable(table, cat).map((mutation) => choixDe({ facultatif, mutation }, mutation)) : [];
  }
  const cles = offertes.map((p) => garanti(cleDuTrait(p), p.id, 'clé de la variante'));
  if (cle === 'facultatif') return cles.map((facultatif) => choixDe({ facultatif }, facultatif));
  return cles.flatMap((facultatif) => {
    const table = tableDe(facultatif);
    const references: ReferenceDeVariante[] = table ? mutationsFeuillesDeLaTable(table, cat).map((mutation) => ({ facultatif, mutation })) : [{ facultatif }];
    return references.map((r) => choixDe(r, r));
  });
}

/** Une option de création prise par la fiche de héros (`ficheDeHerosSchema.options`). */
type OptionDeLaFiche = NonNullable<FicheDeHerosEcrite['options']>[number];

/** Les choix que la fiche de héros `heros` d'un personnage pose à ses options de création (`ficheDeHerosSchema.options`),
 *  sous `cat`, au rang `reste` : chaque rangée des options offertes (`optionsOffertes`) que la fiche ne prend pas à un autre
 *  rang, celle qui tire une mutation à chaque feuille de son Tableau (`tableDeMutation`) ; sous une clé de l'option prise à
 *  ce rang, la valeur qu'y porte chacun de ces choix égal à elle à toute autre clé ; chacun refusé de la faute qui refuse la
 *  fiche qui le porte (`refusDeLaFiche`). #7492 */
function choixDesOptionsDeLaFiche(heros: FicheDeHerosEcrite, reste: readonly Segment[], cat: Catalogue): readonly ChoixDuContexte[] | undefined {
  const [rang, cle, ...plus] = reste;
  const prises = heros.options ?? [];
  if (typeof rang !== 'number' || rang > prises.length || plus.length) return undefined;
  const fiche = partDeLaFiche(heros);
  const sujet = sujetDesOptions({ speciesId: fiche.speciesId, careerId: Object.keys(fiche.parcours.carrieres)[0] }, cat);
  const choix = optionsOffertes(sujet, cat).filter((o) => !prises.some((p, i) => p.id === o.id && i !== rang)).flatMap((option) => option.rangees.flatMap((rangee) => {
    const table = tableDeMutation({ option, rangee });
    return (table ? mutationsFeuillesDeLaTable(table, cat).map((id) => garanti(entreeDe('mutations', id, cat), id, 'mutation de la table')) : [undefined]).map((mutation) => {
      const valeur: OptionDeLaFiche = { id: option.id, rangee: rangee.id, ...(mutation && { mutation: mutation.id }) };
      const libelle = [option.label, rangee.label, ...(mutation ? [mutation.label] : [])].filter((l, i, tous) => tous.indexOf(l) === i).join(' : ');
      return { valeur, libelle, refus: humanizeRefus(refusDeLaFiche({ ...fiche, options: [...prises.slice(0, rang), valeur, ...prises.slice(rang + 1)] }, cat) ?? null, cat) };
    });
  }));
  if (cle === undefined) return choix;
  const prise = prises[rang];
  if (!prise || (cle !== 'id' && cle !== 'rangee' && cle !== 'mutation')) return undefined;
  const autresCles = (['id', 'rangee', 'mutation'] as const).filter((k) => k !== cle);
  return choix.filter(({ valeur }) => valeur[cle] !== undefined && autresCles.every((k) => valeur[k] === prise[k])).map((c) => ({ ...c, valeur: c.valeur[cle] }));
}

/** L'apparence des objets d'un personnage, par objet (`EntityAppearance.apparencesObjets`). */
const APPARENCES_D_OBJETS = ['appearance', 'apparencesObjets'] as const;

/** Les munitions du coffre d'une pièce `trappingId` : chaque munition du catalogue qu'elle charge (`chargeLArme`).
 *  MDG 57 l.45-59 */
function munitionsDeLaPiece(trappingId: string, cat: Catalogue): ChoixDuContexte[] {
  const piece = { trappingId, subType: entreeDe('siegeEngines', trappingId, cat)?.subType?.id };
  const objetDe = (id: string) => entreeDe('trappings', id, cat);
  return trappingsInstanciables(cat)
    .filter((m) => chargeLArme(objetDe, { trappingId: m.id, subType: m.subType?.id }, piece, cat) && gabaritDObjet(m.id, objetDe, undefined, cat)?.kind === 'ammo')
    .map((m) => ({ valeur: m.id, libelle: m.label, refus: null }));
}

/** Les choix que le contexte de la coque `ent`, dans le cadre `cadre`, pose à ses postes, sous eux au chemin `reste` : au
 *  rang qui suit le dernier, un poste neuf par engin de siège (`siegeEngines`) ; de la pièce d'un poste, chaque engin de
 *  siège ; d'un de ses servants, chaque personnage de la scène sans coque et chaque emplacement du groupe, hors des autres servants de la
 *  coque, le courant restant offert ; des clés de son coffre, les munitions de sa pièce (`munitionsDeLaPiece`) ; de sa munition choisie,
 *  posée entière ou par son identifiant, chaque munition de son coffre. MDG 57 */
function choixDesPostes(ent: SceneEntity, reste: readonly Segment[], { scene, projet: { narratif }, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const postes = ent.postes ?? [];
  const [rang, cle, element, ...plus] = reste;
  if (typeof rang !== 'number' || plus.length) return undefined;
  const engins = (valeur: (id: string) => unknown) => collectionDuCatalogue('siegeEngines', catalogue).map((e) => ({ valeur: valeur(e.id), libelle: libelleDAuteur(e, catalogue), refus: null }));
  if (cle === undefined) return rang === postes.length ? engins((id) => ({ engin: { id } })) : undefined;
  const poste = postes[rang];
  if (!poste) return undefined;
  if (cle === 'engin' && (element === undefined || element === 'id')) return engins((id) => element === undefined ? { id } : id);
  if (cle === 'munitions' && element === undefined) return munitionsDeLaPiece(poste.engin.id, catalogue);
  if (cle === 'selectedAmmo' && (element === undefined || element === 'id')) {
    return Object.keys(poste.munitions ?? {}).map((id) => ({ valeur: element === undefined ? { id } : id, libelle: libelleDe('trappings', id, catalogue), refus: null }));
  }
  if (cle !== 'servants' || typeof element !== 'number') return undefined;
  const servants = postes.flatMap((p) => p.servants ?? []);
  const courant = poste.servants?.[element];
  const libre = (a: ActeurDeScene) => (courant && memeActeur(a, courant)) || !servants.some((x) => memeActeur(a, x));
  return acteursOfferts(
    scene.entities.filter((e) => e.kind === 'personnage' && !e.vehicule), servants,
    (e) => nomDEntite(e, presetDuNarratif(narratif), sourceDeLaGraine, catalogue) ?? t('ecran.editeur.entite.personnage'),
  ).filter(({ acteur }) => libre(acteur)).map(({ acteur, nom }) => ({ valeur: acteur, libelle: nom, refus: null }));
}

/** La coque de `scene` dont le personnage `ent` est membre d'équipage. */
const coqueABord = (scene: Scene, ent: SceneEntity): SceneEntity | undefined => scene.entities.find((e) => idsDesActeurs([], e.equipage).includes(ent.id));

/** Les stations que le personnage `ent` peut tenir : celles qu'ouvre la coque de `cadre` dont il est membre d'équipage
 *  (`stationOuverte`), chacune posée entière ou par son identifiant (`entiere`). #7491 */
function choixDeLaStation(ent: SceneEntity, entiere: boolean, { scene, catalogue }: CadreDuPorteur): readonly ChoixDuContexte[] {
  const coque = coqueABord(scene, ent);
  const traits = hullNavalTraits({ creatureId: coque?.vehicule?.id, upgrades: coque?.upgrades }, catalogue);
  return collectionDuCatalogue('stations', catalogue)
    .filter((st) => stationOuverte(coque?.vehicule?.id, traits, st.id, catalogue))
    .map((st) => ({ valeur: entiere ? { id: st.id } : st.id, libelle: st.label, refus: null }));
}

/** Les choix que le contexte d'un personnage pose au chemin `chemin` de sa donnée, dans le cadre `cadre` : ceux de son
 *  profil personnalisé (`choixDuProfil`), de sa fiche de héros (`choixDeLaFicheDeHeros`) et de sa variante (`choixDeLaVariante`), de ses options de création (`choixDesOptionsDeLaFiche`), de ses postes (`choixDesPostes`), de sa station (`choixDeLaStation`), de l'établissement qu'il tient (`choixDeLEtablissement`), de l'apparence de ses objets
 *  (`APPARENCES_D_OBJETS`, `choixDesApparencesDObjets`), les armes de ce qu'il déclare dans sa scène
 *  (`armesDEntite`, `equipementDAuteurDe`), de ses Caractéristiques aléatoires (`choixDuTirage`), d'un sort choisi
 *  (`choixDesSorts`), de ses options (`choixDesOptions`). */
export function choixDuPersonnage(ent: SceneEntity, chemin: readonly Segment[], cadre: CadreDuPorteur): readonly ChoixDuContexte[] | undefined {
  const { narratif } = cadre.projet;
  if (chemin.length === 1 && chemin[0] === 'statblock') return choixDuProfil(ent, presetDuNarratif(narratif), cadre.catalogue);
  if (chemin.length === 1 && chemin[0] === 'heros') return choixDeLaFicheDeHeros(cadre.catalogue);
  if (chemin[0] === 'heros' && chemin[1] === 'variante' && ent.heros) return choixDeLaVariante(ent.heros, chemin.slice(2), cadre.catalogue);
  if (chemin[0] === 'heros' && chemin[1] === 'options' && ent.heros) return choixDesOptionsDeLaFiche(ent.heros, chemin.slice(2), cadre.catalogue);
  if (chemin[0] === 'postes') return choixDesPostes(ent, chemin.slice(1), cadre);
  if (chemin[0] === 'station') return choixDeLaStation(ent, chemin.length === 1, cadre);
  if (chemin[0] === 'etablissement') return choixDeLEtablissement(chemin.length === 1, cadre);
  if (memeJsonCanonique(chemin, CARACTERISTIQUES_ALEATOIRES)) return choixDuTirage(ent, cadre);
  if (APPARENCES_D_OBJETS.every((cle, i) => chemin[i] === cle)) {
    const objet = objetDuNarratif(narratif, cadre.catalogue);
    return choixDesApparencesDObjets(
      () => armesDEntite(objet, ent.creature?.id, equipementDAuteurDe(ent, cadre.scene), cadre.catalogue),
      objet, chemin.slice(APPARENCES_D_OBJETS.length), cadre.catalogue,
    );
  }
  if (GABARITS.every((cle, i) => chemin[i] === cle)) return choixDesGabarits(ent, chemin.slice(GABARITS.length), cadre.catalogue);
  const [rang, ...reste] = chemin.slice(SORTS_CHOISIS.length);
  const sorts = SORTS_CHOISIS.every((cle, i) => chemin[i] === cle) && typeof rang === 'number' && !reste.length;
  return sorts ? choixDesSorts(ent, rang, narratif, cadre.catalogue) : choixDesOptions(ent, chemin, cadre.catalogue);
}
