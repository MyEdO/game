/**
 * LES GESTES D'EXPLORATION DU GROUPE (#2898) : ce que le groupe peut jouer, chaque geste écrit en verbe du noyau et ses
 * arguments, pour un hôte qui les donne prêts à jouer. Les arêtes qu'il borde (`aretesUtilisables`, offertes comme à
 * l'écran : `aretesOffertes`), les sauts que prend son chemin (`atterrissagesDeSaut`), les sorties de scène
 * (déclencheurs à transition, `triggersEnJeu`), les offres des entités à sa portée (`offresDExploration` : parler, commercer, s'asseoir, une action
 * authorée, un objet posé au sol à ramasser), refusées avec leur raison, la désignation d'un autre héros debout comme meneur
 * hors dialogue (`designerLeMeneur`), la carte du monde quand le groupe est à l'un de ses lieux ou en voyage (`ouvrirLaCarte`), l'écran du lieu où il se tient
 * (`ouvrirLeLieu`), puis les dénivelés qu'il borderait ailleurs à son étage (`gesteDeDenivele`), le plus proche de chaque libellé, du
 * plus proche au plus lointain. Ce qui ne se joue pas depuis sa case se rejoint par le chemin du groupe (`exploreMovePlan`), joué par
 * le clic de sa case (`cliquerLaCase`), comme un saut. En combat, le mobile du tour joue les dénivelés que borde sa case
 * (`gestesDuMobileDuTour`), et les portes qu'il touche.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { positionDuGroupe } from './compagnies';
import { refusDOuvrirLaCarte } from './avanceeDuTrajet';
import { aretesUtilisables, caseOpposee, casesADenivele, GESTES_DEPLACANTS, type ContexteAretes } from './aretes';
import { aretesOffertes, corpsDuGeste, gesteDArete, gesteDeDenivele, gesteDeLArete, gestesDeplacantsOuverts } from './gesteDArete';
import {
  cheminMarchable,
  gesteDeLaPorte,
  marcheOuverte,
  moyensDeLaPorte,
  porteActionnable,
  portesDuMobile,
  refusDeLaPorte,
  refusDesVolets,
} from './marcheDuGroupe';
import { offresDesHeros, offresDExploration } from './interactionsDExploration';
import { garanti } from '../lib/garanti';
import { estDebout, meneurDuMonde } from './monde/combatants';
import { cheminsDuGroupe, exploreMovePlan, optionsDeCheminDuGroupe, solsDuGroupe } from './monde/exploreNav';
import { memeCase } from './monde/seating';
import { atterrissagesDeSaut, type CheminsDepuis, type Pt } from './monde/path';
import { climbEdgeBetween, escaladeDuPas, metresDEscalade } from './monde/escalade';
import { computeStateVisible } from './visionState';
import { entiteConnue } from './visionDuGroupe';
import { flowEffects } from '../engine/flowCore';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { PorteDuBati } from './monde/bati/portesDuBati';
import type { PorteBatie, RoomPortal, VoletsAuContact } from './monde/roomPortals';
import { MOYENS_D_OUVERTURE } from './monde/moyensDOuverture';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { marqueDuDeclencheur } from './monde/decouvertePorteSecrete';
import { avecLeMontant } from '../engine/money';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte } from '../engine/types';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import type { PlayerText } from '../i18n/playerText';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Un geste d'exploration : son libellé joueur, la suite de gestes du noyau qui le joue, et la raison qui le refuse. */
export interface GesteDExploration {
  libelle: string;
  gestes: GesteDuNoyau[];
  refus?: RaisonDuRefus;
  /** La porte du bâti qu'il actionne. */
  porte?: PorteDuBati;
  /** L'arête de la grille qu'il franchit ou actionne : la case du mobile, et celle d'en face. */
  arete?: { de: Pt; vers: Pt };
}

/** La marche du groupe jusqu'à `vers` (`cliquerLaCase`) par ses `chemins` et son nombre de pas, `null` la marche
 *  fermée (`marcheOuverte`) ou sans chemin à pied qui y finisse. */
function marcheVers(s: Jeu & Partial<CatalogueDeLaPartie>, chemins: CheminsDepuis, vers: Pt): { gestes: GesteDuNoyau[]; pas: number } | null {
  const plan = marcheOuverte(s) && s.scene ? exploreMovePlan(s.scene, vers, chemins, (e) => entiteConnue(s, e), catalogueDu(s)) : null;
  const fin = plan?.path[plan.path.length - 1];
  return plan && fin && plan.path.length > 1 && memeCase(fin, vers) && cheminMarchable(s.scene!, plan.path, catalogueDu(s), solsDuGroupe(s.scene!, s.partyPos, s.party, catalogueDu(s))) ? { gestes: [{ verbe: 'cliquerLaCase', args: [vers] }], pas: plan.path.length - 1 } : null;
}

/** Les dénivelés que borde le contrôleur de `ctx`, chacun avec son geste (`gesteDeDenivele`). */
const denivelesBordes = (ctx: ContexteAretes) =>
  aretesUtilisables(ctx, GESTES_DEPLACANTS).flatMap((arete) => {
    const geste = gesteDeDenivele(arete);
    return geste ? [{ arete, geste }] : [];
  });

/** Les dénivelés que borde le mobile du tour, à son étage ; aucun, le geste refusé (`gesteDArete`). */
function denivelesDuTour(s: Jeu & Partial<CatalogueDeLaPartie>): GesteDExploration[] {
  const grimpant = gesteDArete(s, 'escalade'), v = 'refus' in grimpant ? gesteDArete(s, 'chute') : grimpant;
  if ('refus' in v) return [];
  const cat = catalogueDu(s), { escalade } = v.mobile;
  const nommer = (geste: PlayerText, arrivee: Pt, reste: number): PlayerText => {
    const climb = climbEdgeBetween(v.scene, v.case, arrivee, cat)?.climb, metres = { geste, gravis: escalade?.gravis ?? 0, reste };
    return climb?.kind === 'surface' ? t('arete.paroi', { ...metres, difficulte: libelleDeDifficulte(climb.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat)) }) : t('arete.echelle', metres);
  };
  const ctx = { scene: v.scene, visible: computeStateVisible(s), controleur: v.case, corps: corpsDuGeste(v), activeZ: v.case.z ?? 0, catalogue: catalogueDu(s) };
  const offres = denivelesBordes(ctx).flatMap(({ arete, geste }): GesteDExploration[] => {
    const enFace = caseOpposee(arete), bord = ctx.scene.deplacement === 'libre' ? {} : { arete: { de: v.case, vers: enFace } };
    const arrivee = arete.capacite === 'escalade' ? escaladeDuPas(v.scene, v.case, enFace, cat)?.arrivee : undefined;
    if ('refus' in gesteDArete(s, geste.args[1])) return [];
    if (!arrivee) return [{ libelle: arete.libelle, gestes: [geste], ...bord }];
    if (escalade && !memeCase(arrivee, escalade.arrivee)) return [];
    return [{ libelle: nommer(arete.libelle, arrivee, metresDEscalade(v.scene, v.case, arrivee) - (escalade?.gravis ?? 0)), gestes: [geste], ...bord }];
  });
  if (!escalade) return offres;
  return [...offres, { libelle: nommer(t('arete.revenirSurSesPas'), escalade.arrivee, escalade.gravis), gestes: [{ verbe: 'franchirLArete', args: [v.case, 'escalade'] }], arete: { de: v.case, vers: escalade.arrivee } }];
}

/** La porte tenue fermée `p` : un geste par moyen offert (`moyensDeLaPorte`), sinon la pousser, refusé. */
function gestesDuVerrou(s: Jeu & Partial<CatalogueDeLaPartie>, p: RoomPortal | PorteBatie): GesteDExploration[] {
  const moyens = moyensDeLaPorte(s, p);
  return moyens.length
    ? moyens.map((m) => ({ libelle: t('exploration.offre', { porteur: t('arete.porteVerrouillee'), action: t(MOYENS_D_OUVERTURE[m]) }), gestes: [gesteDeLaPorte(p.id, m)] }))
    : [{ libelle: t('arete.porteVerrouillee'), gestes: [gesteDeLaPorte(p.id)], refus: { motif: 'porteVerrouillee' } }];
}

/** Le geste qui ouvre ou ferme les volets `p`, et ce qui l'empêche (`refusDesVolets`). MDG 56 l.168 */
function gesteDesVolets(s: Jeu & Partial<CatalogueDeLaPartie>, { id, kind }: VoletsAuContact): GesteDExploration {
  const refus = refusDesVolets(s);
  return { libelle: t(kind === 'volets-clos' ? 'arete.ouvrirLesVolets' : 'arete.fermerLesVolets'), gestes: [gesteDeLaPorte(id)], ...(refus ? { refus } : {}) };
}

/** Les gestes des portes et des volets que le mobile du monde actionne (`portesDuMobile`, `porteActionnable`), chacun à son
 *  arête ou à sa porte du bâti ; aucun en dialogue, ni quand la porte lui est refusée (`refusDeLaPorte`). */
export function gestesDesPortes(s: Jeu & Partial<CatalogueDeLaPartie>): GesteDExploration[] {
  if (s.dialogue || refusDeLaPorte(s)) return [];
  return portesDuMobile(s).filter((p) => porteActionnable(s.mode, p)).flatMap((p): GesteDExploration[] => {
    if ('volets' in p) return [{ ...gesteDesVolets(s, p), arete: { de: p.from, vers: p.to } }];
    const cote = 'edge' in p ? { arete: { de: p.from, vers: p.to } } : { porte: p.porte };
    return p.verrous ? gestesDuVerrou(s, p).map((g) => ({ ...g, ...cote }))
      : [{ libelle: t(p.kind === 'door-open' ? 'arete.porteOuverte' : 'arete.porteFermee'), gestes: [gesteDeLaPorte(p.id)], ...cote }];
  });
}

/** Les gestes d'arête du mobile du tour : ses dénivelés (`denivelesDuTour`), et les portes qu'il actionne
 *  (`gestesDesPortes`) ; aucun hors combat. */
export const gestesDuMobileDuTour = (s: Jeu & Partial<CatalogueDeLaPartie>): GesteDExploration[] =>
  (s.mode === 'battle' ? [...denivelesDuTour(s), ...gestesDesPortes(s)] : []);

const estTransition = (e: Effect): e is Extract<Effect, { type: 'transition' }> => e.type === 'transition';

/** Les gestes d'exploration qui ne lisent pas la scène (#5292) : la carte du monde, l'écran du lieu, ce que chaque héros
 *  peut entreprendre (`offresDesHeros`) et la désignation du meneur. */
function gestesSansScene(s: Jeu, cat: Catalogue = catalogueDuProcessus()): GesteDExploration[] {
  const out: GesteDExploration[] = [];
  if (!refusDOuvrirLaCarte(s)) out.push({ libelle: t('exploration.carte'), gestes: [{ verbe: 'ouvrirLaCarte', args: [] }] });
  if (positionDuGroupe(s) && !s.travelPlan) out.push({ libelle: t('exploration.lieu'), gestes: [{ verbe: 'ouvrirLeLieu', args: [] }] });
  for (const o of offresDesHeros(s)) {
    out.push({ libelle: t('exploration.offre', { porteur: nomDe(garanti(s.party.find((h) => h.id === o.heroId), o.heroId, 'preneur de l’offre')), action: o.libelle }), gestes: [{ verbe: 'jouerAction', args: [o.heroId, o.actionId] }], ...(o.refus ? { refus: o.refus } : {}) });
  }
  const meneur = meneurDuMonde(s, cat);
  for (const h of marcheOuverte(s) ? s.party : []) {
    if (h === meneur || !estDebout(h, cat)) continue;
    out.push({ libelle: t('exploration.meneur', { heros: nomDe(h) }), gestes: [{ verbe: 'designerLeMeneur', args: [h.id] }] });
  }
  return out;
}

/** Les gestes d'exploration du groupe ; aucun hors exploration ; sans scène, ceux qui ne la lisent pas
 *  (`gestesSansScene`). */
export function gestesDExploration(s: Jeu & Partial<CatalogueDeLaPartie>): GesteDExploration[] {
  if (s.mode !== 'exploration') return [];
  const { scene, partyPos } = s;
  if (!scene) return gestesSansScene(s, catalogueDu(s));
  const visible = computeStateVisible(s);
  const cat = catalogueDu(s);
  const chemins = cheminsDuGroupe(scene, partyPos, s.party, cat);
  const out: GesteDExploration[] = [];
  const z = partyPos.z ?? 0;
  const duGroupe = aretesUtilisables({ scene, visible, controleur: partyPos, corps: meneurDuMonde(s, cat), activeZ: z, catalogue: cat });
  const porteFermee = refusDeLaPorte(s) !== null;
  for (const arete of aretesOffertes(duGroupe, gestesDeplacantsOuverts(s))) {
    if (arete.portail && porteFermee) continue;
    if (arete.portail?.verrous && !s.dialogue) { out.push(...gestesDuVerrou(s, arete.portail)); continue; }
    const geste = gesteDeLArete(s, arete);
    if (!geste) continue;
    const marche = geste.verbe === 'cliquerLaCase' ? marcheVers(s, chemins, geste.args[0]) : { gestes: [geste] };
    if (marche) out.push({ libelle: arete.libelle, gestes: marche.gestes });
  }
  if (!s.dialogue && !porteFermee) for (const p of portesDuMobile(s)) {
    if ('volets' in p) out.push(gesteDesVolets(s, p));
    else if (!('edge' in p) && p.verrous) out.push(...gestesDuVerrou(s, p).map((g) => ({ ...g, porte: p.porte })));
  }
  for (const a of marcheOuverte(s) ? atterrissagesDeSaut(scene, partyPos, optionsDeCheminDuGroupe(scene, partyPos, s.party, cat), cat) : []) {
    if (chemins.vers(a)?.length !== 2) continue;
    out.push({ libelle: t('exploration.saut', { x: a.x, y: a.y }), gestes: [{ verbe: 'cliquerLaCase', args: [a] }] });
  }
  for (const trig of scene.triggers) {
    if ((trig.camp ?? 'groupe') !== 'groupe' || s.flags[marqueDuDeclencheur(trig.id)]) continue;
    const sortie = flowEffects(trig.flow).find(estTransition);
    if (!sortie) continue;
    const marche = marcheVers(s, chemins, { x: trig.rect.x, y: trig.rect.y, z: trig.rect.z ?? 0 });
    if (marche) out.push({ libelle: t('exploration.sortie', { scene: sortie.scene.id }), gestes: marche.gestes });
  }
  for (const p of offresDExploration(s)) {
    for (const o of p.offres) {
      out.push({
        libelle: avecLeMontant(p.porteurLabel ? t('exploration.offre', { porteur: p.porteurLabel, action: o.label }) : o.label, o.prix?.montant),
        gestes: [{ verbe: 'jouerAction', args: [p.porteurId, o.id] }],
        ...(o.gate.ok ? {} : { refus: o.gate.reason }),
      });
    }
  }
  out.push(...gestesSansScene(s, cat));
  if (!gestesDeplacantsOuverts(s)) return out;
  const bordees = new Set(duGroupe.map((a) => `${a.cle}|${a.capacite}`));
  const ailleurs: (GesteDExploration & { pas: number; nom: string })[] = [];
  for (const { x, y } of casesADenivele(scene, z, cat)) {
    if (x === partyPos.x && y === partyPos.y) continue;
    for (const { arete, geste } of denivelesBordes({ scene, visible, controleur: { x, y, z }, activeZ: z, catalogue: cat })) {
      const cle = `${arete.cle}|${arete.capacite}`;
      if (bordees.has(cle)) continue;
      bordees.add(cle);
      const marche = marcheVers(s, chemins, arete.ancrage);
      if (marche) ailleurs.push({ libelle: t('exploration.ailleurs', { geste: arete.libelle, x, y }), gestes: [...marche.gestes, geste], pas: marche.pas, nom: arete.libelle });
    }
  }
  const plusProches = new Map<string, GesteDExploration>();
  for (const { libelle, gestes, nom } of ailleurs.sort((a, b) => a.pas - b.pas)) if (!plusProches.has(nom)) plusProches.set(nom, { libelle, gestes });
  return [...out, ...plusProches.values()];
}
