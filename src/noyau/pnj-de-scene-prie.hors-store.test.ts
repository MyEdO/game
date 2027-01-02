/**
 * Un PNJ de scène à fiche prie hors combat (effet `castSpell`), hébergé le temps de son incantation (`pnjsHeberges`) :
 * Test de Prière, Colère des dieux et Flow du miracle du noyau, sans bataille. LDB 43 l.93-97 ; LDB 40 l.13, l.36, l.46 ;
 * #5166 La prêtresse, ses sorts et la Colère sont ceux que ce fichier déclare (`pnjPriant.testkit.ts`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyEffects } from './effets/effets';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { BENEDICTION, COLERE, CRITIQUES, PRIERE, SOEUR, blesse, poserLaPrierePnj, profilDeStatbloc, sansPriere } from './pnjPriant.testkit';
import { chargerLaSave, exporterLaSauvegarde, lireSave, refusDeSauvegarde, snapshotSave } from './persistance/save';
import { intentAllowedFor } from './netOwnership';
import { corruptionTarget } from './corruptionFlow';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie } from './index';
import { initialNet, type Jeu, type NetState } from './etat';
import type { Combatant } from '../engine/types';
import type { CreatureData } from '../data/schemas/creatures.types';
import type { EntreeVivante } from '../data/schemas/datasets';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Scene, SceneEntity } from './monde/scene';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { validateScene } from './validateScene';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { sceneSchema } from '../data/schemas/defs-scenes/scene';
import type { ActeurDeScene } from '../data/schemas/defs-scenes/communs';
import { TIME_COST } from '../engine/timeCost';
import type { SpellData } from '../data';
import { t } from '../i18n';
import { entreeDeRefus } from '../engine/journal';
import { texteRedige } from '../hote/journal.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation, idDeLIncantation } from './incantation.testkit';

afterEach(() => { vi.restoreAllMocks(); });

/** Un Miracle lent, que l'interruption perd, et une prière de Rounds : (Bonus de Sociabilité) Blessures. LDB 43 l.11-20, l.97 */
const differee = (id: string, temps: object): EntreeVivante<SpellData> => ({ ...PRIERE, id: idDeFixture('spell', id), label: id, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'delayed', ...temps, ops: [{ op: 'heal', amount: { bonusOf: 'sociabilite' } }] }] } } as SpellData['effects'] });
const LENT = differee('miracle-lent', { afterMinutes: 10, interruptible: 'soin' });
const LONGUE = differee('longue-priere', { afterRounds: { minimum: 1, of: { sum: [10, { times: { of: { bonusOf: 'sociabilite' }, facteur: -1 } }] } }, interruptible: 'priere' });

poserLaPrierePnj([LENT, LONGUE]);

/** Une créature de fixture du bestiaire, Prière 75, dont le profil imprime la seule Bénédiction de fixture. */
const CREATURE: EntreeVivante<CreatureData> = {
  id: idDeFixture('creature', 'pretresse-de-fixture'), type: 'creatures', label: 'Prêtresse de fixture', titre: null, folder: null, appearance: { species: 'humains-reiklander' }, char: profilDeStatbloc(), traits: [], optionals: [],
  skills: [{ id: 'priere', value: 75 }], talents: [{ id: 'beni' }, { id: 'invocation' }], trappings: [],
  spells: [idDeFixture('spell', BENEDICTION.id)], source: { book: 'livre-de-base', page: 1 }, followsCharacterRules: true,
};
poserLeDataset('creatures', (livre) => [...livre, CREATURE]);

/** Le banc, ouvert après la pose des fixtures : il compose son catalogue à l'ouverture. */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** La prêtresse de la créature de fixture. */
const PRETRESSE = { id: 'pretresse', kind: 'personnage', creature: { id: CREATURE.id }, pos: { x: 3, y: 3 } } as SceneEntity;

const LARMES = { type: 'castSpell', caster: { kind: 'entite', entityId: { id: 'soeur' } }, spell: { id: PRIERE.id }, target: { kind: 'groupe', rang: 1 } } as const;

function scene(): Scene {
  const sc = testScene();
  return { ...sc, entities: [...sc.entities, SOEUR] };
}

function monte(net: Partial<NetState> = {}): void {
  banc.setState({ party: [blesse(groupeDeScenario(idsDeTest, ['soldat'])[0])], scene: scene(), battle: null, pendingCascade: null, journal: [], net: { ...initialNet(), ...net } });
}

const s = (): Jeu => banc.getState();
const critiques = (): number => s().party[0].traumas?.length ?? 0;
const prier = (): void => { applyEffects(banc.getState, banc.setState, [LARMES]); };
/** Le combattant hébergé, `undefined` hors hébergement. */
const heberge = (): Combatant | undefined => s().pnjsHeberges[0]?.fiche;
const AVEC_MJ: Partial<NetState> = { mode: 'hote', mySeat: 0, gmSeat: 0 };

describe('Le Miracle de fixture par un PNJ de scène, sans MJ : le Test part seul', () => {
  it('Test réussi : 1 Blessure Critique guérie (LDB 43 l.97)', () => {
    monte();
    imposerLesD100(44);
    prier();
    expect(critiques()).toBe(CRITIQUES - 1);
    expect(incantationEnCours(s())).toBeNull();
    expect(s().pendingCascade).toBeNull();
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('+2 DR : une Blessure Critique de plus (LDB 43 l.97)', () => {
    monte();
    imposerLesD100(24);
    prier();
    expect(critiques()).toBe(CRITIQUES - 2);
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('Maladresse : la Colère des dieux frappe la prêtresse, rien n’est guéri (LDB 40 l.13, l.46)', () => {
    monte();
    imposerLesD100(99, 63);
    prier();
    expect(critiques()).toBe(CRITIQUES);
    expect(s().journal.map((l) => texteRedige(l)).join('\n')).toContain(COLERE.avertissement);
    expect(incantationEnCours(s())).toBeNull();
    expect(s().pendingCascade).toBeNull();
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('une cible absente : la prière est refusée, la prêtresse ne la reporte pas sur elle-même (MyEdO/game#5465)', () => {
    monte();
    applyEffects(banc.getState, banc.setState, [{ ...LARMES, target: { kind: 'entite', entityId: { id: 'absent' } } }]);
    expect(s().journal[s().journal.length - 1]).toEqual(entreeDeRefus({ motif: 'cibleAbsente', id: 'absent' }));
    expect(critiques()).toBe(CRITIQUES);
    expect(incantationEnCours(s())).toBeNull();
    expect(s().pnjsHeberges).toEqual([]);
  });

  it('désignée comme cible, la prêtresse prie sur elle-même (MyEdO/game#5465)', () => {
    monte();
    imposerLesD100(99, 63);
    applyEffects(banc.getState, banc.setState, [{ ...LARMES, target: { kind: 'entite', entityId: { id: 'soeur' } } }]);
    expect(s().journal.map((l) => texteRedige(l)).join('\n'), 'la prière part : sa Maladresse appelle la Colère').toContain(COLERE.avertissement);
    expect(critiques()).toBe(CRITIQUES);
  });

  it('le PNJ hébergé n’est jamais la cible d’une Corruption sans désignation', () => {
    monte(AVEC_MJ);
    const party = s().party.map((h) => ({ ...h, dead: true }));
    banc.setState({ party });
    prier();
    expect(heberge()?.id).toBe('soeur');
    expect(corruptionTarget(s())).toBeUndefined();
  });
});

describe('Un Miracle différé par un PNJ de scène, au Bonus de Sociabilité du PNJ', () => {
  const recoit = (sort: string, minutes: number): [blessures: number, passees: number] => {
    monte();
    const [soldat] = s().party, depuis = s().gameTime;
    banc.setState({ party: [{ ...soldat, wounds: { ...soldat.wounds, current: 1 }, characteristics: { ...soldat.characteristics, sociabilite: 10 } }] });
    imposerLesD100(44);
    applyEffects(banc.getState, banc.setState, [{ ...LARMES, spell: { id: sort } }]);
    if (minutes) banc.actions.avancerLHorloge(minutes);
    return [s().party[0].wounds.current - 1, s().gameTime - depuis];
  };
  it('le soin lent agit à son heure, la prêtresse demeurée dans la scène (LDB 43 l.20)', () => {
    expect([recoit(LENT.id, 9), recoit(LENT.id, 10)]).toEqual([[0, 9], [3, 10]]);
  });
  it('la prière se dit d’un trait : ses Rounds passent, puis elle agit (LDB 43 l.97)', () => {
    expect(recoit(LONGUE.id, 0)).toEqual([3, 7 * TIME_COST.combatRound]);
    expect(s().pnjsHeberges).toEqual([]);
  });
});

describe('Le Miracle de fixture par un PNJ de scène, avec MJ : le siège du monde tient la modale', () => {
  it('seul le siège MJ lance et valide le Test de la prêtresse ; sauvegardée pendant l’incantation, la partie relue la reprend (#5350)', () => {
    monte(AVEC_MJ);
    prier();
    expect(incantationEnCours(s())?.casterId).toBe('soeur');
    expect(incantationEnCours(s())?.result).toBeNull();
    expect(intentAllowedFor(s(), 0, 'jetLancer', ['cascade', idDeLIncantation(s())])).toBe(true);
    expect(intentAllowedFor(s(), 1, 'jetLancer', ['cascade', idDeLIncantation(s())])).toBe(false);
    expect(refusDeSauvegarde(s())).toBeNull();
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState(chargerLaSave(lue).etat);
    expect(incantationEnCours(s())?.casterId).toBe('soeur');
    expect(heberge()?.id).toBe('soeur');
    imposerLesD100(44);
    jeterLIncantation(s());
    s().jetValider('cascade');
    expect(critiques()).toBe(CRITIQUES - 1);
    expect(s().pnjsHeberges).toEqual([]);
    expect(refusDeSauvegarde(s())).toBeNull();
  });

  it('Colère qui ouvre un Test : l’hôte vit jusqu’à la dernière étape de la prêtresse, la sauvegarde attend la fin de l’incantation seule (LDB 40 l.46)', () => {
    monte(AVEC_MJ);
    prier();
    imposerLesD100(99, 3, 99);
    jeterLIncantation(s());
    s().jetValider('cascade');
    expect(incantationEnCours(s())).toBeNull();
    // La table de la Colère, puis le Test de Résistance qu'elle ouvre : deux étapes de la prêtresse après le jet.
    expect(s().pendingCascade?.participants.filter((st) => st.actorId === 'soeur' && !st.committed).map((st) => st.kind)).toEqual(['tableDIncantationImparfaite']);
    expect(heberge()?.id).toBe('soeur');
    expect(refusDeSauvegarde(s()), 'l’incantation finie, l’hébergée se sauvegarde avec sa fiche (#5350)').toBeNull();
    s().jetLancer('cascade');
    expect(s().pendingCascade?.participants.map((st) => st.kind)).toContain('testDeclenche');
    expect(heberge()?.conditions.map((c) => c.id)).toContain('sonne');
    s().fenetreFermer('cascade');
    expect(s().pendingCascade).toBeNull();
    expect(s().journal.map((l) => texteRedige(l)).join('\n')).toContain(COLERE.vision);
    expect(s().pnjsHeberges).toEqual([]);
    expect(refusDeSauvegarde(s())).toBeNull();
  });

  it('la suite du même lot attend la fin de l’incantation, comme deux incantations l’une après l’autre (MyEdO/game#5337)', () => {
    monte(AVEC_MJ);
    applyEffects(banc.getState, banc.setState, [LARMES, { type: 'setFlag', flag: 'exaucee', value: true }, LARMES, { type: 'setFlag', flag: 'comblee', value: true }]);
    const passees = () => [critiques(), !!s().flags.exaucee, !!s().flags.comblee];
    const prieEtValide = () => { imposerLesD100(44); jeterLIncantation(s()); s().jetValider('cascade'); };
    expect(passees()).toEqual([CRITIQUES, false, false]);
    prieEtValide();
    expect(passees()).toEqual([CRITIQUES - 1, true, false]);
    expect(incantationEnCours(s())?.casterId, 'la seconde prière s’ouvre après la première').toBe('soeur');
    prieEtValide();
    expect(passees()).toEqual([CRITIQUES - 2, true, true]);
    expect([s().pendingCascade, s().pnjsHeberges]).toEqual([null, []]);
  });

  it('la suite attend aussi la Colère qu’ouvre la Maladresse ; à la Prière abandonnée, elle se joue (MyEdO/game#5337)', () => {
    const lot = [LARMES, { type: 'setFlag', flag: 'exaucee', value: true }] as const;
    monte(AVEC_MJ);
    applyEffects(banc.getState, banc.setState, [...lot]);
    imposerLesD100(99, 3, 99);
    jeterLIncantation(s());
    s().jetValider('cascade');
    expect([s().pendingCascade?.participants.some((st) => !st.committed), !!s().flags.exaucee]).toEqual([true, false]);
    s().jetLancer('cascade');
    s().fenetreFermer('cascade');
    expect([s().pendingCascade, !!s().flags.exaucee]).toEqual([null, true]);
    monte(AVEC_MJ);
    banc.setState({ flags: {} });
    applyEffects(banc.getState, banc.setState, [...lot]);
    expect(!!s().flags.exaucee).toBe(false);
    s().jetAnnuler('cascade');
    expect([s().pendingCascade, !!s().flags.exaucee]).toEqual([null, true]);
  });

  it('renoncer à la Prière libère la prêtresse', () => {
    monte(AVEC_MJ);
    prier();
    s().jetAnnuler('cascade');
    expect(incantationEnCours(s())).toBeNull();
    expect(s().pnjsHeberges).toEqual([]);
    expect(critiques()).toBe(CRITIQUES);
  });
});

describe('Surincantation d’une Bénédiction par un PNJ de scène, sans MJ', () => {
  it('+2 DR : la Cible de plus va au second héros blessé, du camp de la cible principale (LDB 41 l.21-27)', () => {
    const [soldat, chasseur] = groupeDeScenario(idsDeTest, ['soldat', 'chasseur']).map((h) => ({ ...h, wounds: { ...h.wounds, current: 1 } }));
    banc.setState({ party: [soldat, chasseur], scene: { ...scene(), entities: [...scene().entities, PRETRESSE] }, battle: null, pendingCascade: null, journal: [], net: initialNet() });
    imposerLesD100(5);
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: PRETRESSE.id } }, spell: { id: BENEDICTION.id }, target: { kind: 'groupe', rang: 1 } }]);
    expect(s().party.map((h) => h.wounds.current), s().journal.map((l) => texteRedige(l)).join(' | ')).toEqual([2, 2]);
    expect(s().pnjsHeberges).toEqual([]);
  });
});

describe('Le Miracle de fixture par la Partie, en coop sans MJ', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  const flow: FlowDeScene = { kind: 'effet', effet: LARMES };

  it('la réponse de dialogue fait prier la sœur : le Test part seul et le geste se clôt', () => {
    const net: NetState = { ...initialNet(), mode: 'local' };
    const partie = creerPartie({
      ...etatInitialDuJeu(), screen: 'campaign', party: [blesse(groupeDeScenario(idsDeTest, ['soldat'])[0])], scene: scene(), net,
      dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choix: [{ id: 'prier', label: 'Implorer la sœur', flow }] }] }, nodeId: 'n1', session: 1 },
    }, ENTREES);
    imposerLesD100(44);
    partie.envoyer({ type: 'fenetreChoisir', args: ['dialogue', 'reponse', 'prier'] });
    const fin = partie.etat();
    expect(incantationEnCours(fin)).toBeNull();
    expect(fin.pendingCascade).toBeNull();
    expect(fin.pnjsHeberges).toEqual([]);
    expect(fin.party[0].traumas).toHaveLength(CRITIQUES - 1);
  });
});

describe('validation d’auteur de l’effet Incanter par un personnage de la scène', () => {
  /** Les fautes de la scène dont un dialogue fait prier `sort` à l'entité `entite`. */
  const fautes = (entite: SceneEntity, sort: string = PRIERE.id): string[] => {
    const sc = testScene();
    const flow: FlowDeScene = { kind: 'effet', effet: { ...LARMES, caster: { kind: 'entite', entityId: { id: entite.id } }, spell: { id: sort } } };
    const avec: Scene = { ...sc, entities: [...sc.entities, entite], dialogues: [{ id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choix: [{ id: 'prier', label: 'Implorer', flow }] }] }] };
    return validateScene([avec]).filter((w) => w.level === 'error' && /Incanter/.test(w.message)).map((w) => w.message);
  };

  it('une prêtresse à Invocation prie un Miracle de son dieu sans faute', () => {
    expect(fautes(SOEUR)).toEqual([]);
  });

  it('une prêtresse du bestiaire prie un sort que son profil imprime sans faute', () => {
    expect(fautes(PRETRESSE, BENEDICTION.id)).toEqual([]);
  });

  it('une cible hors des personnages de la scène est une faute ; un rang du groupe n’en est pas une (MyEdO/game#5337)', () => {
    const verdict = (target: ActeurDeScene): boolean => {
      const sc = scene();
      const flow: FlowDeScene = { kind: 'effet', effet: { ...LARMES, target } };
      return parserSousCatalogue(sceneSchema, { ...sc, dialogues: [{ id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choix: [{ id: 'prier', label: 'Implorer', flow }] }] }] }, catalogueDuProcessus()).success;
    };
    expect([verdict({ kind: 'groupe', rang: 1 }), verdict({ kind: 'entite', entityId: { id: 'soeur' } }), verdict({ kind: 'entite', entityId: { id: 'soldat-de-test' } })]).toEqual([true, true, false]);
  });

  it('un sort que le profil imprimé ne porte pas est une faute nommée', () => {
    expect(fautes(PRETRESSE, PRIERE.id)).toEqual([`Incanter → le PNJ « pretresse » : « ${PRIERE.label} » n’est pas des sorts qu’imprime le profil du PNJ.`]);
  });

  it('un sort hors des listes que la fiche ouvre est une faute nommée', () => {
    expect(fautes(sansPriere('soldat', { x: 3, y: 3 }))).toEqual([`Incanter → le PNJ « soldat » : ${t('refus.horsListes', { sort: PRIERE.label })}`]);
  });
});
