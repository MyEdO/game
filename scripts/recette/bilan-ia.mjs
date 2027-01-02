function cumul(combat, fonction) {
  let [appels, ms] = combat.autres[fonction] ?? [0, 0]
  for (const decision of combat.ds) {
    const [nombre, duree] = decision.temps[fonction] ?? [0, 0]
    appels += nombre
    ms += duree
  }
  return { appels, ms }
}

export function bilanCombat(combat) {
  const { ds, journal } = combat
  const personnages = new Map()
  let total = 0
  let round = 0
  for (const { id, nom, ms, round: tour } of ds) {
    const personnage = personnages.get(id) ?? { id, nom, ms: 0, nombre: 0 }
    personnage.ms += ms
    personnage.nombre++
    personnages.set(id, personnage)
    total += ms
    round = Math.max(round, tour)
  }
  return {
    round, decisions: ds.length, consignees: journal.length, fins: journal.filter(([, , action]) => action === 'fin').length,
    reprises: journal.filter(entree => entree[3]).length,
    incantations: journal.filter(([, , action]) => action === 'incantation' || action === 'incantationDeZone').length,
    moyenneMs: ds.length ? total / ds.length : 0,
    decider: cumul(combat, 'decider'),
    mesurerLeCoup: cumul(combat, 'mesurerLeCoup'),
    proposerLesSorts: cumul(combat, 'proposerLesSorts'),
    couteux: [...personnages.values()].sort((a, b) => b.ms - a.ms).slice(0, 3)
      .map(p => ({ ...p, moyenneMs: p.ms / p.nombre })),
  }
}

function duree(ms) {
  if (!Number.isFinite(ms) || ms < 0) throw new Error('Durée absente ou invalide dans le relevé IA')
  return `${ms.toFixed(1)} ms`
}

function compter(nombre, nom) {
  return `${nombre} ${nom}${nombre > 1 ? 's' : ''}`
}

function decrire(combat) {
  const b = bilanCombat(combat)
  const camps = combat.bandes.filter(([, n]) => n > 0).map(([camp, n]) => `${camp} (${n})`)
  const lignes = [
    `  ${combat.map} [${combat.ds[0]?.scene ?? 'carte inconnue'}] — ${camps.join(' contre ')}`,
    `    Fil ${combat.fil} — ${duree(combat.total)}, dernier round ${b.round}, ${compter(b.decisions, 'entrée')} dans deciderLeTour`,
    `    Journal — ${b.consignees} décisions consignées, dont ${compter(b.fins, 'fin')} de tour et ${compter(b.incantations, 'incantation')}. Après reprise de tour, ${compter(b.reprises, 'décision')}`,
    `    Premier choix moyen ${duree(b.moyenneMs)}` +
      (combat.raisonnementMs == null ? '' : `, premiers choix et réévaluations internes à deciderLeTour ${duree(combat.raisonnementMs)}`),
  ]
  for (const nom of ['decider', 'mesurerLeCoup', 'proposerLesSorts'])
    lignes.push(`    ${nom} — ${compter(b[nom].appels, 'appel')}, ${duree(b[nom].ms)}`)
  if (combat.coupsSousSorts) {
    const [nombre, ms] = combat.coupsSousSorts
    lignes.push(`    Dont mesurerLeCoup sous proposerLesSorts — ${compter(nombre, 'appel')}, ${duree(ms)}`)
  }
  for (const p of b.couteux)
    lignes.push(`    ${p.nom} [${p.id}] — ${duree(p.ms)} sur ${compter(p.nombre, 'premier')} choix, moyenne ${duree(p.moyenneMs)}`)
  return lignes.join('\n')
}

export function syntheseIA({ graine, semaines, combats }) {
  if (!Number.isSafeInteger(graine) || graine < 1 || !Array.isArray(semaines) || !Array.isArray(combats)
    || combats.some(c => !Number.isInteger(c.semaine) || c.semaine < 0 || c.semaine > semaines.length))
    throw new Error('Relevé IA invalide — graine, semaines et combats numérotés attendus')
  const lignes = [
    `Malepierre — graine ${graine}`,
    'Les temps inclusifs ne s’additionnent pas. Les fils peuvent travailler en parallèle.',
    'Le journal décrit des choix avant exécution. Le classement par personnage porte sur le premier choix de chaque entrée dans deciderLeTour.',
    'Les combats sont regroupés par heure d’envoi. Un rapport antérieur peut servir pendant une semaine ultérieure.',
  ]
  const fondation = combats.filter(c => c.semaine === 0)
  if (fondation.length) lignes.push('\nFondation — avant le premier passage', ...fondation.map(decrire))
  for (const [i, semaine] of semaines.entries()) {
    const groupe = combats.filter(c => c.semaine === i + 1)
    lignes.push(`\nSemaine ${i + 1} — attente ${duree(semaine.attenteMs)}`, ...groupe.filter(c => !c.horsPassage).map(decrire))
    const suivants = groupe.filter(c => c.horsPassage)
    if (suivants.length) lignes.push('Envois après la dernière attente', ...suivants.map(decrire))
  }
  return lignes.join('\n')
}
