import { describe, expect, it } from 'vitest'
import {
  ASSIST_OPTIONS,
  SettingsState,
  matchingPreset,
  type AssistOption,
  type AssistPreset,
} from '../../../src/settings/state'

describe('in-memory settings', () => {
  const presets: readonly [AssistPreset, readonly AssistOption[]][] = [
    ['none', []],
    ['weak', ['selectedPeers', 'sameNumber', 'sameCandidate']],
    [
      'medium',
      [
        'selectedPeers',
        'sameNumber',
        'sameCandidate',
        'automaticCandidates',
        'autoCleanNotes',
      ],
    ],
    ['strong', ASSIST_OPTIONS],
  ]

  it.each(presets)('matches the exact %s option set', (preset, enabled) => {
    const settings = new SettingsState()
    settings.setPreset(preset)
    expect(
      ASSIST_OPTIONS.filter((option) => settings.current.assist[option]),
    ).toEqual(enabled)
    expect(matchingPreset(settings.current.assist)).toBe(preset)
    for (const option of ASSIST_OPTIONS) {
      const flag = settings.current.assist[option]
      settings.setAssist(option, !flag)
      expect(matchingPreset(settings.current.assist)).toBe('custom')
      settings.setAssist(option, flag)
      expect(matchingPreset(settings.current.assist)).toBe(preset)
    }
  })

  it('keeps independent general options and replaces snapshots without changing earlier ones', () => {
    const settings = new SettingsState()
    const defaults = settings.current
    expect(defaults).toMatchObject({
      notation: 'natural',
      showCoordinates: false,
      theme: 'system',
    })
    expect(matchingPreset(defaults.assist)).toBe('none')

    settings.setGeneral({ notation: 'excel', theme: 'dark' })
    settings.setPreset('medium')
    settings.setGeneral({ showCoordinates: true })
    expect(settings.current).toMatchObject({
      notation: 'excel',
      showCoordinates: true,
      theme: 'dark',
    })
    expect(matchingPreset(settings.current.assist)).toBe('medium')
    expect(defaults).toMatchObject({
      notation: 'natural',
      showCoordinates: false,
      theme: 'system',
    })
    expect(matchingPreset(defaults.assist)).toBe('none')
    expect(new SettingsState().current).toEqual(defaults)
  })
})
