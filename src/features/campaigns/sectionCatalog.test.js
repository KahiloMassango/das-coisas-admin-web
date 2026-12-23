import { expect, it } from 'vitest'
import { SECTION_TYPES } from '../../lib/labels'
import { SECTION_GROUPS } from './sectionCatalog'

it('offers every section type exactly once', () => {
  const types = SECTION_GROUPS.flatMap((g) => g.items.map((i) => i.type))
  expect([...types].sort()).toEqual([...SECTION_TYPES].sort())
})
