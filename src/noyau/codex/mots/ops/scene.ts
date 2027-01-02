/** Les phrases des ops : ce qui joue sur la carte. */
import { garanti } from '../../../../lib/garanti';
import type { GameOp } from '../../../../data/schemas/grammaire/mecanique/typesDesOps';
import { type Catalogue, coeurDeLaPartie } from '../../../../data/schemas/catalogue/catalogue';
import { deFormule, dimensionDite, humanizeFormula, humanizePerSL, metresParDR, quantiteParDRDite } from '../nombres';
import { deElide, listeEt, t } from '../../../../i18n';
import { avecSigne } from '../../../../lib/avecSigne';
import { refLabel, testSkillLabel } from '../../../../data/schemas/catalogue/libelles';
import { difficulteDuJet, humanizeFlow, precisionsDuJet } from '../flux';
import { humanizeCondition } from '../conditions';
import { CHAR_LABELS, type CharKey, libelleDeDifficulte } from '../../../../engine/types';
import { etatsNommes, mentionDeLObjetVise, traitOctroyeLisible, ouLesLibelles } from '../noms';
import type { PlayerText } from '../../../../i18n/playerText';
import { SERVITEUR_DIVIN } from '../../../../engine/ops/contexte';
import { ARG_TEMPLATE } from '../../../../engine/indiceDeLInstance';
import { libelleDeValeur } from '../../../../data/schemas/grammaire/meta';
import { champsRevelesSchema, natureDesLieuxSchema, zoneShapeSchema } from '../../../../data/schemas/grammaire/mecanique/valeursDOp';
import { domainCircumstanceSchema } from '../../../../data/schemas/grammaire/valeurs/circonstances';
import { pendant } from '../portees';
import { traitLisible } from '../../../../engine/traits/dispatch';
import { type MotsDesOps, humanizeOp } from '../../humanize';
import { deplacementDuVortex } from '../../../../data/schemas/catalogue/effectTables';
import { formatDice } from '../../../../engine/dice';
import { formatSpellDuration } from '../../../../engine/spellRangeFormat';
import { findWhirlpool } from '../../../../engine/seaPerils';
import { cielPose, libelleDuCiel } from '../../../../engine/ciel';
import { axeDuCielSchema } from '../../../../data/schemas/grammaire/valeurs/meteo';
import { exposureLevelSchema } from '../../../../data/schemas/grammaire/valeurs/enums';

/** Ce dont son lanceur dirige une zone, à défaut du hasard (`ouHasard`) ou seul. HEPG 46 l.133, l.243 */
function zoneDirigee({ metres, pendantRounds, auxRoundsAjoutes, balayage, effects }: NonNullable<NonNullable<Extract<GameOp, { op: 'zone' }>['vortex']>['dirige']>, ouHasard: boolean, cat: Catalogue): string {
  const n = humanizeFormula(typeof metres === 'object' && 'sides' in metres ? { dice: metres } : metres, cat);
  return metres === 0 ? t('codex.op.zone.dirigee.surPlace') : t(ouHasard ? 'codex.op.zone.dirigee.ouHasard' : auxRoundsAjoutes ? 'codex.op.zone.dirigee.auxRoundsAjoutes' : 'codex.op.zone.dirigee', { n })
    + (pendantRounds === undefined ? '' : t('codex.op.zone.dirigee.pendant', { n: humanizeFormula(pendantRounds, cat), compte: Number(pendantRounds) })) + (balayage ? t('codex.op.zone.dirigee.balayage') : '') + (effects ? t('codex.op.zone.dirigee.effets', { effet: humanizeFlow(effects, [], cat) }) : '');
}

/** Le temps qu'une zone change à la ronde. HEPG 46 l.135 */
const cielAlentourDit = ({ metres, ...axes }: NonNullable<Extract<GameOp, { op: 'zone' }>['cielAlentour']>): string => t('codex.op.zone.cielAlentour', {
  metres, axes: (['visibilite', 'vent'] as const).flatMap((axe) => (axes[axe] ? [t(`codex.op.zone.cielAlentour.${axe}`, { n: avecSigne(axes[axe]) })] : [])).join(', '),
});

/** La barrière d'une zone : ses sens, sa Condition et le Test qui la franchit. */
const barriereDite = (b: NonNullable<Extract<GameOp, { op: 'zone' }>['barriere']>, cat: Catalogue): string =>
  t(b.deuxSens ? 'codex.op.zone.barriere.deuxSens' : 'codex.op.zone.barriere')
  + (b.test ? t('codex.op.zone.barriere.test', { test: testSkillLabel(b.test, cat) ?? t('codex.flow.unTest') }) : '')
  + (b.reussite ? t('codex.op.zone.barriere.reussite', { effet: humanizeFlow(b.reussite, [], cat) }) : '')
  + (b.echec ? t('codex.op.zone.barriere.echec', { effet: humanizeFlow(b.echec, [], cat) }) : '')
  + (b.when ? t('codex.op.zone.barriere.si', { condition: humanizeCondition(b.when, [], false, cat) }) : '');

/** Ce qu'une invocation change au profil de sa créature : les Caractéristiques et le Mouvement tirés du lanceur, les Traits ajoutés. */
function profilDInvocation(o: Extract<GameOp, { op: 'summon' }>, cat: Catalogue): string {
  const profil = [
    ...Object.entries(o.characteristics ?? {}).map(([k, f]) => t('codex.op.invocation.caracteristique', { nom: CHAR_LABELS[k as CharKey], valeur: typeof f === 'number' ? String(f) : t('codex.op.invocation.duLanceur', { valeur: humanizeFormula(f, cat) }) })),
    ...(o.movement ? [t('codex.op.invocation.mouvement')] : []),
    ...(o.acquis ? [t('codex.op.invocation.acquis')] : []),
    ...(o.perceptionDe ? [t('codex.op.invocation.perception', { nom: refLabel('skills', o.perceptionDe, undefined, cat) })] : []),
  ];
  const traits = [...(o.facultatifs ?? []), ...(o.addTraits ?? [])].map(({ indiceParDR, ...trait }: NonNullable<typeof o.addTraits>[number]) => `${traitOctroyeLisible({ op: 'grantTrait', trait }, humanizeFormula, cat)}${indiceParDR ? ` (${humanizePerSL(indiceParDR, cat)})` : ''}`);
  return `${profil.length ? ` ; ${profil.join(', ')}` : ''}${traits.length ? t('codex.op.invocation.traits', { traits: traits.join(', ') }) : ''}`;
}

/** Ce qui retient une créature invoquée, et ce qui lui en coûte ou l'y ramène. */
const laisseDite = ({ metres, autour, sursis, retour }: NonNullable<Extract<GameOp, { op: 'summon' }>['laisse']>, cat: Catalogue): string =>
  t(`codex.op.invocation.laisse.${autour}`, { n: humanizeFormula(metres, cat) })
  + (sursis === undefined ? '' : t('codex.op.invocation.laisse.sursis', { n: humanizeFormula(sursis, cat), compte: Number(sursis) })) + (retour ? t('codex.op.invocation.laisse.retour') : '');

/** Le nom de ce qu'une op `summon` invoque. */
const nomDeLInvoque = (o: Extract<GameOp, { op: 'summon' }>, cat: Catalogue): PlayerText =>
  (o.creature.id === SERVITEUR_DIVIN ? t('codex.op.invocation.serviteur') : o.creature.id === ARG_TEMPLATE ? t('codex.op.invocation.duRituel') : refLabel('creatures', { id: o.creature.id }, undefined, cat));

/** Ce que l'op `reveler` dit, et à qui. */
function revelation(o: Extract<GameOp, { op: 'reveler' }>, cat: Catalogue): string {
  const champs = listeEt((o.champs ?? []).map((c) => libelleDeValeur(champsRevelesSchema, c))), n = humanizeFormula(o.radiusM ?? 0, cat);
  const ou = o.radiusM === undefined ? t('codex.op.reveler.zone') : t('codex.op.reveler.rayon', { n });
  const complete = (fait: string, ...ajouts: ((fait: string) => string | false)[]): string => ajouts.reduce((f, ajout) => ajout(f) || f, fait);
  switch (o.quoi) {
    case 'personne': return complete(o.count === undefined ? t('codex.op.reveler.personne', { champs }) : t('codex.op.reveler.personne.nombre', { champs, n: humanizeFormula(o.count, cat) }),
      (fait) => o.a === 'cible' && t('codex.op.reveler.a.cible', { fait }), (fait) => o.a === 'groupe' && t('codex.op.reveler.a.groupe', { fait }));
    case 'presences': return complete(t(o.parmi ? 'codex.op.reveler.presences.parmi' : 'codex.op.reveler.presences', { ou, condition: o.parmi ? humanizeCondition(o.parmi, [], false, cat) : '' }),
      (fait) => o.enVue === true && t('codex.op.reveler.presences.enVue', { fait }), (fait) => o.champs !== undefined && t('codex.op.reveler.presences.champs', { fait, champs }));
    case 'direction': return t(o.vers === 'cible' ? 'codex.op.reveler.direction.cible' : o.vers === 'objetPerdu' ? 'codex.op.reveler.direction.objetPerdu' : 'codex.op.reveler.direction');
    case 'objet': return o.champs ? o.champs.map((c) => t(c === 'fabrication' ? 'codex.op.reveler.objet.fabrication' : 'codex.op.reveler.objet.danger')).join(', ') : t('codex.op.reveler.objet');
    case 'objets': return complete(t('codex.op.reveler.objets', { ou, objets: o.cibleObjet ? mentionDeLObjetVise(o.cibleObjet, cat) : '' }),
      (fait) => o.durationRounds !== undefined && t('codex.op.reveler.objets.duree', { fait, rounds: humanizeFormula(o.durationRounds, cat), compte: Number(o.durationRounds) }));
    case 'lieux': return t('codex.op.reveler.lieux', { n, nature: libelleDeValeur(natureDesLieuxSchema, o.nature ?? 'naturels') });
    case 'parole': case 'tempetes': return t(`codex.op.reveler.${o.quoi}`);
    case 'passages': return t('codex.op.reveler.passages', { n });
    case 'mort': return o.radiusM === undefined ? t('codex.op.reveler.mort', { champs }) : t('codex.op.reveler.morts', { champs, n, mois: humanizeFormula(o.count ?? 1, cat) });
    case 'maladies': case 'objetsMagiques': return t(`codex.op.reveler.${o.quoi}`);
    case 'meteo': return t('codex.op.reveler.meteo', { n: humanizeFormula(o.count ?? 1, cat), compte: Number(o.count ?? 1) });
    case 'indice': return t('codex.op.reveler.indice', { n: humanizeFormula(o.count ?? 1, cat), compte: Number(o.count ?? 1) });
  }
}

export const MOTS_DE_LA_SCENE = {
  phenomene: (o, cat) => {
    const noms = (ids: readonly string[]) => listeEt(ids.map((id) => refLabel('arcanePhenomena', { id }, undefined, cat)));
    const clauses = [
      ...(o.remove ? [t('codex.op.phenomene.retire', { phenomenes: noms(o.remove) })] : []),
      ...(o.pose ? [t('codex.op.phenomene.pose', { phenomene: noms([o.pose.id]) })
        + (o.pose.dr === undefined ? '' : t('codex.op.phenomene.dr', { dr: humanizeFormula(o.pose.dr, cat) }))
        + (o.pose.ventsDeMagie ? t('codex.op.phenomene.vents', { vents: listeEt(o.pose.ventsDeMagie.map((id) => refLabel('domains', { id }, undefined, cat))) }) : '')] : []),
      ...(o.fluxSansMaitre ? [t('codex.op.phenomene.fluxSansMaitre')] : []),
      ...(o.circonstance ? [t('codex.op.phenomene.circonstance', { circonstance: libelleDeValeur(domainCircumstanceSchema, o.circonstance) })] : []),
      ...(o.neutralise ? [t('codex.op.phenomene.neutralise', { phenomenes: noms(o.neutralise) })] : []),
    ];
    return listeEt(clauses) + (o.auLieu ? t('codex.op.phenomene.auLieu') : '') + (o.aDemeure ? t(o.voisin ? `codex.op.phenomene.voisin.${o.voisin.sens}` : 'codex.op.phenomene.aDemeure') : '')
      + (o.dansJours === undefined ? '' : t('codex.op.phenomene.dansJours', { n: humanizeFormula(o.dansJours, cat) })) + pendant(o, cat);
  },
  lierLaBete: (o, cat) => t('codex.op.lierLaBete', { trait: traitLisible(o.trait, undefined, cat) }),
  naitreLeFamilier: (o, cat) => o.creation ? t('codex.op.naitreLeFamilier.creature', {
    creature: refLabel('creatures', o.creation.creature, undefined, cat), domaine: refLabel('domains', o.creation.domain, undefined, cat),
    traits: o.creation.traits.map((x) => ` ; ${traitLisible(x, undefined, cat)}`).join(''),
  }) : t('codex.op.naitreLeFamilier'),
  desapprendreLeTrait: (o, cat) => t('codex.op.desapprendreLeTrait', { trait: traitLisible(o.trait, undefined, cat) }),
  aLAutreEnSelle: (o, cat) => t(`codex.op.aLAutreEnSelle.${o.who}`, { effet: humanizeFlow(o.flow, [], cat) }),
  soulever: (o, cat) => t('codex.op.soulever', { m: o.metres })
    + (o.max === undefined ? '' : t('codex.op.soulever.max', { m: o.max }))
    + (o.attireA === undefined ? '' : t('codex.op.soulever.lanceur', { m: o.attireA }))
    + (o.tantQueEtat ? t('codex.op.soulever.etat', { etat: refLabel('etats', o.tantQueEtat, undefined, cat) }) : ''),
  oups: () => t('codex.op.maladresse'),
  incantationImparfaite: (o) => t(`codex.op.incantationImparfaite.${o.gravite}`),
  push: (o, cat) => {
    const { impact } = o;
    const collision = impact
      ? t(`codex.op.poussee.${impact.personnages ? 'collision' : 'obstacle'}${impact.damage === 'distance' ? '.distance' : ''}` as const, {
        degats: impact.damage === 'distance' ? '' : humanizeFormula(impact.damage, cat), compte: Number(impact.damage),
      }) + (impact.attaque ? t('codex.op.poussee.attaque') : '')
      : o.renverse ? t('codex.op.poussee.renverse') : '';
    if (o.versTerrain) return t('codex.op.poussee.terrain', { terrain: refLabel('terrains', o.versTerrain, undefined, cat).toLowerCase(), n: humanizeFormula(o.metres, cat) });
    if (o.direction === 'lanceur') return t('codex.op.poussee.lanceur', { distance: deFormule(o.metres, cat), parDR: metresParDR(o.parDR, cat), collision });
    return t('codex.op.poussee', {
      distance: deFormule(o.metres, cat), parDR: metresParDR(o.parDR, cat), collision,
      direction: o.direction === undefined ? '' : o.direction === 'auChoix' || o.direction === 'auHasard' || o.direction === 'versLePlusProche' || o.direction === 'courant' || o.direction === 'auChoixAChaqueFois' ? t(`codex.op.poussee.${o.direction}`) : t('codex.op.poussee.direction', { direction: t(`incantation.direction.${o.direction}`) }),
    }) + (o.retenuPar ? t('codex.op.poussee.retenu', { car: CHAR_LABELS[o.retenuPar] }) : '');
  },
  teleport: (o, cat) => t(o.terrain ? 'codex.op.teleportation.terrain' : 'codex.op.teleportation', { n: humanizeFormula(o.metres, cat), parDR: metresParDR(o.parDR, cat) })
    + (o.depuisLeLanceur ? t('codex.op.teleportation.lanceur') : '')
    + (o.auRoundSuivant ? t('codex.op.teleportation.round.suivant') : '')
    + (o.survolM === undefined ? '' : t('codex.op.teleportation.survol', { n: humanizeFormula(o.survolM, cat) }))
    + (o.terrainsFermes ? t('codex.op.teleportation.fermes', { terrains: ouLesLibelles('terrains', o.terrainsFermes, cat) }) : '')
    + (o.devie ? t('codex.op.teleportation.devie', { sujet: `${deElide(testSkillLabel(o.devie, cat) ?? '')}${precisionsDuJet(o.devie, [], cat)}` }) : '')
    + (o.surLOccupant ? t('codex.op.teleportation.place', { n: o.surLOccupant.recul, etats: etatsNommes(o.surLOccupant.etats, cat) }) : '')
    + (o.surLesEngages ? t(`codex.op.teleportation.engages${o.surLesEngages.depart && o.surLesEngages.arrivee ? '' : o.surLesEngages.depart ? '.depart' : '.entree'}`, { etats: etatsNommes(o.surLesEngages.etats, cat) }) : '')
    + (o.auxDeuxBouts ? t('codex.op.teleportation.autour', { n: humanizeFormula(o.auxDeuxBouts.radiusM, cat), test: testSkillLabel(o.auxDeuxBouts.test, cat) ?? '', ops: o.auxDeuxBouts.echec.map((op) => humanizeOp(op, cat)).join(', ') }) : ''),
  donnerUnOrdre: (o, cat) => t(o.count === undefined ? 'codex.op.donnerUnOrdre' : 'codex.op.donnerUnOrdre.nombre', { n: o.count === undefined ? '' : humanizeFormula(o.count, cat) }) + (o.once ? t('codex.op.donnerUnOrdre.uneFois') : ''),
  deplacerLaZone: (o) => o.entendueAM !== undefined ? t('codex.op.deplacerLaZone.entendue', { n: o.entendueAM }) : t('codex.op.deplacerLaZone'),
  detournerLeSort: (o, cat) => t(`codex.op.detournerLeSort.${o.par}`, { puis: o.puis ? t('codex.op.detournerLeSort.puis', { flow: humanizeFlow(o.puis, [], cat) }) : '' }),
  retirerDuJeu: (o, cat) => t('codex.op.retirerDuJeu', {
    terme: o.jusqua ? t(`codex.op.retirerDuJeu.${o.jusqua}`) : t(o.durationRounds === undefined ? 'codex.op.retirerDuJeu.duree.autre' : 'codex.op.retirerDuJeu.duree.round', { n: humanizeFormula(o.durationRounds ?? o.durationHours ?? 0, cat), compte: Number(o.durationRounds ?? o.durationHours ?? 0) }),
    retour: (o.retour ? t('codex.op.retirerDuJeu.retour', { flow: humanizeFlow(o.retour, [], cat) }) : '') + (o.siLanceurMort ? t('codex.op.retirerDuJeu.siLanceurMort', { flow: humanizeFlow(o.siLanceurMort, [], cat) }) : ''),
  }),
  summon: (o, cat) => `${t('codex.op.invocation', { n: humanizeFormula(o.count, cat), nom: nomDeLInvoque(o, cat) })}${o.aDistance != null ? t('codex.op.invocation.aDistance', { n: humanizeFormula(o.aDistance, cat) }) : ''}${o.envers ? t('codex.op.invocation.envers', { psy: refLabel('psychologies', o.envers, undefined, cat) }) : ''}${o.countParDR ? ` (${humanizePerSL(o.countParDR, cat)})` : ''}${profilDInvocation(o, cat)}${o.camp && o.camp !== 'lanceur' ? t(`codex.op.invocation.${o.camp}`) : ''}${o.conduite === 'soi' ? t('codex.op.invocation.soi') : ''}${o.etats ? t('codex.op.invocation.etat', { etats: etatsNommes(o.etats, cat) }) : ''}${o.dureeDouble ? t('codex.op.invocation.dureeDouble', { condition: humanizeCondition(o.dureeDouble, [], false, cat) }) : ''}${o.dansLaZone ? t('codex.op.invocation.dansLaZone', { sort: refLabel('spells', o.dansLaZone, undefined, cat) }) : ''}${o.demeure ? t('codex.op.invocation.demeure') : ''}${o.traitsSuspendus ? t('codex.op.invocation.traitsSuspendus', { traits: o.traitsSuspendus.map((id) => refLabel('traits', { id }, undefined, cat)).join(', ') }) : ''}${o.empoigne ? t('codex.op.invocation.empoigne') : ''}${o.engage ? t('codex.op.invocation.engage') : ''}${o.poste ? t('codex.op.invocation.poste') : ''}${o.laisse ? laisseDite(o.laisse, cat) : ''}${o.ciblesDistinctes ? t('codex.op.invocation.ciblesDistinctes') : ''}${o.corps ? t('codex.op.invocation.corps') : ''}`,
  zone: (o, cat) => {
    const { mouvements, dirige, auPoint, horde, evite, count: nombre, petits, duration: duree } = o.vortex ?? {};
    const dirigee = dirige ? zoneDirigee(dirige, !!mouvements, cat) : '';
    const ciel = o.cielAlentour ? cielAlentourDit(o.cielAlentour) : '';
    const deVue = o.quiLaVoit ? t('codex.op.zone.quiLaVoit', { effet: humanizeFlow(o.quiLaVoit, [], cat) }) : '';
      const deLoin = o.quiLEntend ? t('codex.op.zone.quiLEntend', { n: o.entendueAM!, effet: humanizeFlow(o.quiLEntend, [], cat) }) : '';
    if (mouvements) {
      const deplacement = deplacementDuVortex(mouvements, cat);
      return t(`codex.op.zone.vortex${auPoint ? '.auPoint' : ''}${nombre ? '.nombre' : ''}`, {
        n: nombre ?? 1, des: formatDice(deplacement.distance), test: deplacement.test ? t('codex.op.zone.vortex.test', { test: `${testSkillLabel(deplacement.test, cat) ?? t('codex.flow.unTest')}${difficulteDuJet(deplacement.test, [], cat)}` }) : '',
        petits: petits ? t('codex.op.zone.vortex.supplement', { n: quantiteParDRDite(petits.count, cat), max: petits.max, metres: petits.jusquA, degats: petits.damage }) : '',
      }) + dirigee + (duree ? t('codex.op.zone.vortex.duree', { duree: formatSpellDuration(duree) }) : '') + (horde ? t('codex.op.zone.vortex.horde') : '') + (evite ? t('codex.op.zone.vortex.evite', { etats: etatsNommes(evite, cat) }) : '') + deVue + ciel;
    }
    return t('codex.op.zone', { forme: libelleDeValeur(zoneShapeSchema, o.shape), taille: deFormule((o.shape === 'wall' ? o.longueurM : o.radiusM) ?? 2, cat), parDR: metresParDR(o.longueurParDR, cat) })
      + (o.largeurM === undefined ? '' : t('codex.op.zone.largeur', { n: humanizeFormula(o.largeurM, cat) })) + (o.hauteurM ? t('codex.op.zone.hauteur', { n: dimensionDite(o.hauteurM, cat) }) : '') + (o.dansLAxe ? t('codex.op.zone.dansLAxe') : '')
        + (o.courbeDeg === undefined ? '' : t('codex.op.zone.courbe', { n: humanizeFormula(o.courbeDeg, cat) })) + (o.ouvertures === undefined ? '' : t('codex.op.zone.ouvertures', { n: humanizeFormula(o.ouvertures, cat) }))
      + (o.durationHours === undefined ? '' : t('codex.op.zone.heures', { n: humanizeFormula(o.durationHours, cat) })) + (o.permanentSi ? t('codex.op.zone.permanentSi', { condition: humanizeCondition(o.permanentSi, [], false, cat) }) : '')
      + (o.structure ? t('codex.op.zone.structure', { nom: refLabel('structures', o.structure, undefined, cat) }) : '') + (o.portes ? t('codex.op.zone.portes') : '') + (o.chasse ? t('codex.op.zone.chasse') : '') + (o.abri ? t('codex.op.zone.abri') : '')
      + (o.sol?.terrain ? t('codex.op.zone.sol', { nom: refLabel('terrains', o.sol.terrain, undefined, cat) }) : '') + (o.sol?.sur ? t('codex.op.zone.sol.sur', { nom: refLabel('terrains', o.sol.sur, undefined, cat) }) : o.sol?.surEau ? t('codex.op.zone.sol.surEau') : '') + (o.sol?.apresRounds ? t('codex.op.zone.sol.apres', { n: o.sol.apresRounds }) : '') + (o.sol?.hauteurM ? t('codex.op.zone.elevation', { n: dimensionDite(o.sol.hauteurM, cat) }) : '')
      + (o.count === undefined ? '' : t('codex.op.zone.nombre', { n: humanizeFormula(o.count, cat) })) + dirigee + (o.expulse ? t('codex.op.zone.expulse') : '')
      + (o.duLanceur ? t('codex.op.zone.duLanceur', { effet: humanizeFlow(o.duLanceur, [], cat) }) : '') + deVue + deLoin + (o.jumelle ? t('codex.op.zone.jumelle') : '')
      + (o.onCross ? t(o.franchit ? `codex.op.zone.traversee.${o.franchit}` : 'codex.op.zone.traversee', { effet: humanizeFlow(o.onCross, [], cat) }) : '') + (o.franchitAuDelaDe ? t(`codex.op.zone.franchitAuDelaDe.${o.franchitAuDelaDe}`) : '')
      + (o.perRound ? t(o.parRoundDes ? `codex.op.zone.parRound.${o.parRoundDes}` : 'codex.op.zone.parRound', { effet: humanizeFlow(o.perRound, [], cat) }) : '')
      + (!o.lumiere ? '' : o.lumiere === 'tenebres' ? t('codex.op.zone.tenebres') : t('codex.op.zone.lumiere', { n: humanizeFormula(o.lumiere.radiusM, cat) }))
      + (o.tourbillon ? t('codex.op.zone.tourbillon', { tourbillon: garanti(findWhirlpool(o.tourbillon.id, cat), o.tourbillon.id, 'tourbillon').label }) : '')
      + (o.vueMaxM === undefined ? '' : t('codex.op.zone.vueMaxM', { n: humanizeFormula(o.vueMaxM, cat) }))
      + (o.passive ? t('codex.op.zone.passif', { ops: o.passive.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
      + (o.passiveDesPris ? t('codex.op.zone.passifDesPris', { ops: o.passiveDesPris.map((op) => humanizeOp(op, cat)).join(' ; ') }) : '')
      + (o.barriere ? barriereDite(o.barriere, cat) : '') + (o.who ? t('codex.op.zone.qui', { condition: humanizeCondition(o.who, [], false, cat) }) : '') + ciel;
  },
  empriseDeLOccupant: (o, cat) => t('codex.op.empriseDeLOccupant', { skill: refLabel('skills', o.skill, undefined, cat), n: o.value, difficulte: libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat)), heures: o.heures, sorts: o.spells, bruit: o.bruit }),
  sortDeLOccupant: (o, cat) => t('codex.op.sortDeLOccupant', { n: o.value, sorts: o.parmi.map((p) => t(`codex.op.sortDeLOccupant.${p.target}`, { sort: refLabel('spells', p.spell, undefined, cat) })).join(', ') }),
  altitude: (o, cat) => o.m === undefined ? t('codex.op.altitude.lanceur') : t('codex.op.altitude', { n: humanizeFormula(o.m, cat) }),
  remonterEnSurface: () => t('codex.op.remonterEnSurface'),
  meteoImposee: (o, cat) => t(o.jours !== undefined ? 'codex.op.meteoImposee' : o.heures === undefined ? 'codex.op.meteoImposee.ciel.minutes' : 'codex.op.meteoImposee.ciel', {
    meteo: [
      ...(o.meteo ? [libelleDuCiel(cielPose(o.meteo), cat)] : []),
      ...(o.auChoix ? [t('codex.op.meteoImposee.auChoix', { axes: o.auChoix.map((axe) => libelleDeValeur(axeDuCielSchema, axe)).join(', ') })] : []),
      ...(o.ventInverse ? [t('codex.op.meteoImposee.ventInverse')] : []),
    ].join(', '),
    n: humanizeFormula(o.jours ?? o.heures ?? o.minutes ?? 0, cat), compte: Number(o.jours ?? o.heures ?? o.minutes ?? 0),
  }),
  porteDuDecor: (o, cat) => o.geste !== 'deverrouiller' ? t(`codex.op.porteDuDecor.${o.geste}`)
    : t('codex.op.porteDuDecor.deverrouiller', { n: humanizeFormula(o.count ?? 1, cat), compte: Number(o.count ?? 1) }) + (o.saufMagique ? t('codex.op.porteDuDecor.saufMagique') : ''),
  bruit: () => t('codex.op.bruit'),
  feuDuDecor: (o) => t(`codex.op.feuDuDecor.${o.geste}`) + (o.influence ? t('codex.op.feuDuDecor.influence', { degre: libelleDeValeur(exposureLevelSchema, o.influence) }) : '') + (o.max ? t('codex.op.feuDuDecor.max', { n: o.max }) : '') + (o.portes ? t('codex.op.feuDuDecor.portes') : '') + (o.abritees ? t('codex.op.feuDuDecor.abritees') : '') + (o.inextinguible && (o.geste === 'allumer' || o.geste === 'eteindre') ? t(`codex.op.feuDuDecor.inextinguible.${o.geste}`) : ''),
  agrandirLeDecor: (o) => t('codex.op.agrandirLeDecor', { n: o.facteur }),
  reveler: (o, cat) => revelation(o, cat),
  concevoir: () => t('codex.op.concevoir'),
  poserLEtatDuLieu: (o, cat) => t(`codex.op.poserLEtatDuLieu.${o.etatDuLieu}`, { duration: t(`codex.op.poserLEtatDuLieu.${o.duration.unite}`, { n: humanizeFormula(o.duration.n, cat) }) }),
} satisfies Partial<MotsDesOps>;
