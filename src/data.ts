/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { FamilyMember } from './types';

export const SAMPLE_MEMBERS: FamilyMember[] = [
  {
    id: 'MEM-1',
    nama: 'Raden Wijaya',
    gender: 'Laki-laki',
    pasanganId: 'MEM-2',
    orangTuaId: '',
    tanggalLahir: '1940-08-15',
    tanggalWafat: '2015-11-20',
    fotoUrl: '',
    tempatLahir: 'Yogyakarta',
    pekerjaan: 'Pensiunan Pegawai Negeri',
    catatan: 'Kakek buyut pendiri silsilah keluarga Wijaya besar. Sangat gemar menulis sejarah keluarga.'
  },
  {
    id: 'MEM-2',
    nama: 'Sekar Sari',
    gender: 'Perempuan',
    pasanganId: 'MEM-1',
    orangTuaId: '',
    tanggalLahir: '1944-05-10',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Solo',
    pekerjaan: 'Ibu Rumah Tangga',
    catatan: 'Nenek tercinta yang mahir memasak hidangan tradisional Jawa dan selalu menceritakan dongeng pada cucunya.'
  },
  {
    id: 'MEM-3',
    nama: 'Budi Wijaya',
    gender: 'Laki-laki',
    pasanganId: 'MEM-4',
    orangTuaId: 'MEM-1',
    tanggalLahir: '1968-03-22',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Jakarta',
    pekerjaan: 'Dosen Universitas',
    catatan: 'Anak sulung Raden Wijaya. Sangat tekun dalam bidang akademis.'
  },
  {
    id: 'MEM-4',
    nama: 'Siti Rahma',
    gender: 'Perempuan',
    pasanganId: 'MEM-3',
    orangTuaId: '',
    tanggalLahir: '1972-09-12',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Bandung',
    pekerjaan: 'Wiraswasta',
    catatan: 'Ibu tangguh yang memiliki usaha katering makanan organik.'
  },
  {
    id: 'MEM-5',
    nama: 'Dewi Wijaya',
    gender: 'Perempuan',
    pasanganId: 'MEM-6',
    orangTuaId: 'MEM-1',
    tanggalLahir: '1972-11-04',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Yogyakarta',
    pekerjaan: 'Arsitek',
    catatan: 'Anak kedua Raden Wijaya. Memiliki kecintaan mendalam pada seni arsitektur candi.'
  },
  {
    id: 'MEM-6',
    nama: 'Herman Prasetyo',
    gender: 'Laki-laki',
    pasanganId: 'MEM-5',
    orangTuaId: '',
    tanggalLahir: '1968-07-30',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Semarang',
    pekerjaan: 'Insinyur Sipil',
    catatan: 'Suami Dewi Prasetyo, sering bekerjasama membangun proyek-proyek jembatan.'
  },
  {
    id: 'MEM-7',
    nama: 'Agus Wijaya',
    gender: 'Laki-laki',
    pasanganId: '',
    orangTuaId: 'MEM-1',
    tanggalLahir: '1976-12-01',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Jakarta',
    pekerjaan: 'Desainer Grafis',
    catatan: 'Anak ketiga Raden Wijaya. Seniman keluarga yang gemar melukis alam bebas.'
  },
  {
    id: 'MEM-8',
    nama: 'Rian Wijaya',
    gender: 'Laki-laki',
    pasanganId: 'MEM-9',
    orangTuaId: 'MEM-3',
    tanggalLahir: '1995-05-14',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Bandung',
    pekerjaan: 'Software Engineer',
    catatan: 'Anak pertama Budi & Siti. Sangat meminati teknologi silsilah interaktif ini.'
  },
  {
    id: 'MEM-9',
    nama: 'Alya Putri',
    gender: 'Perempuan',
    pasanganId: 'MEM-8',
    orangTuaId: '',
    tanggalLahir: '1997-02-28',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Bogor',
    pekerjaan: 'Dokter Umum',
    catatan: 'Istri Rian Wijaya, berdedikasi tinggi di puskesmas kota.'
  },
  {
    id: 'MEM-10',
    nama: 'Sania Wijaya',
    gender: 'Perempuan',
    pasanganId: '',
    orangTuaId: 'MEM-3',
    tanggalLahir: '1999-10-18',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Jakarta',
    pekerjaan: 'Mahasiswa S2 Psikologi',
    catatan: 'Anak kedua Budi & Siti. Sangat gemar meneliti relasi antar generasi keluarga.'
  },
  {
    id: 'MEM-11',
    nama: 'Andi Prasetyo',
    gender: 'Laki-laki',
    pasanganId: '',
    orangTuaId: 'MEM-5',
    tanggalLahir: '1998-04-05',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Surabaya',
    pekerjaan: 'Atlit Bulutangkis',
    catatan: 'Anak sulung Dewi & Herman. Semangat olahragawan sejati.'
  },
  {
    id: 'MEM-12',
    nama: 'Lia Prasetyo',
    gender: 'Perempuan',
    pasanganId: '',
    orangTuaId: 'MEM-5',
    tanggalLahir: '2002-09-15',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Semarang',
    pekerjaan: 'Mahasiswa Kedokteran Gigi',
    catatan: 'Anak bungsu Dewi & Herman. Memiliki senyum yang sangat manis.'
  },
  {
    id: 'MEM-13',
    nama: 'Bayu Wijaya',
    gender: 'Laki-laki',
    pasanganId: '',
    orangTuaId: 'MEM-8',
    tanggalLahir: '2021-06-25',
    tanggalWafat: '',
    fotoUrl: '',
    tempatLahir: 'Bandung',
    pekerjaan: 'Siswa PAUD',
    catatan: 'Cicit menggemaskan pertama dari generasi keluarga Wijaya yang paling muda dan lincah.'
  }
];
