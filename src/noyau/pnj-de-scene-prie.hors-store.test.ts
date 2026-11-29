/**
 * Un PNJ de scène à fiche prie hors combat (effet `castSpell`), hébergé le temps de son incantation (`pnjHeberge`) :
 * Test de Prière, Colère des dieux et Flow du miracle du noyau, sans bataille. LDB 43 l.93-97 ; LDB 40 l.13, l.36, l.46 ;
 * #5166
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyEffects } from './combatEffects';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/test-fixture';
import { avecSequelles, traumaById, dechirureFractureFicheId } from '../engine/trauma';
import { refusDeSauvegarde } from './persistance/save';
import { intentAllowedFor } from './netOwnership';
import { corruptionTarget } from './corruptionFlow';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie } from './index';
import { initialNet, type Jeu, type NetState } from './etat';
import type { Combatant, HitLocation } from '../engine/types';
import type { Scene, SceneEntity } from './monde/scene';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { validateScene } from './validateScene';
import { t } from '../i18n';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

/** Sœur de Shallya : prêtresse au 2e Niveau, Invocation (Shallya) ; Prière 45, Bonus de Sociabilité 3. */
const SOEUR: SceneEntity = {
  id: 'soeur', kind: 'personnage', label: 'Sœur Hilde', creature: { id: 'humain' }, pos: { x: 2, y: 2 },
  carrieres: { pretre: 2 }, talentsDeCarriere: { pretre: [{ id: 'invocation', spec: 'shallya' }] },
} as SceneEntity;

/** Une Prêtresse de Shallya du bestiaire, dont le profil imprime les sorts. */
const PRETRESSE = { id: 'pretresse', kind: 'personnage', creature: { id: 'pretresse-de-shallya' }, pos: { x: 3, y: 3 } } as SceneEntity;

const LARMES = { type: 'castSpell', casterId: 'soeur', sort: { id: 'larmes-de-shallya' }, targetId: 'soldat-de-test' } as const;

const LOCS: HitLocation[] = ['brasG', 'brasD', 'jambeG', 'jambeD'];

/** Le soldat, porteur de quatre Blessures Critiques (déchirures mineures). */
function blesse(): Combatant {
  const [hero] = groupeDeScenario(idsDeTest, 'soldat');
  hero.traumas = avecSequelles([], LOCS.map((loc) => traumaById(dechirureFractureFicheId('dechirure', 'mineur', loc), { be: 25 }, loc)!));
  hero.criticalWounds = LOCS.length;
  return hero;
}

function scene(): Scene {
  const sc = testScene();
  return { ...sc, entities: [...sc.entities, SOEUR] };
}

function monte(net: Partial<NetState> = {}): void {
  banc.setState({ party: [blesse()], scene: scene(), battle: null, pendingCast: null, pendingCascade: null, journal: [], net: { ...initialNet(), ...net } });
}

const s = (): Jeu => banc.getState();
const critiques = (): number => s().party[0].traumas?.length ?? 0;
const prier = (): void => { applyEffects(banc.getState, banc.setState, [LARMES]); };
/** Le combattant hébergé, `undefined` hors hébergement. */
const heberge = (): Combatant | undefined => s().pnjHeberge?.combattant;
const AVEC_MJ: Partial<NetState> = { mode: 'hote', mySeat: 0, gmSeat: 0 };

describe('Larmes de Shallya par un PNJ de scène, sans MJ : le Test part seul', () => {
  it('Test réussi : 1 Blessure Critique guérie (LDB 43 l.97)', () => {
    monte();
    imposerLesD100(44);
    prier();
    expect(critiques()).toBe(LOCS.length - 1);
    expect(s().pendingCast).toBeNull();
    expect(s().pendingCascade).toBeNull();
    expect(s().pnjHeberge).toBeNull();
  });

  it('+2 DR : une Blessure Critique de plus (LDB 43 l.97)', () => {
    monte();
    imposerLesD100(24);
    prier();
    expect(critiques()).toBe(LOCS.length - 2);
    expect(s().pnjHeberge).toBeNull();
  });

  it('Maladresse : la Colère des dieux frappe la prêtresse, rien n’est guéri (LDB 40 l.13, l.46)', () => {
    monte();
    imposerLesD100(99, 63);
    prier();
    expect(critiques()).toBe(LOCS.length);
    expect(s().journal.map((l) => l.texte).join('\n')).toMatch(/Colère des dieux/);
    expect(s().pendingCast).toBeNull();
    expect(s().pendingCascade).toBeNull();
    expect(s().pnjHeberge).toBeNull();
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

describe('Larmes de Shallya par un PNJ de scène, avec MJ : le siège du monde tient la modale', () => {
  it('seul le siège MJ lance et valide le Test de la prêtresse ; la sauvegarde attend la fin du geste', () => {
    monte(AVEC_MJ);
    prier();
    expect(s().pendingCast?.casterId).toBe('soeur');
    expect(s().pendingCast?.result).toBeNull();
    expect(intentAllowedFor(s(), 0, 'jetLancer', ['incantation'])).toBe(true);
    expect(intentAllowedFor(s(), 1, 'jetLancer', ['incantation'])).toBe(false);
    expect(refusDeSauvegarde(s(), 0)).toBe('incantation');
    imposerLesD100(44);
    s().jetLancer('incantation');
    s().jetValider('incantation');
    expect(critiques()).toBe(LOCS.length - 1);
    expect(s().pnjHeberge).toBeNull();
    expect(refusDeSauvegarde(s(), 0)).toBeNull();
  });

  it('Colère « Visions sacrées » : l’hôte vit jusqu’à la dernière étape de la prêtresse (LDB 40 l.46)', () => {
    monte(AVEC_MJ);
    prier();
    imposerLesD100(99, 3, 99);
    s().jetLancer('incantation');
    s().jetValider('incantation');
    expect(s().pendingCast).toBeNull();
    // La table de la Colère, puis le Test de Résistance qu'elle ouvre : deux étapes de la prêtresse après le jet.
    expect(s().pendingCascade?.participants.filter((st) => st.actorId === 'soeur' && !st.committed).map((st) => st.kind)).toEqual(['tableDIncantationImparfaite']);
    expect(heberge()?.id).toBe('soeur');
    expect(refusDeSauvegarde(s(), 0)).toBe('incantation');
    s().jetLancer('cascade');
    expect(s().pendingCascade?.participants.map((st) => st.kind)).toContain('testDeclenche');
    expect(heberge()?.conditions.map((c) => c.id)).toContain('sonne');
    expect(refusDeSauvegarde(s(), 0)).toBe('incantation');
    s().fenetreFermer('cascade');
    expect(s().pendingCascade).toBeNull();
    expect(s().journal.map((l) => l.texte).join('\n')).toMatch(/Visions sacrées/);
    expect(s().pnjHeberge).toBeNull();
    expect(refusDeSauvegarde(s(), 0)).toBeNull();
  });

  it('renoncer à la Prière libère la prêtresse', () => {
    monte(AVEC_MJ);
    prier();
    s().jetAnnuler('incantation');
    expect(s().pendingCast).toBeNull();
    expect(s().pnjHeberge).toBeNull();
    expect(critiques()).toBe(LOCS.length);
  });
});

describe('Surincantation d’une Bénédiction par un PNJ de scène, sans MJ', () => {
  it('+2 DR : la Cible de plus va au second héros blessé, du camp de la cible principale (LDB 41 l.21-27)', () => {
    const [soldat, chasseur] = groupeDeScenario(idsDeTest, 'soldat', 'chasseur').map((h) => ({ ...h, wounds: { ...h.wounds, current: 1 } }));
    banc.setState({ party: [soldat, chasseur], scene: { ...scene(), entities: [...scene().entities, PRETRESSE] }, battle: null, pendingCast: null, pendingCascade: null, journal: [], net: initialNet() });
    imposerLesD100(5);
    applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', casterId: PRETRESSE.id, sort: { id: 'benediction-de-guerison' }, targetId: soldat.id }]);
    expect(s().party.map((h) => h.wounds.current), s().journal.map((l) => l.texte).join(' | ')).toEqual([2, 2]);
    expect(s().pnjHeberge).toBeNull();
  });
});

describe('Larmes de Shallya par la Partie, en coop sans MJ', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 7, reglesMaison: {}, cadence: 'manuel', desFixes: false, persisterLeHeros: () => {} };
  const flow: FlowDeScene = { kind: 'effet', effet: LARMES };

  it('la réponse de dialogue fait prier la sœur : le Test part seul et le geste se clôt', () => {
    const net: NetState = { ...initialNet(), mode: 'local' };
    const partie = creerPartie({
      ...etatInitialDuJeu(), screen: 'campaign', party: [blesse()], scene: scene(), net,
      dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choices: [{ id: 'prier', label: 'Implorer la sœur', flow }] }] }, nodeId: 'n1', session: 1 },
    }, ENTREES);
    imposerLesD100(44);
    partie.envoyer({ type: 'fenetreChoisir', args: ['dialogue', 'reponse', 'prier'] });
    const fin = partie.etat();
    expect(fin.pendingCast).toBeNull();
    expect(fin.pendingCascade).toBeNull();
    expect(fin.pnjHeberge).toBeNull();
    expect(fin.party[0].traumas).toHaveLength(LOCS.length - 1);
  });
});

describe('validation d’auteur de l’effet Incanter par un personnage de la scène', () => {
  /** Les fautes de la scène dont un dialogue fait prier `sort` à l'entité `entite`. */
  const fautes = (entite: SceneEntity, sort = 'larmes-de-shallya'): string[] => {
    const sc = testScene();
    const flow: FlowDeScene = { kind: 'effet', effet: { ...LARMES, casterId: entite.id, sort: { id: sort } } };
    const avec: Scene = { ...sc, entities: [...sc.entities, entite], dialogues: [{ id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choices: [{ id: 'prier', label: 'Implorer', flow }] }] }] };
    return validateScene([avec]).filter((w) => w.level === 'error' && /Incanter/.test(w.message)).map((w) => w.message);
  };

  it('une prêtresse de Shallya à fiche prie Larmes de Shallya sans faute', () => {
    expect(fautes(SOEUR)).toEqual([]);
  });

  it('une prêtresse de Shallya du bestiaire prie un sort que son profil imprime sans faute', () => {
    expect(fautes(PRETRESSE)).toEqual([]);
  });

  it('un sort que le profil imprimé ne porte pas est une faute nommée', () => {
    expect(fautes(PRETRESSE, 'benediction-de-courage')).toEqual([`Incanter → le PNJ « pretresse » : ${t('sortsDuPnj.refus.horsImprimes', { sort: 'benediction-de-courage' })}`]);
  });

  it('un personnage sans fiche est une faute nommée', () => {
    expect(fautes({ id: 'ombre', kind: 'personnage', pos: { x: 3, y: 3 } } as SceneEntity)).toEqual([expect.stringMatching(/« ombre » n'a aucune fiche/)]);
  });

  it('un sort hors des listes que la fiche ouvre est une faute nommée', () => {
    expect(fautes({ id: 'soldat', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 3, y: 3 }, carrieres: { soldat: 1 } } as SceneEntity)).toEqual([`Incanter → le PNJ « soldat » : ${t('sortsDuPnj.refus.horsListes', { sort: 'Larmes de Shallya' })}`]);
  });
});
