/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useMemo } from 'react';
import { FamilyMember, FamilyStats } from '../types';
import { calculateStats, formatTanggal } from '../utils';
import { 
  Users, 
  Layers, 
  CheckCircle, 
  Heart, 
  PlusCircle, 
  Compass, 
  BookOpen, 
  Smile, 
  Award,
  CalendarDays
} from 'lucide-react';

interface DashboardProps {
  members: FamilyMember[];
  onNavigateToTab: (tab: 'dashboard' | 'pohon' | 'admin') => void;
  onSelectMember: (id: string) => void;
}

export default function Dashboard({ 
  members, 
  onNavigateToTab,
  onSelectMember
}: DashboardProps) {
  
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

  const stats = useMemo(() => calculateStats(members), [members]);

  // Find oldest ancestors (leluhur / generation 1 roots with null/empty orangTuaId)
  const ancestors = useMemo(() => {
    return members
      .filter(m => !m.orangTuaId && !m.ayahId && !m.ibuId)
      .slice(0, 4);
  }, [members]);

  // Find newest additions (youngest children or recently appended IDs)
  const newestAdditions = useMemo(() => {
    // Return members sorted by age ascending (youngest first)
    return [...members]
      .filter(m => m.tanggalLahir)
      .sort((a, b) => b.tanggalLahir.localeCompare(a.tanggalLahir))
      .slice(0, 4);
  }, [members]);

  return (
    <div className="space-y-8">
      
      {/* Hero Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-red-950 via-red-900 to-rose-950 text-white rounded-2xl p-6 md:p-10 shadow-lg border border-red-900">
        <div className="absolute right-0 top-0 bottom-0 opacity-10 pointer-events-none select-none">
          <Layers className="w-80 h-80 text-amber-500 hover:scale-110 transition-transform duration-500" />
        </div>
        
        <div className="max-w-2xl space-y-3 relative z-10">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/30 text-amber-200 text-xs font-serif font-bold uppercase tracking-wider">
            <Award className="w-3.5 h-3.5 text-amber-400" /> Aplikasi Silsilah Keluarga
          </div>
          <h2 className="font-serif font-bold text-2xl md:text-3.5xl tracking-tight leading-snug">
            Hayo Pahari Samandiai Keleh Itah Pakat Manampa Jereh Digital Akan Tampayah Anak Eson Itah Andau Harian
          </h2>
          <p className="text-sm text-amber-100/90 leading-relaxed font-sans font-light">
            Dokumentasikan profil anggota keluarga, telusuri derajat hubungan kekerabatan antar generasi, dan visualisasikan silsilah pohon keluarga secara interaktif, modern, dan lengkap.
          </p>
          
          <div className="pt-4 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigateToTab('pohon')}
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-stone-950 font-semibold rounded-lg text-xs flex items-center gap-2 shadow-md transition-all duration-300 hover:scale-[1.03]"
            >
              <Compass className="w-4 h-4 text-stone-900" /> Lihat Silsilah Visual
            </button>
            <button
              onClick={() => onNavigateToTab('admin')}
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 active:bg-white/30 text-white font-semibold rounded-lg text-xs flex items-center gap-2 border border-white/20 transition-all duration-300"
            >
              <PlusCircle className="w-4 h-4 text-amber-200" /> Tambah Hubungan Baru
            </button>
          </div>
        </div>
      </div>

      {/* Statistics Bento Style */}
      <div className="space-y-4">
        <h3 className="font-serif font-bold text-lg text-amber-950 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-red-800" /> Statistik Silsilah Saat Ini
        </h3>
        
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: Total Members */}
          <div className="bg-[#FAF8F5] border-l-4 border-red-800 rounded-xl p-4 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-red-100/60 text-red-800 rounded-full shrink-0">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-red-950 font-serif leading-none">{stats.totalAnggota}</div>
              <div className="text-[11px] text-amber-900 font-medium mt-1">Total Keluarga</div>
            </div>
          </div>

          {/* Card 2: Generations */}
          <div className="bg-[#FAF8F5] border-l-4 border-amber-500 rounded-xl p-4 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-amber-100/60 text-amber-700 rounded-full shrink-0">
              <Layers className="w-6 h-6" />
            </div>
            <div>
              <div className="text-2xl font-bold text-amber-950 font-serif leading-none">{stats.totalGenerasi}</div>
              <div className="text-[11px] text-amber-900 font-medium mt-1">Jumlah Generasi</div>
            </div>
          </div>

          {/* Card 3: Gender Breakdown */}
          <div className="bg-[#FAF8F5] border-l-4 border-sky-600 rounded-xl p-4 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-sky-50 text-sky-850 rounded-full shrink-0 flex items-center justify-center">
              <Smile className="w-6 h-6 text-sky-800" />
            </div>
            <div>
              <div className="text-base font-bold text-stone-900 leading-tight">
                {stats.jumlahLakiLaki} <span className="text-xs font-normal text-stone-500">Pria</span> / {stats.jumlahPerempuan} <span className="text-xs font-normal text-stone-500">Wanita</span>
              </div>
              <div className="text-[11px] text-amber-900 font-medium mt-1">Rasio Gender</div>
            </div>
          </div>

          {/* Card 4: Status Hidup/Wafat */}
          <div className="bg-[#FAF8F5] border-l-4 border-emerald-600 rounded-xl p-4 shadow-sm flex items-center gap-4">
            <div className="p-3 bg-emerald-50 text-emerald-800 rounded-full shrink-0">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <div className="text-base font-bold text-stone-900 leading-tight">
                {stats.jumlahHidup} <span className="text-xs font-normal text-stone-500">Hidup</span> {stats.jumlahWafat > 0 && ` / ${stats.jumlahWafat} Wafat`}
              </div>
              <div className="text-[11px] text-amber-900 font-medium mt-1">Kondisi Anggota</div>
            </div>
          </div>

        </div>
      </div>

      {/* Two Columns Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        
        {/* Left Column: Ancestors / Pillars */}
        <div className="space-y-4">
          <h3 className="font-serif font-bold text-base text-amber-950 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-red-800" /> Leluhur / Sesepuh Tertua (Generasi 1)
          </h3>
          <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm space-y-3.5">
            <p className="text-[11px] text-amber-800 leading-relaxed border-b border-amber-100 pb-2.5">
              Garis silsilah keluarga besar ini mengakar kuat dari para sesepuh berwibawa berikut:
            </p>
            
            <div className="space-y-3">
              {ancestors.map(m => (
                <div 
                  key={m.id}
                  onClick={() => {
                    onSelectMember(m.id);
                    onNavigateToTab('pohon');
                  }}
                  className="cursor-pointer group flex items-center gap-3 p-2 bg-amber-50/20 hover:bg-amber-50 border border-amber-200/50 rounded-lg transition-all"
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-amber-600 text-white font-bold text-xs select-none">
                    {m.nama[0]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-xs text-amber-950 group-hover:text-red-950 truncate">{renderName(m)}</div>
                    <div className="text-[10px] text-amber-700">Lahir {m.tanggalLahir.split('-')[0]} • {m.tempatLahir || 'Leluhur'}</div>
                  </div>
                </div>
              ))}
              
              {ancestors.length === 0 && (
                <p className="text-xs text-amber-850 italic text-center py-4">Belum ada leluhur generasi pertama terdaftar.</p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Newest Descendants / Kids */}
        <div className="space-y-4">
          <h3 className="font-serif font-bold text-base text-amber-950 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-red-800" /> Keturunan & Anggota Termuda
          </h3>
          <div className="bg-white border border-amber-200 rounded-xl p-4 shadow-sm space-y-3.5">
            <p className="text-[11px] text-amber-800 leading-relaxed border-b border-amber-100 pb-2.5">
              Penerus tongkat estafet dan generasi termuda dari keluarga besar:
            </p>

            <div className="space-y-3">
              {newestAdditions.map(m => {
                const isDeceased = m.tanggalWafat && m.tanggalWafat !== '-' && m.tanggalWafat.trim() !== '';
                return (
                  <div 
                    key={m.id}
                    onClick={() => {
                      onSelectMember(m.id);
                      onNavigateToTab('pohon');
                    }}
                    className="cursor-pointer group flex items-center gap-3 p-2 bg-amber-50/20 hover:bg-amber-50 border border-amber-200/50 rounded-lg transition-all"
                  >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-red-950 text-amber-200 font-bold text-xs select-none">
                      {m.nama[0]}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-xs text-amber-950 group-hover:text-red-950 truncate">
                        {renderName(m)}
                      </div>
                      <div className="text-[10px] text-amber-700">Lahir {formatTanggal(m.tanggalLahir)}</div>
                    </div>
                    <span className="text-[9px] font-sans font-bold text-red-800 shrink-0 uppercase bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                      Muda
                    </span>
                  </div>
                );
              })}

              {newestAdditions.length === 0 && (
                <p className="text-xs text-amber-850 italic text-center py-4">Belum ada data kelahiran terdaftar.</p>
              )}
            </div>
          </div>
        </div>

      </div>

      {/* Guide Card instructions */}
      <div className="bg-amber-100/40 border border-amber-300 rounded-xl p-5 text-xs text-amber-950 space-y-2.5 shadow-sm">
        <h4 className="font-serif font-bold text-sm text-red-950 flex items-center gap-2">
          📖 Panduan Pengoperasian Aplikasi Silsilah Keluarga
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-1 text-amber-900 leading-relaxed">
          <div className="space-y-1">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">1. Atur Leluhur Utama</span>
            <p>Masukkan Kakek / Nenek buyut tertua terlebih dahulu di Form Input, kosongkan pilihan Orang Tua agar mereka terdaftar di Generasi ke-1.</p>
          </div>
          <div className="space-y-1">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">2. Sambungkan Keturunan</span>
            <p>Daftarkan anak-anak dengan memilih sesepuh yang sudah tersimpan sebagai Orang Tua Penghubung agar tercabang di diagram.</p>
          </div>
          <div className="space-y-1">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">3. Simpan & Download</span>
            <p>Gunakan tombol Ekspor Backup untuk mengunduh database silsilah dalam satu berkas, atau Download PDF diagram untuk dicetak atau disimpan di HP/Komputer Anda.</p>
          </div>
        </div>
      </div>

    </div>
  );
}
