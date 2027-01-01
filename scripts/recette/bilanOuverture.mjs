/** Toutes les dates du relevé sont en ms depuis le clic, celles du film en ms depuis l’époque. */
export function bilan({ origine, progressionMs, commandesMs, deuxRafMs, toucheMs, depart, arrivee, premierDessinMs, dessinMs, taches }, film) {
  if (!depart || !arrivee || !['x', 'z'].some(axe => Math.fround(arrivee[axe]) !== Math.fround(depart[axe]))) throw new Error('Aucun pas après ArrowUp')
  if (![origine, progressionMs, commandesMs, deuxRafMs, toucheMs, premierDessinMs, dessinMs].every(Number.isFinite)
    || progressionMs < 0 || progressionMs > commandesMs || commandesMs > toucheMs || toucheMs > dessinMs || deuxRafMs < commandesMs) {
    throw new Error('Chronologie de l’ouverture non mesurable')
  }
  const i = film.findIndex(t => t >= origine + dessinMs)
  const jauge = film.findIndex(t => t >= origine + progressionMs)
  if (jauge < 0 || film[jauge] >= origine + commandesMs || i < 1 || film[i - 1] < origine + premierDessinMs || !(film[i + 1] > film[i])) throw new Error('Film incomplet (jauge, avant, mouvement, suivante)')
  const captures = { jauge: film[jauge] - origine, avant: film[i - 1] - origine, mouvement: film[i] - origine, suivante: film[i + 1] - origine }
  const jusquA = borne => taches.filter(({ debutMs, dureeMs }) => dureeMs > 200 && debutMs + dureeMs > 0 && debutMs < borne)
  const blocages = jusquA(captures.mouvement), jusquALaSuivante = jusquA(captures.suivante)
  return {
    captures, blocages, nombre: blocages.length, pireMs: Math.max(0, ...blocages.map(t => t.dureeMs)),
    jusquALaSuivante: { blocages: jusquALaSuivante, nombre: jusquALaSuivante.length },
    verdictTaches: blocages.length ? 'dépassement de 200 ms' : 'aucune tâche supérieure à 200 ms',
  }
}
