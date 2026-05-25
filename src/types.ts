/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface FamilyMember {
  id: string;
  nama: string;
  gender: 'Laki-laki' | 'Perempuan';
  pasanganId: string; // Spouse ID
  orangTuaId: string; // Primary parent ID (who connects to the main lineage tree)
  ibuId?: string; // Optional Ibu ID for richer lineage
  ayahId?: string; // Optional Ayah ID for richer lineage
  tanggalLahir: string; // YYYY-MM-DD
  tanggalWafat: string; // YYYY-MM-DD or empty for living
  fotoUrl: string; // Base64 or object URL or free URL
  catatan?: string; // Notes/history of the member
  pekerjaan?: string; // Occupation (extra details)
  tempatLahir?: string; // Birthplace
}

export type ViewTab = 'dashboard' | 'pohon' | 'admin';

export interface FamilyStats {
  totalAnggota: number;
  totalGenerasi: number;
  jumlahLakiLaki: number;
  jumlahPerempuan: number;
  jumlahHidup: number;
  jumlahWafat: number;
}
