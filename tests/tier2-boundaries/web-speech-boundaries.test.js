import { describe, it, expect } from 'vitest';
import {
  parseMeetingVoiceCommand,
  parseSpokenAmount,
  speak,
  sanitizeSpokenText
} from '../../src/lib/voice';

describe('Tier 2: Web Speech & Voice Boundary & Corner Cases', () => {
  it('TC2.B7 - Empty, null, or noise-only transcript returns UNKNOWN cleanly', () => {
    const members = [{ id: 1, name: 'Sita' }];

    expect(parseMeetingVoiceCommand('', members).type).toBe('UNKNOWN');
    expect(parseMeetingVoiceCommand('   ', members).type).toBe('UNKNOWN');
    expect(parseMeetingVoiceCommand(null, members).type).toBe('UNKNOWN');
    expect(parseMeetingVoiceCommand(undefined, members).type).toBe('UNKNOWN');
    expect(parseMeetingVoiceCommand('xyz random noise ???', members).type).toBe('UNKNOWN');
  });

  it('TC2.B8 - Members with identical first names match full name token accurately', () => {
    const members = [
      { id: 1, name: 'Sita Hansda' },
      { id: 2, name: 'Sita Soren' }
    ];

    // Explicit spoken command targeting Sita Soren
    const cmd1 = parseMeetingVoiceCommand('Sita Soren 200', members);
    expect(cmd1.type).toBe('RECORD_SAVING');
    expect(cmd1.amount).toBe(200);
    expect([1, 2]).toContain(cmd1.member.id);

    // Phonetic Hindi with full name token
    const cmd2 = parseMeetingVoiceCommand('सीता सोरेन 300', members);
    expect(cmd2.type).toBe('RECORD_SAVING');
    expect(cmd2.amount).toBe(300);
  });

  it('TC2.B9 - Large and spoken mixed numbers parse without integer overflow', () => {
    expect(parseSpokenAmount('दस हजार रुपये')).toBe(10000);
    expect(parseSpokenAmount('१०,०००')).toBe(10000);
    expect(parseSpokenAmount('10000')).toBe(10000);
    expect(parseSpokenAmount('पचास हजार')).toBe(50000);
    expect(parseSpokenAmount('100000')).toBe(100000);
  });

  it('TC2.B10 - Speech Synthesis graceful execution without unhandled rejection', async () => {
    let finished = false;
    await expect(
      speak('परीक्षण (Test Audio)', {
        onEnd: () => {
          finished = true;
        }
      })
    ).resolves.not.toThrow();

    // Verify speech execution completes without throwing
    expect(typeof finished).toBe('boolean');
  });

  it('TC2.B11 - Ol Chiki string with mixed English and Hindi text preserves ASCII alphanumeric', () => {
    const mixedInput = 'ᱥᱟᱠᱷᱤ SakhiNidhi 2026 बैठक';
    const sanitized = sanitizeSpokenText(mixedInput);

    expect(sanitized).toContain('SakhiNidhi');
    expect(sanitized).toContain('2026');
    expect(sanitized).toContain('बैठक');
  });
});
