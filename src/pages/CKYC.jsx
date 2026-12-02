import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  UserCheck,
  ShieldCheck,
  Upload,
  Camera,
  FileText,
  Download,
  Plus,
  CheckCircle2,
  AlertCircle,
  Eye,
  X,
  CreditCard,
  Search,
  Users,
  Check,
  Image as ImageIcon,
  PenTool,
  RotateCcw
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { db, logAudit } from '../lib/db';
import { syncNow } from '../lib/sync';
import { generateMemberCkycDossierPdf, generateGroupCkycSummaryPdf } from '../lib/pdf';
import { showToast } from '../lib/toast';
import { triggerHaptic, playChime, speak } from '../lib/voice';

/**
 * Utility to downscale & compress images before storing in IndexedDB
 * Converts 5-10MB camera photos to lightweight ~100-150KB JPEG
 */
function compressImageFile(file, maxWidth = 1000, maxHeight = 1000, quality = 0.7) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        let width = img.width;
        let height = img.height;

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

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

/**
 * Strict Verification Rule:
 * A member is strictly verified ONLY when:
 * 1. Aadhaar document image is uploaded
 * 2. PAN document image is uploaded OR Form 60 (hasNoPan) is checked
 * 3. Member live photo is uploaded
 * 4. Signature / Thumb impression is uploaded or drawn
 * 5. Sachiv physical attestation is completed
 * 6. ckycStatus is explicitly 'verified'
 */
export function isMemberStrictlyVerified(member) {
  if (!member) return false;
  const hasAadhaar = Boolean(member.aadhaarDoc);
  const hasPan = Boolean(member.hasNoPan || member.panDoc);
  const hasPhoto = Boolean(member.photoDoc);
  const hasSignature = Boolean(member.signatureDoc);
  const isSachivSigned = Boolean(member.isSachivVerified !== false && member.verifiedBy);
  const isStatusMarked = member.ckycStatus === 'verified';

  return Boolean(hasAadhaar && hasPan && hasPhoto && hasSignature && isSachivSigned && isStatusMarked);
}

/**
 * Digital Signature & Thumb Touch Pad Component
 */
function SignaturePadModal({ isOpen, onClose, onSave, title }) {
  const { t } = useTranslation();
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  useEffect(() => {
    if (isOpen && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      const rect = canvas.getBoundingClientRect();
      const width = rect.width || 340;
      const height = 180;
      canvas.width = width * 2;
      canvas.height = height * 2;
      ctx.scale(2, 2);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
      setHasDrawn(false);
    }
  }, [isOpen]);

  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  };

  const startDrawing = (e) => {
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    const { x, y } = getCoordinates(e);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = (e) => {
    if (isDrawing) {
      if (e) e.preventDefault();
      setIsDrawing(false);
    }
  };

  const padCameraRef = useRef(null);

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, rect.width || 340, 180);
    setHasDrawn(false);
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas || !hasDrawn) {
      showToast(t('ckyc.draw_signature', 'कृपया स्क्रीन पर हस्ताक्षर या अंगूठे का निशान लगाएं'), 'info');
      return;
    }
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    onSave(dataUrl);
    onClose();
  };

  const handlePadCameraCapture = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      onSave(ev.target.result);
      onClose();
    };
    reader.readAsDataURL(file);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
      <div className="w-full max-w-sm bg-white rounded-3xl p-4 shadow-2xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <div className="flex items-center gap-2">
            <PenTool className="w-4 h-4 text-[#165A3E]" />
            <h4 className="font-black text-sm text-slate-800">
              {title || t('ckyc.draw_signature', 'स्क्रीन पर हस्ताक्षर / अंगूठा लगाएं')}
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-[11px] text-slate-500 font-medium leading-tight">
          {t('ckyc.signature_desc', 'उंगली या स्टाइलस पेन से बॉक्स के अंदर हस्ताक्षर करें या अंगूठे का निशान लगाएं।')}
        </p>

        {/* Hidden Camera input for direct paper photo */}
        <input
          type="file"
          accept="image/*"
          capture="environment"
          ref={padCameraRef}
          onChange={handlePadCameraCapture}
          className="hidden"
        />

        {/* Canvas area */}
        <div className="w-full h-44 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-300 relative overflow-hidden touch-none flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className="w-full h-full cursor-crosshair"
            onMouseDown={startDrawing}
            onMouseMove={draw}
            onMouseUp={stopDrawing}
            onMouseLeave={stopDrawing}
            onTouchStart={startDrawing}
            onTouchMove={draw}
            onTouchEnd={stopDrawing}
            onTouchCancel={stopDrawing}
          />
          {!hasDrawn && (
            <div className="absolute pointer-events-none text-center text-slate-400 text-xs font-semibold">
              <span className="block text-base">✍️</span>
              {t('ckyc.draw_here', 'यहां उंगली से हस्ताक्षर करें')}
            </div>
          )}
        </div>

        {/* Action buttons */}
        <div className="flex items-center justify-between gap-2 pt-1 flex-wrap">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleClear}
              className="px-2.5 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-bold flex items-center gap-1 active:scale-95"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t('ckyc.clear_signature', 'साफ़ करें')}</span>
            </button>

            {/* Direct Camera Button */}
            <button
              type="button"
              onClick={() => padCameraRef.current?.click()}
              className="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-[#165A3E] border border-emerald-300 text-xs font-black flex items-center gap-1 active:scale-95 shadow-2xs"
            >
              <Camera className="w-3.5 h-3.5 text-[#165A3E]" />
              <span>{t('ckyc.click_photo', 'फोटो खींचे')}</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1.5 rounded-xl text-slate-500 text-xs font-bold hover:bg-slate-100"
            >
              {t('ckyc.cancel', 'रद्द')}
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-3.5 py-1.5 rounded-xl bg-[#165A3E] text-white text-xs font-black shadow-xs hover:bg-[#114631] active:scale-95 flex items-center gap-1"
            >
              <Check className="w-3.5 h-3.5" />
              <span>{t('ckyc.save_signature', 'सुरक्षित करें')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CKYC({ group }) {
  const { t, i18n } = useTranslation();
  const [members, setMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'verified' | 'pending'
  const [selectedMember, setSelectedMember] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [previewDoc, setPreviewDoc] = useState(null); // { title: '', dataUrl: '' }
  const [isSignaturePadOpen, setIsSignaturePadOpen] = useState(false);
  const [viewingPdf, setViewingPdf] = useState(null); // null | { type: 'group_register' } | { type: 'member_dossier', member: Object }

  // New / Edit Member Form State
  const [formState, setFormState] = useState({
    name: '',
    guardianName: '',
    phone: '',
    role: 'member',
    village: group?.village || 'झारखंड',
    dob: '',
    gender: 'Female',
    aadhaarNumber: '',
    hasNoPan: false,
    panNumber: '',
    bankName: 'झारखंड राज्य ग्रामीण बैंक',
    accountNumber: '',
    ifscCode: 'JHAR0001234',
    photoDoc: null,
    aadhaarDoc: null,
    panDoc: null,
    signatureDoc: null,
    bankPassbookDoc: null,
    isSachivVerified: true
  });

  // Hidden File Inputs for Document Uploads
  const photoInputRef = useRef(null);
  const aadhaarInputRef = useRef(null);
  const panInputRef = useRef(null);
  const signatureInputRef = useRef(null);
  const signatureCameraRef = useRef(null);
  const passbookInputRef = useRef(null);

  const targetGroupId = group?.id;

  const loadMembers = useCallback(async () => {
    try {
      let allMembers = [];
      if (targetGroupId != null) {
        allMembers = await db.members.where('groupId').equals(targetGroupId).toArray();
        if (allMembers.length === 0) {
          const alt = typeof targetGroupId === 'string' ? Number(targetGroupId) : String(targetGroupId);
          if (!Number.isNaN(alt)) {
            const fallback = await db.members.where('groupId').equals(alt).toArray();
            if (fallback.length > 0) allMembers = fallback;
          }
        }
      } else {
        allMembers = await db.members.toArray();
      }
      setMembers(allMembers);
    } catch (err) {
      console.error('Error loading members for CKYC:', err);
    }
  }, [targetGroupId]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) loadMembers();
    });
    return () => {
      active = false;
    };
  }, [loadMembers]);

  // Open modal for adding brand new member with CKYC
  const handleOpenAddMember = () => {
    playChime('tap');
    triggerHaptic('tap');
    setSelectedMember(null);
    setFormState({
      name: '',
      guardianName: '',
      phone: '',
      role: 'member',
      village: group?.village || 'झारखंड',
      dob: '1990-01-01',
      gender: 'Female',
      aadhaarNumber: '',
      hasNoPan: false,
      panNumber: '',
      bankName: 'झारखंड राज्य ग्रामीण बैंक',
      accountNumber: '',
      ifscCode: 'JHAR0001234',
      photoDoc: null,
      aadhaarDoc: null,
      panDoc: null,
      signatureDoc: null,
      bankPassbookDoc: null,
      isSachivVerified: true
    });
    setIsEditing(true);
  };

  // Open modal for editing/completing CKYC of existing member
  const handleOpenMemberCKYC = (member) => {
    playChime('tap');
    triggerHaptic('tap');
    setSelectedMember(member);
    setFormState({
      name: member.name || '',
      guardianName: member.guardianName || '',
      phone: member.phone || '',
      role: member.role || 'member',
      village: member.village || group?.village || 'झारखंड',
      dob: member.dob || '',
      gender: member.gender || 'Female',
      aadhaarNumber: member.aadhaarNumber || '',
      hasNoPan: Boolean(member.hasNoPan),
      panNumber: member.panNumber || '',
      bankName: member.bankName || 'झारखंड राज्य ग्रामीण बैंक',
      accountNumber: member.accountNumber || '',
      ifscCode: member.ifscCode || 'JHAR0001234',
      photoDoc: member.photoDoc || null,
      aadhaarDoc: member.aadhaarDoc || null,
      panDoc: member.panDoc || null,
      signatureDoc: member.signatureDoc || null,
      bankPassbookDoc: member.bankPassbookDoc || null,
      isSachivVerified: member.isSachivVerified !== false
    });
    setIsEditing(true);
  };

  // Handle Document Upload & Compression
  const handleFileUpload = async (event, fieldName) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      showToast('दस्तावेज़ प्रोसेस हो रहा है...', 'info');
      const compressedDataUrl = await compressImageFile(file);
      setFormState((prev) => ({ ...prev, [fieldName]: compressedDataUrl }));
      playChime('coin');
      triggerHaptic('success');
      showToast('दस्तावेज़ सफलतापूर्वक अपलोड हुआ!', 'success');
    } catch (err) {
      console.error('File upload error:', err);
      showToast('दस्तावेज़ पढ़ने में त्रुटि', 'error');
    }
  };

  // Save CKYC Record to IndexedDB & trigger background sync
  const handleSaveCKYC = async () => {
    if (!formState.name.trim()) {
      showToast('सदस्य का नाम दर्ज करना आवश्यक है', 'error');
      return;
    }

    try {
      playChime('cash');
      triggerHaptic('success');

      // STRICT VERIFICATION CHECK:
      // Must have Aadhaar image, PAN image (or Form 60), Photo image, Signature/Thumb, and Sachiv attestation
      const isAllDocsUploaded = Boolean(
        formState.aadhaarDoc &&
        (formState.hasNoPan || formState.panDoc) &&
        formState.photoDoc &&
        formState.signatureDoc
      );

      const isFullyVerified = Boolean(formState.isSachivVerified && isAllDocsUploaded);
      const ckycStatus = isFullyVerified ? 'verified' : 'pending';
      const ckycNumber = selectedMember?.ckycNumber || `CKYC-JH-${Date.now().toString().slice(-6)}`;

      const memberPayload = {
        groupId: group?.id || 1,
        name: formState.name.trim(),
        guardianName: formState.guardianName.trim(),
        phone: formState.phone.trim(),
        role: formState.role,
        village: formState.village.trim(),
        dob: formState.dob,
        gender: formState.gender,
        aadhaarNumber: formState.aadhaarNumber.trim(),
        hasNoPan: formState.hasNoPan,
        panNumber: formState.hasNoPan ? 'FORM-60' : formState.panNumber.trim().toUpperCase(),
        bankName: formState.bankName.trim(),
        accountNumber: formState.accountNumber.trim(),
        ifscCode: formState.ifscCode.trim(),
        photoDoc: formState.photoDoc,
        aadhaarDoc: formState.aadhaarDoc,
        panDoc: formState.panDoc,
        signatureDoc: formState.signatureDoc,
        bankPassbookDoc: formState.bankPassbookDoc,
        ckycNumber,
        ckycStatus,
        isSachivVerified: formState.isSachivVerified,
        verifiedBy: isFullyVerified ? 'सचिव (Sachiv)' : null,
        verifiedAt: isFullyVerified ? new Date().toISOString() : null,
        active: true,
        synced: false
      };

      if (selectedMember?.id) {
        // Update existing member
        await db.members.update(selectedMember.id, memberPayload);
        await logAudit(group?.id || 1, 'UPDATE_MEMBER_CKYC', 'members', selectedMember.id, {
          name: formState.name,
          ckycStatus
        });
        const lang = i18n.language || 'hi';
        if (isFullyVerified) {
          showToast(`${formState.name} का CKYC पूर्ण रूप से सत्यापित हो गया!`, 'success');
          const spokenVerified = {
            hi: `${formState.name} का CKYC पूर्ण रूप से सत्यापित हो गया।`,
            sat: `${formState.name} ᱟᱜ CKYC ᱯᱩᱨᱟᱹ ᱥᱟᱹᱨᱤ ᱮᱱᱟ ᱾`,
            ho: `${formState.name} आः CKYC पूरा सत्यापित हुबाएना।`,
            mun: `${formState.name} आः CKYC पूरा सत्यापित जाना।`,
            en: `${formState.name}'s CKYC has been successfully verified.`
          };
          speak(spokenVerified[lang] || spokenVerified.hi, { lang });
        } else {
          showToast(`${formState.name} का विवरण सुरक्षित हुआ। सत्यापन अभी बाकी है।`, 'info');
          const spokenPending = {
            hi: `${formState.name} का विवरण सहेज लिया गया है, लेकिन सत्यापन अभी बाकी है।`,
            sat: `${formState.name} ᱟᱜ ᱚᱞ ᱥᱟᱧᱪᱟᱣ ᱮᱱᱟ, ᱢᱮᱱᱠᱷᱟᱱ ᱥᱟᱹᱨᱤ ᱵᱟᱹᱠᱤ ᱢᱮᱱᱟᱜ-ᱟ ᱾`,
            ho: `${formState.name} आः विवरण सांचावेना, सत्यापन बाकी मेनाः।`,
            mun: `${formState.name} आः विवरण सांचाव जाना, सत्यापन बाकी मेनाः।`,
            en: `${formState.name}'s details saved, but verification is pending.`
          };
          speak(spokenPending[lang] || spokenPending.hi, { lang });
        }
      } else {
        // Add new member
        const colors = ['#165A3E', '#E8892B', '#2563EB', '#7C3AED', '#DB2777', '#059669'];
        memberPayload.avatarColor = colors[Math.floor(Math.random() * colors.length)];
        memberPayload.joinedDate = new Date().toISOString();

        const newId = await db.members.add(memberPayload);
        await logAudit(group?.id || 1, 'ADD_MEMBER_CKYC', 'members', newId, {
          name: formState.name,
          ckycStatus
        });
        const lang = i18n.language || 'hi';
        if (isFullyVerified) {
          showToast(`नया सदस्य ${formState.name} सत्यापित CKYC सहित जोड़ा गया!`, 'success');
          const spokenAddVerified = {
            hi: `नया सदस्य ${formState.name} पूर्ण CKYC सहित जुड़ गया।`,
            sat: `ᱱᱟᱶᱟ ᱥᱚᱦᱮᱫ ${formState.name} ᱥᱟᱹᱨᱤ CKYC ᱥᱟᱶ ᱥᱮᱞᱮᱫ ᱮᱱᱟ ᱾`,
            ho: `नवा सदस्य ${formState.name} पूरा CKYC सांचावेना।`,
            mun: `नवा सदस्य ${formState.name} पूरा CKYC सांचाव जाना।`,
            en: `New member ${formState.name} added with verified CKYC.`
          };
          speak(spokenAddVerified[lang] || spokenAddVerified.hi, { lang });
        } else {
          showToast(`नया सदस्य ${formState.name} जोड़ा गया। सत्यापन अभी बाकी है।`, 'info');
          const spokenAddPending = {
            hi: `नया सदस्य ${formState.name} जोड़ा गया, लेकिन सत्यापन अभी बाकी है।`,
            sat: `ᱱᱟᱶᱟ ᱥᱚᱦᱮᱫ ${formState.name} ᱥᱮᱞᱮᱫ ᱮᱱᱟ, ᱢᱮᱱᱠᱷᱟᱱ ᱥᱟᱹᱨᱤ ᱵᱟᱹᱠᱤ ᱢᱮᱱᱟᱜ-ᱟ ᱾`,
            ho: `नवा सदस्य ${formState.name} जोड़ायेना, सत्यापन बाकी मेनाः।`,
            mun: `नवा सदस्य ${formState.name} जोड़ाव जाना, सत्यापन बाकी मेनाः।`,
            en: `New member ${formState.name} added, but verification is pending.`
          };
          speak(spokenAddPending[lang] || spokenAddPending.hi, { lang });
        }
      }

      setIsEditing(false);
      await loadMembers();

      // Background cloud sync
      syncNow().catch((err) => console.warn('CKYC cloud sync notice:', err.message));
    } catch (err) {
      console.error('Save CKYC error:', err);
      showToast('सहेजने में त्रुटि', 'error');
    }
  };

  // In-App PDF View Handlers (Opens document directly inside app)
  const handleOpenMemberPdf = (member) => {
    playChime('tap');
    triggerHaptic('tap');
    setViewingPdf({ type: 'member_dossier', member });
  };

  const handleOpenGroupRegisterPdf = () => {
    playChime('tap');
    triggerHaptic('tap');
    setViewingPdf({ type: 'group_register' });
  };

  // Download Individual Member CKYC Dossier PDF
  const handleDownloadMemberPdf = (member) => {
    try {
      playChime('tap');
      triggerHaptic('success');
      const targetMember = member || viewingPdf?.member || {};
      generateMemberCkycDossierPdf({
        member: targetMember,
        group,
        sachivName: 'सचिव (Secretary)',
        save: true
      });
      showToast(`${targetMember.name || 'सदस्य'} CKYC Dossier PDF डाउनलोड हो गया`, 'success');
    } catch (err) {
      console.error('Download member PDF error:', err);
      showToast('PDF डाउनलोड करने में समस्या आई', 'error');
    }
  };

  // Download Group CKYC Register PDF
  const handleDownloadGroupRegisterPdf = () => {
    try {
      playChime('cash');
      triggerHaptic('success');
      generateGroupCkycSummaryPdf({
        group,
        members,
        sachivName: 'सचिव (Secretary)',
        save: true
      });
      showToast('समूह का CKYC रजिस्टर PDF डाउनलोड हो गया', 'success');
    } catch (err) {
      console.error('Download group register PDF error:', err);
      showToast('PDF डाउनलोड करने में समस्या आई', 'error');
    }
  };

  // Filter members strictly based on all documents
  const filteredMembers = members.filter((m) => {
    const matchesSearch =
      (m.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.phone || '').includes(searchQuery) ||
      (m.ckycNumber || '').toLowerCase().includes(searchQuery.toLowerCase());

    const isVerified = isMemberStrictlyVerified(m);

    if (filterStatus === 'verified') return matchesSearch && isVerified;
    if (filterStatus === 'pending') return matchesSearch && !isVerified;
    return matchesSearch;
  });

  const verifiedCount = members.filter((m) => isMemberStrictlyVerified(m)).length;
  const pendingCount = members.length - verifiedCount;
  const complianceRate = members.length > 0 ? Math.round((verifiedCount / members.length) * 100) : 0;

  return (
    <div className="space-y-3.5 pb-20 w-full max-w-full overflow-hidden">
      {/* 1. Top Header Banner with Role Explainer */}
      <div className="bg-gradient-to-br from-[#165A3E] via-[#124933] to-[#0A2E20] text-white rounded-[26px] p-4 sm:p-6 shadow-md border border-emerald-700/60 w-full overflow-hidden">
        <div className="flex items-center justify-between gap-2.5 mb-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-2xl bg-amber-400 text-slate-900 flex items-center justify-center font-black shadow-xs flex-shrink-0">
              <UserCheck className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.5]" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-xl font-black leading-tight tracking-tight truncate">
                {t('ckyc.title', 'सचिव CKYC व सदस्य केंद्र')}
              </h2>
              <p className="text-[10px] sm:text-xs text-emerald-200 font-medium truncate">
                {t('ckyc.subtitle', 'NRLM एवं बैंक लिंकेज हेतु आधार, पैन व बैंक खाता सत्यापन')}
              </p>
            </div>
          </div>

          <motion.button
            whileTap={{ scale: 0.94 }}
            type="button"
            onClick={handleOpenGroupRegisterPdf}
            className="hidden sm:flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white px-3.5 py-2 rounded-2xl text-xs font-bold border border-white/25 transition-all flex-shrink-0 shadow-xs"
          >
            <FileText className="w-4 h-4 text-amber-300" />
            <span>{t('ckyc.group_register', 'CKYC रजिस्टर PDF')}</span>
          </motion.button>
        </div>

        {/* 3 Metric Badges */}
        <div className="grid grid-cols-3 gap-2 mt-3 pt-3 border-t border-emerald-600/40 text-center">
          <div className="bg-white/10 rounded-2xl p-2 min-w-0 border border-white/10">
            <span className="text-[9px] sm:text-[10px] text-emerald-200 block font-semibold uppercase truncate">
              {t('ckyc.total_members', 'कुल सदस्य')}
            </span>
            <span className="text-base sm:text-xl font-black text-white">{members.length}</span>
          </div>
          <div className="bg-white/10 rounded-2xl p-2 min-w-0 border border-white/10">
            <span className="text-[9px] sm:text-[10px] text-emerald-200 block font-semibold uppercase truncate">
              {t('ckyc.verified', 'सत्यापित')}
            </span>
            <span className="text-base sm:text-xl font-black text-amber-300">{verifiedCount}</span>
          </div>
          <div className="bg-white/10 rounded-2xl p-2 min-w-0 border border-white/10">
            <span className="text-[9px] sm:text-[10px] text-emerald-200 block font-semibold uppercase truncate">
              {t('ckyc.bank_ready', 'बैंक लिंकेज')}
            </span>
            <span className="text-base sm:text-xl font-black text-emerald-300">{complianceRate}%</span>
          </div>
        </div>
      </div>

      {/* 2. Primary Actions Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 w-full">
        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={handleOpenAddMember}
          className="w-full sm:w-auto min-h-[46px] px-4 py-2.5 rounded-2xl bg-[#E8892B] hover:bg-[#d4781e] text-white font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all truncate"
        >
          <Plus className="w-4 h-4 stroke-[3] flex-shrink-0" />
          <span className="truncate">{t('ckyc.add_member', '+ नया सदस्य व CKYC जोड़ें')}</span>
        </motion.button>

        <motion.button
          whileTap={{ scale: 0.95 }}
          type="button"
          onClick={handleOpenGroupRegisterPdf}
          className="sm:hidden min-h-[42px] px-3.5 rounded-2xl bg-white border border-slate-200 text-[#165A3E] font-bold text-xs flex items-center justify-center gap-1.5 shadow-2xs truncate"
        >
          <FileText className="w-3.5 h-3.5 text-[#165A3E] flex-shrink-0" />
          <span className="truncate">{t('ckyc.group_register', 'CKYC रजिस्टर (PDF)')}</span>
        </motion.button>
      </div>

      {/* 3. Search and Status Filter */}
      <div className="flex flex-col sm:flex-row gap-2 w-full">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            placeholder={t('ckyc.search_placeholder', 'सदस्य का नाम, फोन या CKYC नंबर खोजें...')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs font-semibold focus:outline-none focus:border-[#165A3E] shadow-2xs text-slate-800 placeholder:text-slate-400"
          />
        </div>

        <div className="flex gap-1 bg-slate-100 p-1.5 rounded-2xl border border-slate-200/80 flex-shrink-0">
          {[
            { id: 'all', label: `${t('ckyc.filter_all', 'सभी')} (${members.length})` },
            { id: 'verified', label: `${t('ckyc.filter_verified', 'सत्यापित')} (${verifiedCount})` },
            { id: 'pending', label: `${t('ckyc.filter_pending', 'बाकी')} (${pendingCount})` }
          ].map((flt) => (
            <button
              key={flt.id}
              type="button"
              onClick={() => { playChime('tap'); setFilterStatus(flt.id); }}
              className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all truncate ${
                filterStatus === flt.id
                  ? 'bg-white text-[#165A3E] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {flt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4. Members CKYC Cards List - Crisp High Contrast Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 w-full">
        {filteredMembers.map((member) => {
          const isVerified = isMemberStrictlyVerified(member);
          const hasAadhaar = Boolean(member.aadhaarDoc);
          const hasPan = Boolean(member.hasNoPan || member.panDoc);
          const hasPhoto = Boolean(member.photoDoc);
          const hasSignature = Boolean(member.signatureDoc);
          const hasPassbook = Boolean(member.bankPassbookDoc || member.accountNumber);

          return (
            <motion.div
              whileHover={{ y: -2 }}
              key={member.id}
              className="bg-white rounded-[22px] p-3.5 sm:p-4 border border-slate-200 shadow-xs hover:border-[#165A3E] transition-all flex flex-col justify-between gap-3 w-full overflow-hidden"
            >
              <div className="flex items-start justify-between gap-2 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  {/* Photo or Avatar */}
                  {member.photoDoc ? (
                    <img
                      src={member.photoDoc}
                      alt={member.name}
                      className="w-12 h-12 rounded-2xl object-cover border-2 border-[#165A3E] shadow-xs flex-shrink-0 cursor-pointer"
                      onClick={() => setPreviewDoc({ title: `${member.name} - फ़ोटो`, dataUrl: member.photoDoc })}
                    />
                  ) : (
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center font-black text-white text-sm shadow-xs flex-shrink-0"
                      style={{ backgroundColor: member.avatarColor || '#165A3E' }}
                    >
                      {member.name.substring(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <h3 className="font-extrabold text-sm sm:text-base text-slate-900 truncate">
                        {member.name}
                      </h3>
                      {member.role === 'leader' && (
                        <span className="text-[8px] font-black text-[#165A3E] bg-emerald-100 px-1.5 py-0.5 rounded-full uppercase flex-shrink-0">
                          {t('ckyc.role_leader', 'अध्यक्ष')}
                        </span>
                      )}
                      {member.role === 'treasurer' && (
                        <span className="text-[8px] font-black text-[#E8892B] bg-amber-100 px-1.5 py-0.5 rounded-full uppercase flex-shrink-0">
                          {t('ckyc.role_treasurer', 'सचिव')}
                        </span>
                      )}
                    </div>

                    <div className="text-[11px] text-slate-600 font-medium truncate mt-0.5">
                      {member.guardianName ? `${t('ckyc.guardian_name', 'पति/पिता')}: ${member.guardianName}` : `${t('ckyc.mobile_no', 'फोन')}: ${member.phone || '—'}`}
                    </div>

                    <div className="text-[10px] font-mono text-slate-500 truncate">
                      {member.ckycNumber ? `ID: ${member.ckycNumber}` : `${t('ckyc.village', 'गांव')}: ${member.village || group?.village || 'झारखंड'}`}
                    </div>
                  </div>
                </div>

                {/* Verification Badge */}
                <div className="flex-shrink-0">
                  {isVerified ? (
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-black bg-emerald-100 text-emerald-900 px-2.5 py-0.5 rounded-full border border-emerald-300">
                      <CheckCircle2 className="w-3 h-3 text-emerald-700 stroke-[2.5]" />
                      <span>{t('ckyc.verified', 'सत्यापित')}</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-[9px] sm:text-[10px] font-black bg-amber-100 text-amber-900 px-2.5 py-0.5 rounded-full border border-amber-300">
                      <AlertCircle className="w-3 h-3 text-amber-700 stroke-[2.5]" />
                      <span>{t('ckyc.pending', 'सत्यापन बाकी')}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* 5 Compact Document Status Checklist Pills */}
              <div className="grid grid-cols-5 gap-1 sm:gap-1.5 pt-1.5 border-t border-slate-100 text-center">
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl border text-[8px] sm:text-[9px] font-bold truncate ${hasAadhaar ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {t('ckyc.badge_aadhaar', 'आधार')} {hasAadhaar ? '✓' : '✗'}
                </div>
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl border text-[8px] sm:text-[9px] font-bold truncate ${hasPan ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {member.hasNoPan ? 'F60 ✓' : `${t('ckyc.badge_pan', 'पैन')} ${hasPan ? '✓' : '✗'}`}
                </div>
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl border text-[8px] sm:text-[9px] font-bold truncate ${hasPhoto ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {t('ckyc.badge_photo', 'फ़ोटो')} {hasPhoto ? '✓' : '✗'}
                </div>
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl border text-[8px] sm:text-[9px] font-bold truncate ${hasSignature ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {t('ckyc.badge_sign', 'हस्ताक्षर')} {hasSignature ? '✓' : '✗'}
                </div>
                <div className={`p-1 sm:p-1.5 rounded-lg sm:rounded-xl border text-[8px] sm:text-[9px] font-bold truncate ${hasPassbook ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                  {t('ckyc.badge_bank', 'बैंक')} {hasPassbook ? '✓' : '✗'}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 pt-0.5">
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  type="button"
                  onClick={() => handleOpenMemberCKYC(member)}
                  className="flex-1 min-w-0 py-2 px-3 rounded-2xl bg-slate-100 hover:bg-[#165A3E] hover:text-white text-slate-800 font-extrabold text-xs flex items-center justify-center gap-1.5 transition-all truncate"
                >
                  <Upload className="w-3.5 h-3.5 flex-shrink-0" />
                  <span className="truncate">{t('ckyc.upload_doc', 'दस्तावेज़ जोड़ें / सुधारें')}</span>
                </motion.button>

                <motion.button
                  whileTap={{ scale: 0.92 }}
                  type="button"
                  onClick={() => handleOpenMemberPdf(member)}
                  title={t('ckyc.view_pdf_in_app', 'ऐप में CKYC Dossier देखें')}
                  className="p-2 rounded-2xl border border-slate-200 hover:bg-slate-100 text-slate-600 transition-all flex-shrink-0"
                >
                  <FileText className="w-4 h-4 text-[#165A3E]" />
                </motion.button>
              </div>
            </motion.div>
          );
        })}
      </div>

      {filteredMembers.length === 0 && (
        <div className="p-6 text-center bg-white rounded-2xl border border-slate-200">
          <p className="text-xs sm:text-sm font-bold text-slate-500">
            {t('ckyc.no_members_found', 'कोई सदस्य नहीं मिला। नया सदस्य जोड़ने के लिए ऊपर बटन दबाएं।')}
          </p>
        </div>
      )}

      {/* 5. CKYC Upload & Member Form Modal */}
      <AnimatePresence>
        {isEditing && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-lg bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-slate-200 my-4 max-h-[92vh] flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="p-3.5 sm:p-4 bg-gradient-to-r from-[#165A3E] to-[#114631] text-white flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-white/20 flex items-center justify-center font-black flex-shrink-0">
                    <ShieldCheck className="w-4 h-4 text-amber-300" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="font-black text-sm sm:text-base truncate">
                      {selectedMember ? `${selectedMember.name} - ${t('ckyc.title', 'CKYC सत्यापन')}` : t('ckyc.add_member', 'नया सदस्य जोड़ें व CKYC दर्ज करें')}
                    </h3>
                    <p className="text-[10px] text-emerald-200 truncate">{t('ckyc.sachiv_check', 'सचिव द्वारा भौतिक दस्तावेजों की जांच')}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center flex-shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body - Scrollable Form */}
              <div className="p-3.5 sm:p-4 overflow-y-auto space-y-3.5 text-xs">
                {/* 1. Basic Member Information */}
                <div>
                  <h4 className="text-[11px] font-black text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#165A3E]" />
                    <span>{t('ckyc.basic_info', '1. सदस्य की बुनियादी जानकारी (Basic Info)')}</span>
                  </h4>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.full_name', 'पूरा नाम')} *</label>
                      <input
                        type="text"
                        placeholder="उदा: सीता हांसदा"
                        value={formState.name}
                        onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:border-[#165A3E]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.guardian_name', 'पिता / पति का नाम')}</label>
                      <input
                        type="text"
                        placeholder="उदा: बिरसा हांसदा"
                        value={formState.guardianName}
                        onChange={(e) => setFormState({ ...formState, guardianName: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:border-[#165A3E]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.mobile_no', 'मोबाइल नंबर')} (Max 11)</label>
                      <input
                        type="tel"
                        maxLength={11}
                        placeholder="9835123400"
                        value={formState.phone}
                        onChange={(e) => setFormState({ ...formState, phone: e.target.value.replace(/[^\d+]/g, '').slice(0, 11) })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:border-[#165A3E]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.role', 'समूह में पद')}</label>
                      <select
                        value={formState.role}
                        onChange={(e) => setFormState({ ...formState, role: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold bg-white focus:border-[#165A3E]"
                      >
                        <option value="member">{t('ckyc.role_member', 'सदस्य (Member)')}</option>
                        <option value="leader">{t('ckyc.role_leader', 'अध्यक्ष (President/Leader)')}</option>
                        <option value="treasurer">{t('ckyc.role_treasurer', 'सचिव (Secretary)')}</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.dob', 'जन्म तिथि')}</label>
                      <input
                        type="date"
                        value={formState.dob}
                        onChange={(e) => setFormState({ ...formState, dob: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:border-[#165A3E]"
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{t('ckyc.village', 'गांव / टोला')}</label>
                      <input
                        type="text"
                        value={formState.village}
                        onChange={(e) => setFormState({ ...formState, village: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-xl border border-slate-300 text-xs font-bold focus:border-[#165A3E]"
                      />
                    </div>
                  </div>
                </div>

                {/* 2. Official Identity Documents (OVDs) & Upload Section */}
                <div className="pt-2 border-t border-slate-200">
                  <h4 className="text-[11px] font-black text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#165A3E]" />
                    <span>{t('ckyc.ovd_section', '2. दस्तावेज़ एवं सत्यापन अपलोड (OVD Upload)')}</span>
                  </h4>

                  <div className="space-y-2.5">
                    {/* A. Aadhaar Card / Other Identity Document */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <label className="block text-xs font-bold text-slate-800">
                          {t('ckyc.aadhaar_or_other', 'आधार कार्ड / अन्य (Aadhaar / Others)')} *
                        </label>
                        <input
                          type="text"
                          maxLength={30}
                          placeholder={t('ckyc.id_number_placeholder', 'पहचान पत्र नंबर दर्ज करें (ID / Doc No.)')}
                          value={formState.aadhaarNumber}
                          onChange={(e) => setFormState({ ...formState, aadhaarNumber: e.target.value })}
                          className="mt-1 w-full max-w-xs px-2 py-1 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {formState.aadhaarDoc && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: t('ckyc.aadhaar_or_other', 'आधार कार्ड / अन्य (Aadhaar / Others)'), dataUrl: formState.aadhaarDoc })}
                            className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('ckyc.view', 'देखें')}</span>
                          </button>
                        )}

                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          ref={aadhaarInputRef}
                          onChange={(e) => handleFileUpload(e, 'aadhaarDoc')}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => aadhaarInputRef.current?.click()}
                          className="py-1 px-2.5 rounded-xl bg-[#165A3E] text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs hover:bg-[#114631] active:scale-95"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{formState.aadhaarDoc ? t('ckyc.reupload', 'दोबारा अपलोड') : t('ckyc.upload', 'अपलोड')}</span>
                        </button>
                      </div>
                    </div>

                    {/* B. PAN Card / Form 60 */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between pr-2">
                          <label className="block text-xs font-bold text-slate-800">{t('ckyc.pan', 'पैन कार्ड')}</label>
                          <label className="flex items-center gap-1 text-[10px] text-amber-700 font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={formState.hasNoPan}
                              onChange={(e) => setFormState({ ...formState, hasNoPan: e.target.checked })}
                              className="rounded text-[#165A3E]"
                            />
                            <span>{t('ckyc.no_pan_checkbox', 'पैन नहीं है (Form 60)')}</span>
                          </label>
                        </div>

                        {!formState.hasNoPan ? (
                          <input
                            type="text"
                            maxLength={10}
                            placeholder={t('ckyc.pan_placeholder', '10-अक्षरों का पैन (ABCDE1234F)')}
                            value={formState.panNumber}
                            onChange={(e) => setFormState({ ...formState, panNumber: e.target.value.toUpperCase() })}
                            className="mt-1 w-full max-w-xs px-2 py-1 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                          />
                        ) : (
                          <span className="text-[10px] text-slate-500 font-semibold block mt-0.5">
                            {t('ckyc.form60_note', 'फॉर्म 60 स्व-घोषणा पत्र मान्य होगा।')}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {formState.panDoc && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: `${t('ckyc.pan', 'पैन कार्ड')} / Form 60`, dataUrl: formState.panDoc })}
                            className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('ckyc.view', 'देखें')}</span>
                          </button>
                        )}

                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          ref={panInputRef}
                          onChange={(e) => handleFileUpload(e, 'panDoc')}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => panInputRef.current?.click()}
                          className="py-1 px-2.5 rounded-xl bg-[#165A3E] text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs hover:bg-[#114631] active:scale-95"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{formState.panDoc ? t('ckyc.reupload', 'दोबारा अपलोड') : t('ckyc.upload', 'अपलोड')}</span>
                        </button>
                      </div>
                    </div>

                    {/* C. Member Live Photo */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {formState.photoDoc ? (
                          <img
                            src={formState.photoDoc}
                            alt="Photo"
                            className="w-10 h-10 rounded-xl object-cover border-2 border-emerald-600 shadow-xs flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 flex-shrink-0">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <label className="block text-xs font-bold text-slate-800">{t('ckyc.photo', 'सदस्य का लाइव फ़ोटो')} *</label>
                          <span className="text-[10px] text-slate-500 font-medium truncate block">{t('ckyc.photo_hint', 'चेहरे की स्पष्ट तस्वीर खींचें')}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <input
                          type="file"
                          accept="image/*"
                          capture="user"
                          ref={photoInputRef}
                          onChange={(e) => handleFileUpload(e, 'photoDoc')}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => photoInputRef.current?.click()}
                          className="py-1 px-2.5 rounded-xl bg-[#165A3E] text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs hover:bg-[#114631] active:scale-95"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{formState.photoDoc ? t('ckyc.change_photo', 'फोटो बदलें') : t('ckyc.click_photo', 'फोटो खींचे')}</span>
                        </button>
                      </div>
                    </div>

                    {/* D. Signature / Thumb Print (हस्ताक्षर / अंगूठे का निशान) - Direct Mobile Camera Click Added */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {formState.signatureDoc ? (
                          <img
                            src={formState.signatureDoc}
                            alt="Signature"
                            className="w-12 h-10 rounded-xl object-contain bg-white border border-slate-300 shadow-xs flex-shrink-0"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 flex-shrink-0">
                            <PenTool className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <label className="block text-xs font-bold text-slate-800">
                            {t('ckyc.signature_thumb', 'हस्ताक्षर या अंगूठे का निशान')} *
                          </label>
                          <span className="text-[10px] text-slate-500 font-medium truncate block">
                            {t('ckyc.signature_hint', 'कागज़ का फोटो या स्क्रीन पर दस्तखत')}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-wrap sm:flex-nowrap flex-shrink-0">
                        {formState.signatureDoc && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: t('ckyc.signature', 'हस्ताक्षर / अंगूठा'), dataUrl: formState.signatureDoc })}
                            className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('ckyc.view', 'देखें')}</span>
                          </button>
                        )}

                        {/* Direct Mobile Camera Input for Signature/Thumb Click */}
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          ref={signatureCameraRef}
                          onChange={(e) => handleFileUpload(e, 'signatureDoc')}
                          className="hidden"
                        />

                        {/* File Upload from Gallery */}
                        <input
                          type="file"
                          accept="image/*"
                          ref={signatureInputRef}
                          onChange={(e) => handleFileUpload(e, 'signatureDoc')}
                          className="hidden"
                        />

                        {/* 1. Direct Camera Button */}
                        <button
                          type="button"
                          onClick={() => signatureCameraRef.current?.click()}
                          className="py-1 px-2.5 rounded-xl bg-[#165A3E] text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs hover:bg-[#114631] active:scale-95"
                          title="फोन कैमरा से हस्ताक्षर या अंगूठे की सीधी फोटो लें"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{t('ckyc.click_photo', 'फोटो खींचे')}</span>
                        </button>

                        {/* 2. Draw on screen */}
                        <button
                          type="button"
                          onClick={() => setIsSignaturePadOpen(true)}
                          className="py-1 px-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs active:scale-95"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>{t('ckyc.screen_sign', 'स्क्रीन दस्तखत')}</span>
                        </button>

                        {/* 3. Upload file from storage */}
                        <button
                          type="button"
                          onClick={() => signatureInputRef.current?.click()}
                          className="py-1 px-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-bold flex items-center gap-1 shadow-2xs active:scale-95 border border-slate-300"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{t('ckyc.upload', 'फ़ाइल')}</span>
                        </button>
                      </div>
                    </div>

                    {/* E. Bank Passbook */}
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <label className="block text-xs font-bold text-slate-800">{t('ckyc.passbook', 'बैंक पासबुक')}</label>
                        <div className="grid grid-cols-2 gap-1.5 mt-1">
                          <input
                            type="text"
                            placeholder={t('ckyc.account_no', 'खाता नंबर (A/C No)')}
                            value={formState.accountNumber}
                            onChange={(e) => setFormState({ ...formState, accountNumber: e.target.value })}
                            className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                          />
                          <input
                            type="text"
                            maxLength={11}
                            placeholder={`${t('ckyc.ifsc_code', 'IFSC कोड')} (11)`}
                            value={formState.ifscCode}
                            onChange={(e) => setFormState({ ...formState, ifscCode: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 11) })}
                            className="px-2 py-1 rounded-lg border border-slate-300 text-xs font-mono font-bold"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        {formState.bankPassbookDoc && (
                          <button
                            type="button"
                            onClick={() => setPreviewDoc({ title: t('ckyc.passbook', 'बैंक पासबुक'), dataUrl: formState.bankPassbookDoc })}
                            className="p-1.5 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-bold flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{t('ckyc.view', 'देखें')}</span>
                          </button>
                        )}

                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          ref={passbookInputRef}
                          onChange={(e) => handleFileUpload(e, 'bankPassbookDoc')}
                          className="hidden"
                        />

                        <button
                          type="button"
                          onClick={() => passbookInputRef.current?.click()}
                          className="py-1 px-2.5 rounded-xl bg-[#165A3E] text-white text-[11px] font-bold flex items-center gap-1 shadow-2xs hover:bg-[#114631] active:scale-95"
                        >
                          <Camera className="w-3.5 h-3.5" />
                          <span>{formState.bankPassbookDoc ? t('ckyc.reupload', 'बदलें') : t('ckyc.upload', 'अपलोड')}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 3. Sachiv Attestation Declaration */}
                <div className="p-2.5 bg-emerald-50 rounded-xl border border-emerald-200">
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formState.isSachivVerified}
                      onChange={(e) => setFormState({ ...formState, isSachivVerified: e.target.checked })}
                      className="mt-0.5 rounded text-[#165A3E] w-4 h-4 flex-shrink-0"
                    />
                    <div className="text-[11px] text-emerald-900 font-semibold leading-relaxed">
                      <strong>{t('ckyc.declaration', 'सचिव द्वारा भौतिक सत्यापन घोषणा')}:</strong> {t('ckyc.declaration_text', 'मैं (सचिव) प्रमाणित करती हूँ कि मैंने सदस्य के मूल आधार कार्ड, पैन/फॉर्म 60 और बैंक पासबुक की भौतिक जांच कर ली है।')}
                    </div>
                  </label>
                </div>

                {/* Notice regarding strict verification */}
                <div className="text-[10px] text-slate-500 font-medium bg-slate-50 p-2 rounded-lg border border-slate-200">
                  ⚠️ <strong>सूचना:</strong> {t('ckyc.must_upload_all', 'सत्यापन हेतु आधार, पैन/Form 60, फोटो और हस्ताक्षर/अंगूठा अपलोड होना अनिवार्य है। यदि कोई दस्तावेज़ बाकी है तो स्थिति \'सत्यापन अभी बाकी है\' रहेगी।')}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-3 sm:p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 font-bold text-xs text-slate-700 hover:bg-slate-100"
                >
                  {t('ckyc.cancel', 'रद्द करें')}
                </button>

                <button
                  type="button"
                  onClick={handleSaveCKYC}
                  className="px-4 py-2 rounded-xl bg-[#165A3E] hover:bg-[#114631] text-white font-black text-xs flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <Check className="w-4 h-4" />
                  <span>{t('ckyc.save_and_verify', 'सत्यापित करें व सहेजें')}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 6. Signature / Thumb Draw Pad Modal */}
      <SignaturePadModal
        isOpen={isSignaturePadOpen}
        onClose={() => setIsSignaturePadOpen(false)}
        onSave={(dataUrl) => {
          setFormState((prev) => ({ ...prev, signatureDoc: dataUrl }));
          playChime('coin');
          triggerHaptic('success');
          showToast(t('ckyc.save_signature', 'हस्ताक्षर / अंगूठा सुरक्षित हो गया!'), 'success');
        }}
        title={`${formState.name || 'सदस्य'} - ${t('ckyc.signature', 'हस्ताक्षर / अंगूठा')}`}
      />

      {/* 7. Document Preview Modal */}
      <AnimatePresence>
        {previewDoc && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs">
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="max-w-md w-full bg-white rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-3 bg-slate-900 text-white flex items-center justify-between">
                <span className="font-bold text-xs truncate">{previewDoc.title}</span>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-1 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-2 bg-slate-100 flex items-center justify-center max-h-[65vh] overflow-auto">
                <img
                  src={previewDoc.dataUrl}
                  alt={previewDoc.title}
                  className="max-h-[60vh] w-auto object-contain rounded-xl shadow-xs"
                />
              </div>

              <div className="p-2.5 bg-white text-center">
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="px-5 py-1.5 rounded-xl bg-slate-800 text-white font-bold text-xs"
                >
                  {t('ckyc.close', 'बंद करें (Close)')}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* 8. In-App PDF / CKYC Document Viewer Modal */}
      <AnimatePresence>
        {viewingPdf && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="max-w-3xl w-full bg-slate-100 rounded-2xl sm:rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] border border-slate-300"
            >
              {/* Header Bar */}
              <div className="p-3 sm:p-4 bg-[#165A3E] text-white flex items-center justify-between gap-2 flex-shrink-0">
                <div className="flex items-center gap-2 min-w-0">
                  <FileText className="w-5 h-5 text-amber-300 flex-shrink-0" />
                  <div className="min-w-0">
                    <h3 className="font-bold text-xs sm:text-sm truncate">
                      {viewingPdf.type === 'group_register'
                        ? t('ckyc.group_register_title', 'समूह CKYC रजिस्टर (Group Register)')
                        : `${viewingPdf.member?.name || 'सदस्य'} - ${t('ckyc.member_dossier_title', 'CKYC Dossier (OVD)')}`}
                    </h3>
                    <p className="text-[10px] text-emerald-200 truncate">
                      {t('ckyc.view_pdf_in_app', 'ऐप में आधिकारिक दस्तावेज़ पूर्वावलोकन')}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (viewingPdf.type === 'group_register') {
                        handleDownloadGroupRegisterPdf();
                      } else {
                        handleDownloadMemberPdf(viewingPdf.member);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-xl bg-[#E8892B] hover:bg-[#d4781e] text-white text-xs font-bold flex items-center gap-1 shadow-xs active:scale-95 transition-all"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{t('ckyc.download_pdf', 'PDF डाउनलोड करें')}</span>
                    <span className="sm:hidden">PDF</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setViewingPdf(null)}
                    className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Document Canvas */}
              <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-4">
                {viewingPdf.type === 'group_register' ? (
                  /* GROUP CKYC REGISTER IN-APP VIEW */
                  <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 text-slate-800 space-y-4">
                    {/* Header */}
                    <div className="border-b-2 border-[#165A3E] pb-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-sm sm:text-base font-black text-[#165A3E]">
                            SakhiNidhi - SHG Member Central KYC (CKYC) & Bank Linkage Register
                          </h2>
                          <p className="text-[11px] text-slate-600 mt-0.5">
                            National Rural Livelihood Mission (NRLM) / NABARD Compliance Format
                          </p>
                        </div>
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-md font-bold uppercase">
                          Bank Copy
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3 text-[11px] bg-slate-50 p-2.5 rounded-xl">
                        <div><strong className="text-slate-500">समूह (SHG):</strong> <span className="font-bold">{group?.name || 'सखी मंडल'}</span></div>
                        <div><strong className="text-slate-500">गांव / टोला:</strong> <span className="font-bold">{group?.village || 'झारखंड'}</span></div>
                        <div><strong className="text-slate-500">कुल सदस्य:</strong> <span className="font-bold">{members.length}</span></div>
                        <div><strong className="text-slate-500">सत्यापित सदस्य:</strong> <span className="font-bold text-[#165A3E]">{verifiedCount}</span></div>
                      </div>
                    </div>

                    {/* Member List Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-[11px] border-collapse">
                        <thead>
                          <tr className="bg-[#165A3E] text-white">
                            <th className="p-2 font-bold rounded-l-lg">#</th>
                            <th className="p-2 font-bold">सदस्य का नाम</th>
                            <th className="p-2 font-bold">पति/पिता</th>
                            <th className="p-2 font-bold">पद</th>
                            <th className="p-2 font-bold">मोबाइल</th>
                            <th className="p-2 font-bold">पहचान पत्र (OVD)</th>
                            <th className="p-2 font-bold">पैन / Form 60</th>
                            <th className="p-2 font-bold">CKYC स्थिति</th>
                            <th className="p-2 font-bold rounded-r-lg">दस्तावेज़</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {members.map((m, idx) => {
                            const isV = isMemberStrictlyVerified(m);
                            return (
                              <tr key={m.id || idx} className="hover:bg-slate-50">
                                <td className="p-2 font-bold text-slate-500">{idx + 1}</td>
                                <td className="p-2 font-bold text-slate-900">{m.name}</td>
                                <td className="p-2 text-slate-600">{m.guardianName || '—'}</td>
                                <td className="p-2 font-semibold text-slate-700 uppercase">{(m.role || 'Member')}</td>
                                <td className="p-2 font-mono text-slate-600">{m.phone || '—'}</td>
                                <td className="p-2 font-mono text-slate-700">
                                  {m.aadhaarNumber ? (m.aadhaarNumber.length >= 4 ? `..${m.aadhaarNumber.slice(-4)}` : m.aadhaarNumber) : (m.aadhaarDoc ? 'अपलोड किया गया' : '—')}
                                </td>
                                <td className="p-2 font-mono text-slate-700">{m.hasNoPan ? 'Form 60' : (m.panNumber || '—')}</td>
                                <td className="p-2">
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${isV ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-900'}`}>
                                    {isV ? 'सत्यापित' : 'बाकी है'}
                                  </span>
                                </td>
                                <td className="p-2 text-[10px] text-slate-500">
                                  {[
                                    m.aadhaarDoc && 'आधार/ID',
                                    (m.panDoc || m.hasNoPan) && (m.hasNoPan ? 'F60' : 'PAN'),
                                    m.photoDoc && 'फोटो',
                                    m.bankPassbookDoc && 'पासबुक',
                                    m.signatureDoc && 'सही'
                                  ].filter(Boolean).join(', ') || '—'}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>

                    {/* Official Signatures Section */}
                    <div className="pt-4 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-[10px] text-slate-600">
                      <div className="border border-slate-300 rounded-xl p-3 h-20 flex flex-col justify-end">
                        <span className="font-bold text-slate-800">सचिव (Secretary) हस्ताक्षर व मुहर</span>
                        <span>सखी मंडल समिति</span>
                      </div>
                      <div className="border border-slate-300 rounded-xl p-3 h-20 flex flex-col justify-end">
                        <span className="font-bold text-slate-800">अध्यक्ष (President) हस्ताक्षर</span>
                        <span>सखी मंडल समिति</span>
                      </div>
                      <div className="border border-slate-300 rounded-xl p-3 h-20 flex flex-col justify-end">
                        <span className="font-bold text-slate-800">बैंक शाखा प्रबंधक / फील्ड ऑफिसर</span>
                        <span>मुहर व हस्ताक्षर (Credit Linkage)</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* MEMBER INDIVIDUAL CKYC DOSSIER IN-APP VIEW */
                  <div className="bg-white rounded-xl sm:rounded-2xl p-4 sm:p-6 shadow-sm border border-slate-200 text-slate-800 space-y-4">
                    {/* Header */}
                    <div className="bg-[#165A3E] text-white p-3 sm:p-4 rounded-xl flex items-center justify-between">
                      <div>
                        <h2 className="text-sm sm:text-base font-black">
                          SakhiNidhi - SHG Member Central KYC (CKYC) Dossier
                        </h2>
                        <p className="text-[11px] text-emerald-100">
                          {group?.name || 'सखी मंडल'} | {viewingPdf.member?.village || group?.village || 'झारखंड'}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="text-[9px] bg-[#E8892B] text-white px-2 py-0.5 rounded font-black uppercase block">
                          NABARD / OVD Form
                        </span>
                        <span className="text-[10px] text-emerald-200 font-mono mt-0.5 block">
                          {viewingPdf.member?.ckycNumber || `CKYC-JH-${viewingPdf.member?.id || 101}`}
                        </span>
                      </div>
                    </div>

                    {/* Member Info Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px] bg-slate-50 p-3 rounded-xl border border-slate-200">
                      <div><strong className="text-slate-500 block">सदस्य का नाम:</strong> <span className="font-bold text-sm text-slate-900">{viewingPdf.member?.name}</span></div>
                      <div><strong className="text-slate-500 block">पति / पिता:</strong> <span className="font-bold">{viewingPdf.member?.guardianName || '—'}</span></div>
                      <div><strong className="text-slate-500 block">पद:</strong> <span className="font-bold uppercase">{(viewingPdf.member?.role || 'Member')}</span></div>
                      <div><strong className="text-slate-500 block">मोबाइल नंबर:</strong> <span className="font-mono font-bold">{viewingPdf.member?.phone || '—'}</span></div>
                      <div><strong className="text-slate-500 block">जन्म तिथि:</strong> <span>{viewingPdf.member?.dob || '—'}</span></div>
                      <div><strong className="text-slate-500 block">गांव / टोला:</strong> <span>{viewingPdf.member?.village || group?.village || 'झारखंड'}</span></div>
                      <div><strong className="text-slate-500 block">बैंक का नाम:</strong> <span>{viewingPdf.member?.bankName || 'झारखंड राज्य ग्रामीण बैंक'}</span></div>
                      <div><strong className="text-slate-500 block">खाता संख्या:</strong> <span className="font-mono">{viewingPdf.member?.accountNumber || '—'}</span></div>
                    </div>

                    {/* OVD Verification Status Checklist Table */}
                    <div>
                      <h4 className="text-xs font-black text-slate-900 mb-1.5">
                        आधिकारिक मान्य दस्तावेज़ सत्यापन (OVD Checklist)
                      </h4>
                      <table className="w-full text-left text-[11px] border border-slate-200 rounded-lg overflow-hidden">
                        <thead className="bg-slate-100 text-slate-700 font-bold">
                          <tr>
                            <th className="p-2 border-b">#</th>
                            <th className="p-2 border-b">दस्तावेज़ का प्रकार</th>
                            <th className="p-2 border-b">पहचान संख्या / विवरण</th>
                            <th className="p-2 border-b">सत्यापन स्थिति</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          <tr>
                            <td className="p-2 font-bold text-slate-500">1</td>
                            <td className="p-2 font-bold">आधार कार्ड / अन्य OVD</td>
                            <td className="p-2 font-mono">
                              {viewingPdf.member?.aadhaarNumber ? `..${viewingPdf.member?.aadhaarNumber.slice(-4)}` : (viewingPdf.member?.aadhaarDoc ? 'दस्तावेज़ उपलब्ध' : 'बाकी')}
                            </td>
                            <td className="p-2">
                              {viewingPdf.member?.aadhaarDoc ? (
                                <span className="text-emerald-700 font-bold">✓ भौतिक जांच पूर्ण</span>
                              ) : (
                                <span className="text-amber-700 font-bold">⚠️ सत्यापन बाकी</span>
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-2 font-bold text-slate-500">2</td>
                            <td className="p-2 font-bold">पैन कार्ड / Form 60</td>
                            <td className="p-2 font-mono">{viewingPdf.member?.hasNoPan ? 'Form 60 स्व-घोषणा' : (viewingPdf.member?.panNumber || '—')}</td>
                            <td className="p-2">
                              {(viewingPdf.member?.hasNoPan || viewingPdf.member?.panDoc) ? (
                                <span className="text-emerald-700 font-bold">✓ मान्य</span>
                              ) : (
                                <span className="text-amber-700 font-bold">⚠️ बाकी</span>
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-2 font-bold text-slate-500">3</td>
                            <td className="p-2 font-bold">सदस्य की फ़ोटो (Live Photo)</td>
                            <td className="p-2">लाइव पोर्ट्रेट फ़ोटो</td>
                            <td className="p-2">
                              {viewingPdf.member?.photoDoc ? (
                                <span className="text-emerald-700 font-bold">✓ चेहरा मिलान पूर्ण</span>
                              ) : (
                                <span className="text-amber-700 font-bold">⚠️ फ़ोटो बाकी</span>
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-2 font-bold text-slate-500">4</td>
                            <td className="p-2 font-bold">हस्ताक्षर / अंगूठे का निशान</td>
                            <td className="p-2">स्क्रीन / पेपर नमूना</td>
                            <td className="p-2">
                              {viewingPdf.member?.signatureDoc ? (
                                <span className="text-emerald-700 font-bold">✓ नमूना सुरक्षित</span>
                              ) : (
                                <span className="text-amber-700 font-bold">⚠️ हस्ताक्षर बाकी</span>
                              )}
                            </td>
                          </tr>
                          <tr>
                            <td className="p-2 font-bold text-slate-500">5</td>
                            <td className="p-2 font-bold">बैंक पासबुक प्रति</td>
                            <td className="p-2 font-mono">{viewingPdf.member?.ifscCode || 'IFSC'}</td>
                            <td className="p-2">
                              {viewingPdf.member?.bankPassbookDoc ? (
                                <span className="text-emerald-700 font-bold">✓ खाता सत्यापित</span>
                              ) : (
                                <span className="text-slate-500">वैकल्पिक / शाखा रिकॉर्ड</span>
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Attached Visual Previews Gallery (Photo, Signature, Aadhaar, Passbook) */}
                    <div>
                      <h4 className="text-xs font-black text-slate-900 mb-1.5">
                        संलग्न दस्तावेज़ पूर्वावलोकन (Uploaded Attachments)
                      </h4>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {/* Photo */}
                        <div className="p-2 border border-slate-200 rounded-xl bg-slate-50 text-center flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 mb-1">सदस्य फ़ोटो</span>
                          {viewingPdf.member?.photoDoc ? (
                            <img src={viewingPdf.member?.photoDoc} alt="Member" className="w-20 h-20 object-cover rounded-lg shadow-2xs border border-slate-200" />
                          ) : (
                            <div className="w-20 h-20 rounded-lg bg-slate-200 flex items-center justify-center text-[10px] text-slate-400">अनुपलब्ध</div>
                          )}
                        </div>

                        {/* Signature */}
                        <div className="p-2 border border-slate-200 rounded-xl bg-slate-50 text-center flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 mb-1">हस्ताक्षर / अंगूठा</span>
                          {viewingPdf.member?.signatureDoc ? (
                            <img src={viewingPdf.member?.signatureDoc} alt="Signature" className="w-24 h-20 object-contain bg-white rounded-lg p-1 shadow-2xs border border-slate-200" />
                          ) : (
                            <div className="w-24 h-20 rounded-lg bg-slate-200 flex items-center justify-center text-[10px] text-slate-400">अनुपलब्ध</div>
                          )}
                        </div>

                        {/* Aadhaar / ID */}
                        <div className="p-2 border border-slate-200 rounded-xl bg-slate-50 text-center flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 mb-1">आधार / OVD</span>
                          {viewingPdf.member?.aadhaarDoc ? (
                            <img src={viewingPdf.member?.aadhaarDoc} alt="Aadhaar" className="w-24 h-20 object-cover rounded-lg shadow-2xs border border-slate-200 cursor-pointer" onClick={() => setPreviewDoc({ title: 'Aadhaar / ID', dataUrl: viewingPdf.member.aadhaarDoc })} />
                          ) : (
                            <div className="w-24 h-20 rounded-lg bg-slate-200 flex items-center justify-center text-[10px] text-slate-400">अनुपलब्ध</div>
                          )}
                        </div>

                        {/* Passbook / PAN */}
                        <div className="p-2 border border-slate-200 rounded-xl bg-slate-50 text-center flex flex-col items-center">
                          <span className="text-[10px] font-bold text-slate-600 mb-1">पासबुक / पैन</span>
                          {viewingPdf.member?.bankPassbookDoc || viewingPdf.member?.panDoc ? (
                            <img src={viewingPdf.member?.bankPassbookDoc || viewingPdf.member?.panDoc} alt="Passbook/PAN" className="w-24 h-20 object-cover rounded-lg shadow-2xs border border-slate-200 cursor-pointer" onClick={() => setPreviewDoc({ title: 'Doc', dataUrl: viewingPdf.member?.bankPassbookDoc || viewingPdf.member?.panDoc })} />
                          ) : (
                            <div className="w-24 h-20 rounded-lg bg-slate-200 flex items-center justify-center text-[10px] text-slate-400">अनुपलब्ध</div>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Sachiv Attestation Declaration */}
                    <div className="bg-emerald-50 border border-emerald-200 p-3 rounded-xl text-[11px] text-emerald-900 leading-relaxed">
                      <strong>सचिव घोषणा:</strong> &quot;मैं (सचिव) प्रमाणित करती हूँ कि मैंने सदस्य के मूल आधार कार्ड/पहचान पत्र, पैन/फॉर्म 60 और बैंक पासबुक की भौतिक जांच कर ली है। उपरोक्त विवरण और अपलोड किए गए दस्तावेज़ प्रामाणिक हैं।&quot;
                    </div>

                    {/* Official Signatures Section */}
                    <div className="pt-2 grid grid-cols-1 sm:grid-cols-3 gap-3 text-center text-[10px] text-slate-600">
                      <div className="border border-slate-300 rounded-xl p-2.5 h-24 flex flex-col justify-between items-center">
                        {viewingPdf.member?.signatureDoc ? (
                          <img src={viewingPdf.member.signatureDoc} alt="Signature" className="h-10 object-contain" />
                        ) : (
                          <div className="h-10" />
                        )}
                        <span className="font-bold text-slate-800">सदस्य हस्ताक्षर / अंगूठा</span>
                      </div>
                      <div className="border border-slate-300 rounded-xl p-2.5 h-24 flex flex-col justify-end items-center">
                        <span className="font-bold text-slate-800">सचिव (Secretary) सत्यापन</span>
                        <span className="text-[9px] text-slate-500">भौतिक जांच पूर्ण</span>
                      </div>
                      <div className="border border-slate-300 rounded-xl p-2.5 h-24 flex flex-col justify-end items-center">
                        <span className="font-bold text-slate-800">बैंक शाखा अधिकारी मुहर</span>
                        <span className="text-[9px] text-slate-500">ऋण लिंकेज स्वीकृति</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingPdf(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  {t('ckyc.close', 'बंद करें (Close)')}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (viewingPdf.type === 'group_register') {
                      handleDownloadGroupRegisterPdf();
                    } else {
                      handleDownloadMemberPdf(viewingPdf.member);
                    }
                  }}
                  className="px-4 py-2 rounded-xl bg-[#165A3E] hover:bg-[#114631] text-white text-xs font-black flex items-center gap-1.5 shadow-md active:scale-95"
                >
                  <Download className="w-4 h-4" />
                  <span>{t('ckyc.download_pdf', 'PDF डाउनलोड करें')}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
