import { describe, it, expect } from 'vitest';
import {
  olChikiToDevanagari,
  sanitizeSpokenText,
  parseSpokenAmount,
  parseMeetingVoiceCommand
} from '../../src/lib/voice';

describe('Tier 1: Multi-Language Voice, TTS & Speech Recognition Commands', () => {
  it('TC2.1 - Ol Chiki Script Sanitization & Transliteration to Devanagari', () => {
    // Santhali Ol Chiki text: ᱥᱟᱠᱷᱤᱱᱤᱫᱷᱤ (SakhiNidhi)
    const olChikiWord = 'ᱥᱟᱠᱷᱤᱱᱤᱫᱷᱤ';
    const transliterated = olChikiToDevanagari(olChikiWord);

    // Assert that output contains standard Devanagari characters
    expect(transliterated).toBeDefined();
    expect(typeof transliterated).toBe('string');
    expect(/[\u0900-\u097F]/.test(transliterated)).toBe(true);

    // Complex spoken phrase with Ol Chiki numbers and markdown
    const spokenText = '**ᱜᱟᱶᱛᱟ** 500 ᱴᱟᱠᱟ';
    const sanitized = sanitizeSpokenText(spokenText);
    expect(sanitized).not.toContain('**');
    expect(sanitized).toContain('500');
  });

  it('TC2.2 - Devanagari & Numeric Amount Parsing', () => {
    expect(parseSpokenAmount('१००')).toBe(100);
    expect(parseSpokenAmount('५०')).toBe(50);
    expect(parseSpokenAmount('५०० रुपये')).toBe(500);
    expect(parseSpokenAmount('Rs 500')).toBe(500);
    expect(parseSpokenAmount('₹ 250')).toBe(250);
    expect(parseSpokenAmount('1200')).toBe(1200);
  });

  it('TC2.3 - Colloquial Hindi Amount Parsing', () => {
    expect(parseSpokenAmount('dedh sau')).toBe(150);
    expect(parseSpokenAmount('डेढ़ सौ')).toBe(150);
    expect(parseSpokenAmount('dhai sau')).toBe(250);
    expect(parseSpokenAmount('ढाई सौ')).toBe(250);
    expect(parseSpokenAmount('ek hazaar')).toBe(1000);
    expect(parseSpokenAmount('do sau')).toBe(200);
    expect(parseSpokenAmount('pachaas')).toBe(50);
    expect(parseSpokenAmount('पचास')).toBe(50);
    expect(parseSpokenAmount('सौ')).toBe(100);
  });

  it('TC2.4 - Voice Recognition for ALL_PRESENT across languages', () => {
    const members = [
      { id: 1, name: 'Sita Hansda' },
      { id: 2, name: 'Parvati Soren' }
    ];

    const cmd1 = parseMeetingVoiceCommand('सब उपस्थित', members);
    expect(cmd1.type).toBe('ALL_PRESENT');

    const cmd2 = parseMeetingVoiceCommand('all present', members);
    expect(cmd2.type).toBe('ALL_PRESENT');

    const cmd3 = parseMeetingVoiceCommand('सभी हाज़िर', members);
    expect(cmd3.type).toBe('ALL_PRESENT');

    const cmd4 = parseMeetingVoiceCommand('सोबेन मेनाको', members); // Ho
    expect(cmd4.type).toBe('ALL_PRESENT');
  });

  it('TC2.5 - Voice Recognition for Member Savings Recording', () => {
    const members = [
      { id: 1, name: 'Sita Hansda' },
      { id: 2, name: 'Parvati Soren' },
      { id: 3, name: 'Malati Murmu' },
      { id: 4, name: 'Sumitra Kisku' }
    ];

    const cmd1 = parseMeetingVoiceCommand('सीता 100', members);
    expect(cmd1.type).toBe('RECORD_SAVING');
    expect(cmd1.member.id).toBe(1);
    expect(cmd1.amount).toBe(100);

    const cmd2 = parseMeetingVoiceCommand('पार्वती पचास रुपये', members);
    expect(cmd2.type).toBe('RECORD_SAVING');
    expect(cmd2.member.id).toBe(2);
    expect(cmd2.amount).toBe(50);

    const cmd3 = parseMeetingVoiceCommand('malati 200', members);
    expect(cmd3.type).toBe('RECORD_SAVING');
    expect(cmd3.member.id).toBe(3);
    expect(cmd3.amount).toBe(200);

    const cmd4 = parseMeetingVoiceCommand('सुमित्रा 100', members);
    expect(cmd4.type).toBe('RECORD_SAVING');
    expect(cmd4.member.id).toBe(4);
    expect(cmd4.amount).toBe(100);
  });

  it('TC2.6 - Voice Recognition for Meeting Step Navigation Commands', () => {
    const next1 = parseMeetingVoiceCommand('अगला');
    expect(next1.type).toBe('NEXT_STEP');

    const next2 = parseMeetingVoiceCommand('next');
    expect(next2.type).toBe('NEXT_STEP');

    const prev1 = parseMeetingVoiceCommand('पीछे');
    expect(prev1.type).toBe('PREV_STEP');

    const prev2 = parseMeetingVoiceCommand('previous');
    expect(prev2.type).toBe('PREV_STEP');

    const lock = parseMeetingVoiceCommand('मीटिंग पूरी');
    expect(lock.type).toBe('LOCK_MEETING');
  });
});
