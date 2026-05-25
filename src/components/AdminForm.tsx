/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { FamilyMember } from '../types';
import { 
  PlusCircle, 
  Edit2, 
  Trash2, 
  ArrowLeft, 
  Image, 
  Save, 
  FileSpreadsheet, 
  FileJson, 
  Upload, 
  Download, 
  Info,
  ShieldCheck,
  KeyRound,
  Mail,
  RefreshCw,
  AlertTriangle,
  Lock,
  Unlock,
  Cloud
} from 'lucide-react';
import { 
  exportToGoogleSheet, 
  importFromGoogleSheet, 
  exportToGoogleDoc, 
  listFilesFromDrive 
} from '../utils/driveService';

interface AdminFormProps {
  members: FamilyMember[];
  onAddMember: (member: Omit<FamilyMember, 'id'>) => void;
  onUpdateMember: (id: string, member: Partial<FamilyMember>) => void;
  onDeleteMember: (id: string) => void;
  onImportData: (data: FamilyMember[]) => void;
  adminPassword?: string;
  onUpdatePassword?: (newPassword: string) => Promise<void>;
  isSendingEmail?: boolean;
  emailSuccessMessage?: string;
  setEmailSuccessMessage?: (msg: string) => void;

  // Google Drive integration
  driveUser?: any;
  driveToken?: string | null;
  driveFile?: { id: string; name: string; modifiedTime: string } | null;
  isDriveLoading?: boolean;
  driveMessage?: { text: string; type: 'success' | 'error' | 'info' } | null;
  onConnectDrive?: () => Promise<void>;
  onSaveToDrive?: () => Promise<void>;
  onLoadFromDrive?: () => Promise<void>;
  onDisconnectDrive?: () => Promise<void>;
}

export default function AdminForm({
  members,
  onAddMember,
  onUpdateMember,
  onDeleteMember,
  onImportData,
  adminPassword = 'admin123',
  onUpdatePassword,
  isSendingEmail = false,
  emailSuccessMessage = '',
  setEmailSuccessMessage,

  // Google Drive
  driveUser = null,
  driveToken = null,
  driveFile = null,
  isDriveLoading = false,
  driveMessage = null,
  onConnectDrive,
  onSaveToDrive,
  onLoadFromDrive,
  onDisconnectDrive
}: AdminFormProps) {
  const [formData, setFormData] = useState({
    nama: '',
    gender: 'Laki-laki' as 'Laki-laki' | 'Perempuan',
    orangTuaId: '',
    ayahId: '',
    ibuId: '',
    pasanganId: '',
    tanggalLahir: '',
    tanggalWafat: '',
    tempatLahir: '',
    pekerjaan: '',
    catatan: '',
    fotoUrl: ''
  });

  const [editId, setEditId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [imagePreview, setImagePreview] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState('');

  // Local Password Security management states
  const [newAdminPasswordInput, setNewAdminPasswordInput] = useState('');
  const [securityPanelError, setSecurityPanelError] = useState('');
  const [securityPanelSuccess, setSecurityPanelSuccess] = useState('');

  // Google Sheets & Docs Integration States
  const [sheetTitle, setSheetTitle] = useState('Silsilah Jereh - Tabel Keturunan');
  const [docTitle, setDocTitle] = useState('Silsilah Utus Itah Hapahari - Narasi Sejarah');
  const [isWorkspaceLoading, setIsWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState('');
  const [workspaceSuccess, setWorkspaceSuccess] = useState('');
  const [createdSheetUrl, setCreatedSheetUrl] = useState('');
  const [createdDocUrl, setCreatedDocUrl] = useState('');
  const [driveFilesList, setDriveFilesList] = useState<{ id: string; name: string; mimeType: string; modifiedTime: string }[]>([]);
  const [selectedSpreadsheetId, setSelectedSpreadsheetId] = useState('');
  const [manualSpreadsheetInput, setManualSpreadsheetInput] = useState('');

  // Auto-refresh lists on load or token change
  useEffect(() => {
    if (driveToken) {
      handleRefreshDriveFiles();
    } else {
      setDriveFilesList([]);
    }
  }, [driveToken]);

  const handleRefreshDriveFiles = async () => {
    if (!driveToken) return;
    try {
      const files = await listFilesFromDrive(driveToken, 'all');
      setDriveFilesList(files);
    } catch (e) {
      console.error('Error listing user drive files:', e);
    }
  };

  const regexExtractSpreadsheetId = (input: string): string => {
    const trimmed = input.trim();
    const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    return match ? match[1] : trimmed;
  };

  const handleCreateGoogleSheetAction = async () => {
    if (!driveToken) {
      setWorkspaceError('Harap hubungkan Google Drive Anda di panel atas terlebih dahulu.');
      return;
    }
    setIsWorkspaceLoading(true);
    setWorkspaceError('');
    setWorkspaceSuccess('');
    try {
      const res = await exportToGoogleSheet(driveToken, members, sheetTitle);
      setCreatedSheetUrl(res.url);
      setWorkspaceSuccess(`Sukses membuat Spreadsheet baru! Silakan klik tautan di bawah untuk membukanya.`);
      handleRefreshDriveFiles();
    } catch (err: any) {
      setWorkspaceError(err.message || 'Gagal mengekspor data ke Google Sheets.');
    } finally {
      setIsWorkspaceLoading(false);
    }
  };

  const handleImportGoogleSheetAction = async () => {
    if (!driveToken) {
      setWorkspaceError('Harap hubungkan Google Drive Anda terlebih dahulu.');
      return;
    }
    
    const targetId = selectedSpreadsheetId || regexExtractSpreadsheetId(manualSpreadsheetInput);
    if (!targetId) {
      setWorkspaceError('Silakan pilih berkas dari Google Drive Anda atau masukkan tautan Google Sheets secara manual.');
      return;
    }

    const confirmed = window.confirm(
      'Apakah Anda yakin ingin mengimpor dari spreadsheet ini? Seluruh data keluarga lokal Anda saat ini akan DIGANTIKAN oleh data baru dari spreadsheet tersebut.'
    );
    if (!confirmed) return;

    setIsWorkspaceLoading(true);
    setWorkspaceError('');
    setWorkspaceSuccess('');
    try {
      const importedData = await importFromGoogleSheet(driveToken, targetId);
      if (importedData && importedData.length > 0) {
        onImportData(importedData);
        setWorkspaceSuccess(`Impor Selesai! Berhasil memuat ${importedData.length} anggota keluarga dari Google Sheets.`);
        setManualSpreadsheetInput('');
      } else {
        throw new Error('Spreadsheet tidak berisi baris data yang valid.');
      }
    } catch (err: any) {
      setWorkspaceError(err.message || 'Gagal mengimpor silsilah dari Google Sheets.');
    } finally {
      setIsWorkspaceLoading(false);
    }
  };

  const handleCreateGoogleDocAction = async () => {
    if (!driveToken) {
      setWorkspaceError('Harap hubungkan Google Drive Anda terlebih dahulu.');
      return;
    }
    setIsWorkspaceLoading(true);
    setWorkspaceError('');
    setWorkspaceSuccess('');
    try {
      const res = await exportToGoogleDoc(driveToken, members, docTitle);
      setCreatedDocUrl(res.url);
      setWorkspaceSuccess(`Sukses mencetak Narasi Keluarga! Tautan Google Docs siap dibaca & dicetak.`);
      handleRefreshDriveFiles();
    } catch (err: any) {
      setWorkspaceError(err.message || 'Gagal mengekspor narasi ke Google Docs.');
    } finally {
      setIsWorkspaceLoading(false);
    }
  };

  // PDF Export States & Handlers
  const [isExporting, setIsExporting] = useState(false);
  const [exportWarning, setExportWarning] = useState<string | null>(null);

  const handleDownloadPDF = async () => {
    setIsExporting(true);
    setExportWarning(null);

    // Helper function to convert oklch and oklab color spaces to robust, wide-supported HSL and HSLA formats
    const convertOklchAndOklab = (val: string): string => {
      if (!val) return val;
      
      // 1. Convert any oklch(...) colors
      let cleaned = val.replace(/oklch\(([^)]+)\)/gi, (match, inner) => {
        try {
          const parts = inner.trim().split(/[\s,\/]+/).filter(Boolean);
          if (parts.length < 3) return 'hsl(35, 30%, 50%)';

          let lStr = parts[0];
          let l = lStr.endsWith('%') ? parseFloat(lStr) : parseFloat(lStr) * 100;
          if (isNaN(l)) l = 50;

          const c = parseFloat(parts[1]);
          const hStr = parts[2];
          let h = parseFloat(hStr);
          if (hStr.toLowerCase().endsWith('rad')) {
            h = parseFloat(hStr) * (180 / Math.PI);
          } else if (hStr.toLowerCase().endsWith('turn')) {
            h = parseFloat(hStr) * 360;
          } else if (hStr.toLowerCase().endsWith('grad')) {
            h = parseFloat(hStr) * 0.9;
          }
          if (isNaN(h)) h = 0;

          const s = Math.min(100, Math.max(0, (isNaN(c) ? 0.1 : c) * 250));

          if (parts[3]) {
            const aStr = parts[3];
            const a = aStr.endsWith('%') ? (parseFloat(aStr) / 100).toFixed(2) : parseFloat(aStr).toFixed(2);
            return `hsla(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%, ${a})`;
          }
          return `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
        } catch (e) {
          return 'hsl(35, 30%, 50%)';
        }
      });

      // 2. Convert any oklab(...) colors
      cleaned = cleaned.replace(/oklab\(([^)]+)\)/gi, (match, inner) => {
        try {
          const parts = inner.trim().split(/[\s,\/]+/).filter(Boolean);
          if (parts.length < 3) return 'hsl(35, 30%, 50%)';

          let lStr = parts[0];
          let l = lStr.endsWith('%') ? parseFloat(lStr) : parseFloat(lStr) * 100;
          if (isNaN(l)) l = 50;

          const aVal = parseFloat(parts[1]);
          const bVal = parseFloat(parts[2]);
          if (isNaN(aVal) || isNaN(bVal)) {
            return `hsl(0, 0%, ${l.toFixed(1)}%)`;
          }

          const c = Math.sqrt(aVal * aVal + bVal * bVal);
          const hRad = Math.atan2(bVal, aVal);
          let hDeg = hRad * (180 / Math.PI);
          if (hDeg < 0) hDeg += 360;

          const s = Math.min(100, Math.max(0, c * 250));

          if (parts[3]) {
            const alphaStr = parts[3];
            const alpha = alphaStr.endsWith('%') ? (parseFloat(alphaStr) / 100).toFixed(2) : parseFloat(alphaStr).toFixed(2);
            return `hsla(${hDeg.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%, ${alpha})`;
          }
          return `hsl(${hDeg.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
        } catch (e) {
          return 'hsl(35, 30%, 50%)';
        }
      });

      // 3. Absolute catch-all safety fallbacks for leftover names
      cleaned = cleaned.replace(/oklch\([^)]*\)/gi, 'hsl(35, 30%, 50%)');
      cleaned = cleaned.replace(/oklab\([^)]*\)/gi, 'hsl(35, 30%, 50%)');
      
      return cleaned;
    };

    // Helper to recursively process CSS rules, including those nested under media / supports queries
    const cleanseRulesList = (rules: CSSRuleList) => {
      try {
        for (let j = 0; j < rules.length; j++) {
          const rule = rules[j];
          if (rule instanceof CSSStyleRule) {
            if (rule.cssText && (rule.cssText.includes('oklch') || rule.cssText.includes('oklab'))) {
              try {
                rule.style.cssText = convertOklchAndOklab(rule.style.cssText);
              } catch (err) {
                // Property-by-property fallback if write-only is blocked on style.cssText
                for (let k = 0; k < rule.style.length; k++) {
                  const propName = rule.style[k];
                  const val = rule.style.getPropertyValue(propName);
                  if (val && (val.includes('oklch') || val.includes('oklab'))) {
                    rule.style.setProperty(propName, convertOklchAndOklab(val));
                  }
                }
              }
            }
          } else if ('cssRules' in rule) {
            // Grouping rule (like CSSMediaRule, CSSSupportsRule, CSSGroupingRule)
            try {
              const nestedRules = (rule as any).cssRules as CSSRuleList;
              if (nestedRules) {
                cleanseRulesList(nestedRules);
              }
            } catch (nestedErr) {
              // Ignore nested group issues
            }
          }
        }
      } catch (err) {
        // Safe skip on rule issues
      }
    };

    const styleBackups = new Map<HTMLStyleElement, string>();
    const ruleBackups = new Map<CSSStyleRule, string>();
    const inlineBackups = new Map<HTMLElement, string>();

    // Preprocess the active parent document's styles to convert any oklch/oklab to hsl
    const preprocessParentStyles = (targetElement: HTMLElement) => {
      try {
        // 1. Process style tags
        const styleTags = document.querySelectorAll('style');
        styleTags.forEach((styleTag) => {
          if (styleTag && styleTag.textContent && (styleTag.textContent.includes('oklch') || styleTag.textContent.includes('oklab'))) {
            if (!styleBackups.has(styleTag)) {
              styleBackups.set(styleTag, styleTag.textContent);
            }
            styleTag.textContent = convertOklchAndOklab(styleTag.textContent);
          }
        });

        // 2. Process stylesheets
        for (let i = 0; i < document.styleSheets.length; i++) {
          const sheet = document.styleSheets[i];
          try {
            const rules = sheet.cssRules || sheet.rules;
            if (rules) {
              const processRules = (rulesList: CSSRuleList) => {
                for (let j = 0; j < rulesList.length; j++) {
                  const rule = rulesList[j];
                  if (rule instanceof CSSStyleRule) {
                    if (rule.cssText && (rule.cssText.includes('oklch') || rule.cssText.includes('oklab'))) {
                      if (!ruleBackups.has(rule)) {
                        ruleBackups.set(rule, rule.style.cssText);
                      }
                      try {
                        rule.style.cssText = convertOklchAndOklab(rule.style.cssText);
                      } catch (err) {
                        for (let k = 0; k < rule.style.length; k++) {
                          const propName = rule.style[k];
                          const val = rule.style.getPropertyValue(propName);
                          if (val && (val.includes('oklch') || val.includes('oklab'))) {
                            rule.style.setProperty(propName, convertOklchAndOklab(val));
                          }
                        }
                      }
                    }
                  } else if ('cssRules' in rule) {
                    try {
                      const nested = (rule as any).cssRules;
                      if (nested) processRules(nested);
                    } catch (nestedE) {}
                  }
                }
              };
              processRules(rules);
            }
          } catch (e) {
            // Safe cross-origin skip
          }
        }

        // 3. Process inline styles of all elements in target container
        const elements = targetElement.querySelectorAll('*');
        elements.forEach((el) => {
          if (el instanceof HTMLElement && el.style && el.style.cssText && (el.style.cssText.includes('oklch') || el.style.cssText.includes('oklab'))) {
            if (!inlineBackups.has(el)) {
              inlineBackups.set(el, el.style.cssText);
            }
            el.style.cssText = convertOklchAndOklab(el.style.cssText);
          }
        });

        if (targetElement && targetElement.style && targetElement.style.cssText && (targetElement.style.cssText.includes('oklch') || targetElement.style.cssText.includes('oklab'))) {
          if (!inlineBackups.has(targetElement)) {
            inlineBackups.set(targetElement, targetElement.style.cssText);
          }
          targetElement.style.cssText = convertOklchAndOklab(targetElement.style.cssText);
        }
      } catch (err) {
        console.warn('Preprocessing parent styles failed:', err);
      }
    };

    const restoreParentStyles = () => {
      try {
        styleBackups.forEach((originalText, styleTag) => {
          try {
            styleTag.textContent = originalText;
          } catch (e) {}
        });
        ruleBackups.forEach((originalCssText, rule) => {
          try {
            rule.style.cssText = originalCssText;
          } catch (e) {}
        });
        inlineBackups.forEach((originalCssText, el) => {
          try {
            el.style.cssText = originalCssText;
          } catch (e) {}
        });
      } catch (err) {
        console.warn('Restoring parent styles failed:', err);
      }
    };

    const elementId = 'family-list-container';
    const element = document.getElementById(elementId);
    if (!element) {
      setIsExporting(false);
      return;
    }

    // Convert styles immediately to robust fallback of hsl on the live page before html2canvas launches
    preprocessParentStyles(element);

    const generatePdf = async (excludeImages = false) => {
      // Set options optimized for crisp print outputs
      const canvas = await html2canvas(element, {
        useCORS: !excludeImages,
        allowTaint: false,
        scale: 2, // 2x density for clean texts and shapes
        backgroundColor: '#FFFFFF',
        logging: false,
        onclone: (clonedDoc) => {
          // 1. Process all Style tags of Cloned Doc
          try {
            const styleTags = clonedDoc.querySelectorAll('style');
            styleTags.forEach((styleTag) => {
              if (styleTag && styleTag.textContent && (styleTag.textContent.includes('oklch') || styleTag.textContent.includes('oklab'))) {
                styleTag.textContent = convertOklchAndOklab(styleTag.textContent);
              }
            });
          } catch (styleErr) {
            console.warn('Style preprocessor skipped in cloner:', styleErr);
          }

          // 1.5 Synchronously iterate and clean cssRules recursively inside cloned styleSheets
          try {
            for (let i = 0; i < clonedDoc.styleSheets.length; i++) {
              const sheet = clonedDoc.styleSheets[i];
              try {
                const rules = sheet.cssRules || sheet.rules;
                if (rules) {
                  cleanseRulesList(rules);
                }
              } catch (sheetErr) {
                // Ignore cross-origin warnings on external stylesheets quietly
              }
            }
          } catch (ruleErr) {
            console.warn('Stylesheets dynamic rules cleanser skipped:', ruleErr);
          }

          const clonedEl = clonedDoc.getElementById(elementId);
          if (clonedEl) {
            // Un-clamp container sizing
            clonedEl.style.overflow = 'visible';
            clonedEl.style.width = '1120px'; // High resolution fixed width landscape container 
            clonedEl.style.height = 'auto';
            clonedEl.style.maxHeight = 'none';
            clonedEl.style.padding = '32px';
            clonedEl.style.backgroundColor = '#FFFFFF';

            // Convert any inline styles containing oklch/oklab colors on any nodes in the cloned element
            try {
              const inlineStyledEls = clonedEl.querySelectorAll('*');
              inlineStyledEls.forEach((el) => {
                if (el instanceof HTMLElement && el.style && el.style.cssText && (el.style.cssText.includes('oklch') || el.style.cssText.includes('oklab'))) {
                  el.style.cssText = convertOklchAndOklab(el.style.cssText);
                }
              });
            } catch (inlineErr) {
              console.warn('Inline styles processing skipped:', inlineErr);
            }
            clonedEl.style.maxHeight = 'none';
            clonedEl.style.padding = '32px';
            clonedEl.style.backgroundColor = '#FFFFFF';

            // Ensure nested lists render completely
            const scrollables = clonedEl.querySelectorAll('.overflow-x-auto, .overflow-y-auto');
            scrollables.forEach((el) => {
              if (el instanceof HTMLElement) {
                el.style.overflow = 'visible';
                el.style.width = '100%';
              }
            });

            // Prevent Action Buttons and Add buttons from appearing in official exported files
            const buttons = clonedEl.querySelectorAll('button');
            buttons.forEach((btn) => {
              if (btn instanceof HTMLElement) {
                btn.style.display = 'none';
              }
            });

            const forms = clonedEl.querySelectorAll('form');
            forms.forEach((frm) => {
              if (frm instanceof HTMLElement) {
                frm.style.display = 'none';
              }
            });

            // Strip administrative edit columns
            const allTrs = clonedEl.querySelectorAll('tr');
            allTrs.forEach((row) => {
              if (row.lastElementChild) {
                const text = row.lastElementChild.textContent || '';
                if (text.toLowerCase().includes('aksi') || text.toLowerCase().includes('kontrol') || text.toLowerCase().includes('ubah') || text.toLowerCase().includes('hapus') || row.lastElementChild.querySelector('button')) {
                  const lastCell = row.lastElementChild as HTMLElement;
                  lastCell.style.display = 'none';
                }
              }
            });

            if (excludeImages) {
              const imgs = clonedEl.querySelectorAll('img');
              imgs.forEach((img) => {
                img.style.display = 'none';
                const parent = img.parentElement;
                if (parent) {
                  parent.style.backgroundColor = '#78350f'; // rich elegant profile accent indicator
                  parent.style.display = 'flex';
                  parent.style.alignItems = 'center';
                  parent.style.justifyContent = 'center';
                }
              });
            } else {
              const imgs = clonedEl.querySelectorAll('img');
              imgs.forEach((img) => {
                img.setAttribute('crossorigin', 'anonymous');
              });
            }
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      
      const canvasWidth = canvas.width || 1;
      const canvasHeight = canvas.height || 1;
      
      const ratio = canvasWidth / canvasHeight;
      const pdfRatio = pdfWidth / pdfHeight;
      
      let imgWidth = pdfWidth;
      let imgHeight = pdfHeight;
      
      if (ratio > pdfRatio) {
        imgWidth = pdfWidth - 20; // 10mm limits
        imgHeight = imgWidth / ratio;
      } else {
        imgHeight = pdfHeight - 20;
        imgWidth = imgHeight * ratio;
      }

      const xOffset = Math.max(10, (pdfWidth - imgWidth) / 2);
      const yOffset = Math.max(10, (pdfHeight - imgHeight) / 2);

      pdf.addImage(imgData, 'PNG', xOffset, yOffset, imgWidth, imgHeight);
      
      const fileName = `Daftar_Anggota_Keluarga_Silsilah_Wijaya.pdf`;
      pdf.save(fileName);
    };

    try {
      await generatePdf(false);
    } catch (err) {
      console.warn('Standard PDF export encountered security constraint, retrying clean fallback rendering...', err);
      try {
        await generatePdf(true);
        setExportWarning("PDF Daftar Anggota berhasil diunduh! Beberapa foto eksternal disembunyikan demi mematuhi pengaturan CORS asal gambar.");
      } catch (fallbackErr) {
        console.error('All rendering routines failed:', fallbackErr);
        setExportWarning("Gagal membuat dokumen PDF. Kami membuka dialog pencetakan sistem sebagai gantinya.");
        window.print();
      }
    } finally {
      restoreParentStyles();
      setIsExporting(false);
    }
  };

  // Auto-relations defaults helper state
  const [quickRelationType, setQuickRelationType] = useState<'none' | 'child' | 'spouse'>('none');
  const [quickTargetMemberId, setQuickTargetMemberId] = useState('');

  // Handle image conversion to Base64
  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB Limit
        setErrorMsg('Ukuran file terlalu besar! Silakan pilih foto di bawah 2MB.');
        return;
      }
      
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target?.result as string;
        setFormData(prev => ({ ...prev, fotoUrl: base64 }));
        setImagePreview(base64);
        setErrorMsg('');
      };
      reader.readAsDataURL(file);
    }
  };

  // Populate form if in Edit Mode
  const startEdit = (member: FamilyMember) => {
    setEditId(member.id);
    setFormData({
      nama: member.nama,
      gender: member.gender,
      orangTuaId: member.orangTuaId || '',
      ayahId: member.ayahId || '',
      ibuId: member.ibuId || '',
      pasanganId: member.pasanganId || '',
      tanggalLahir: member.tanggalLahir || '',
      tanggalWafat: member.tanggalWafat || '',
      tempatLahir: member.tempatLahir || '',
      pekerjaan: member.pekerjaan || '',
      catatan: member.catatan || '',
      fotoUrl: member.fotoUrl || ''
    });
    setImagePreview(member.fotoUrl || '');
    setQuickRelationType('none');
    setQuickTargetMemberId('');
    setShowForm(true);
  };

  // Pre-fill form based on Quick Relation Automation
  useEffect(() => {
    if (quickRelationType === 'none' || !quickTargetMemberId) return;

    const target = members.find(m => m.id === quickTargetMemberId);
    if (!target) return;

    if (quickRelationType === 'spouse') {
      // Spouse relation automation
      setFormData(prev => ({
        ...prev,
        pasanganId: target.id,
        // Set opposite gender as default guess
        gender: target.gender === 'Laki-laki' ? 'Perempuan' : 'Laki-laki',
        orangTuaId: '',
        ayahId: '',
        ibuId: ''
      }));
    } else if (quickRelationType === 'child') {
      // Child relation automation
      setFormData(prev => ({
        ...prev,
        orangTuaId: target.id,
        ayahId: target.gender === 'Laki-laki' ? target.id : (target.pasanganId || ''),
        ibuId: target.gender === 'Perempuan' ? target.id : (target.pasanganId || ''),
        pasanganId: ''
      }));
    }
  }, [quickRelationType, quickTargetMemberId, members]);

  const resetForm = () => {
    setFormData({
      nama: '',
      gender: 'Laki-laki',
      orangTuaId: '',
      ayahId: '',
      ibuId: '',
      pasanganId: '',
      tanggalLahir: '',
      tanggalWafat: '',
      tempatLahir: '',
      pekerjaan: '',
      catatan: '',
      fotoUrl: ''
    });
    setImagePreview('');
    setEditId(null);
    setShowForm(false);
    setQuickRelationType('none');
    setQuickTargetMemberId('');
    setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    // 1. Basic validation
    if (!formData.nama.trim()) {
      setErrorMsg('Nama lengkap tidak boleh kosong!');
      return;
    }

    if (!formData.tanggalLahir) {
      setErrorMsg('Tanggal lahir wajib diisi!');
      return;
    }

    const birthDate = new Date(formData.tanggalLahir);
    const currentDate = new Date();

    // Prevent future birth
    if (birthDate > currentDate) {
      setErrorMsg('Tanggal lahir tidak boleh di masa depan!');
      return;
    }

    // 2. Validate death date if provided
    const hasDeath = formData.tanggalWafat && formData.tanggalWafat.trim() !== '' && formData.tanggalWafat !== '-';
    let deathDate: Date | null = null;
    if (hasDeath) {
      deathDate = new Date(formData.tanggalWafat);
      if (deathDate > currentDate) {
        setErrorMsg('Tanggal wafat tidak boleh di masa depan!');
        return;
      }
      if (deathDate < birthDate) {
        setErrorMsg('Tanggal wafat tidak boleh mendahului tanggal lahir!');
        return;
      }
    }

    // 3. Validate age (extreme/unrealistic values to guard typo inputs like 1800 instead of 1980)
    const ageAtDeathOrCurrent = deathDate 
      ? (deathDate.getFullYear() - birthDate.getFullYear())
      : (currentDate.getFullYear() - birthDate.getFullYear());

    if (ageAtDeathOrCurrent < 0) {
      setErrorMsg('Usia tidak boleh negatif. Pastikan tanggal lahir diisi dengan benar!');
      return;
    }
    if (ageAtDeathOrCurrent > 120) {
      setErrorMsg(`Usia (${ageAtDeathOrCurrent} tahun) melebihi batas wajar manusia hidup (maksimal 120 tahun). Mohon periksa kembali tahun kelahirannya.`);
      return;
    }

    // 4. Validate self-linking relation
    if (editId) {
      if (formData.pasanganId === editId || 
          formData.orangTuaId === editId || 
          formData.ayahId === editId || 
          formData.ibuId === editId) {
        setErrorMsg('Anggota keluarga tidak boleh dihubungkan dengan dirinya sendiri!');
        return;
      }
    }

    // 5. Validate spouse vs parents conflicts + Prevent polygamy/double marriages in single relation model
    if (formData.pasanganId) {
      if (formData.pasanganId === formData.orangTuaId || 
          formData.pasanganId === formData.ayahId || 
          formData.pasanganId === formData.ibuId) {
        setErrorMsg('Pasangan (Suami/Istri) tidak boleh sama dengan orang tua (Ayah/Ibu)!');
        return;
      }

      // Check if chosen spouse is already linked with someone else
      const chosenSpouse = members.find(m => m.id === formData.pasanganId);
      if (chosenSpouse && chosenSpouse.pasanganId && chosenSpouse.pasanganId !== editId) {
        const existingSpouseOfChosen = members.find(m => m.id === chosenSpouse.pasanganId);
        const existingSpouseName = existingSpouseOfChosen ? existingSpouseOfChosen.nama : 'anggota lain';
        setErrorMsg(`Anggota "${chosenSpouse.nama}" sudah terdaftar sebagai pasangan dari "${existingSpouseName}". Silakan ubah hubungan pasangan tersebut terlebih dahulu menjadi Lajang.`);
        return;
      }
    }

    // 6. Validate Parent-Child Age Gap (Parents must be at least 12 years older than their child)
    const validateAgeGap = (parentId: string, relationType: string): string | null => {
      if (!parentId) return null;
      const parent = members.find(m => m.id === parentId);
      if (parent && parent.tanggalLahir) {
        const parentBirth = new Date(parent.tanggalLahir);
        const gap = birthDate.getFullYear() - parentBirth.getFullYear();
        if (gap < 12) {
          return `Hubungan tidak logis: Selisih usia dengan ${relationType} (${parent.nama}) adalah ${gap} tahun. Silsilah mendeteksi ${relationType} harus minimal 12 tahun lebih tua dari anak.`;
        }
      }
      return null;
    };

    const ageGapError = 
      validateAgeGap(formData.orangTuaId, 'Orang Tua Penghubung') ||
      validateAgeGap(formData.ayahId, 'Ayah Kandung') ||
      validateAgeGap(formData.ibuId, 'Ibu Kandung');

    if (ageGapError) {
      setErrorMsg(ageGapError);
      return;
    }

    // 7. Cycle Detection (Silsilah Melingkar) - only possible if editing an existing member
    if (editId) {
      // Check if any of proposed parents is a descendant of the current edited member
      const checkDescendantCycle = (targetId: string, potentialParentId: string, visited = new Set<string>()): boolean => {
        if (targetId === potentialParentId) return true;
        if (visited.has(potentialParentId)) return false;
        visited.add(potentialParentId);

        const parent = members.find(m => m.id === potentialParentId);
        if (!parent) return false;

        const nextParents = [parent.orangTuaId, parent.ayahId, parent.ibuId].filter((id): id is string => !!id);
        for (const pId of nextParents) {
          if (checkDescendantCycle(targetId, pId, visited)) {
            return true;
          }
        }
        return false;
      };

      const checkParentCycle = (parentId: string, relationType: string): boolean => {
        if (!parentId) return false;
        return checkDescendantCycle(editId, parentId);
      };

      if (checkParentCycle(formData.orangTuaId, 'Orang Tua Penghubung') ||
          checkParentCycle(formData.ayahId, 'Ayah Kandung') ||
          checkParentCycle(formData.ibuId, 'Ibu Kandung')) {
        setErrorMsg('Silsilah Melingkar Terdeteksi! Anda mencoba mengatur leluhur yang merupakan keturunan langsung dari anggota ini. Relasi ini tidak diperbolehkan.');
        return;
      }
    }

    if (editId) {
      onUpdateMember(editId, formData);
    } else {
      onAddMember(formData);
    }
    resetForm();
  };

  // Export database as JSON
  const handleExportData = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(members, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `Silsilah_Keluarga_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Import JSON backup file
  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const parsed = JSON.parse(event.target?.result as string);
          if (Array.isArray(parsed) && parsed.length > 0 && 'nama' in parsed[0]) {
            // Check for orphaned keys to prevent human error of broken references
            const ids = new Set(parsed.map((item: any) => item.id));
            const sanitized = parsed.map((item: any) => ({
              ...item,
              pasanganId: ids.has(item.pasanganId) ? item.pasanganId : '',
              orangTuaId: ids.has(item.orangTuaId) ? item.orangTuaId : '',
              ayahId: item.ayahId && ids.has(item.ayahId) ? item.ayahId : '',
              ibuId: item.ibuId && ids.has(item.ibuId) ? item.ibuId : ''
            }));
            onImportData(sanitized);
            alert(`Berhasil mengimpor dan memvalidasi ${sanitized.length} data silsilah keluarga.`);
          } else {
            alert('Format berkas backup tidak sesuai!');
          }
        } catch (error) {
          alert('Gagal membaca berkas backup! Pastikan format berkas .json valid.');
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* EXPORT / IMPORT CONTROLS */}
      <div className="flex flex-wrap gap-3 items-center justify-between bg-white border border-amber-200 rounded-xl p-4 shadow-sm">
        <div>
          <h4 className="font-serif font-bold text-sm text-red-950">Ekspor atau Impor Data Silsilah</h4>
          <p className="text-[11px] text-amber-800">Simpan salinan database ke komputer atau pulihkan dari cadangan sebelumnya.</p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={handleExportData}
            className="px-3.5 py-1.5 text-xs font-semibold text-amber-900 border border-amber-200 bg-amber-50 hover:bg-amber-100 rounded-lg flex items-center gap-1.5 transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Ekspor JSON Backup
          </button>
          
          <label className="cursor-pointer px-3.5 py-1.5 text-xs font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg flex items-center gap-1.5 transition-colors">
            <Upload className="w-3.5 h-3.5" />
            Impor JSON Backup
            <input 
              type="file" 
              accept=".json" 
              onChange={handleImportFile} 
              className="hidden" 
            />
          </label>
        </div>
      </div>

      {/* GOOGLE DRIVE SYNC & INTEGRATION PANEL */}
      <div className="bg-white border border-amber-200 rounded-xl p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-amber-100 pb-3">
          <div>
            <h4 className="font-serif font-bold text-sm text-red-950 flex items-center gap-2">
              <Cloud className="w-4 h-4 text-amber-600 shrink-0" />
              Integrasi Penyimpanan Google Drive
            </h4>
            <p className="text-[11px] text-amber-800">
              Sinkronkan database silsilah keluarga Anda secara langsung ke Google Drive cloud agar aman, otomatis bertahan, dan dapat diakses dari perangkat mana pun.
            </p>
          </div>
          {driveUser && (
            <button
              onClick={onDisconnectDrive}
              disabled={isDriveLoading}
              className="text-[10px] text-rose-700 hover:text-rose-900 font-bold border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1 rounded-md transition-all shrink-0"
            >
              Putuskan Sambungan
            </button>
          )}
        </div>

        {/* Feedback Messages */}
        {driveMessage && (
          <div className={`p-3 text-xs rounded-xl font-medium border flex items-start gap-2 leading-relaxed ${
            driveMessage.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : driveMessage.type === 'error'
              ? 'bg-rose-50 border-rose-100 text-rose-800'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}>
            <span className="text-sm">
              {driveMessage.type === 'success' ? '✅' : driveMessage.type === 'error' ? '⚠️' : '💡'}
            </span>
            <span>{driveMessage.text}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-[#FAF8F5] p-3.5 rounded-xl border border-amber-100">
          <div className="flex items-center gap-3 w-full sm:w-auto">
            {driveUser ? (
              <div className="flex items-center gap-3">
                {driveUser.photoURL ? (
                  <img 
                    src={driveUser.photoURL} 
                    alt={driveUser.displayName} 
                    className="w-9 h-9 rounded-full border border-amber-300 pointer-events-none"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-amber-505 text-stone-950 font-bold flex items-center justify-center text-xs">
                    {driveUser.displayName?.charAt(0) || 'G'}
                  </div>
                )}
                <div>
                  <p className="text-xs font-bold text-red-950 leading-tight">{driveUser.displayName}</p>
                  <p className="text-[10px] text-stone-500 leading-tight">{driveUser.email}</p>
                  <span className="text-[9px] font-bold px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded mt-1 inline-block">Aktif</span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-stone-100 text-stone-500 flex items-center justify-center">
                  <Cloud className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <p className="text-xs font-bold text-stone-700 leading-tight">Belum terintegrasi</p>
                  <p className="text-[10px] text-stone-400 leading-tight">Gunakan akun Google Anda untuk mengakses pencadangan awan otomatis.</p>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            {isDriveLoading ? (
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-900 bg-amber-50 py-1.5 px-3 rounded-md">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Memproses...</span>
              </div>
            ) : !driveUser ? (
              <button
                onClick={onConnectDrive}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-stone-50 text-stone-700 border border-stone-300 rounded-lg shadow-sm font-semibold text-xs transition-all"
              >
                <div className="shrink-0">
                  <svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" className="w-4 h-4" style={{ display: 'block' }}>
                    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
                    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
                    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
                    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                </div>
                <span>Hubungkan Google Drive</span>
              </button>
            ) : (
              <div className="flex flex-wrap gap-2 w-full sm:w-auto">
                <button
                  onClick={onSaveToDrive}
                  className="flex-1 sm:flex-initial px-4 py-2 text-xs font-semibold text-white bg-[#0F9D58] hover:bg-[#0B8043] rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                  title="Simpan data lokal ke berkas Google Drive 'silsilah_jereh_data.json'"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Simpan ke Drive
                </button>
                {driveFile && (
                  <button
                    onClick={onLoadFromDrive}
                    className="flex-1 sm:flex-initial px-4 py-2 text-xs font-semibold text-amber-950 bg-amber-100 hover:bg-amber-200 border border-amber-300 rounded-lg flex items-center justify-center gap-1.5 transition-colors shadow-sm"
                    title="Muat data silsilah dari berkas Google Drive 'silsilah_jereh_data.json' untuk diaplikasikan secara lokal"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Muat dari Drive
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* File Information metadata */}
        {driveUser && driveFile && (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center justify-between text-[11px] text-stone-600">
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-stone-700">Berkas Cadangan:</span>
              <code className="bg-stone-200 px-1.5 py-0.5 rounded text-[10px] font-mono select-all">
                {driveFile.name}
              </code>
            </div>
            <div>
              <span className="font-bold font-sans">Terakhir Diperbarui: </span>
              <span>{new Date(driveFile.modifiedTime).toLocaleString('id-ID')}</span>
            </div>
          </div>
        )}

        {/* GOOGLE WORKSPACE EXPANDED FEATURES (SHEETS & DOCS) */}
        {driveUser ? (
          <div className="pt-4 border-t border-amber-100 space-y-4">
            <h5 className="font-serif font-bold text-xs text-stone-850 tracking-wide uppercase flex items-center gap-1.5">
              <span>📂</span> Fitur Tambahan Google Workspace
            </h5>
            
            {/* Local feedback message block */}
            {(workspaceSuccess || workspaceError || isWorkspaceLoading) && (
              <div className="space-y-2">
                {isWorkspaceLoading && (
                  <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl text-xs flex items-center gap-2">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-600" />
                    <span>Menghubungi server Google Cloud Workspace... Harap tunggu beberapa saat.</span>
                  </div>
                )}
                {workspaceSuccess && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <span>✅</span>
                    <span>{workspaceSuccess}</span>
                  </div>
                )}
                {workspaceError && (
                  <div className="p-3 bg-rose-50 border border-rose-100 text-rose-800 rounded-xl text-xs font-semibold flex items-center gap-2">
                    <span>⚠️</span>
                    <span>{workspaceError}</span>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* GOOGLE SHEETS CARD */}
              <div className="bg-stone-100/50 border border-stone-200 rounded-xl p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-1.5 bg-emerald-100 text-emerald-800 rounded text-[10px] font-bold">SHEETS</div>
                    <h6 className="font-serif font-bold text-xs text-stone-800 leading-tight">
                      Silsilah Interaktif (Google Sheets)
                    </h6>
                  </div>
                  <p className="text-[10px] text-stone-500 leading-relaxed">
                    Ubah data silsilah menjadi baris tabel Google Sheets untuk dianalisis, dicetak, atau diimpor kembali ke aplikasi ini secara instan.
                  </p>
                </div>

                <div className="space-y-2">
                  {/* Export action */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">
                      Nama File Spreadsheet baru
                    </label>
                    <div className="flex gap-1.5">
                      <input 
                        type="text" 
                        value={sheetTitle}
                        onChange={(e) => setSheetTitle(e.target.value)}
                        placeholder="Nama spreadsheet..."
                        className="flex-1 bg-white border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-800 outline-none focus:border-emerald-500"
                      />
                      <button
                        onClick={handleCreateGoogleSheetAction}
                        disabled={isWorkspaceLoading}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 shrink-0"
                        title="Ekspor silsilah silsilah_jereh saat ini ke Google Sheets"
                      >
                        <Upload className="w-3 h-3" />
                        Ekspor
                      </button>
                    </div>
                  </div>

                  {/* Created sheet link */}
                  {createdSheetUrl && (
                    <a 
                      href={createdSheetUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-1.5 p-1.5 px-3 bg-emerald-100 hover:bg-emerald-200 border border-emerald-300 text-emerald-800 rounded-lg text-xs font-bold transition-all"
                    >
                      <span>Buka di Google Sheets ↗</span>
                    </a>
                  )}

                  {/* Import action */}
                  <div className="border-t border-stone-200 pt-3 space-y-2">
                    <label className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">
                      Unduh & Impor dari Google Sheets
                    </label>

                    {/* Choice A: Drive File Selection (Our custom Picker) */}
                    {driveFilesList.filter(f => f.mimeType === 'application/vnd.google-apps.spreadsheet').length > 0 ? (
                      <div className="space-y-1">
                        <span className="text-[9px] font-semibold text-stone-400 block">PILIH SPREADSHEET DI DRIVE ANDA:</span>
                        <div className="flex gap-1.5">
                          <select
                            value={selectedSpreadsheetId}
                            onChange={(e) => {
                              setSelectedSpreadsheetId(e.target.value);
                              if (e.target.value) setManualSpreadsheetInput('');
                            }}
                            className="flex-1 bg-white border border-stone-200 rounded-lg px-2 py-1 text-xs text-stone-800 outline-none"
                          >
                            <option value="">-- Pilih Spreadsheet --</option>
                            {driveFilesList
                              .filter(f => f.mimeType === 'application/vnd.google-apps.spreadsheet')
                              .map(f => (
                                <option key={f.id} value={f.id}>
                                  {f.name} ({new Date(f.modifiedTime).toLocaleDateString('id-ID')})
                                </option>
                              ))
                            }
                          </select>
                          <button
                            onClick={handleImportGoogleSheetAction}
                            disabled={isWorkspaceLoading || !selectedSpreadsheetId}
                            className="bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white font-semibold text-xs px-2.5 py-1 rounded-lg transition-colors shrink-0"
                          >
                            Impor Terpilih
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="text-[10px] text-stone-500 bg-amber-50 border border-amber-100 p-2.5 rounded-lg leading-tight">
                        💡 Belum menemukan berkas Google Sheets silsilah di Drive Anda. Ekspor data silsilah di atas terlebih dahulu untuk membuat file baru secara otomatis.
                      </div>
                    )}

                    {/* Choice B: Manual Spreadsheet Link input */}
                    <div className="space-y-1 pt-1">
                      <span className="text-[9px] font-semibold text-stone-400 block">ATAU TEMPEL LINK GOOGLE SHEET LANGSUNG:</span>
                      <div className="flex gap-1.5">
                        <input 
                          type="text" 
                          value={manualSpreadsheetInput}
                          onChange={(e) => {
                            setManualSpreadsheetInput(e.target.value);
                            if (e.target.value) setSelectedSpreadsheetId('');
                          }}
                          placeholder="https://docs.google.com/spreadsheets/d/..."
                          className="flex-1 bg-white border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-800 outline-none focus:border-amber-500"
                        />
                        <button
                          onClick={handleImportGoogleSheetAction}
                          disabled={isWorkspaceLoading || !manualSpreadsheetInput.trim()}
                          className="bg-stone-800 hover:bg-stone-900 disabled:opacity-50 text-white font-semibold text-xs px-2.5 py-1 rounded-lg transition-colors shrink-0"
                        >
                          Impor Link
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* GOOGLE DOCS CARD */}
              <div className="bg-stone-100/50 border border-stone-200 rounded-xl p-4 flex flex-col justify-between space-y-3">
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <div className="p-1 px-1.5 bg-blue-100 text-blue-800 rounded text-[10px] font-bold">DOCS</div>
                    <h6 className="font-serif font-bold text-xs text-stone-800 leading-tight">
                      Narasi & Biografi Silsilah (Google Docs)
                    </h6>
                  </div>
                  <p className="text-[10px] text-stone-500 leading-relaxed">
                    Hasikan narasi silsilah komprehensif, daftar biografi lengkap anggota keluarga, rincian hubungan generasi, serta rekap statistik kependudukan dalam format editorial siap cetak.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="space-y-1">
                    <label className="text-[9px] font-bold text-stone-500 uppercase tracking-wider block">
                      Nama Dokumen Google Docs baru
                    </label>
                    <div className="flex gap-1.5">
                      <input 
                        type="text" 
                        value={docTitle}
                        onChange={(e) => setDocTitle(e.target.value)}
                        placeholder="Nama dokumen Google Docs..."
                        className="flex-1 bg-white border border-stone-200 rounded-lg px-2.5 py-1 text-xs text-stone-800 outline-none focus:border-blue-500"
                      />
                      <button
                        onClick={handleCreateGoogleDocAction}
                        disabled={isWorkspaceLoading}
                        className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-2.5 py-1 rounded-lg transition-colors flex items-center gap-1 shrink-0"
                        title="Tulis buku biografi silsilah Anda ke Google Docs"
                      >
                        <Upload className="w-3 h-3" />
                        Cetak Doc
                      </button>
                    </div>
                  </div>

                  {createdDocUrl && (
                    <a 
                      href={createdDocUrl} 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-full flex items-center justify-center gap-1.5 p-1.5 px-3 bg-blue-100 hover:bg-blue-200 border border-blue-300 text-blue-800 rounded-lg text-xs font-bold transition-all"
                    >
                      <span>Buka di Google Docs ↗</span>
                    </a>
                  )}

                  <div className="border-t border-stone-200 pt-3 text-[10px] text-stone-500 leading-relaxed">
                    💡 Dokumen Google Docs akan terformat secara rapi dengan judul utama, ringkasan bagan kependudukan silsilah, riwayat hidup masing-masing tokoh, struktur keturunan, serta catatan legasi lengkap.
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="p-3 bg-stone-50 border border-stone-200 rounded-xl text-center text-stone-500 text-[10px] italic">
            💡 Setelah masuk menggunakan Google Drive di atas, Anda dapat mengakses integrasi Google Sheets dan Google Docs secara otomatis untuk mengimpor, mengekspor, dan mencetak dokumen silsilah.
          </div>
        )}
      </div>

      {showForm ? (
        /* ================= FORM MODE ================= */
        <div className="bg-white border-2 border-amber-500 rounded-2xl p-6 shadow-md">
          <header className="flex items-center justify-between border-b border-amber-100 pb-3 mb-5">
            <h3 className="font-serif font-bold text-base text-red-950">
              {editId ? 'Ubah Informasi Anggota' : 'Daftarkan Anggota Baru'}
            </h3>
            <button
              onClick={resetForm}
              className="px-3 py-1.5 text-xs text-amber-900 hover:bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-1.5 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali
            </button>
          </header>

          {/* Error Message banner */}
          {errorMsg && (
            <div className="mb-4 p-3 bg-red-100 border border-red-300 text-red-800 text-xs rounded-xl font-medium">
              {errorMsg}
            </div>
          )}

          {/* Relation Automation Assistant (Only during Addition) */}
          {!editId && (
            <div className="bg-[#FAF7F0] border border-amber-200 p-3.5 rounded-xl text-xs text-amber-950 mb-5 space-y-2.5">
              <span className="font-serif font-bold text-amber-950 block">🧙‍♂️ Pilihan Relasi Otomatis (Asisten Input):</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[10px] text-amber-800 font-semibold block mb-1">Pilih Jenis Hubungan</label>
                  <select
                    value={quickRelationType}
                    onChange={(e) => setQuickRelationType(e.target.value as any)}
                    className="w-full p-2 bg-white border border-amber-200 rounded focus:ring-1 focus:ring-red-800 focus:outline-none text-xs"
                  >
                    <option value="none">-- Atur Relasi Manual --</option>
                    <option value="spouse">Pasangan (Suami/Istri) dari...</option>
                    <option value="child">Anak Kandung dari...</option>
                  </select>
                </div>

                {quickRelationType !== 'none' && (
                  <div className="sm:col-span-2">
                    <label className="text-[10px] text-amber-800 font-semibold block mb-1">Hubungkan Dengan</label>
                    <select
                      value={quickTargetMemberId}
                      onChange={(e) => setQuickTargetMemberId(e.target.value)}
                      className="w-full p-2 bg-white border border-amber-200 rounded focus:ring-1 focus:ring-red-800 focus:outline-none text-xs"
                    >
                      <option value="">-- Pilih Anggota Keluarga --</option>
                      {members.map(m => {
                        const isMDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                        return (
                          <option key={m.id} value={m.id}>{m.nama}{isMDeceased ? ' (†)' : ''} ({m.gender})</option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              
              {/* Nama Lengkap */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Nama Lengkap *</label>
                <input
                  type="text"
                  placeholder="Contoh: Raden Wijaya"
                  value={formData.nama}
                  onChange={(e) => setFormData(prev => ({ ...prev, nama: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                />
              </div>

              {/* Jenis Kelamin */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Jenis Kelamin *</label>
                <div className="flex gap-4 mt-1">
                  <label className="flex items-center gap-1.5 text-xs text-amber-950 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      checked={formData.gender === 'Laki-laki'}
                      onChange={() => setFormData(prev => ({ ...prev, gender: 'Laki-laki' }))}
                      className="text-red-800 "
                    />
                    Laki-laki
                  </label>
                  <label className="flex items-center gap-1.5 text-xs text-amber-950 cursor-pointer">
                    <input
                      type="radio"
                      name="gender"
                      checked={formData.gender === 'Perempuan'}
                      onChange={() => setFormData(prev => ({ ...prev, gender: 'Perempuan' }))}
                      className="text-red-800"
                    />
                    Perempuan
                  </label>
                </div>
              </div>

              {/* Tanggal Lahir */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Tanggal Lahir *</label>
                <input
                  type="date"
                  value={formData.tanggalLahir}
                  onChange={(e) => setFormData(prev => ({ ...prev, tanggalLahir: e.target.value }))}
                  required
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                />
              </div>

              {/* Tanggal Wafat */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Tanggal Wafat (Kosongkan jika masih hidup)</label>
                <input
                  type="date"
                  value={formData.tanggalWafat}
                  onChange={(e) => setFormData(prev => ({ ...prev, tanggalWafat: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs text-amber-900"
                />
              </div>

              {/* Tempat Lahir */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Tempat Lahir</label>
                <input
                  type="text"
                  placeholder="Contoh: Yogyakarta"
                  value={formData.tempatLahir}
                  onChange={(e) => setFormData(prev => ({ ...prev, tempatLahir: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                />
              </div>

              {/* Pekerjaan */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Pekerjaan / Jabatan</label>
                <input
                  type="text"
                  placeholder="Contoh: Dosen / Arsitek / Pelajar"
                  value={formData.pekerjaan}
                  onChange={(e) => setFormData(prev => ({ ...prev, pekerjaan: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                />
              </div>

              {/* Pasangan (Spouse selector) */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Suami / Istri (Pasangan)</label>
                <select
                  value={formData.pasanganId}
                  onChange={(e) => setFormData(prev => ({ ...prev, pasanganId: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                >
                  <option value="">-- Lajang / Tidak Ada --</option>
                  {members
                    .filter(m => m.id !== editId)
                    .map(m => {
                      const isMDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                      return (
                        <option key={m.id} value={m.id}>{m.nama}{isMDeceased ? ' (†)' : ''} ({m.gender})</option>
                      );
                    })}
                </select>
              </div>

              {/* Orang Tua Primary Connect */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Orang Tua Penghubung Utama (Garis Darah Silsilah)</label>
                <select
                  value={formData.orangTuaId}
                  onChange={(e) => setFormData(prev => ({ ...prev, orangTuaId: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                >
                  <option value="">-- Jalur Utama (Generasi 1 / Tanpa Orang Tua) --</option>
                  {members
                    .filter(m => m.id !== editId)
                    .map(m => {
                      const isMDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                      return (
                        <option key={m.id} value={m.id}>{m.nama}{isMDeceased ? ' (†)' : ''} ({m.gender})</option>
                      );
                    })}
                </select>
                <span className="text-[10px] text-amber-700 mt-1 block leading-relaxed">
                  *Pilih orang tua kandung yang merupakan keturunan langsung dari jalur Wijaya.
                </span>
              </div>

              {/* Optionals Ayah & Ibu for extended trees */}
              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Ayah Kandung</label>
                <select
                  value={formData.ayahId}
                  onChange={(e) => setFormData(prev => ({ ...prev, ayahId: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                >
                  <option value="">-- Hubungkan Otomatis --</option>
                  {members
                    .filter(m => m.id !== editId && m.gender === 'Laki-laki')
                    .map(m => {
                      const isMDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                      return (
                        <option key={m.id} value={m.id}>{m.nama}{isMDeceased ? ' (†)' : ''}</option>
                      );
                    })}
                </select>
              </div>

              <div>
                <label className="text-xs font-bold text-amber-950 block mb-1">Ibu Kandung</label>
                <select
                  value={formData.ibuId}
                  onChange={(e) => setFormData(prev => ({ ...prev, ibuId: e.target.value }))}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                >
                  <option value="">-- Hubungkan Otomatis --</option>
                  {members
                    .filter(m => m.id !== editId && m.gender === 'Perempuan')
                    .map(m => {
                      const isMDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                      return (
                        <option key={m.id} value={m.id}>{m.nama}{isMDeceased ? ' (†)' : ''}</option>
                      );
                    })}
                </select>
              </div>

              {/* Profile Photo Uploader */}
              <div className="md:col-span-2">
                <label className="text-xs font-bold text-amber-950 block mb-1">Foto Profil (JPG/PNG)</label>
                <div className="flex flex-col sm:flex-row items-center gap-4 p-3 bg-amber-50/50 border border-amber-200 rounded-xl">
                  {imagePreview ? (
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-16 h-16 rounded-full object-cover border-2 border-amber-500 shadow-sm"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center text-amber-800 border-2 border-dashed border-amber-300">
                      <Image className="w-6 h-6 shrink-0" />
                    </div>
                  )}
                  
                  <div className="flex-1 space-y-1 text-center sm:text-left">
                    <input
                      type="file"
                      id="photo-file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                    <label 
                      htmlFor="photo-file"
                      className="cursor-pointer inline-block px-3 py-1.5 bg-white border border-amber-300 rounded-md text-xs font-semibold text-amber-950 hover:bg-amber-100/50"
                    >
                      Pilih Berkas Foto
                    </label>
                    <p className="text-[10px] text-amber-700">Maks. ukuran 2MB. Diubah menjadi data base64.</p>
                  </div>
                </div>
              </div>

              {/* Biography Notes */}
              <div className="md:col-span-2">
                <label className="text-xs font-bold text-amber-950 block mb-1">Riwayat Hidup / Catatan Tambahan (Biografi)</label>
                <textarea
                  placeholder="Ceritakan sedikit riwayat hidup, hobi, atau peninggalan bersejarah dari sosok ini..."
                  value={formData.catatan}
                  onChange={(e) => setFormData(prev => ({ ...prev, catatan: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-amber-200 rounded-lg text-xs"
                />
              </div>

            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-amber-100">
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2 border border-amber-200 rounded-lg text-xs font-semibold text-amber-950 hover:bg-amber-50"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-red-800 hover:bg-red-900 rounded-lg text-xs font-semibold text-white flex items-center gap-1.5 shadow-md"
              >
                <Save className="w-4 h-4" />
                {editId ? 'Simpan Perubahan' : 'Daftarkan Anggota'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* ================= LIST TABLE MODE ================= */
        <div id="family-list-container" className="bg-white border border-amber-200 rounded-2xl shadow-sm overflow-hidden">
          <header className="p-4 bg-gradient-to-r from-[#FAF8F4] to-[#F1EDE2] border-b border-amber-200 flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
            <div>
              <h3 className="font-serif font-bold text-base text-red-950">Daftar Anggota Keluarga ({members.length} Orang)</h3>
              <p className="text-[11px] text-amber-800">Gunakan tombol Aksi atau ekspor database ke file cadangan melalui menu di atas.</p>
            </div>
            
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={isExporting}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 shadow-sm ${
                  isExporting ? 'opacity-70 cursor-not-allowed' : 'active:scale-95'
                }`}
              >
                <Download className={`w-3.5 h-3.5 ${isExporting ? 'animate-spin' : ''}`} />
                {isExporting ? 'Mengunduh...' : 'Download PDF'}
              </button>

              <button
                type="button"
                onClick={() => setShowForm(true)}
                className="px-4 py-2 bg-red-800 hover:bg-red-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow transition-all duration-300 hover:scale-[1.02]"
              >
                <PlusCircle className="w-4 h-4" />
                Tambah Anggota Baru
              </button>
            </div>
          </header>

          {exportWarning && (
            <div className="mx-4 mt-4 bg-amber-50 border-l-4 border-amber-600 rounded-r-xl p-4 shadow-sm flex items-start gap-3 transition-all">
              <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="flex-1">
                <h4 className="font-serif font-bold text-xs text-amber-950 mb-0.5">Catatan Unduhan PDF</h4>
                <p className="text-[11px] text-amber-900 leading-relaxed">{exportWarning}</p>
              </div>
              <button 
                type="button"
                onClick={() => setExportWarning(null)}
                className="text-amber-700 hover:text-amber-950 text-base font-bold px-1.5"
                title="Tutup"
              >
                ×
              </button>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs text-amber-950">
              <thead className="bg-amber-50 border-b border-amber-200 font-bold text-amber-900 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="p-4 font-bold border-b border-amber-200">Foto profil</th>
                  <th className="p-4 font-bold border-b border-amber-200">Nama lengkap</th>
                  <th className="p-4 font-bold border-b border-amber-200">Kelamin</th>
                  <th className="p-4 font-bold border-b border-amber-200">Kelahiran</th>
                  <th className="p-4 font-bold border-b border-amber-200">Status</th>
                  <th className="p-4 font-bold border-b border-amber-200 text-center">Aksi / Kontrol</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-amber-100">
                {members.map(m => {
                  const hasPhoto = !!m.fotoUrl;
                  const isDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';

                  return (
                    <tr key={m.id} className="hover:bg-amber-50/40 transition-colors">
                      <td className="p-4">
                        {hasPhoto ? (
                          <img
                            src={m.fotoUrl}
                            alt={m.nama}
                            className="w-10 h-10 rounded-full object-cover border-2 border-amber-500 shadow-sm shrink-0"
                          />
                        ) : (
                          <div className={`w-10 h-10 rounded-full text-white font-bold flex items-center justify-center text-xs select-none ${
                            m.gender === 'Laki-laki' ? 'bg-sky-950' : 'bg-rose-950'
                          }`}>
                            {m.nama.slice(0, 1)}
                          </div>
                        )}
                      </td>
                      <td className="p-4">
                        <div className="font-semibold text-amber-950 font-serif text-sm">
                          {m.nama}
                          {isDeceased && (
                            <span className="inline-flex items-center ml-1 text-slate-705 font-normal">
                              (&nbsp;<span className="text-red-600 font-bold font-serif leading-none text-xs">†</span>&nbsp;)
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-amber-800">{m.pekerjaan || 'Pekerjaan belum diisi'}</div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          m.gender === 'Laki-laki' ? 'bg-sky-100 text-sky-800' : 'bg-rose-100 text-rose-800'
                        }`}>
                          {m.gender}
                        </span>
                      </td>
                      <td className="p-4">
                        <div className="font-medium">{m.tempatLahir || '-'}</div>
                        <div className="text-[10px] text-amber-800">Lahir {m.tanggalLahir}</div>
                      </td>
                      <td className="p-4">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                          isDeceased ? 'bg-stone-100 text-stone-700' : 'bg-emerald-100 text-emerald-800'
                        }`}>
                          {isDeceased ? 'Wafat' : 'Hidup'}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <div className="flex gap-2 justify-center">
                          <button
                            onClick={() => startEdit(m)}
                            title="Edit Data"
                            className="p-1 px-2.5 bg-amber-50 text-amber-900 border border-amber-200 rounded hover:bg-amber-100 hover:text-amber-950 transition-colors inline-flex items-center gap-1 text-[11px]"
                          >
                            <Edit2 className="w-3.5 h-3.5" /> Ubah
                          </button>
                          
                          <button
                            onClick={() => {
                              if (confirm(`Apakah Anda yakin ingin menghapus "${m.nama}" dari silsilah keluarga? Hubungan relasi lainnya juga akan disesuaikan.`)) {
                                onDeleteMember(m.id);
                              }
                            }}
                            title="Hapus Anggota"
                            className="p-1 px-2.5 bg-red-50 text-red-800 border border-red-200 rounded hover:bg-red-100 hover:text-red-950 transition-colors inline-flex items-center gap-1 text-[11px]"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {members.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-amber-850 italic">
                      Belum ada data anggota keluarga. Silakan daftarkan anggota keluarga pertama Anda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          
          {/* Beautiful and High-Security Administrator Credentials Card */}
          <div id="admin-security-settings-card" className="mt-8 bg-[#FCFAF7] border-2 border-red-950/20 rounded-2xl shadow-sm overflow-hidden p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-3 border-b border-amber-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-950 text-amber-200 rounded-xl">
                  <KeyRound className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="font-serif font-bold text-base text-stone-900">Keamanan Akses & Kata Sandi Administrator</h3>
                  <p className="text-xs text-stone-500">Ganti sandi dan kelola notifikasi token pemulihan</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-full font-sans text-[10.5px] font-bold self-start sm:self-auto">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                Dilindungi & Dipantau
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              {/* Security Summary & Instructions */}
              <div className="md:col-span-7 space-y-4">
                <div className="text-[12.5px] text-stone-700 leading-relaxed space-y-2 font-serif">
                  <p>
                    Sebagai administrator, Anda memegang hak penuh untuk mengizinkan penambahan, pengubahan, penautan, dan penghapusan relasi dalam silsilah keluarga besar ini.
                  </p>
                  <p className="bg-amber-50 border border-amber-200/60 p-3 rounded-xl text-stone-800 text-xs flex items-start gap-2.5 font-sans">
                    <span className="text-amber-600 font-bold text-base">ℹ</span>
                    <span>
                      Setiap kali kata sandi administrator diubah, pemberitahuan pengamanan instan akan secara otomatis dikirim ke email terdaftar pemilik silsilah: <strong>jerehkayau@gmail.com</strong>.
                    </span>
                  </p>
                </div>

                <div className="p-4 bg-red-50 border border-red-100 rounded-xl space-y-2 font-sans">
                  <div className="text-xs font-bold text-red-950 flex items-center gap-1.5">
                    <AlertTriangle className="w-4 h-4 text-red-700" />
                    Prosedur Pemulihan Lupa Sandi
                  </div>
                  <p className="text-[11px] text-red-900/90 leading-relaxed">
                    Jika Anda lupa kata sandi administratif, gunakan tombol <strong>"Lupa Sandi?"</strong> pada panel masuk admin silsilah. Sistem akan langsung mengirimkan Token Reset terbaru beserta link pemulihan sekali pakai langsung ke kotak masuk email <strong>jerehkayau@gmail.com</strong>.
                  </p>
                </div>
              </div>

              {/* Password Change Form */}
              <form 
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSecurityPanelError('');
                  setSecurityPanelSuccess('');
                  if (setEmailSuccessMessage) setEmailSuccessMessage('');
                  
                  const cleanInput = newAdminPasswordInput.trim();
                  if (!cleanInput) {
                    setSecurityPanelError('Sandi baru tidak boleh kosong.');
                    return;
                  }
                  if (cleanInput === adminPassword) {
                    setSecurityPanelError('Sandi baru harus berbeda dengan sandi saat ini.');
                    return;
                  }

                  if (onUpdatePassword) {
                    await onUpdatePassword(cleanInput);
                    setSecurityPanelSuccess('Kata sandi administrator berhasil diubah! Peringatan diusulkan ke email.');
                    setNewAdminPasswordInput('');
                  }
                }}
                className="md:col-span-5 bg-white border border-stone-200 rounded-xl p-4 flex flex-col justify-between space-y-4 shadow-xs"
              >
                <div className="space-y-3">
                  <div className="text-xs font-bold text-stone-800 border-b border-stone-100 pb-1 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-600" />
                    Formulir Ubah Sandi
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-semibold text-stone-500">Kata Sandi Saat Ini</label>
                    <div className="text-xs font-mono font-bold text-stone-900 bg-stone-50 border border-stone-100 px-2.5 py-1.5 rounded select-all block">
                      {adminPassword}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10.5px] font-semibold text-stone-600">Kata Sandi Baru</label>
                    <input 
                      type="text" // Shown as visible text so they don't mis-type and get locked out!
                      value={newAdminPasswordInput}
                      onChange={(e) => {
                        setNewAdminPasswordInput(e.target.value);
                        setSecurityPanelError('');
                        setSecurityPanelSuccess('');
                        if (setEmailSuccessMessage) setEmailSuccessMessage('');
                      }}
                      placeholder="Masukkan sandi baru..."
                      className="w-full px-3 py-1.5 text-xs bg-stone-50 border border-stone-300 rounded focus:outline-none focus:ring-1 focus:ring-amber-500 focus:border-amber-500 transition-all font-mono font-bold"
                    />
                  </div>

                  {securityPanelError && (
                    <p className="text-[10px] text-red-700 font-semibold leading-snug">{securityPanelError}</p>
                  )}

                  {securityPanelSuccess && (
                    <p className="text-[10px] text-emerald-800 font-semibold leading-snug bg-emerald-50 p-1.5 rounded border border-emerald-150">{securityPanelSuccess}</p>
                  )}

                  {emailSuccessMessage && (
                    <p className="text-[10px] text-emerald-800 font-semibold leading-snug bg-emerald-50 p-1.5 rounded border border-emerald-150">{emailSuccessMessage}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSendingEmail || !newAdminPasswordInput.trim()}
                  className="w-full py-2 bg-amber-500 hover:bg-amber-600 disabled:bg-stone-100 disabled:text-stone-400 font-bold rounded-lg text-xs text-stone-950 flex items-center justify-center gap-1.5 shadow-sm transition-all duration-150"
                >
                  {isSendingEmail ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Mengirim Alasan Keamanan...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-3.5 h-3.5" />
                      Simpan & Terapkan Sandi
                    </>
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
