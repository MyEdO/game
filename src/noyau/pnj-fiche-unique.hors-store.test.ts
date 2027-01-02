/**
 * #1882 — UNE dérivation entité → adversaire (`noyau/monde/sceneNpc.ts`), lue par le combat (`ficheDEntite`,
 * `combat/ouverture.ts` › spawn de rencontre) et par les lecteurs hors combat (`sceneNpc` : taverne,
 * marchandage, infirmerie `effets/appliquer.ts` › `openMedicalAidEffect`).
 *  · UN nom : celui que l'entité donne, sur les deux chemins.
 *  · Une réf. de personnage MORTE (scène vivante de l'éditeur, que la porte `parseProject` n'a pas vue)
 *    ne donne AUCUNE fiche : aucun lecteur ne reçoit un mannequin, chacun DIT le refus.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { type SceneEntity } from './monde/scene';
import { ficheDEntite, FicheAbsente, sceneNpc } from './monde/sceneNpc';
import { jouerALaTaverne, tavernNpcOffers } from './tavernFlow';
import { activeSequence } from './sequenceCore';
import { applyEffects } from './effets/effets';
import type { Combatant } from '../engine/types';
import { EFFECT_HANDLERS } from './effets/effets';
import { startPursuitSchema, givePossessionSchema } from '../data/schemas/defs-scenes/variantesDEffet';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { sceneEntitySchema } from '../data/schemas/defs-scenes/scene';
import { validateScene } from './validateScene';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { entreeDeRefus } from '../engine/journal';
import { usesSuddenDeath } from '../engine/poseDesEtats';
import { gainDeLaVictoire } from '../engine/elan';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
/** Le résolveur de preset du narratif chargé sur le banc. */
const presetPnjById = (id: string) => presetDuNarratif(get().campaignNarratif)(id);

function pose(entities: SceneEntity[]): void {
  set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[], scene: { ...emptyScene('scene-test', undefined, undefined, get().catalogue), entities }, battle: null, sequence: null, pendingCascade: null, medic: null } as never);
}

const GERTA: SceneEntity = { id: 'gerta', kind: 'personnage', pos: { x: 1, y: 1 }, label: 'Gerta la Rusée', creature: { id: 'humain' }, tavernGame: { id: 'dominos' } };
const MORT: SceneEntity = { id: 'fantome', kind: 'personnage', pos: { x: 2, y: 2 }, label: 'Le Fantôme', creature: { id: 'creature-fantome-xyz' }, tavernGame: { id: 'dominos' } };

describe('#1882 — un PNJ, une fiche, UN nom', () => {
  
  it('le même PNJ nommé porte le même nom en combat (`ficheDEntite`) et à la taverne (`sceneNpc`)', () => {
    pose([GERTA]);
    const combat = ficheDEntite(GERTA, presetPnjById, sourceDeLaGraine, undefined, get().catalogue);
    const taverne = sceneNpc(get().scene, 'gerta', presetPnjById, sourceDeLaGraine, undefined, get().catalogue)!;
    expect(combat.label).toBe('Gerta la Rusée');
    expect(taverne.label).toBe(combat.label);
    jouerALaTaverne(get, set, get().party[0].id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'gerta' } });
    expect(activeSequence<{ opponentName: string }>(get)!.chargeUtile.opponentName).toBe(combat.label);
  });

  it('sans nom d’entité, l’individu anonyme porte le même nom tiré sur les deux chemins (#3712)', () => {
    const anonyme: SceneEntity = { ...GERTA, label: undefined };
    pose([anonyme]);
    const combat = ficheDEntite(anonyme, presetPnjById, sourceDeLaGraine, undefined, get().catalogue).label;
    expect(combat).not.toBe(entreeDe('creatures', 'humain', get().catalogue)!.label);
    expect(sceneNpc(get().scene, 'gerta', presetPnjById, sourceDeLaGraine, undefined, get().catalogue)!.label).toBe(combat);
  });
});

describe('#7426 — le PNJ que l’auteur dit important (`SceneEntity.important`)', () => {
  it('enrôlé dans une rencontre, il échappe à la Mort subite ; son semblable sans le champ y est sujet (LDB 18 l.46)', () => {
    const brigand = (id: string, x: number): SceneEntity => ({ id, kind: 'personnage', pos: { x, y: 4 }, creature: { id: 'humain' } });
    const auteur = emptyScene('embuscade', 8, 8, get().catalogue);
    auteur.entities.push({ id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } }, { ...brigand('chef', 4), important: true }, { ...brigand('sbire', 6), meurtSubitement: true }, { ...brigand('ennemi-jure', 5), nemesis: true });
    auteur.encounters = [{ id: 'enc', members: [{ entityId: { id: 'chef' } }, { entityId: { id: 'sbire' } }, { entityId: { id: 'ennemi-jure' } }] }];
    set({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 1) as Combatant[] });
    get().lancerLaScene(auteur);
    get().lancerLeCombat('enc', undefined, { noSurprise: true });
    const sujet = (id: string) => usesSuddenDeath(get().battle!.combatants.find((c) => c.id === id)!, get().catalogue);
    expect([sujet('chef'), sujet('sbire'), sujet('ennemi-jure')], 'une némésis est un PNJ important (LDB 14 l.205)').toEqual([false, true, false]);
    expect(['chef', 'sbire', 'ennemi-jure'].map((id) => gainDeLaVictoire(get().battle!.combatants.find((c) => c.id === id)!))).toEqual([1, 0, 2]);
    expect(['chef', 'sbire', 'ennemi-jure'].map((id) => get().battle!.combatants.find((c) => c.id === id)!.meurtSubitement), 'l’issue de la Mort subite se lit sur l’entité (LDB 18 l.46)').toEqual([undefined, true, undefined]);
  });
});

describe('#1882 — la porte et la fiche disent la MÊME chose d’un porteur', () => {
  it('un `presetId` VIDE n’est pas un porteur : l’entité que le schéma et `validateScene` acceptent, `ficheDEntite` la joue', () => {
    const ent = { id: 'p', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: 'humain' }, presetId: '' } as SceneEntity;
    expect(parserSousCatalogue(sceneEntitySchema, ent, get().catalogue).success).toBe(true);
    const sc = emptyScene('scene-test', 8, 8, get().catalogue); sc.entities.push(ent);
    expect(validateScene([sc], undefined, undefined, get().catalogue).filter((w) => w.level === 'error')).toEqual([]);
    expect(ficheDEntite(ent, presetPnjById, sourceDeLaGraine, undefined, get().catalogue).creatureId).toBe('humain');
  });
});

describe('#1882 — réf. de personnage MORTE : aucun mannequin, nulle part', () => {
  
  it('combat : `ficheDEntite` LÈVE en nommant la réf.', () => {
    expect(() => ficheDEntite(MORT, presetPnjById, sourceDeLaGraine, undefined, get().catalogue)).toThrow(FicheAbsente);
    expect(() => ficheDEntite(MORT, presetPnjById, sourceDeLaGraine, undefined, get().catalogue)).toThrow('réf. « creature-fantome-xyz » irrésoluble');
  });

  it('taverne : le PNJ n’est pas offert, et la partie ne s’ouvre pas contre lui', () => {
    pose([MORT]);
    expect(tavernNpcOffers(get().scene, presetPnjById, undefined, get().catalogue)).toEqual([]);
    jouerALaTaverne(get, set, get().party[0].id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'fantome' } });
    expect(activeSequence(get)).toBeFalsy();
  });

  it('marchandage : aucun marchand à fiche (`sceneNpc` rend `undefined`)', () => {
    pose([MORT]);
    expect(sceneNpc(get().scene, 'fantome', presetPnjById, sourceDeLaGraine, undefined, get().catalogue)).toBeUndefined();
  });

  it('infirmerie : aucune infirmerie ne s’ouvre, le refus est DIT au journal', () => {
    pose([MORT]);
    applyEffects(get, set, [{ type: 'medicalAid', entityId: { id: 'fantome' }, acts: [{ act: 'blessures', montant: { brass: 60 } }] }]);
    expect(get().medic).toBeFalsy();
    expect(get().journal).toContainEqual(entreeDeRefus({ motif: 'medecinAbsent', id: 'fantome' }));
  });
});

describe('#1882 — adversaire de poursuite et possession : une réf. RÉSOLUE, jamais semée vide', () => {
  const poursuite = (creatureId: string) => ({ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: creatureId }] });

  it('le schéma refuse une créature vide ou morte, accepte une créature du bestiaire', () => {
    expect(parserSousCatalogue(startPursuitSchema, poursuite(''), get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(startPursuitSchema, poursuite('creature-fantome-xyz'), get().catalogue).success).toBe(false);
    expect(parserSousCatalogue(startPursuitSchema, poursuite('loup'), get().catalogue).success).toBe(true);
    expect(parserSousCatalogue(givePossessionSchema, { type: 'givePossession', nature: 'vehicule', possession: { id: '', type: 'vehicle' } }, get().catalogue).success).toBe(false);
  });

  it('un effet NEUF sème le premier offert du catalogue, et passe son propre schéma', () => {
    const p = EFFECT_HANDLERS.startPursuit.make(get().catalogue) as ReturnType<typeof poursuite>;
    expect(entreeDe('creatures', p.foes[0].id, get().catalogue)).toBeDefined();
    expect(parserSousCatalogue(startPursuitSchema, p, get().catalogue).success).toBe(true);
    const g = EFFECT_HANDLERS.givePossession.make(get().catalogue) as { possession: { id: string } };
    expect(entreeDe('creatures', g.possession.id, get().catalogue)).toBeDefined();
    expect(parserSousCatalogue(givePossessionSchema, g, get().catalogue).success).toBe(true);
    expect(entreeDe('vehicles', '', get().catalogue)).toBeUndefined();
  });
});
