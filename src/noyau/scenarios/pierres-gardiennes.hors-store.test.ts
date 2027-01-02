/** Le scénario « La pierre gardienne » joué par ses gestes : ses trois Rituels et ce que devient le lieu. VDM 12 l.56-68, l.187-240 ; VDM 86 l.41-89, VDM 87 l.3-26 */
import { emptyScene } from '../monde/sceneNeuve';
import { poserLEtat } from '../../engine/poseDesEtats';
import { COND } from '../../engine/etatsNommes';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../../engine/clock';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { scenario } from '../../scenes/test-scenarios/pierres-gardiennes';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { jouerLeRound, testEtendu } from '../testEtendu.testkit';
import { idDeLIncantation, jeterLIncantation } from '../incantation.testkit';
import { reglerLaPartie } from '../reglesDeLaPartie.testkit';
import { conditionTenue } from '../combat/incantation';
import { applyEffects } from '../effets/effets';
import { lancerLeScenario } from '../lancementDeScenario';
import { magieDuLieu } from '../magieDuLieu';
import { refusDuRituel } from '../rituelFlow';
import { jouerLesAppelsEnAttente } from '../summonFlow';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';

const [CREER, GRAVER, CORROMPRE] = ['creer-une-propriete-de-pierre-gardienne', 'graver-une-pierre-d-ogham', 'corrompre-une-pierre-gardienne'];
const [REUSSI, MANQUE] = [5, 97];
const [LIGNE, ATTRACTION] = ['ligne-de-force-artificielle', 'pierre-gardienne-attraction'];

function ouvrir(...phenomenes: string[]): Banc {
  const b = ouvrirLeBanc({ graine: 7, desFixes: true });
  lancerLeScenario(b.getState, b.setState, lancementDuScenario(scenario, idsDeTest, b.getState().catalogue));
  draineCascade(b.getState);
  if (phenomenes.length) b.actions.entrerDansLaScene({ ...emptyScene('ailleurs', 10, 10), magie: { phenomena: phenomenes.map((id) => ({ id })) } } as never);
  return b;
}
const morwen = (b: Banc) => b.getState().party[0]!;
const etape = (b: Banc) => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const jouer = (b: Banc, choix?: string, de = REUSSI) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? de : undefined), () => choix);
const phenomenes = (b: Banc) => (magieDuLieu(b.getState(), morwen(b)).phenomena ?? []).map((o) => o.id).sort();
const occurrence = (b: Banc, id: string) => magieDuLieu(b.getState(), morwen(b)).phenomena?.find((o) => o.id === id);

/** Joue le Rituel `sort` du geste du joueur à son Incantation : chaque Round passe son épreuve, puis se focalise ; `propriete` se règle au lancement, `choix` répond à ses effets. */
function accomplir(b: Banc, sort: string, { propriete, choix = [] }: { propriete?: string; choix?: readonly string[] } = {}): void {
  b.actions.incanterLeSort(morwen(b).id, sort);
  while (testEtendu(b.getState())) jouerLeRound(b, 1);
  expect(etape(b)?.kind).toBe('tourDuRituel');
  let rounds = 0;
  for (; etape(b)!.defaultChoice === 'focaliser'; rounds++) {
    jouer(b, 'focaliser');
    while (etape(b)!.kind !== 'tourDuRituel') jouer(b);
  }
  expect(rounds, 'le NI 60 du livre se démontre sans attendre').toBeLessThanOrEqual(5);
  jouer(b, 'incanter');
  if (propriete) b.actions.jetRegler('cascade', 'effetAuChoix', propriete, idDeLIncantation(b.getState()));
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', REUSSI, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
  for (const cle of choix) {
    while (etape(b) && !etape(b)!.options?.some((o) => o.key === cle)) jouer(b);
    jouer(b, cle);
  }
  draineCascade(b.getState);
}

describe('Créer une propriété de pierre gardienne (VDM 12 l.187-199)', () => {
  it('s’ajoute à l’Attraction, restreinte aux deux couleurs choisies, et tient au retour', () => {
    const b = ouvrir();
    accomplir(b, CREER, { propriete: 'amplification', choix: ['deux', 'couleur/feu', 'couleur/mort'] });
    expect(phenomenes(b)).toEqual(['idole-de-gork', LIGNE, 'pierre-gardienne-amplification', ATTRACTION]);
    expect(occurrence(b, 'pierre-gardienne-amplification')).toMatchObject({ pose: true, ventsDeMagie: ['feu', 'mort'] });
    const ici = b.getState().scene!.id;
    b.actions.entrerDansLaScene(emptyScene('ailleurs', 6, 6));
    expect(phenomenes(b)).toEqual([]);
    b.actions.quitterLaScene(ici);
    expect(occurrence(b, 'pierre-gardienne-amplification')).toMatchObject({ pose: true, ventsDeMagie: ['feu', 'mort'] });
  });

  it('exige une pierre gardienne ET une ligne de force artificielle', () => {
    const refus = (...ids: string[]) => { const b = ouvrir(...ids); return refusDuRituel(b.getState(), morwen(b), entreeDe('spells', CREER, b.getState().catalogue)!)?.motif; };
    expect([refus(LIGNE), refus(ATTRACTION), refus(LIGNE, ATTRACTION)]).toEqual(['conditionDeLancement', 'conditionDeLancement', undefined]);
  });

  it('l’épreuve manquée d’un Round exténue le lanceur', () => {
    const b = ouvrir();
    b.actions.incanterLeSort(morwen(b).id, CREER);
    jouer(b, 'focaliser');
    jouer(b, undefined, MANQUE);
    expect(morwen(b).conditions?.map((c) => c.id)).toContain('extenue');
  });

  it('lanceur hors d’état, il échoue sans rien changer au lieu', () => {
    const b = ouvrir(), avant = phenomenes(b);
    b.actions.incanterLeSort(morwen(b).id, CREER);
    poserLEtat(morwen(b), COND.inconscient, 1, b.getState().catalogue, { auteur: null });
    jouer(b, 'renoncer');
    draineCascade(b.getState);
    expect(phenomenes(b)).toEqual(avant);
  });
});

describe('Corrompre une pierre gardienne (VDM 87 l.20-26)', () => {
  it.each([
    [ATTRACTION, 7, 'reserve-de-dhar'], ['pierre-gardienne-amplification', 4, 'reserve-de-dhar'], ['pierre-gardienne-refraction', 1, 'ligne-de-dhar'],
  ])('%s : la ligne cesse aussitôt, et %i jours plus tard naît %s', (propriete, jours, ne) => {
    const b = ouvrir(LIGNE, propriete);
    accomplir(b, CORROMPRE);
    expect(phenomenes(b)).toEqual([propriete]);
    const debut = b.getState().gameTime;
    const lieu = (minute: number) => { b.setState({ gameTime: minute }); return phenomenes(b); };
    expect(lieu(debut + (jours - 1) * MINUTES_PER_DAY)).toEqual([propriete]);
    expect(lieu(debut + jours * MINUTES_PER_DAY)).toEqual([ne]);
  });

  it.each([['pierre-gardienne-attenuation', [], 'pierre-gorgee-de-dhar'], ['pierre-gardienne-isolation', ['necromantique'], 'corruption-necromantique']] as const)('%s : aussitôt', (propriete, choix, ne) => {
    const b = ouvrir(propriete);
    accomplir(b, CORROMPRE, { choix });
    expect(phenomenes(b)).toEqual([ne]);
    expect(b.getState().scheduledEffects, 'aucune ligne coupée, aucun traqueur').toEqual([]);
  });

  it('la ligne coupée, les traqueurs hauts elfes viennent à échéance (VDM 12 l.68)', () => {
    const b = ouvrir();
    accomplir(b, CORROMPRE);
    const [promis] = b.getState().scheduledEffects;
    const jours = (promis!.executeAt - b.getState().gameTime) / MINUTES_PER_DAY;
    expect(jours).toBeGreaterThan(15);
    expect(jours).toBeLessThanOrEqual(34);
    expect(b.getState().battle).toBeNull();
    b.actions.avancerLeTemps(promis!.executeAt - b.getState().gameTime);
    draineCascade(b.getState);
    expect(b.getState().battle?.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.creatureId)).toEqual(['chef-de-patrouille-d-asuryan', 'frere-d-asuryan', 'frere-d-asuryan', 'frere-d-asuryan']);
  });
});

describe('La ligne de force coupée (VDM 12 l.68)', () => {
  const CORROMPUE = [LIGNE, ATTRACTION], SAINE = [LIGNE, 'pierre-gardienne-amplification'];
  /** Le lanceur à la pierre corrompue `ici`, deux pierres à l'est, une à l'ouest, un lieu sans pierre au plus près, la plus proche de l'est portant `est`. */
  const surLaLigne = (est: string[] = SAINE) => {
    const b = ouvrir();
    const places = ([['ici', 50, CORROMPUE], ['est', 60, est], ['loin-a-l-est', 90, SAINE], ['ouest', 35, SAINE], ['sans-pierre', 45, [LIGNE]]] as const);
    b.getState().chargerLeProjet({
      scenes: places.map(([id, , phenomena]) => ({ ...emptyScene(id, 10, 10), label: id, magie: { phenomena: phenomena.map((x) => ({ id: x })) } })), entryId: 'ici', projet: null,
      worldMap: { id: 'carte-test', label: 'Carte', places: places.map(([id, x]) => ({ id: lieuDeTest(id), label: id, pos: { x, y: 50 }, scene: { id } })), routes: [] },
    });
    accomplir(b, CORROMPRE);
    const a = (id: string) => { b.actions.quitterLaScene(id); return phenomenes(b); };
    return { b, a };
  };

  it('la magie se sature à la pierre saine la plus proche en amont, et la suivante en aval devient pierre de rassemblement', () => {
    const { a } = surLaLigne();
    expect(a('est')).toEqual(['jonction-saturee', ...SAINE]);
    expect(a('loin-a-l-est')).toEqual(SAINE);
    expect(a('ouest')).toEqual([LIGNE, 'pierre-gardienne-amplification', ATTRACTION]);
    expect(a('sans-pierre')).toEqual([LIGNE]);
  });

  it('une année plus tard, la jonction saturée est une réserve de Dhar (VDM 87 l.57)', () => {
    const { b, a } = surLaLigne();
    b.setState({ gameTime: b.getState().gameTime + 400 * MINUTES_PER_DAY });
    expect(a('est')).toEqual([LIGNE, 'pierre-gardienne-amplification', 'reserve-de-dhar']);
  });

  it.each([[CREER], [GRAVER]])('%s : une pierre d’Atténuation dressée à la jonction avant l’année l’élimine, et la réserve ne naît pas (VDM 86 l.52, VDM 87 l.7, l.57)', (rituel) => {
    const { b, a } = surLaLigne();
    expect(a('est')).toContain('jonction-saturee');
    accomplir(b, rituel!, { propriete: 'attenuation' });
    expect(phenomenes(b)).not.toContain('jonction-saturee');
    b.setState({ gameTime: b.getState().gameTime + 400 * MINUTES_PER_DAY });
    expect(phenomenes(b)).toEqual([LIGNE, 'pierre-gardienne-amplification', 'pierre-gardienne-attenuation']);
  });

  it('la pierre corrompue regravée avant l’échéance ne devient pas une réserve de Dhar (VDM 87 l.20, l.28)', () => {
    const { b } = surLaLigne();
    accomplir(b, GRAVER, { propriete: 'attraction' });
    b.setState({ gameTime: b.getState().gameTime + 7 * MINUTES_PER_DAY });
    expect(phenomenes(b)).toEqual([ATTRACTION]);
  });

  it('l’Atténuation empêche la jonction de se saturer (VDM 86 l.52)', () => {
    expect(surLaLigne([LIGNE, 'pierre-gardienne-attenuation']).a('est')).toEqual([LIGNE, 'pierre-gardienne-attenuation']);
  });

  it('la Saturation ne se propage pas à une pierre d’Isolation (VDM 86 l.58)', () => {
    expect(surLaLigne([LIGNE, 'pierre-gardienne-isolation']).a('est')).toEqual([LIGNE, 'pierre-gardienne-isolation']);
  });
});

describe('La Saturation du lieu avance (VDM 86 l.64, VDM 87 l.9, l.57)', () => {
  const AN = 400 * MINUTES_PER_DAY;
  const palier = (b: Banc) => magieDuLieu(b.getState(), morwen(b)).saturationLevelId;
  const attendre = (b: Banc, minutes: number) => b.setState((s) => ({ gameTime: s.gameTime + minutes }));

  it('une Amplification posée par Rituel hors d’une ligne monte le palier d’un an sur l’autre, au Test comme à la Condition', () => {
    const b = ouvrir(LIGNE, ATTRACTION);
    reglerLaPartie('magie-vdm-environnementale', true);
    accomplir(b, CREER, { propriete: 'amplification', choix: ['toutes'] });
    applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'phenomene', aDemeure: true, remove: [LIGNE] }] }] as never);
    const tient = () => conditionTenue(b.getState(), morwen(b), { kind: 'phenomene', saturation: ['elevee'] });
    attendre(b, AN - MINUTES_PER_DAY);
    expect([palier(b), tient()]).toEqual([undefined, false]);
    attendre(b, 2 * MINUTES_PER_DAY);
    expect([palier(b), tient()]).toEqual(['elevee', true]);
  });

  it('une faille du Warp ne sature pas le lieu près d’une pierre gardienne ; celle-ci ôtée, elle le sature de là (VDM 87 l.63)', () => {
    const b = ouvrir('faille-du-warp', ATTRACTION);
    reglerLaPartie('magie-vdm-environnementale', true);
    attendre(b, 2 * AN);
    expect(palier(b)).toBeUndefined();
    applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'phenomene', aDemeure: true, remove: [ATTRACTION] }] }] as never);
    expect(palier(b)).toBeUndefined();
    attendre(b, AN / 12 + MINUTES_PER_DAY);
    expect(palier(b)).toBe('elevee');
  });

  it('sans la règle optionnelle, rien ne bouge', () => {
    const b = ouvrir('ligne-de-force-naturelle');
    reglerLaPartie('magie-vdm-environnementale', false);
    attendre(b, 5 * AN);
    expect(palier(b)).toBeUndefined();
  });
});

describe('Isoler ou atténuer une pierre peut attirer Saphery (VDM 12 l.203)', () => {
  it.each([['isolation', 5, 0], ['isolation', 6, 4], ['attenuation', 5, 0], ['attenuation', 6, 4]])('%s : 60 + 3d10 jours plus tard, au d10 %i, %i Fils d’Asuryan', (propriete, de, venus) => {
    const b = ouvrir();
    accomplir(b, CREER, { propriete });
    const [promis] = b.getState().scheduledEffects, minutes = promis!.executeAt - b.getState().gameTime;
    expect([phenomenes(b).includes(`pierre-gardienne-${propriete}`), minutes >= 63 * MINUTES_PER_DAY, minutes <= 90 * MINUTES_PER_DAY]).toEqual([true, true, true]);
    b.actions.avancerLeTemps(minutes);
    draineCascade(b.getState, 200, (e) => (e.de ? de : undefined));
    jouerLesAppelsEnAttente(b.getState, b.setState);
    expect(b.getState().battle?.combatants.filter((c) => c.camp === 'ennemis').length ?? 0).toBe(venus);
  });
});

describe('Graver une pierre d’ogham (VDM 12 l.226-240)', () => {
  it('pose sa propriété hors de toute pierre ; dans un cercle, elle prend la seule place (VDM 86 l.72)', () => {
    const nu = ouvrir('grand-vortex');
    accomplir(nu, GRAVER, { propriete: 'attenuation' });
    expect(phenomenes(nu)).toEqual(['grand-vortex', 'pierre-gardienne-attenuation']);
    const cercle = ouvrir('cercle-d-oghams', 'pierre-gardienne-isolation');
    accomplir(cercle, GRAVER, { propriete: 'attraction' });
    expect(phenomenes(cercle)).toEqual(['cercle-d-oghams', ATTRACTION]);
  });
});
