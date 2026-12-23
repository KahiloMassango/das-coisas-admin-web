export const DEFAULT_VARIANT_B_PERCENT = 50

const key = (rows) => JSON.stringify(rows.map((r) => [r.sectionType, r.title?.trim() || null]))

/** Rows a group really gets: its own, or the ones of "Todas" when it has none (backend `sectionsFor`). */
export function effectiveRows(draft, variant) {
  return draft[variant].length > 0 ? draft[variant] : draft.ALL
}

/** True when both groups of the A/B test would see the same home page. */
export function sameForBothGroups(draft) {
  return key(effectiveRows(draft, 'CONTROL')) === key(effectiveRows(draft, 'VARIANT_B'))
}

export const VERDICTS = {
  NOT_ENOUGH_DATA: {
    tone: 'secondary',
    icon: 'bx-time-five',
    text: 'Ainda não há dados suficientes para comparar os grupos.',
    hint: 'São precisas pelo menos 100 pessoas em cada grupo e alguns cliques.',
  },
  NO_CLEAR_DIFFERENCE: {
    tone: 'info',
    icon: 'bx-minus-circle',
    text: 'Sem diferença clara entre os grupos.',
    hint: 'A diferença de cliques pode ser só acaso.',
  },
  CONTROL_WINS: {
    tone: 'success',
    icon: 'bx-trophy',
    text: 'O Controlo (A) leva mais pessoas a clicar.',
    hint: 'Diferença com 95% de confiança.',
  },
  VARIANT_B_WINS: {
    tone: 'success',
    icon: 'bx-trophy',
    text: 'A Variante B leva mais pessoas a clicar.',
    hint: 'Diferença com 95% de confiança.',
  },
}

/** Share of `part` in `people`, or null (shown as "—") when nobody was counted. */
export function rate(part, people) {
  return people > 0 ? part / people : null
}
