/**
 * La variante d'espèce tirée par la porte des jets (#6048) : le geste de la création ouvre au porteur du brouillon le dé
 * de la variante (1d2, puis 1dN sur les offertes), et le choix d'une variante à mutation l'étape à table de son Tableau ;
 * l'applier de chaque étape écrit le résultat tombé au brouillon de la création en cours. Le porteur du brouillon, sans
 * fiche, est tenu tant que la création en cours le porte (`Jeu.creation`, sauvé), par son siège (`siegeDe`) : lui seul pose
 * ses dés, rechargement compris. LDB 76 l.45 ; LDB 85 l.245
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { tenuParUnHumain } from '../sieges';
import { canFixDie, seatInfluences } from '../netOwnership';
import { surfaceDeLEtape } from '../surfaceDesJets';
import { chargerLaSave, snapshotSave } from '../persistance/save';
import { resetDesFixes, setDesFixes } from '../../engine/fixedDie';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { cleDuTrait } from '../../engine/statEntry';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { CARRIERE_DE_LA_RECRUE } from '../../hote/catalogue.testkit';
import {
  AUTRE_MUTATION_PHYSIQUE, catalogueAVariantes, ESPECE, MUTATION, MUTATION_DE_LA_SOUS_TABLE, MUTATION_PHYSIQUE, ORDINAIRE, SOUS_TABLE,
} from '../../hote/varianteDEspece.testkit';
import { buildHero, validateStep } from './choixDuBrouillon';
import { withCareer, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { ficheDeHerosDuBrouillon } from './ficheDuBrouillon';
import { apresLeGeste, type GesteDuBrouillon } from './pagesDeLaCreation';
import { gestesOfferts } from './vueDeLaCreation';
import { capterLeJournal } from '../../hote/journal.testkit';

const cle = (pose: object) => cleDuTrait(pose)!;
const HOTE = 0;
const INVITE = 1;

/** La création ouverte au siège `siege` d'une table de deux sièges, sous le catalogue à variantes, l'espèce à variantes
 *  choisie par sa fenêtre. */
function creationAuSiege(siege: number, mode: 'hote' | 'local' = 'hote'): Banc {
  const banc = ouvrirLeBanc();
  banc.recomposer(catalogueAVariantes(true));
  banc.setState({ net: { ...initialNet(), mode, mySeat: HOTE, gmSeat: undefined, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } } } as never);
  expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'ouvrirLaCreation', [{ compagnie: banc.getState().compagnieDuGroupe, options: {} }])).toBe('appliquee');
  const cat = banc.getState().catalogue;
  const offreLEspece = (d: CreatorDraft) => gestesOfferts(d, cat).some((o) => o.geste.geste === 'espece' && o.geste.args[0] === ESPECE);
  jouer(banc, siege, (g) => g.geste === 'espece' && offreLEspece(apresLeGeste(banc.getState().creation!.brouillon, g, cat)));
  jouer(banc, siege, (g) => g.geste === 'espece' && g.args[0] === ESPECE);
  return banc;
}

/** Le geste offert de la création en cours qui répond à `quel`, joué par le siège `siege`. */
function jouer(banc: Banc, siege: number, quel: (g: GesteDuBrouillon) => boolean): void {
  const offert = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((o) => o.refus === null && quel(o.geste));
  expect(offert, 'témoin : le geste est offert').toBeDefined();
  expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'fenetreChoisir', ['creation', 'jouer', offert!.cle])).toBe('appliquee');
}

/** L'étape ouverte au curseur de la cascade. */
const etape = (banc: Banc) => {
  const c = banc.getState().pendingCascade!;
  return c.participants[c.cursor];
};

/** Le dé `valeur` posé par le siège `siege` sur l'étape ouverte, puis validé. */
function poser(banc: Banc, siege: number, valeur: number): void {
  expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'jetImposerLeResultat', ['cascadeTirage', valeur, etape(banc).id])).toBe('appliquee');
  expect(appliquerLIntentionDUnSiege(banc.getState, siege, 'jetValider', ['cascade'])).toBe('appliquee');
}

const variante = (banc: Banc) => banc.getState().creation!.brouillon.variante;

describe('le porteur sans fiche du brouillon (#6048)', () => {
  it('le siège qui crée tient l’étape et l’influence ; l’autre siège non ; un porteur hors de la création, personne', () => {
    const banc = creationAuSiege(INVITE);
    const s = banc.getState();
    const { porteur } = s.creation!;
    expect([tenuParUnHumain(s, porteur), seatInfluences(s, INVITE, porteur), seatInfluences(s, HOTE, porteur)]).toEqual([true, true, false]);
    expect(tenuParUnHumain(s, `${porteur}/autre`)).toBe(false);
  });

  it('sous « Dés fixés », le siège local qui crée pose son dé ; l’hôte ne pose pas celui de l’invité', () => {
    const seul = creationAuSiege(HOTE, 'local');
    const aDeux = creationAuSiege(INVITE);
    setDesFixes(true);
    try {
      expect(canFixDie(seul.getState(), seul.getState().creation!.porteur)).toBe(true);
      expect(canFixDie(aDeux.getState(), aDeux.getState().creation!.porteur), 'l’hôte, siège local').toBe(false);
    } finally {
      resetDesFixes();
    }
  });

  it('l’étape ouverte, sauvée puis rechargée, reste tenue : elle se surface et le siège pose son dé sous « Dés fixés »', () => {
    const banc = creationAuSiege(HOTE, 'local');
    jouer(banc, HOTE, (g) => g.geste === 'tirerUneVariante');
    const avant = banc.getState();
    const { porteur } = avant.creation!;
    banc.setState(chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(avant, '2026-12-05T00:00:00.000Z'))), avant.catalogue).etat);
    const s = banc.getState();
    setDesFixes(true);
    try {
      expect([tenuParUnHumain(s, porteur), seatInfluences(s, HOTE, porteur), canFixDie(s, porteur), surfaceDeLEtape(banc.getState, etape(banc))]).toEqual([true, true, true, 'M']);
    } finally {
      resetDesFixes();
    }
    poser(banc, HOTE, 1);
    expect([variante(banc), banc.getState().pendingCascade]).toEqual([null, null]);
  });
});

describe('la variante d’espèce par la porte des jets (#6048)', () => {
  it('le tirage ouvre au porteur le dé 1d2 de la variante ; l’hôte ne le pose pas, l’invité qui crée le pose', () => {
    const banc = creationAuSiege(INVITE);
    jouer(banc, INVITE, (g) => g.geste === 'tirerUneVariante');
    const de = etape(banc);
    expect([de.kind, de.actorId, de.de?.spec, variante(banc)]).toEqual(['facultatifsALaCreation', banc.getState().creation!.porteur, { n: 1, sides: 2 }, undefined]);
    expect(appliquerLIntentionDUnSiege(banc.getState, HOTE, 'jetImposerLeResultat', ['cascadeTirage', 1, de.id])).toBe('refusee');
    poser(banc, INVITE, 1);
    expect([variante(banc), banc.getState().pendingCascade]).toEqual([null, null]);
  });

  it('pendant l’étape ouverte, la création se ferme : ni geste, ni engagement, ni abandon ; le dé tombé, elle se rouvre', () => {
    const banc = creationAuSiege(HOTE, 'local');
    jouer(banc, HOTE, (g) => g.geste === 'tirerUneVariante');
    const cle = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((o) => o.geste.geste === 'tirerUneVariante')!.cle;
    const avant = banc.getState().pendingCascade;
    const journal = capterLeJournal(banc);
    banc.getState().fenetreChoisir('creation', 'jouer', cle);
    expect([journal, banc.getState().refus?.raison, banc.getState().pendingCascade], 'le second tirage refusé et dit, l’étape seule').toEqual([[], { motif: 'fenetreFermee' }, avant]);
    for (const [action, args] of [['fenetreValider', ['creation']], ['fenetreFermer', ['creation']]] as const) {
      expect(appliquerLIntentionDUnSiege(banc.getState, HOTE, action, args), action).toBe('refusee');
    }
    poser(banc, HOTE, 1);
    jouer(banc, HOTE, (g) => g.geste === 'tirerUneVariante');
  });

  it('2 au 1d2 : la variante se tire au 1dN des offertes ; à mutation, son Tableau se tire, la ligne tombée est sa mutation', () => {
    const banc = creationAuSiege(INVITE);
    jouer(banc, INVITE, (g) => g.geste === 'tirerUneVariante');
    poser(banc, INVITE, 2);
    expect([etape(banc).kind, etape(banc).de?.spec]).toEqual(['tirageDeFacultatifs', { n: 1, sides: 3 }]);
    poser(banc, INVITE, 3);
    expect([variante(banc), etape(banc).kind, etape(banc).table?.tableId]).toEqual([{ facultatif: cle({ id: MUTATION }) }, 'mutationDeCreation', 'physique']);
    poser(banc, INVITE, 60);
    expect([variante(banc), banc.getState().pendingCascade]).toEqual([{ facultatif: cle({ id: MUTATION }), mutation: AUTRE_MUTATION_PHYSIQUE }, null]);
  });

  it('la ligne du Tableau à sous-table ouvre la sous-table ; la ligne qui y tombe est la mutation de la variante', () => {
    const banc = creationAuSiege(INVITE);
    const journal = capterLesEntrees(banc);
    jouer(banc, INVITE, (g) => g.geste === 'variante' && g.args[0] === cle({ id: MUTATION }));
    poser(banc, INVITE, 95);
    expect([variante(banc), etape(banc).kind, etape(banc).table?.tableId]).toEqual([{ facultatif: cle({ id: MUTATION }) }, 'mutationDeCreation', SOUS_TABLE]);
    poser(banc, INVITE, 4);
    expect([variante(banc), banc.getState().pendingCascade]).toEqual([{ facultatif: cle({ id: MUTATION }), mutation: MUTATION_DE_LA_SOUS_TABLE }, null]);
    expect(journal.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'mutationTiree' ? [e.detail.jet] : [])), 'chaque ligne tirée s’écrit (MyEdO/game#7574)').toEqual([95, 4]);
  });

  it('une variante ordinaire tombée au 1dN se pose sans autre étape', () => {
    const banc = creationAuSiege(INVITE);
    jouer(banc, INVITE, (g) => g.geste === 'tirerUneVariante');
    poser(banc, INVITE, 2);
    poser(banc, INVITE, 1);
    expect([variante(banc), banc.getState().pendingCascade]).toEqual([{ facultatif: cle({ id: ORDINAIRE }) }, null]);
  });

  it('le choix d’une variante à mutation ouvre son Tableau ; l’étape refusée tant que la mutation n’est pas tombée', () => {
    const banc = creationAuSiege(INVITE);
    jouer(banc, INVITE, (g) => g.geste === 'variante' && g.args[0] === cle({ id: MUTATION }));
    const cat = banc.getState().catalogue;
    expect([etape(banc).kind, etape(banc).actorId]).toEqual(['mutationDeCreation', banc.getState().creation!.porteur]);
    expect(validateStep(banc.getState().creation!.brouillon, 'variante', cat)).not.toBeNull();
    poser(banc, INVITE, 10);
    expect(variante(banc)).toEqual({ facultatif: cle({ id: MUTATION }), mutation: MUTATION_PHYSIQUE });
    expect(validateStep(banc.getState().creation!.brouillon, 'variante', cat)).toBeNull();
  });

  it('la mutation tombée est attachée au héros, et l’aller-retour de sa fiche rend la même', () => {
    const banc = creationAuSiege(HOTE, 'local');
    jouer(banc, HOTE, (g) => g.geste === 'variante' && g.args[0] === cle({ id: MUTATION }));
    poser(banc, HOTE, 60);
    const cat = banc.getState().catalogue;
    const d = brouillonAuxJets(withCareer(banc.getState().creation!.brouillon, CARRIERE_DE_LA_RECRUE), 'presentation', cat);
    expect(buildHero(d, fabriqueLocale('h'), undefined, cat).mutations!.map((m) => m.id)).toEqual([AUTRE_MUTATION_PHYSIQUE]);
    const fiche = partDeLaFiche(ficheDeHerosDuBrouillon(d, undefined, cat));
    expect(refusDeLaFiche(fiche, cat)).toBeUndefined();
    expect(heroDeFiche({ ...fiche, id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'), cat).mutations!.map((m) => m.id)).toEqual([AUTRE_MUTATION_PHYSIQUE]);
  });
});
