/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from 'react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { FamilyMember } from '../types';
import { formatTanggal, calculateAge, calculateGenerationLevels } from '../utils';
import { 
  User, 
  MapPin, 
  Briefcase, 
  Calendar, 
  Search, 
  Heart, 
  ArrowRight, 
  ArrowLeft,
  ChevronsUp,
  ChevronsDown,
  Info,
  Maximize2,
  Minimize2,
  Printer,
  Download
} from 'lucide-react';

interface FamilyTreeViewerProps {
  members: FamilyMember[];
  onSelectMember: (memberId: string) => void;
  activeMemberId: string;
}

export default function FamilyTreeViewer({ 
  members, 
  onSelectMember, 
  activeMemberId 
}: FamilyTreeViewerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [treeMode, setTreeMode] = useState<'focused' | 'full'>('focused');
  
  // Find current focus person
  const activeMember = useMemo(() => {
    return members.find(m => m.id === activeMemberId) || members[0];
  }, [members, activeMemberId]);

  // Compute generation levels for styling/full tree view
  const levels = useMemo(() => calculateGenerationLevels(members), [members]);

  // Search filter
  const filteredMembers = useMemo(() => {
    if (!searchTerm.trim()) return [];
    return members.filter(m => 
      m.nama.toLowerCase().includes(searchTerm.toLowerCase()) || 
      (m.pekerjaan && m.pekerjaan.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (m.tempatLahir && m.tempatLahir.toLowerCase().includes(searchTerm.toLowerCase()))
    );
  }, [members, searchTerm]);

  // 1. Get parents of focused person
  const parents = useMemo(() => {
    if (!activeMember) return [];
    
    const candidates = [];
    
    // Check specific ayahId/ibuId
    if (activeMember.ayahId) {
      const ayah = members.find(m => m.id === activeMember.ayahId);
      if (ayah) candidates.push(ayah);
    }
    if (activeMember.ibuId) {
      const ibu = members.find(m => m.id === activeMember.ibuId);
      if (ibu) candidates.push(ibu);
    }
    
    // Check fallback orangTuaId
    if (candidates.length === 0 && activeMember.orangTuaId) {
      const primaryParent = members.find(m => m.id === activeMember.orangTuaId);
      if (primaryParent) {
        candidates.push(primaryParent);
        // If primary parent has spouse, we can infer they are the other parent!
        if (primaryParent.pasanganId) {
          const spouseParent = members.find(m => m.id === primaryParent.pasanganId);
          if (spouseParent) {
            candidates.push(spouseParent);
          }
        }
      }
    }
    
    // Sort so Laki-laki (Ayah) is on the left
    return candidates.sort((a, b) => (a.gender === 'Laki-laki' ? -1 : 1));
  }, [members, activeMember]);

  // 2. Get spouse of focused person
  const spouse = useMemo(() => {
    if (!activeMember || !activeMember.pasanganId) return null;
    return members.find(m => m.id === activeMember.pasanganId) || null;
  }, [members, activeMember]);

  // 3. Get children of focused person
  const children = useMemo(() => {
    if (!activeMember) return [];
    return members.filter(m => 
      m.orangTuaId === activeMember.id || 
      (spouse && m.orangTuaId === spouse.id) ||
      m.ayahId === activeMember.id ||
      m.ibuId === activeMember.id ||
      (spouse && (m.ayahId === spouse.id || m.ibuId === spouse.id))
    );
  }, [members, activeMember, spouse]);

  // 4. Get siblings (saudara kandung)
  const siblings = useMemo(() => {
    if (!activeMember || !activeMember.orangTuaId) return [];
    return members.filter(m => 
      m.id !== activeMember.id && 
      m.orangTuaId === activeMember.orangTuaId
    );
  }, [members, activeMember]);

  // Group to display in "Full Tree" View
  const membersByGeneration = useMemo(() => {
    const grouped: Record<number, FamilyMember[]> = {};
    members.forEach(m => {
      const lv = levels[m.id] || 1;
      if (!grouped[lv]) grouped[lv] = [];
      grouped[lv].push(m);
    });
    return grouped;
  }, [members, levels]);

  const maxLevel = useMemo(() => {
    const list = Object.values(levels) as number[];
    return list.length > 0 ? Math.max(...list) : 1;
  }, [levels]);

  // Render name with deceased cross symbol inside parentheses with red bold styling
  const renderName = (member: FamilyMember) => {
    const isDeceased = member.tanggalWafat && member.tanggalWafat !== '-' && member.tanggalWafat.trim() !== '';
    return (
      <>
        {member.nama}
        {isDeceased && (
          <span className="inline-flex items-center ml-1 text-slate-700 font-normal">
            (&nbsp;<span className="text-red-600 font-bold font-serif leading-none text-xs">†</span>&nbsp;)
          </span>
        )}
      </>
    );
  };

  // Generate dynamic avatars
  const renderAvatar = (member: FamilyMember, sizeClass = "w-16 h-16") => {
    const isMale = member.gender === 'Laki-laki';
    
    if (member.fotoUrl) {
      return (
        <div className={`relative ${sizeClass} rounded-full overflow-hidden border-2 border-amber-600 shadow-md bg-white shrink-0`}>
          <img 
            src={member.fotoUrl} 
            alt={member.nama} 
            className="w-full h-full object-cover"
            crossOrigin="anonymous"
            referrerPolicy="no-referrer"
          />
        </div>
      );
    }

    // Default SVG Initial Avatar
    const initials = member.nama ? member.nama.split(' ').map(n => n[0]).slice(0, 2).join('').toUpperCase() : '?';
    const bgGradient = isMale 
      ? 'from-sky-900 to-slate-800 border-sky-400' 
      : 'from-rose-900 to-slate-800 border-rose-400';
    
    return (
      <div className={`relative ${sizeClass} rounded-full flex items-center justify-center bg-gradient-to-br ${bgGradient} border-2 shadow-md shrink-0 text-amber-200 font-serif font-bold text-lg select-none`}>
        {initials}
      </div>
    );
  };

  const [isExporting, setIsExporting] = useState(false);
  const [exportWarning, setExportWarning] = useState<string | null>(null);

  const handlePrint = async () => {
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

    // Determine the element to print based on the active tree mode tab
    const elementId = treeMode === 'focused' ? 'tree-canvas-print' : 'tree-canvas-full';
    const element = document.getElementById(elementId);
    if (!element) {
      window.print();
      setIsExporting(false);
      return;
    }

    // Convert styles immediately to robust fallback of hsl on the live page before html2canvas launches
    preprocessParentStyles(element);

    const generatePdf = async (excludeImages = false) => {
      // Create high-res screenshot with clone handler for clean rendering of scrollables
      const canvas = await html2canvas(element, {
        useCORS: !excludeImages,
        allowTaint: false, // Must be false when executing canvas.toDataURL() to prevent SecurityErrors when drawing offsite images
        scale: 2, // 2x density for crystal clear print text
        backgroundColor: '#FAF7F0',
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
            console.warn('System styling bypass did not execute fully:', styleErr);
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
            clonedEl.style.overflow = 'visible';
            clonedEl.style.width = 'max-content';
            clonedEl.style.maxWidth = 'none';
            clonedEl.style.height = 'auto';
            clonedEl.style.maxHeight = 'none';
            clonedEl.style.display = 'block';
            clonedEl.style.padding = '40px';
            clonedEl.style.background = '#FAF7F0';

            // Un-clamp container if it is also scrollable
            if (clonedEl.classList.contains('overflow-x-auto') || clonedEl.classList.contains('overflow-y-auto')) {
              clonedEl.style.overflow = 'visible';
              clonedEl.style.width = 'max-content';
              clonedEl.style.maxWidth = 'none';
            }
            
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

            // Under fallback or images disabled mode, hide images and set background solid color placeholders
            if (excludeImages) {
              const imgs = clonedEl.querySelectorAll('img');
              imgs.forEach((img) => {
                img.style.display = 'none';
                const parent = img.parentElement;
                if (parent) {
                  parent.style.backgroundColor = '#78350f'; // Solid rich amber background color for placeholder
                }
              });
            } else {
              // Ensure proper crossOrigin attributes inside cloned DOM elements
              const imgs = clonedEl.querySelectorAll('img');
              imgs.forEach((img) => {
                img.setAttribute('crossorigin', 'anonymous');
              });
            }

            // Expand scrollable elements within the container to fit full tree structure
            const scrollables = clonedEl.querySelectorAll('.overflow-x-auto, .overflow-y-auto');
            scrollables.forEach((el) => {
              if (el instanceof HTMLElement) {
                el.style.overflow = 'visible';
                el.style.width = 'max-content';
                el.style.maxWidth = 'none';
                el.style.display = 'block';
              }
            });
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
      
      // Scale properly to fit onto the A4 page with margins for premium framing
      if (ratio > pdfRatio) {
        imgWidth = pdfWidth - 20; // 10mm margins on sides
        imgHeight = imgWidth / ratio;
      } else {
        imgHeight = pdfHeight - 20; // 10mm margins top/bottom
        imgWidth = imgHeight * ratio;
      }
      
      // Calculate centering margins
      const xOffset = Math.max(10, (pdfWidth - imgWidth) / 2);
      const yOffset = Math.max(10, (pdfHeight - imgHeight) / 2);

      pdf.addImage(imgData, 'PNG', xOffset, yOffset, imgWidth, imgHeight);
      
      const cleanName = activeMember?.nama ? activeMember.nama.replace(/\s+/g, '_') : 'Wijaya';
      const fileName = `Silsilah_Keluarga_${treeMode === 'focused' ? 'Fokus' : 'Lengkap'}_${cleanName}.pdf`;
      pdf.save(fileName);
    };

    try {
      // First Attempt: Try standard render with images enabled
      await generatePdf(false);
    } catch (err) {
      console.warn('System PDF generator encountered CORS or security constraints, retrying with cross-origin-safe text-mode fallback...', err);
      try {
        // Second Attempt (Fallback): Render diagram with external images stripped of canvas taints so download doesn't break
        await generatePdf(true);
        setExportWarning("PDF silsilah keluarga berhasil diunduh! Beberapa foto dari hosting eksternal ditiadakan sementara agar file berhasil diunduh demi mematuhi pengaturan kebijakan keamanan (CORS) situs gambar asli.");
      } catch (fallbackError) {
        console.error('System HTML canvas rendering failed entirely, launching browser native print', fallbackError);
        setExportWarning("Gagal membuat dokumen PDF. Kami telah meluncurkan kotak dialog cetak browser sebagai gantinya.");
        window.print();
      }
    } finally {
      restoreParentStyles();
      setIsExporting(false);
    }
  };

  return (
    <div id="family-tree-viewer" className="space-y-6">
      {exportWarning && (
        <div className="bg-amber-50 border-l-4 border-amber-600 rounded-r-xl p-4 shadow-sm flex items-start gap-3 transition-all">
          <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
          <div className="flex-1">
            <h4 className="font-serif font-bold text-xs text-amber-950 mb-0.5">Catatan Unduhan PDF</h4>
            <p className="text-[11px] text-amber-900 leading-relaxed">{exportWarning}</p>
          </div>
          <button 
            onClick={() => setExportWarning(null)}
            className="text-amber-700 hover:text-amber-950 text-base font-bold px-1.5"
            title="Tutup"
          >
            ×
          </button>
        </div>
      )}
      
      {/* Search Header */}
      <div className="bg-[#FAF7F0] border border-amber-200 rounded-xl p-4 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-800" />
          <input 
            type="text"
            placeholder="Cari anggota keluarga (nama, pekerjaan...)"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-white rounded-lg border border-amber-200 focus:outline-none focus:ring-2 focus:ring-red-800 text-amber-950 placeholder-amber-700/60"
          />
          
          {/* Search Dropdown Results */}
          {searchTerm.trim() && (
            <div className="absolute left-0 right-0 mt-2 bg-white border border-amber-200 rounded-lg shadow-xl max-h-60 overflow-y-auto z-50">
              {filteredMembers.length > 0 ? (
                filteredMembers.map(m => (
                  <button
                    key={m.id}
                    onClick={() => {
                      onSelectMember(m.id);
                      setSearchTerm('');
                    }}
                    className="w-full px-4 py-2.5 hover:bg-amber-50 text-left border-b border-amber-100 last:border-b-0 flex items-center gap-3 transition-colors"
                  >
                    {renderAvatar(m, "w-8 h-8")}
                    <div>
                      <div className="font-medium text-amber-950">{renderName(m)}</div>
                      <div className="text-xs text-amber-800 flex gap-2">
                        <span>{m.gender}</span>
                        <span>•</span>
                        <span>Lahir {m.tanggalLahir.split('-')[0]}</span>
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-4 text-center text-xs text-amber-850">
                  Tidak ditemukan anggota keluarga bernama "{searchTerm}"
                </div>
              )}
            </div>
          )}
        </div>

        {/* Mode Toggle Controls */}
        <div className="flex gap-2 w-full md:w-auto shrink-0">
          <button
            onClick={() => setTreeMode('focused')}
            className={`flex-1 md:flex-initial px-4 py-2 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-all ${
              treeMode === 'focused' 
                ? 'bg-red-800 text-white shadow-sm' 
                : 'bg-white text-red-950 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <Maximize2 className="w-4 h-4" />
            Pohon Fokus
          </button>
          <button
            onClick={() => setTreeMode('full')}
            className={`flex-1 md:flex-initial px-4 py-2 text-sm font-medium rounded-lg flex items-center justify-center gap-2 transition-all ${
              treeMode === 'full' 
                ? 'bg-red-800 text-white shadow-sm' 
                : 'bg-white text-red-950 border border-amber-200 hover:bg-amber-50'
            }`}
          >
            <Minimize2 className="w-4 h-4" />
            Pohon Lengkap
          </button>
          <button
            onClick={handlePrint}
            disabled={isExporting}
            title="Download Silsilah"
            className={`px-3.5 py-2 text-sm font-semibold rounded-lg flex items-center justify-center gap-1.5 transition-all text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 shadow-sm ${
              isExporting ? 'opacity-70 cursor-not-allowed' : 'active:scale-95'
            }`}
          >
            <Download className={`w-4 h-4 ${isExporting ? 'animate-spin' : ''}`} />
            {isExporting ? 'Mengunduh...' : 'Download PDF'}
          </button>
        </div>
      </div>

      {/* VIEWPORT CONTROLLER MAP */}
      {treeMode === 'focused' ? (
        /* ==================== 1. FOCUSED FAMILY TREE VIEW ==================== */
        <div id="tree-canvas-print" className="bg-[#FAF7F0] border border-amber-200 rounded-2xl p-6 md:p-10 shadow-sm relative overflow-hidden">
          
          {/* Watermark / Decoration */}
          <div className="absolute right-4 bottom-4 opacity-5 pointer-events-none select-none">
            <User className="w-64 h-64 text-red-800" />
          </div>

          <div className="max-w-4xl mx-auto space-y-12">
            
            {/* Level 1: Parents (Orang Tua) */}
            <div className="flex flex-col items-center">
              <span className="text-xs font-serif font-bold text-amber-900 uppercase tracking-widest mb-4 flex items-center gap-1">
                <ChevronsUp className="w-3.5 h-3.5 text-amber-600" /> Orang Tua
              </span>
              
              {parents.length > 0 ? (
                <div className="relative flex justify-center gap-8 md:gap-16">
                  {/* Decorative horizontal bridge */}
                  {parents.length > 1 && (
                    <div className="absolute top-1/2 left-[25%] right-[25%] -translate-y-1/2 h-0.5 bg-gradient-to-r from-amber-400 to-amber-500 z-0"></div>
                  )}

                  {parents.map(p => (
                    <button
                      key={p.id}
                      onClick={() => onSelectMember(p.id)}
                      className="group relative z-10 flex flex-col items-center p-3 bg-white hover:bg-amber-50 rounded-xl border border-amber-300 shadow-sm transition-all duration-300 hover:scale-[1.03] text-center w-36"
                    >
                      {renderAvatar(p, "w-14 h-14 mb-2")}
                      <div className="font-medium text-xs text-amber-950 line-clamp-1 group-hover:text-red-900">{renderName(p)}</div>
                      <div className="text-[10px] text-amber-700 font-serif">
                        {p.gender === 'Laki-laki' ? 'Ayah' : 'Ibu'}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-2 bg-amber-100/40 text-[11px] text-amber-800/80 italic rounded-md">
                  Data orang tua pendiri / tidak terdaftar
                </div>
              )}
            </div>

            {/* Connection line from parents to active person */}
            {parents.length > 0 && (
              <div className="flex justify-center -my-6 h-8">
                <div className="w-0.5 bg-amber-400 h-full"></div>
              </div>
            )}

            {/* Level 2: Target Member & Spouse */}
            <div className="flex flex-col items-center">
              <div className="relative flex flex-col md:flex-row items-center justify-center gap-6 md:gap-12 w-full">
                
                {/* Spouse Connector line (Horizontal on desktop, vertical on mobile) */}
                {spouse && (
                  <div className="absolute top-1/2 left-[40%] right-[40%] -translate-y-1/2 h-0.5 bg-dashed border-t-2 border-dashed border-red-800/40 hidden md:block z-0"></div>
                )}

                {/* THE ACTIVE FOCUSED PERSON */}
                <div className="relative z-10 p-5 bg-gradient-to-b from-[#FFFDF9] to-[#FFF9EE] ring-4 ring-red-800 rounded-2xl border border-red-900 shadow-lg text-center w-64 flex flex-col items-center">
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-red-800 text-[#FFF] px-3 py-0.5 rounded-full text-[10px] font-sans font-bold tracking-widest uppercase">
                    FOKUS UTAMA
                  </div>
                  {renderAvatar(activeMember, "w-20 h-20 mb-3")}
                  <h3 className="font-serif font-bold text-base text-red-950 mb-0.5 leading-snug">{renderName(activeMember)}</h3>
                  <p className="text-xs text-amber-900 font-medium mb-2">{calculateAge(activeMember.tanggalLahir, activeMember.tanggalWafat)}</p>
                  
                  <div className="w-full h-px bg-amber-200/60 my-2"></div>
                  
                  <div className="w-full text-left space-y-1.5 text-[11px] text-amber-950">
                    <div className="flex items-center gap-1.5 text-amber-900">
                      <Calendar className="w-3.5 h-3.5 text-red-800 shrink-0" />
                      <span>{formatTanggal(activeMember.tanggalLahir)} {activeMember.tanggalWafat ? ` s/d ${formatTanggal(activeMember.tanggalWafat)}` : '(Hidup)'}</span>
                    </div>
                    {activeMember.tempatLahir && (
                      <div className="flex items-center gap-1.5 text-amber-900">
                        <MapPin className="w-3.5 h-3.5 text-red-800 shrink-0" />
                        <span>Lahir di {activeMember.tempatLahir}</span>
                      </div>
                    )}
                    {activeMember.pekerjaan && (
                      <div className="flex items-center gap-1.5 text-amber-900">
                        <Briefcase className="w-3.5 h-3.5 text-red-800 shrink-0" />
                        <span>{activeMember.pekerjaan}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* HEART ICON AT THE MIDDLE */}
                {spouse && (
                  <div className="relative z-20 flex bg-amber-50 p-2 rounded-full border border-amber-300 shadow-sm text-red-700 -my-2 md:my-0">
                    <Heart className="w-5 h-5 fill-red-800" />
                  </div>
                )}

                {/* SPOUSE PROFILE CARD */}
                {spouse ? (
                  <div className="relative z-10 p-5 bg-white rounded-2xl border-2 border-amber-500 shadow-md text-center w-64 flex flex-col items-center">
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-amber-600 text-[#FFF] px-3 py-0.5 rounded-full text-[10px] font-sans font-bold tracking-widest uppercase">
                      PASANGAN (ISTRI/SUAMI)
                    </div>
                    {renderAvatar(spouse, "w-20 h-20 mb-3")}
                    <h3 className="font-serif font-bold text-base text-amber-950 mb-0.5 leading-snug">{renderName(spouse)}</h3>
                    <p className="text-xs text-amber-900 font-medium mb-2">{calculateAge(spouse.tanggalLahir, spouse.tanggalWafat)}</p>
                    
                    <div className="w-full h-px bg-amber-200/60 my-2"></div>
                    
                    <div className="w-full text-left space-y-1.5 text-[11px] text-amber-950">
                      <div className="flex items-center gap-1.5 text-amber-900">
                        <Calendar className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                        <span>{formatTanggal(spouse.tanggalLahir)} {spouse.tanggalWafat ? ` s/d ${formatTanggal(spouse.tanggalWafat)}` : '(Hidup)'}</span>
                      </div>
                      {spouse.tempatLahir && (
                        <div className="flex items-center gap-1.5 text-amber-900">
                          <MapPin className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>Lahir di {spouse.tempatLahir}</span>
                        </div>
                      )}
                      {spouse.pekerjaan && (
                        <div className="flex items-center gap-1.5 text-amber-900">
                          <Briefcase className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          <span>{spouse.pekerjaan}</span>
                        </div>
                      )}
                    </div>
                    
                    <button 
                      onClick={() => onSelectMember(spouse.id)}
                      className="mt-3.5 text-[11px] font-semibold text-red-800 hover:text-red-950 hover:underline flex items-center gap-1.5"
                    >
                      Buka Profil <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center p-5 bg-white/50 border-2 border-dashed border-amber-300 rounded-2xl w-64 h-56 text-center text-xs text-amber-800 italic">
                    Belum ada pasangan terdaftar / Lajang
                  </div>
                )}
              </div>
            </div>

            {/* Connection line from focus/spouse to children */}
            {children.length > 0 && (
              <div className="flex flex-col items-center -my-6">
                <div className="w-0.5 bg-amber-400 h-8"></div>
                <div className="w-full max-w-lg h-0.5 bg-amber-400"></div>
              </div>
            )}

            {/* Level 3: Children (Anak) */}
            <div className="flex flex-col items-center">
              <span className="text-xs font-serif font-bold text-amber-900 uppercase tracking-widest mb-4 flex items-center gap-1">
                <ChevronsDown className="w-3.5 h-3.5 text-amber-600" /> Keturunan / Anak
              </span>

              {children.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 w-full justify-center">
                  {children.map(child => (
                    <button
                      key={child.id}
                      onClick={() => onSelectMember(child.id)}
                      className="group flex flex-col items-center p-4 bg-white hover:bg-amber-50 rounded-xl border border-amber-300 shadow-sm transition-all duration-300 hover:scale-[1.03] text-center"
                    >
                      {renderAvatar(child, "w-14 h-14 mb-2")}
                      <div className="font-medium text-sm text-amber-950 group-hover:text-red-900 line-clamp-1">{renderName(child)}</div>
                      <div className="text-[10px] text-amber-700 italic">
                        Lahir {child.tanggalLahir.split('-')[0]} ({calculateAge(child.tanggalLahir, child.tanggalWafat)})
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="px-4 py-2 bg-amber-100/40 text-[11px] text-amber-800/80 italic rounded-md">
                  Belum memiliki keturunan yang terdaftar
                </div>
              )}
            </div>

            {/* Catatan / Notes of the focused member */}
            {activeMember.catatan && (
              <div className="bg-amber-100/30 border border-amber-200 rounded-xl p-4 text-xs text-amber-950 flex gap-3">
                <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold text-amber-900 mb-0.5 font-serif">Catatan Riwayat Hidup / Biografi:</div>
                  <p className="leading-relaxed whitespace-pre-line text-amber-950/90">{activeMember.catatan}</p>
                </div>
              </div>
            )}

            {/* Siblings (Saudara Kandung) of focused member */}
            {siblings.length > 0 && (
              <div className="border-t border-amber-200/60 pt-6">
                <span className="text-xs font-serif font-bold text-amber-900 uppercase tracking-widest mb-3 block text-center">
                  Saudara Kandung {activeMember.nama}
                </span>
                <div className="flex flex-wrap justify-center gap-4">
                  {siblings.map(sib => (
                    <button
                      key={sib.id}
                      onClick={() => onSelectMember(sib.id)}
                      className="px-3 py-1.5 bg-white hover:bg-amber-50 border border-amber-200 rounded-full text-xs text-amber-950 shadow-sm hover:border-red-800/60 flex items-center gap-2 transition-all"
                    >
                      {renderAvatar(sib, "w-5 h-5")}
                      <span className="font-medium">{renderName(sib)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            
          </div>
        </div>
      ) : (
        /* ==================== 2. COMPLETE GENERATIONAL TREE VIEW ==================== */
        <div id="tree-canvas-full" className="bg-[#FAF7F0] border border-amber-200 rounded-2xl p-6 md:p-8 shadow-sm overflow-x-auto min-w-full">
          <div className="text-center mb-6 max-w-xl mx-auto">
            <h3 className="font-serif font-bold text-lg text-red-950 mb-1">Visual Seluruh Generasi</h3>
            <p className="text-xs text-amber-950">Daftar keturunan dinamis dikelompokkan berdasarkan garis generasi dari leluhur (atas) hingga cicit/cucu (bawah)</p>
          </div>

          <div className="space-y-10 min-w-[700px] py-4">
            
            {/* Generate loops for generations */}
            {Array.from({ length: maxLevel }).map((_, index) => {
              const currentLevelNum = index + 1;
              const levelMembers = membersByGeneration[currentLevelNum] || [];

              return (
                <div key={currentLevelNum} className="relative space-y-3">
                  {/* Generation Tag */}
                  <div className="flex items-center gap-3">
                    <span className="bg-red-800 text-[#FFF] text-[10px] font-sans font-bold px-2 py-0.5 rounded shadow-sm shrink-0">
                      GENERASI {currentLevelNum}
                    </span>
                    <div className="h-px bg-amber-200/60 flex-1"></div>
                  </div>

                  {/* Generation Nodes Grid */}
                  <div className="flex flex-wrap gap-4 items-stretch">
                    {levelMembers.length > 0 ? (
                      levelMembers.map(m => {
                        const isActive = m.id === activeMemberId;
                        const hasParent = !!m.orangTuaId || !!m.ayahId || !!m.ibuId;
                        const statusColor = isActive 
                          ? 'border-red-800 ring-2 ring-red-800 bg-[#FFF9EE]' 
                          : 'border-amber-300 bg-white hover:border-amber-600';

                        return (
                          <div
                            key={m.id}
                            onClick={() => onSelectMember(m.id)}
                            className={`cursor-pointer group relative flex items-center gap-3 p-3 rounded-xl border shadow-sm transition-all duration-300 hover:scale-[1.02] w-[210px] ${statusColor}`}
                          >
                            {renderAvatar(m, "w-10 h-10")}
                            <div className="min-w-0 flex-1">
                              <div className="font-medium text-xs text-amber-950 truncate group-hover:text-red-900">{renderName(m)}</div>
                              <div className="text-[10px] text-amber-800 flex flex-wrap gap-1 mt-0.5 flex-row">
                                <span className={m.gender === 'Laki-laki' ? 'text-sky-800 font-medium' : 'text-rose-800 font-medium'}>
                                  {m.gender === 'Laki-laki' ? 'L' : 'P'}
                                </span>
                                <span>•</span>
                                <span>Lhr {m.tanggalLahir.split('-')[0]}</span>
                              </div>
                            </div>
                            
                            {/* Line linkage trace tags */}
                            {m.pasanganId && (
                              <div className="absolute -top-1 right-2 bg-pink-50 text-pink-700 border border-pink-200 text-[8px] font-bold px-1 rounded-sm flex items-center gap-0.5">
                                <Heart className="w-1.5 h-1.5 fill-pink-600" /> Nikah
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <span className="text-xs text-amber-900 italic">Tidak ada anggota aktif di generasi ini</span>
                    )}
                  </div>

                  {/* Horizontal visual divider connectors */}
                  {currentLevelNum < maxLevel && (
                    <div className="flex justify-center -mb-4 pt-2">
                      <div className="w-[80%] h-px bg-gradient-to-r from-transparent via-amber-300 to-transparent"></div>
                    </div>
                  )}
                </div>
              );
            })}

          </div>
          
          {/* Legend and printing notice */}
          <div className="mt-8 border-t border-amber-200/60 pt-4 flex flex-wrap gap-4 items-center justify-between text-xs text-amber-950">
            <div className="flex gap-4">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#FAF7F0] ring-1 ring-red-800"></span> Fokus Aktif</span>
              <span className="flex items-center gap-1"><span className="w-3 h-3 bg-pink-50 border border-pink-200 rounded"></span> Memiliki Pasangan</span>
              <span className="flex items-center gap-1"><span className="font-semibold text-slate-700 font-normal">(&nbsp;<span className="text-red-600 font-bold font-serif text-xs">†</span>&nbsp;)</span> Anggota Wafat</span>
            </div>
            <div className="italic text-amber-900/80">
              *Klik kartu anggota mana pun untuk memilih dan memusatkan silsilah keluarga.
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
