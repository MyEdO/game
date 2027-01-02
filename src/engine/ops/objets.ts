
import type { ApplicationDOps, JoueursDOps, OpDe } from './application';
import { objetTenu, weaponItem } from '../items/gabarit';
import { planterLAbri } from '../abriPlante';
import { bourseBrass, reunirLesBourses, setBourseBrass } from '../bourse';
import { armeDeLaMain, estUneVraieArme, ganteletRetient, recomputeLoadout, uidDArme } from '../items/armesDuPorteur';
import {
  ajouterUneDose,
  durationFromCtx,
  durationFromOp,
  dureeDeclaree,
  formuleDuCtx,
  minuteDeFin,
  poserUnPorteur,
  reprendreAuTerme,
  sansDuree,
  stampSource,
} from './contexte';
import type { Duration } from '../duration';
import { garanti } from '../../lib/garanti';
import { detruireLArmeTenue, lacherLaTenue, objetEtContenu, quitterLePort, retirerLePoste } from '../items/lacher';
import type { Id } from '../../data/schemas/grammaire/ref';
import { bouclierQuiCompte, estUnObjetMagique, qualiteSuperflue, vaALObjet } from '../qualities/dispatch';
import { LOCALISATIONS_DE_COUP, mainDuBras } from '../localisations';
import { armourPhysiqueAt, armurePorteeDe, paUnParUn } from '../armourBypass';
import { aRetirer, armeAEnchanter, armesAEnchanter, armuresARajuster, choixDeLaQualite, entreeSansObjet, objetsPerdus } from './sansObjet';
import { type Applique, type ObjetTenu, faitDArgent, faitDuPret, faitDObjet, faitDePossession, nomDeSource, objetPossede, sourceDuLot } from '../faits';
import { tableTotale } from '../../lib/tableTotale';
import {
  isolerDuLot,
  maintenirLesPieces,
  multiplierLeLot,
  objetLePlusPrecieux,
  objetsAPerdre,
  objetsAPrix,
  poserLEtatDeLObjet,
  prisesEntieres,
  retirerLesUnites,
  unitesDUnAchat,
  unitesDeLObjet,
  valeurDUnAchat,
  valeurDeLObjet,
  enMetal,
} from '../items/inventaire';
import { aRetenir, bourseARetenir, EFFET_DU_DEPOT } from '../items/saisie';
import { mainLibrePour, prendreEnMain, recevoirEnMainLibre, recevoirLObjet } from '../items/reception';
import { type ChoixDOp, estOpAChoix, resoudreLeChoixDOp } from '../opAChoix';
import { dataLabel } from '../../data/schemas/dataLabel';
import {
  armureAUser,
  armuresAUser,
  damageArmour,
  consumerLObjet,
  detruireLObjetVise,
  detruireLesPieces,
  reduireDeMoitie,
  champsDeLaMatiere,
  enVersionMetallique,
  endommagerLEquipementPorte,
  objetsDissous,
  userLArmure,
  viderLesContenants,
} from '../items/usure';
import { armeADetruire, ciblesTombees, desDeclaresDe, munitionDesQualites } from '../faitsDOp';
import { reprendreLObjet } from '../repair';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { armeTenueDe, casesDeMain } from '../items/lots';
import { isWearable, seMetEnUsage } from '../items/port';
import { objetSourceDeLArme } from '../weaponLoad';
import { daterLesIngredients } from '../brassage';
import { giveTrappingLabel, itemFromGive, itemLabel, leverDeLExemplaire } from '../items/don';
import { contexteDeNaissanceDObjet, fixeeALaMain } from '../items/naissance';
import { formatMoney, fromBrass } from '../money';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { EFFET_DU_PRET, type Pret, effetsAuPret, pretDe } from '../dettes';
import { partsAuChoix, qualitesAuChoix } from '../qualities/craftEconomy';
import { qualityRefLabel, refLabel as libelleDeRef } from '../../data/schemas/catalogue/libelles';
import { tablesDuTirage } from '../traitOctroye';
import { MINUTES_PER_DAY } from '../clock';
import { type Combatant, type ItemInstance, MAINS, type QualityInstance, effectRef, locationLabel } from '../types';
import { avecLaQualite, qualityInstance } from '../../data/schemas/catalogue/objets';
import { revelerLeDefaut } from '../defautDeRune';
import { effectiveSize } from '../size';
import { objetsAuMonde } from '../capabilities';
import { refusDOter } from '../items/mecanisme';
import { applyActiveEffect } from '../effetsActifs';
import { removeActiveEffects } from '../conditions';
import { postesDeLaFamille } from '../coque';
import { slBonus } from '../formule';
import { type ChampDuGrimoire, ecrireLeGrimoire } from '../grimoire';
import { tirerLeSort } from '../lecture';
import { cibleTiree } from '../../data/schemas/catalogue/obsessions';
import { armeNaturelleAccordee } from '../items/mainsNues';
import { norm } from '../../lib/normalize';
import { formeParDefaut } from '../magic';
import { armeAuProfilDeLaForme, equipConjuredWeapon, specDArmeInvoquee } from '../conjuredWeapons';
import { sauvegardeImperdable, solideSaveThreshold } from '../weaponDamage';
import { D10_AU_MOINS, seuilAtteint } from '../traits/dispatch';
import { poseeSurLInconnu } from '../items/connaissance';

type OpDeMarque = OpDe<'prixFeint' | 'horsDuMonde'>;
const marquerLObjetEnJeu = (o: OpDeMarque, { target, ctx, cat, sujets, appliquer, objetsEnJeu }: ApplicationDOps) => {
  if (o.op === 'horsDuMonde' && o.reprendre) {
    for (const it of (target.items ?? []).filter((i) => i.horsDuMonde?.sort === ctx.sourceSpellId)) {
      delete it.horsDuMonde;
      if (!it.inside) appliquer({ op: o.op, reprendre: true }, undefined, objetTenu(it));
    }
    reunirLesBourses(target);
    recomputeLoadout(target, cat);
    return;
  }
  const duree = durationFromOp(o, ctx, sujets);
  const jusquA = minuteDeFin(duree, ctx);
  const echeance = jusquA === undefined ? {} : { jusquA };
  for (const objet of objetsEnJeu()) {
    const dureeDuSort: Duration = jusquA === undefined ? duree : { scale: 'clock', until: jusquA };
    if (o.op === 'prixFeint') {
      const facteur = Math.max(0, formuleDuCtx(o.facteur, sujets, ctx));
      objet.prixFeint = { facteur, ...echeance, ...(o.reperage ? { reperage: o.reperage } : {}) };
      appliquer({ op: o.op, facteur }, dureeDuSort, objetTenu(objet));
    } else {
      const sort = garanti(ctx.sourceSpellId, o.op, 'sort qui range l’objet');
      for (const it of objetEtContenu(target, objet)) it.horsDuMonde = { sort, ...echeance, ...(o.fin ? { rendu: true } : {}), ...(o.reprise ? { parLeSort: true } : {}) };
      quitterLePort(target, objet);
      appliquer({ op: o.op }, dureeDuSort, objetTenu(objet));
    }
  }
  recomputeLoadout(target, cat);
};

/** Les objets, l'argent et les armes. */
export const OPS_DES_OBJETS = {
  ap: (o, { target, ctx, cat, ref, sujets, sortie, appliquer }) => {
    // Signe PRÉSERVÉ : un `amount` négatif RETIRE des PA (VDM 28-33). Le plancher 0 est celui du TOTAL,
    // appliqué par `effectiveArmourAt` — jamais à la pose.
    // CRB 021 l.592 ; CRB 087 l.38
    const bouclier = typeof o.amount === 'object' && 'paDuBouclier' in o.amount ? bouclierQuiCompte(ref, undefined, 'melee', cat) : undefined;
    const n = bouclier?.pa ?? formuleDuCtx(o.amount, sujets, ctx);
    const { localisation: loc } = o;
    if (loc && bouclier?.localisations && !bouclier.localisations.includes(loc)) return;
    const lieux = o.surLArmure ? LOCALISATIONS_DE_COUP.filter((l) => (o.armure === undefined ? armourPhysiqueAt(target, l, cat) : armurePorteeDe(target, l, o.armure, cat)) > 0) : loc ? [loc] : bouclier?.localisations;
    if (lieux && !lieux.length) { sortie.push(entreeSansObjet(target, { op: 'ap' })); return; }
    const dur = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0, duration: dur, ...(lieux ? { apAt: tableTotale(lieux, () => n) } : { apAll: n }),
      ...(o.noDeviation ? { noDeviation: true } : {}), ...(o.attackType || o.matiere ? { apContre: { ...(o.attackType ? { type: o.attackType } : {}), ...(o.matiere ? { matiere: o.matiere } : {}) } } : {}),
      ...(o.nonCumules ? { apNonCumules: true } : {}),
    });
    const { localisation: _loc, durationRounds: _rounds, jusquALaFinDuProchainTour: _tour, ...charge } = o;
    if (lieux) for (const lieu of lieux) appliquer({ ...charge, amount: n, localisation: lieu }, dur);
    else appliquer({ ...charge, amount: n }, dur);
  },
  objetPerdu: (o, { target, ctx, cat, sortie, emettre, uidsEnJeu, lecteurDe, applyOps }, rang) => {
    if (o.objet !== undefined) {
      if (!target.items?.some((i) => i.uid === o.objet)) return;
      const pris = isolerDuLot(target, o.objet, ctx.idNeuf, cat);
      if (!o.aLaTire) consumerLObjet(target, pris.uid, sortie, sourceDuLot(ctx), cat);
      else {
        retirerLesUnites(target, { [pris.uid]: 1 }, sortie, sourceDuLot(ctx), cat);
        const voleur = garanti(ctx.caster, o.op, 'auteur qui reçoit l’objet');
        recevoirLObjet(voleur, { ...pris, inside: undefined }, cat);
        emettre(voleur, faitDePossession(voleur, objetPossede(pris, cat), unitesDeLObjet(pris)));
      }
      return;
    }
    if (estOpAChoix(o)) {
      const options = objetsAPerdre(target, o, cat).map((i): ChoixDOp => ({ key: i.uid, label: dataLabel(i.label) }));
      if (o.aLaTire && !options.length) sortie.push(entreeSansObjet(target, { op: o.op }));
      if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    if (o.tirage === 'vise') {
      const uids = o.cibleObjet ? objetsDissous(target, o.cibleObjet, cat) : (uidsEnJeu() ?? []).filter((u) => !o.enEtat || target.items?.some((i) => i.uid === u && i.etat?.id === o.enEtat!.id));
      for (const uid of uids) {
        const fait = detruireLObjetVise(target, uid, cat);
        if (fait) emettre(target, fait);
      }
      if (o.cibleObjet) for (const objet of viderLesContenants(target, uids, !!ctx.onLacher && !!target.pos, cat)) ctx.onLacher?.(target, objet);
      return;
    }
    const tires = objetsPerdus(target, o, () => lecteurDe(rang, desDeclaresDe(o, target, ctx))('objet'), cat);
    const abimes = o.enMetal ? tires.filter((i) => enMetal(i, cat)) : [];
    for (const { uid } of abimes) sortie.push(...applyOps(target, [{ op: 'poserDesQualites', qualities: [garanti(o.enMetal, o.op, 'Défaut de l’objet en métal')] }], { ...ctx, objet: [isolerDuLot(target, uid, ctx.idNeuf, cat).uid] }));
    const perdus = tires.filter((i) => !abimes.includes(i));
    if (o.magiques) for (const { uid } of perdus) consumerLObjet(target, isolerDuLot(target, uid, ctx.idNeuf, cat).uid, sortie, sourceDuLot(ctx), cat);
    else if (perdus.length) retirerLesUnites(target, prisesEntieres(target, perdus), sortie, sourceDuLot(ctx), cat);
    if (o.magiques && !perdus.length) sortie.push(entreeSansObjet(target, { op: 'objetPerdu' }));
  },
  reparerUnObjet: (o, { target, cat, emettre, appliquer, objetsEnJeu }) => {
    // Sans objet en jeu, l'op est celle de l'intermède (`jouerLesOpsDuMonde`).
    for (const objet of objetsEnJeu()) {
      const issue = reprendreLObjet(objet, o.quality, cat);
      if (issue === 'reparee') emettre(target, faitDObjet(target, objetTenu(objet), 'reparee'));
      else if (issue && o.quality) appliquer({ op: 'poserDesQualites', qualities: [o.quality] }, undefined, objetTenu(objet));
    }
    recomputeLoadout(target, cat);
  },
  prixFeint: marquerLObjetEnJeu,
  horsDuMonde: marquerLObjetEnJeu,
  poserLEtatDeLObjet: (o, { target, ctx, cat, sujets, appliquer, uidsRetenus }) => {
    const duree = entreeDe('etatsDObjet', o.etat.id, cat)?.passager ? durationFromCtx(ctx) : undefined;
    const jusquA = duree && minuteDeFin(duree, ctx);
    const nombre = o.count === undefined ? Infinity : Math.round(formuleDuCtx(o.count, sujets, ctx));
    for (const objet of poserLEtatDeLObjet(target, uidsRetenus(o), { id: o.etat.id, ...(o.esprit ? { esprit: o.esprit.id } : {}), ...(jusquA === undefined ? {} : { jusquA }) }, nombre, ctx.idNeuf, cat)) {
      if (o.esprit && objet.etat) {
        objet.lieurDeLEsprit = ctx.caster?.id ?? target.id;
        const lien = ctx.victime?.creatureId === o.esprit.id ? ctx.victime.summon : undefined;
        if (lien?.expiresAtTime !== undefined && ctx.now !== undefined) objet.etat.vieDeLEsprit = { minutes: Math.max(1, lien.expiresAtTime - ctx.now), ...(lien.dureeDouble ? { dureeDouble: lien.dureeDouble } : {}) }; // VDM 12 l.105
      }
      appliquer({ op: o.op, etat: o.etat }, jusquA === undefined ? undefined : { scale: 'clock', until: jusquA }, objetTenu(objet));
    }
  },
  prendreEnMain: (o, { target, ctx, cat, sujets, resoudreTrapping, sortie, appliquer, proprietaireDe, uidsRetenus }) => {
    if (o.de === 'sol') {
      const duree = durationFromCtx(ctx);
      poserUnPorteur(target, { passive: [o] }, ctx, duree);
      appliquer({ op: o.op, de: o.de, rangeM: formuleDuCtx(garanti(o.rangeM, o.op, 'rangeM'), sujets, ctx), encMax: formuleDuCtx(garanti(o.encMax, o.op, 'encMax'), sujets, ctx) }, duree);
      return;
    }
    const de = proprietaireDe(o);
    for (const uid of uidsRetenus(o)) {
      const pris = isolerDuLot(de, uid, ctx.idNeuf, cat);
      if (de !== target) retirerLesUnites(de, { [pris.uid]: unitesDeLObjet(pris) }, sortie, sourceDuLot(ctx), cat);
      const objet = de === target ? pris : recevoirLObjet(target, { ...pris, equipped: false }, cat);
      objet.inside = undefined;
      const arme = objet.kind === 'melee' || objet.kind === 'distance';
      prendreEnMain(target, objet, arme ? mainLibrePour(target, objet, cat) ?? (casesDeMain(target, cat).main ? 'main' : undefined) : undefined, cat);
      if (!isWearable(objet, cat) && seMetEnUsage(objet, resoudreTrapping, cat)) objet.equipped = true;
      recomputeLoadout(target, cat);
      appliquer({ op: o.op, ...(o.de ? { de: o.de } : {}) }, undefined, objetTenu(objet));
    }
  },
  transformerLObjet: (o, { target, ctx, cat, sujets, source, emettre, appliquer, uidsEnJeu, mettreEnJeu, uidsRetenus }) => {
    const { en } = o;
    const quantite = o.count === undefined ? undefined : Math.max(1, Math.round(formuleDuCtx(o.count, sujets, ctx)));
    for (const uid of uidsRetenus(o)) {
      const arme = target.weapons.find((w) => w.uid === uid);
      const objet = arme ? objetSourceDeLArme(target, arme) : target.items?.find((i) => i.uid === uid);
      if ('memeObjet' in en) {
        if (!objet || quantite === undefined) continue;
        multiplierLeLot(target, uid, quantite, ctx.idNeuf, cat);
        appliquer({ op: o.op, en, count: quantite }, undefined, objetTenu(objet));
        continue;
      }
      if (!objet) {
        const fait = detruireLObjetVise(target, uid, cat);
        if (fait) emettre(target, fait);
        continue;
      }
      const change = isolerDuLot(target, objet.uid, ctx.idNeuf, cat);
      if ('matiere' in en) {
        const origine = champsDeLaMatiere(change);
        const enchantId = ctx.idNeuf('it');
        Object.assign(change, enVersionMetallique(change, ctx.resolveTrapping, cat), { enchants: [...(change.enchants ?? []), { id: enchantId, origine }] });
        const duree = durationFromCtx(ctx);
        target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, enchantRef: { itemUid: change.uid, enchantId } }];
        recomputeLoadout(target, cat);
        mettreEnJeu([...(uidsEnJeu() ?? []).filter((u) => u !== uid), change.uid]);
        appliquer({ op: o.op, en }, duree, objetTenu(change));
        continue;
      }
      const neuf = itemFromGive({ trappingId: 'objet' in en ? en.objet.id : en.matierePremiere.id, qty: quantite }, ctx.idNeuf, source, ctx.resolveTrapping, contexteDeNaissanceDObjet(target, cat), cat);
      neuf.uid = change.uid;
      if ('matierePremiere' in en) Object.assign(neuf, { enc: change.enc, valeurDeMarche: fromBrass(valeurDeLObjet(change, cat)) });
      retirerLesUnites(target, { [change.uid]: unitesDeLObjet(change) }, [], undefined, cat);
      if ('matierePremiere' in en && ctx.onLacher && target.pos) ctx.onLacher(target, neuf);
      else recevoirLObjet(target, neuf, cat);
      mettreEnJeu([...(uidsEnJeu() ?? []).filter((u) => u !== uid), neuf.uid]);
      appliquer({ op: o.op, en, ...(quantite === undefined ? {} : { count: quantite }) }, undefined, objetTenu(change));
    }
  },
  poserDesQualites: (o, { target, ctx, cat, sujets, source, sortie, emettre, appliquer, uidsEnJeu, lecteurDe, auMoinsUnObjetEnJeu, applyOps }, rang) => {
    if (uidsEnJeu()?.length === 0) return;
    const enJeu = auMoinsUnObjetEnJeu(o.op);
    if (o.remove) {
      const { malediction, qualities: ids = [] } = o.remove;
      for (const objet of enJeu) {
        const retirees = objet.qualities.filter((q) => ids.some((id) => id === q.id) || (malediction && entreeDe('qualities', q.id, cat)?.malediction));
        if (!retirees.length) continue;
        objet.qualities = objet.qualities.filter((q) => !retirees.includes(q));
        recomputeLoadout(target, cat);
        appliquer({ op: o.op, remove: { qualities: retirees.map((q) => q.id as Id<'quality'>) } }, undefined, objetTenu(objet));
      }
    }
    if (estOpAChoix(o)) {
      const options = o.auChoix === 'bienfait' || o.auChoix === 'mefait'
        ? partsAuChoix(o.auChoix, enJeu[0], cat).map(({ id, value }) => ({ key: value === undefined ? id : `${id}/${value}`, label: qualityRefLabel({ id, value }, cat) }))
        : qualitesAuChoix(o.auChoix, enJeu[0], cat).map((id) => ({ key: id, label: libelleDeRef('qualities', { id }, undefined, cat) }));
      if (options.length && !ctx.onChoixDOp?.(target, o, options, { ...ctx, objet: uidsEnJeu() })) {
        sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], { ...ctx, objet: uidsEnJeu() }));
      }
      return;
    }
    const sorte = munitionDesQualites(o, enJeu[0], ctx.resolveTrapping, cat);
    if (sorte && ctx.sansMunitions) return;
    const munitions = sorte && { ...itemFromGive({ trappingId: sorte, identified: enJeu[0].identified }, ctx.idNeuf, source, ctx.resolveTrapping, undefined, cat), qty: Math.max(1, Math.round(formuleDuCtx(o.enMunitions!.count, sujets, ctx))) };
    const nommees = o.qualities ?? [];
    const tirees = o.target ? ciblesTombees(tablesDuTirage(o), lecteurDe(rang, desDeclaresDe(o, target, ctx)), cat).map((arg) => ({ ...nommees[0], arg })) : nommees;
    const jusquA = o.jours === undefined ? ctx.defaultUntilTime : garanti(ctx.now, o.op, 'heure de jeu') + formuleDuCtx(o.jours, sujets, ctx) * MINUTES_PER_DAY;
    for (const objet of munitions ? [munitions] : enJeu) {
      const posees = tirees.filter((q) => {
        const gravee = ctx.now !== undefined && entreeDe('qualities', q.id, cat)?.rune !== undefined;
        const instance: QualityInstance = Object.assign(qualityInstance(q), jusquA === undefined ? {} : { jusquA }, gravee ? { rune: { le: ctx.now, ...(o.defaut ? { defaut: o.defaut } : {}), ...ctx.gravure } } : {});
        if (o.remove ? !vaALObjet(objet, instance, cat) : qualiteSuperflue(objet, instance, cat)) return false;
        const inconnue = objet.identified === false && jusquA === undefined && !ctx.gravure;
        objet.qualities = avecLaQualite(objet.qualities, inconnue ? poseeSurLInconnu(instance, cat) : instance, cat);
        return true;
      });
      if (!posees.length) continue;
      if (munitions) {
        recevoirLObjet(target, munitions, cat);
        emettre(target, faitDePossession(target, objetPossede(munitions), unitesDeLObjet(munitions)));
      } else recomputeLoadout(target, cat);
      appliquer({ op: o.op, qualities: objet.identified === false ? [] : posees }, undefined, objetTenu(objet)); // ADE II 21 l.154
    }
  },
  revelerLeDefaut: (o, { target, ctx, cat, sortie, auMoinsUnObjetEnJeu }) => {
    const [objet] = auMoinsUnObjetEnJeu(o.op);
    sortie.push(...revelerLeDefaut(target.items ?? [], objet, ctx.source?.id, o.issue, garanti(ctx.now, o.op, 'heure de jeu'), ctx.rolled, cat));
  },
  taillerLObjet: (o, { target, cat, appliquer, auMoinsUnObjetEnJeu }) => {
    const pour = o.pour ?? effectiveSize(target.size);
    for (const objet of o.armures ? armuresARajuster(target, o) : auMoinsUnObjetEnJeu(o.op)) {
      if (objet.sizeFor === pour && !aRetirer(objet, o)) continue;
      objet.sizeFor = pour;
      objet.qualities = objet.qualities.filter((q) => !o.remove?.some((id) => id === q.id));
      recomputeLoadout(target, cat);
      appliquer({ ...o, pour }, undefined, objetTenu(objet));
    }
  },
  confisquer: (o, { target, ctx, cat, source, sortie, emettre }) => {
    const objets = o.tout ? objetsAuMonde(target).filter((i) => i.money === undefined && !refusDOter(i, cat)) : [objetLePlusPrecieux(target, cat)].filter((i) => i !== undefined);
    const magiques = o.magiquesParPenitence ? objets.filter((i) => i.artefact !== undefined || estUnObjetMagique(i, cat)).map(aRetenir) : [];
    const depot = o.enDepot ? [...objets.map(aRetenir), ...bourseARetenir(target)] : [];
    const bourse = bourseBrass(target);
    if (bourse > 0) { setBourseBrass(target, 0, ctx.idNeuf, cat); emettre(target, faitDArgent(target, -bourse)); }
    retirerLesUnites(target, prisesEntieres(target, objets), sortie, sourceDuLot(ctx), cat);
    // LDB 40 l.78
    if (magiques.length) {
      applyActiveEffect(target, { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'penitences', left: magiques.length }, objetsRetenus: magiques, ...(source ? { source } : {}) }, sortie, cat);
    }
    if (depot.length) {
      const dejaSaisi = removeActiveEffects(target, (e) => e.effectId === EFFET_DU_DEPOT, [], cat).flatMap((e) => e.objetsRetenus ?? []);
      applyActiveEffect(target, { label: libelleDeValeur(effetDurableSchema, EFFET_DU_DEPOT), bonus: 0, duration: { scale: 'permanent' }, effectId: EFFET_DU_DEPOT, objetsRetenus: [...dejaSaisi, ...depot] }, sortie, cat);
    }
  },
  // LDB 40 l.85
  augmentationsPerdues: (o, { target, appliquer }) => {
    for (const s of target.skills) if (s.id === o.skill.id) s.advances = 0;
    appliquer(o);
  },
  ecouler: (o, { target, ctx, cat, sujets, sortie, emettre, applyOps }) => {
    const prixDe = (i: ItemInstance): number => Math.floor(((o.unSeulAchat ? valeurDUnAchat(i, cat) : valeurDeLObjet(i, cat)) * formuleDuCtx(o.pct, sujets, ctx)) / 100);
    if (estOpAChoix(o)) {
      const options = objetsAPrix(target, cat).sort((a, b) => Number(a.equipped) - Number(b.equipped)).map((i): ChoixDOp => ({ key: i.uid, label: dataLabel(itemLabel(i, cat)), detail: formatMoney(fromBrass(prixDe(i))) }));
      if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    const objet = objetsAPrix(target, cat).find((i) => i.uid === o.objet);
    if (!objet) return;
    const prix = prixDe(objet);
    retirerLesUnites(target, { [objet.uid]: o.unSeulAchat ? unitesDUnAchat(objet, cat) : unitesDeLObjet(objet) }, sortie, sourceDuLot(ctx), cat);
    if (prix <= 0) return;
    setBourseBrass(target, bourseBrass(target) + prix, ctx.idNeuf, cat);
    emettre(target, faitDArgent(target, prix));
  },
  dette: (o, { target, ctx, cat, sujets, emettre, appliquer }) => {
    const du = Math.round(formuleDuCtx(o.montant, sujets, ctx));
    if (du <= 0) return;
    const bourse = bourseBrass(target);
    if (o.pret) {
      const { interet, creancier } = o.pret;
      const enCours = pretDe(target);
      const pret: Pret = enCours ? { ...enCours, montant: enCours.montant + du, interet: enCours.interet + interet } : { montant: du, creancier, impayes: 0, interet, ...(ctx.now === undefined ? {} : { depuis: ctx.now }) };
      setBourseBrass(target, bourse + du, ctx.idNeuf, cat);
      emettre(target, faitDuPret(target, { geste: 'emprunte', valeur: du, creancier: pret.creancier }));
      target.activeEffects = enCours ? effetsAuPret(target, () => pret)
        : [...(target.activeEffects ?? []), { label: libelleDeValeur(effetDurableSchema, EFFET_DU_PRET), effectId: EFFET_DU_PRET, bonus: 0, duration: { scale: 'permanent' }, pret }];
      return;
    }
    const paye = Math.min(bourse, du);
    if (paye > 0) { setBourseBrass(target, bourse - paye, ctx.idNeuf, cat); emettre(target, faitDArgent(target, -paye)); }
    if (paye === du) return;
    target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, dette: du - paye }];
    appliquer({ op: 'dette', montant: du - paye });
  },
  augmentWeapon: (o, { target, ctx, cat, sujets, source, sortie, appliquer, applyOps }) => {
    if (estOpAChoix(o)) {
      const options = choixDeLaQualite(armeAEnchanter(target, o, ctx.source, cat)!, o, cat); // `opSansObjet` : une au moins
      if (!ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    const dmg = o.damageBonus != null ? Math.max(0, formuleDuCtx(o.damageBonus, sujets, ctx)) : undefined;
    const degats = o.damage != null ? Math.max(0, formuleDuCtx(o.damage, sujets, ctx)) : undefined;
    const severite = o.severiteDesCritiques != null ? formuleDuCtx(o.severiteDesCritiques, sujets, ctx) : undefined;
    const { damageBonus: _bonus, damage: _degats, armes: _armes, matiere: _matiere, severiteDesCritiques: _severite, exemplaires: _exemplaires, jusquALaFinDuProchainTour: _tour, ...enchant } = sansDuree(o);
    const posee = { ...enchant, ...(degats != null ? { damage: degats } : {}), ...(dmg ? { damageBonus: dmg } : {}), ...(severite ? { severiteDesCritiques: severite } : {}) };
    let duree: Duration | undefined;
    const armes = armesAEnchanter(target, o, ctx.source, o.exemplaires === undefined ? 1 : Math.max(0, formuleDuCtx(o.exemplaires, sujets, ctx)), cat); // `opSansObjet` : une au moins
    for (const item of armes) {
      const dosee = ajouterUneDose(item, effectRef(ctx), cat);
      if (dosee) {
        recomputeLoadout(target, cat);
        const pose = target.activeEffects?.find((e) => e.enchantRef?.enchantId === dosee.id);
        appliquer(posee, pose?.duration, objetTenu(item));
        continue;
      }
      duree ??= dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
      const enchantId = ctx.idNeuf('it');
      item.enchants = [
        ...(item.enchants ?? []),
        {
          id: enchantId,
          ...(o.addQualities?.length ? { addQualities: o.addQualities } : {}),
          ...(degats != null ? { damage: degats } : {}),
          ...(dmg ? { damageBonus: dmg } : {}),
          ...(severite ? { severiteDesCritiques: severite } : {}),
          ...(o.bypass != null ? { bypass: o.bypass } : {}),
          ...(o.paEnDegats ? { paEnDegats: true } : {}),
          ...(o.onHitEffects?.length ? { onHitEffects: stampSource(o.onHitEffects, source) } : {}),
          ...(o.removeQualities?.length ? { removeQualities: o.removeQualities } : {}),
          ...(o.removeType != null ? { removeType: o.removeType } : {}),
          ...(o.empirerLesDefauts ? { empirerLesDefauts: true } : {}),
          ...(o.suppressEnchants ? { suppressEnchants: true } : {}),
          ...(o.fragile ? { fragile: true } : {}),
          ...(duree.scale === 'permanent' ? {} : { passager: true as const }),
          ...(o.passive?.length ? { passive: o.passive } : {}),
        },
      ];
      target.activeEffects = target.activeEffects ?? [];
      target.activeEffects.push({
        label: nomDeSource(ctx), bonus: 0,
        duration: duree,
        enchantRef: { itemUid: item.uid, enchantId },
      });
      recomputeLoadout(target, cat); // replie l'enchant dans l'arme active (visible + appliqué)
      appliquer(posee, duree, objetTenu(item));
    }
  },
  removeShipPoste: (o, { target, ctx, cat, emettre, lecteurDe }, rang) => {
    // MDG 70 l.111 ; la coque (`target`) porte les postes, l'équipage vient de `ctx.crew`.
    const candidats = postesDeLaFamille(target, o.familles, cat);
    if (candidats.length) {
      const lost = candidats[candidats.length > 1 ? lecteurDe(rang, desDeclaresDe(o, target, ctx))('poste') - 1 : 0];
      retirerLePoste(target, lost, ctx.crew ?? [], cat);
      emettre(target, faitDObjet(target, objetTenu(lost.item), 'perdue'));
    }
  },
  damageArmour: (o, { target, ctx, cat, sujets, source, sortie, emettre, endommager, sur, lecteurDe, applyOps }, rang) => {
    if (estOpAChoix(o)) {
      const options = armuresAUser(target, o, cat).map((loc) => ({ key: loc, label: locationLabel(loc, target.bodyShape) })); // `opSansObjet` : une au moins
      if (options.length === 1 || !ctx.onChoixDOp?.(target, o, options, ctx)) sortie.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
      return;
    }
    if (o.moitie) { for (const fait of reduireDeMoitie(target, o.bypass!, cat)) endommager(target, fait); return; }
    if (o.localisation === 'toutes') { for (const loc of armuresAUser(target, o, cat)) endommager(target, userLArmure(target, o, cat, undefined, loc)!); return; }
    if (o.bypass) { for (const fait of detruireLesPieces(target, ctx.location ?? 'corps', o.bypass, cat)) endommager(target, fait); return; }
    if (o.auHasard !== undefined) {
      const lire = lecteurDe(rang, desDeclaresDe(o, target, ctx));
      const du = Math.min(paUnParUn(target, cat).length, formuleDuCtx(o.auHasard, sujets, ctx));
      for (let i = 0; i < du; i++) {
        const pas = paUnParUn(target, cat);
        const fait = damageArmour(target, garanti(pas[pas.length > 1 ? lire(`pa${i}`) - 1 : 0], o.op, 'PA tiré'), cat, true);
        if (fait) endommager(target, fait);
      }
      return;
    }
    if (!o.matiere && !o.objet) {
      const loc = o.atHitLocation ? ctx.location : o.localisation;
      const fait = loc && damageArmour(target, loc, cat);
      if (fait) endommager(target, fait);
      else sortie.push(entreeSansObjet(target, { op: 'damageArmour', loc: loc ?? null }));
      return;
    }
    const epargnee = o.objet && o.epargne && armureAUser(target, o, cat, source?.exemplaire)?.piece;
    if (epargnee && o.epargne && leverDeLExemplaire(epargnee, o.epargne)) emettre(target, { genre: 'effet', ...sur(target), op: { op: 'effetDurable', effet: o.epargne, objet: o.objet }, valeur: -1 });
    else endommager(target, userLArmure(target, o, cat, source?.exemplaire)!); // `opSansObjet` : une armure à user
  },
  damageWornGear: (_o, { target, cat, endommager, mettreEnJeu }) => {
    const { faits, uids } = endommagerLEquipementPorte(target, cat);
    for (const fait of faits) endommager(target, fait);
    mettreEnJeu(uids);
  },
  disponibiliteAuTroc: (o, { target, ctx, appliquer }) => {
    const duree = durationFromCtx(ctx);
    (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, disponibiliteAuTroc: { crans: o.crans } });
    appliquer(o, duree);
  },
  giveTrapping: (donne, a, rang) => {
    const cuvee = donne.cuvee ? a.ctx.cuvee : undefined;
    if (donne.cuvee && !cuvee) return;
    const o = cuvee ? { ...donne, objet: { id: cuvee.potion }, aLUnite: true as const } : donne;
    const { target, ctx, cat, sujets, source, emettre, mettreEnJeu, lecteurDe } = a;
    const n = Math.max(1, Math.floor(((o.count === undefined ? 1 : Math.round(formuleDuCtx(o.count, sujets, ctx))) + slBonus(ctx, o.parDR)) / (o.parTranche ?? 1)));
    const price = o.montant && fromBrass(Math.round(formuleDuCtx(o.montant.brass, sujets, ctx)));
    const tombe = (champ: 'cible' | 'famille' | 'niveau' | 'sort' | ChampDuGrimoire): number => lecteurDe(rang, desDeclaresDe(o, target, ctx))(champ);
    const spec = o.sortTire ? tirerLeSort(o.sortTire, tombe, cat) : o.target ? cibleTiree(o.target.id, tombe('cible'), cat) : o.objet?.spec;
    let unites = 0;
    for (let i = 0; i < (o.aLUnite ? 1 : n); i++) {
      const objet = ecrireLeGrimoire(itemFromGive(
        { ...o, trappingId: o.objet?.id, spec, price, identified: ctx.nonIdentifie ? false : o.identified }, ctx.idNeuf, source, ctx.resolveTrapping, { ...contexteDeNaissanceDObjet(target, cat), trajet: ctx.trajet }, cat,
      ), tombe, cat);
      if (o.aLUnite) objet.qty = n + (cuvee?.dosesEnPlus ?? 0);
      if (cuvee) objet.preparee = { ...cuvee.preparee };
      if (cuvee?.concoction !== undefined) objet.concoction = cuvee.concoction;
      if (o.etat) objet.etat = { id: o.etat.id };
      daterLesIngredients(objet, ctx.now, cat);
      if (o.replique) objet.replique = true;
      if (ctx.now !== undefined && entreeDe('trappings', o.objet?.id, cat)?.joursDeGarde !== undefined) objet.preparee = { le: ctx.now, ...(ctx.issue ? { issue: ctx.issue } : {}) }; // CRB 031 l.50, l.54, l.72
      if (o.etat) objet.etat = { id: o.etat.id };
      if (o.provenance === 'nature') objet.sauvage = true;
      else if (o.provenance) objet.provenance = garanti(ctx.victime, o.op, 'celui de qui vient l’objet (`OpsCtx.victime`)').id; // EDOC 104 l.102
      const recu = recevoirLObjet(target, objet, cat).uid;
      if (o.jusquAuTerme) reprendreAuTerme(target, { op: 'objetPerdu', tirage: 'designe', objet: recu }, ctx);
      a.lot = [...a.lot, recu];
      mettreEnJeu(a.lot);
      unites += unitesDeLObjet(objet);
    }
    const inconnu = ctx.nonIdentifie || o.identified === false;
    const nom = dataLabel(giveTrappingLabel(inconnu ? { ...o, identified: false } : o, ctx.resolveTrapping, cat));
    emettre(target, faitDePossession(target, o.objet && !(inconnu && entreeDe('trappings', o.objet.id, cat)?.artefact) ? { trapping: o.objet.id, nom } : { custom: nom }, unites));
  },
  money: (o, { target, ctx, cat, sujets, emettre }) => {
    if (o.groupe) return;
    const n = Math.round(formuleDuCtx(o.montant.brass, sujets, ctx));
    if (n === 0) return;
    const avant = bourseBrass(target);
    const apres = setBourseBrass(target, avant + n, ctx.idNeuf, cat); // plancher 0 : on ne doit jamais d'argent
    const delta = apres - avant;
    if (delta === 0) return;
    emettre(target, faitDArgent(target, delta));
    if (o.jusquAuTerme) reprendreAuTerme(target, { op: 'money', montant: { brass: -delta } }, ctx);
  },
  grantNaturalWeapon: (o, { target, ctx, cat, sujets, source, appliquer }) => {
    const duree = durationFromCtx(ctx);
    const n = Math.max(0, formuleDuCtx(o.damage, sujets, ctx));
    const accordees = (target.activeEffects ?? []).flatMap((e) => (e.naturalWeapon ? [e.naturalWeapon] : []));
    const weapon = armeNaturelleAccordee(o, n, { uid: uidDArme(`nat-sort-${norm(o.label)}`, accordees), source }); // #2907
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: ctx.label ?? o.label, bonus: 0,
      duration: duree,
      naturalWeapon: weapon,
    });
    recomputeLoadout(target, cat);
    appliquer({ ...o, damage: n }, duree);
  },
  grantWeapon: (o, { target, ctx, cat, ref, sujets, source, resoudreTrapping, appliquer }) => {
    const uid = `conjure-${ctx.idNeuf('it')}`;
    const forme = 'chooseForm' in o && o.chooseForm ? garanti(ctx.formeChoisie ?? formeParDefaut(ref, [o], cat).formeChoisie, o.op, 'forme de l’arme invoquée') : null;
    // SET d'armes DÉDIÉ rendu actif (réutilise les loadouts) — le joueur peut rebasculer sur ses
    // armes ; à l'expiration, le set d'origine est restauré (engine/conjuredWeapons).
    // Effets « à la touche » (Épée ardente → En flammes) PORTÉS PAR L'OBJET invoqué (enchant) ;
    // equipConjuredWeapon recompose le loadout → repliés dans l'arme active. Pas d'enchantRef :
    // l'objet est retiré en bloc à l'expiration (dropExpiredGrantedWeapons).
    const tenir = (item: ItemInstance): [Duration, ObjetTenu] => {
      if (o.onHitEffects?.length) item.enchants = [{ id: ctx.idNeuf('it'), onHitEffects: stampSource(o.onHitEffects, source) }];
      const conjuredSet = equipConjuredWeapon(target, item, cat);
      const duree = durationFromCtx(ctx);
      (target.activeEffects ??= []).push({ label: ctx.label ?? o.label, bonus: 0, duration: duree, conjuredSet });
      return [duree, objetTenu(item)];
    };
    if (o.profilDeLaForme) appliquer(o, ...tenir(armeAuProfilDeLaForme(o, garanti(forme, o.op, "forme d'une arme invoquée"), uid, source, resoudreTrapping, cat)));
    else {
      const flat = Math.max(0, formuleDuCtx(o.damage, sujets, ctx) + (o.damagePlus ?? 0));
      // #2967
      const appliquee = o.range !== undefined ? { ...o, damage: flat, range: Math.max(0, formuleDuCtx(o.range, sujets, ctx)) } : { ...o, damage: flat };
      appliquer(appliquee, ...tenir(weaponItem(specDArmeInvoquee(resoudreTrapping, o, flat, appliquee.range, source, forme, uid, cat))));
    }
  },
  // ZI 46 l.142
  piecesMaintenues: (o, { target, ctx, cat, appliquer }) => {
    const enc = maintenirLesPieces(target, o.enc, ctx.idNeuf, cat);
    if (enc) appliquer({ ...o, enc });
  },
  light: (o, { target, ctx, cat, sujets, sortie, appliquer }) => {
    // Chemin SORT : pose un ActiveEffect.light TEMPORISÉ (durée du sort), lu par `combatantLights`
    // (vision) au MÊME point que la lumière d'un objet porté. (Côté OBJET le `passive` n'est jamais
    // exécuté par applyOps → l'op est naturellement inerte là-bas.)
    const radiusM = formuleDuCtx(o.radiusM, sujets, ctx);
    const lumière = { radiusM, ...(o.tone ? { tone: o.tone.id } : {}), ...(o.feu ? { feu: o.feu } : {}), ...(o.perceLesTenebres ? { perceLesTenebres: o.perceLesTenebres } : {}) };
    const duree = durationFromOp(o, ctx, sujets);
    applyActiveEffect(target, { label: nomDeSource(ctx, 'lumiere'), bonus: 0, light: lumière, duration: duree }, sortie, cat);
    appliquer({ ...sansDuree(o), radiusM }, duree);
  },
  maxWeaponHands: (o, { target, ctx, cat, sujets, appliquer }) => {
    const main = mainDuBras(ctx.location);
    const duree = durationFromOp(o, ctx, sujets);
    target.activeEffects = target.activeEffects ?? [];
    target.activeEffects.push({
      label: nomDeSource(ctx), bonus: 0,
      duration: duree,
      passive: [sansDuree(o)],
      ...(main && o.membreInutilisable ? { membreInutilisable: { main, partie: o.membreInutilisable } } : {}),
    });
    if (main && o.membreInutilisable && target.loadouts?.length) recomputeLoadout(target, cat);
    appliquer(sansDuree(o), duree);
  },
  detruireLObjet: (o, { target, ctx, cat, emettre, lecteurDe }, rang) => {
    if (o.vise === 'grimoire') {
      const fait = ctx.grimoire === undefined ? null : detruireLObjetVise(target, ctx.grimoire, cat);
      if (fait) emettre(target, fait);
      return;
    }
    if (o.vise === 'armeVisee') {
      const arme = ctx.armeVisee;
      if (!arme || !armeADetruire(o, arme, cat)) return;
      const seuil = solideSaveThreshold(arme, cat); // LDB 60 l.30
      const issue = seuil === null ? 'brisee' : sauvegardeImperdable(seuil) ? 'imperdable'
        : seuilAtteint({ ...D10_AU_MOINS, indice: seuil }, lecteurDe(rang, desDeclaresDe(o, target, ctx))('sauvegarde')) ? 'sauvee' : 'brisee';
      if (issue === 'brisee') detruireLArmeTenue(target, arme, cat);
      emettre(target, faitDObjet(target, objetTenu(arme), issue));
      return;
    }
    const objet = target.items?.find((i) => i.uid === ctx.objetUtilise);
    const poste = target.postes?.find((p) => p.item.uid === ctx.objetUtilise);
    const detruit = objet ?? poste?.item;
    if (!detruit) return;
    detruit.destroyed = true;
    if (poste) retirerLePoste(target, poste, ctx.crew ?? [], cat);
    else recomputeLoadout(target, cat);
    emettre(target, faitDObjet(target, objetTenu(detruit), 'brisee'));
  },
  planterLeBouclier: (o, { target, ctx, cat }) => {
    const objet = target.items?.find((i) => i.trappingId === ctx.source?.id && i.equipped);
    if (objet && ctx.victime) planterLAbri(target, ctx.victime, objet, o, cat);
  },
  disarm: (o, { target, ctx, cat, resoudreTrapping, sortie, emettre, absorber, lecteurDe }, rang) => {
    // L'arme que vise le coup (`armeVisee`), sinon la main RÉSOLUE depuis la localisation du coup courant (convention
    // DROITIER, `handAmputated`) ; `corps`/absente : AA 46 l.75.
    const visee = ctx.armeVisee && armeTenueDe(ctx.armeVisee, target.weapons);
    const declares = desDeclaresDe(o, target, ctx);
    const tenue = visee
      ? (target.weapons ?? []).find((w) => estUneVraieArme(w) && w.derivedFromItem == null && w.uid === visee.uid)
      : armeDeLaMain(target, mainDuBras(o.localisation ?? ctx.location) ?? (declares.length ? MAINS[lecteurDe(rang, declares)('main') - 1] : 'main'));
    if (tenue && fixeeALaMain(target, tenue, resoudreTrapping, cat)) {
      // ADE II 12 l.93.
      sortie.push(entreeSansObjet(target, { op: 'disarm', fixee: objetTenu(tenue) }));
    } else if (!tenue) {
      sortie.push(entreeSansObjet(target, { op: 'disarm' }));
    } else {
      const saisisseur = o.saisie ? garanti(ctx.caster, 'disarm', 'auteur qui saisit l’arme') : undefined;
      const recoit = saisisseur
        ? (_c: Combatant, objet: ItemInstance) => { recevoirEnMainLibre(saisisseur, objet, cat); emettre(saisisseur, faitDePossession(saisisseur, objetPossede(objet, cat), unitesDeLObjet(objet))); }
        : ctx.onLacher;
      if (!ganteletRetient(target, tenue, sortie, cat)) {
        const chute: Applique = [];
        emettre(target, lacherLaTenue(target, tenue, ctx.idNeuf, recoit, chute, cat));
        absorber(chute);
      }
    }
  },
} satisfies Partial<JoueursDOps>;
