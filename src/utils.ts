/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FamilyMember, FamilyStats } from './types';

/**
 * Calculates generation levels for each member in the list.
 * Adjusts spouses so they are always on the same generation level.
 */
export function calculateGenerationLevels(members: FamilyMember[]): Record<string, number> {
  const levels: Record<string, number> = {};
  const visited = new Set<string>();

  // Initialize with 0
  members.forEach(m => {
    levels[m.id] = 1;
  });

  // Iterative refinement to prevent infinite recursion and solve DAG
  let changed = true;
  let iterations = 0;
  const maxIterations = 100;

  while (changed && iterations < maxIterations) {
    changed = false;
    iterations++;

    for (const m of members) {
      // 1. If has parent, level should be parent_level + 1
      if (m.orangTuaId) {
        const parentLevel = levels[m.orangTuaId] || 1;
        const targetLevel = parentLevel + 1;
        if (levels[m.id] !== targetLevel) {
          levels[m.id] = targetLevel;
          changed = true;
        }
      }

      // 2. If has spouse, levels should match
      if (m.pasanganId) {
        const spouse = members.find(s => s.id === m.pasanganId);
        if (spouse) {
          const lv1 = levels[m.id];
          const lv2 = levels[spouse.id];
          if (lv1 !== lv2) {
            const maxLv = Math.max(lv1, lv2);
            levels[m.id] = maxLv;
            levels[spouse.id] = maxLv;
            changed = true;
          }
        }
      }
    }
  }

  return levels;
}

/**
 * Calculates metrics about the family dataset.
 */
export function calculateStats(members: FamilyMember[]): FamilyStats {
  if (members.length === 0) {
    return {
      totalAnggota: 0,
      totalGenerasi: 0,
      jumlahLakiLaki: 0,
      jumlahPerempuan: 0,
      jumlahHidup: 0,
      jumlahWafat: 0,
    };
  }

  const levels = calculateGenerationLevels(members);
  const maxGeneration = Math.max(...Object.values(levels), 1);

  const jumlahLakiLaki = members.filter(m => m.gender === 'Laki-laki').length;
  const jumlahPerempuan = members.filter(m => m.gender === 'Perempuan').length;
  const jumlahHidup = members.filter(m => !m.tanggalWafat || m.tanggalWafat === '-').length;
  const verifiedWafat = members.filter(m => m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '').length;

  return {
    totalAnggota: members.length,
    totalGenerasi: maxGeneration,
    jumlahLakiLaki,
    jumlahPerempuan,
    jumlahHidup: members.length - verifiedWafat,
    jumlahWafat: verifiedWafat
  };
}

/**
 * Sync relationships on update or addition.
 * If A has partner B, then B must have partner A.
 */
export function synchronizeRelations(members: FamilyMember[]): FamilyMember[] {
  // Deep clone to keep pure
  const synced = members.map(m => ({ ...m }));

  // Clear mutual first to allow re-assignment
  synced.forEach(m => {
    // Keep reference backup if needed
  });

  synced.forEach(m => {
    if (m.pasanganId) {
      const spouse = synced.find(s => s.id === m.pasanganId);
      if (spouse) {
        spouse.pasanganId = m.id;
      }
    }
  });

  return synced;
}

/**
 * Format Date to readable Indonesian format (e.g., 15 Agustus 1940)
 */
export function formatTanggal(dateStr: string): string {
  if (!dateStr || dateStr === '-') return '-';
  try {
    const parts = dateStr.split('-');
    if (parts.length !== 3) return dateStr;
    const year = parts[0];
    const monthIndex = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);

    const bulanIndo = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];

    if (monthIndex >= 0 && monthIndex < 12) {
      return `${day} ${bulanIndo[monthIndex]} ${year}`;
    }
    return dateStr;
  } catch (e) {
    return dateStr;
  }
}

/**
 * Calculate age or age at death.
 */
export function calculateAge(birth: string, death?: string): string {
  if (!birth) return '';
  try {
    const bDate = new Date(birth);
    const hasDeath = death && death !== '-' && death.trim() !== '';
    const dDate = hasDeath ? new Date(death!) : new Date();
    
    let age = dDate.getFullYear() - bDate.getFullYear();
    const m = dDate.getMonth() - bDate.getMonth();
    if (m < 0 || (m === 0 && dDate.getDate() < bDate.getDate())) {
      age--;
    }
    const ageStr = isNaN(age) || age < 0 ? '' : `${age} tahun`;
    if (ageStr && hasDeath) {
      return `Wafat pada usia ${ageStr}`;
    }
    return ageStr;
  } catch (e) {
    return '';
  }
}
