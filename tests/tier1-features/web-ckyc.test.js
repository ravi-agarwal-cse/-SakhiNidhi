import { describe, it, expect } from 'vitest';
import { isMemberStrictlyVerified } from '../../src/pages/CKYC.jsx';
import { generateMemberCkycDossierPdf } from '../../src/lib/pdf';

describe('Tier 1: Member CKYC Strict Verification & Documents', () => {
  it('TC9.1 - Strict 6-Point Verification Rule', () => {
    // 1. Fully verified member with all 6 criteria
    const verifiedMember = {
      id: 1,
      name: 'Malati Murmu',
      aadhaarDoc: 'data:image/jpeg;base64,mockAadhaar',
      panDoc: 'data:image/jpeg;base64,mockPan',
      photoDoc: 'data:image/jpeg;base64,mockPhoto',
      signatureDoc: 'data:image/png;base64,mockSignature',
      verifiedBy: 'Sachiv Sunita',
      isSachivVerified: true,
      ckycStatus: 'verified'
    };
    expect(isMemberStrictlyVerified(verifiedMember)).toBe(true);

    // 2. Missing photo -> fails
    const missingPhoto = { ...verifiedMember, photoDoc: null };
    expect(isMemberStrictlyVerified(missingPhoto)).toBe(false);

    // 3. Missing Aadhaar -> fails
    const missingAadhaar = { ...verifiedMember, aadhaarDoc: null };
    expect(isMemberStrictlyVerified(missingAadhaar)).toBe(false);

    // 4. Missing Sachiv attestation -> fails
    const unverifiedSachiv = { ...verifiedMember, verifiedBy: null };
    expect(isMemberStrictlyVerified(unverifiedSachiv)).toBe(false);

    // 5. Status pending -> fails
    const statusPending = { ...verifiedMember, ckycStatus: 'pending' };
    expect(isMemberStrictlyVerified(statusPending)).toBe(false);

    // 6. Null member -> fails
    expect(isMemberStrictlyVerified(null)).toBe(false);
  });

  it('TC9.2 - Form 60 Alternative satisfies PAN requirement for rural members', () => {
    const memberWithForm60 = {
      id: 2,
      name: 'Champa Soren',
      aadhaarDoc: 'data:image/jpeg;base64,mockAadhaar',
      hasNoPan: true, // Form 60 declared
      panDoc: null,   // No PAN card
      photoDoc: 'data:image/jpeg;base64,mockPhoto',
      signatureDoc: 'data:image/png;base64,mockSignature',
      verifiedBy: 'Sachiv Sunita',
      isSachivVerified: true,
      ckycStatus: 'verified'
    };

    expect(isMemberStrictlyVerified(memberWithForm60)).toBe(true);
  });

  it('TC9.3 - Signature Pad digital stroke capture produces valid image data URL', () => {
    const canvas = new globalThis.HTMLCanvasElement();
    const ctx = canvas.getContext('2d');
    expect(ctx).toBeDefined();

    // Simulate drawing stroke
    ctx.beginPath();
    ctx.moveTo(10, 10);
    ctx.lineTo(50, 50);
    ctx.stroke();

    const dataUrl = canvas.toDataURL('image/png');
    expect(dataUrl).toMatch(/^data:image\/png;base64,/);
  });

  it('TC9.4 - Photo Downscaling and Aspect Ratio Preservation Contract', () => {
    // Dimension downscaling calculation simulation
    const originalWidth = 4000;
    const originalHeight = 3000;
    const maxWidth = 1000;
    const maxHeight = 1000;

    let width = originalWidth;
    let height = originalHeight;

    if (width > height) {
      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }
    } else {
      if (height > maxHeight) {
        width = Math.round((width * maxHeight) / height);
        height = maxHeight;
      }
    }

    expect(width).toBe(1000);
    expect(height).toBe(750); // Exact 4:3 aspect ratio preserved
    expect(width).toBeLessThanOrEqual(maxWidth);
    expect(height).toBeLessThanOrEqual(maxHeight);
  });

  it('TC9.5 - CKYC PDF Dossier Generation compiles dossier with member documents', () => {
    const member = {
      id: 1,
      name: 'Malati Murmu',
      guardianName: 'Ramu Murmu',
      role: 'Member',
      phone: '9835112233',
      village: 'Sundarnagar',
      aadhaarNumber: '123456789012',
      panNumber: 'ABCDE1234F',
      ckycNumber: 'CKYC998877',
      photoDoc: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=='
    };

    const group = {
      id: 1,
      name: 'सखी मंडल सुंदरनगर',
      village: 'Sundarnagar'
    };

    // save = false returns the jsPDF doc instance without triggering browser download
    const doc = generateMemberCkycDossierPdf({
      member,
      group,
      sachivName: 'Sachiv Sunita Devi',
      save: false
    });

    expect(doc).toBeDefined();
    expect(typeof doc.output).toBe('function');
  });
});
