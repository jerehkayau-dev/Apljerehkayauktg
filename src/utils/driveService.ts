import { initializeApp, getApp, getApps } from 'firebase/app';
import { getAuth, signInWithPopup, GoogleAuthProvider, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { FamilyMember } from '../types';

// Initialize Firebase App
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
export const auth = getAuth(app);

const provider = new GoogleAuthProvider();
// Request Workspace scope for Google Drive Integration
provider.addScope('https://www.googleapis.com/auth/drive.file');
provider.addScope('https://www.googleapis.com/auth/spreadsheets');
provider.addScope('https://www.googleapis.com/auth/documents');

// Cache variables
let isSigningIn = false;
let cachedAccessToken: string | null = null;

/**
 * Initialize Firebase auth listener
 */
export const initDriveAuth = (
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) => {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedAccessToken = null;
      if (onAuthFailure) onAuthFailure();
    }
  });
};

/**
 * Triggers Google Popup authorization for Google Drive
 */
export const signInWithGoogleDrive = async (): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Gagal memperoleh token akses Google Drive. Harap beri izin akses.');
    }

    cachedAccessToken = credential.accessToken;
    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Sign-in Google Drive Error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Retrieve cached token
 */
export const getCachedAccessToken = (): string | null => {
  return cachedAccessToken;
};

/**
 * Set token explicitly if recovered
 */
export const setCachedAccessToken = (token: string | null) => {
  cachedAccessToken = token;
};

/**
 * Log out from session
 */
export const logoutFromGoogleDrive = async () => {
  await auth.signOut();
  cachedAccessToken = null;
};

/**
 * Search check if 'silsilah_jereh_data.json' exists in Google Drive
 */
export async function findFileInDrive(accessToken: string): Promise<{ id: string; name: string; modifiedTime: string } | null> {
  const url = `https://www.googleapis.com/drive/v3/files?q=name='silsilah_jereh_data.json' and trashed=false&fields=files(id, name, modifiedTime)`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    if (res.status === 401) {
      throw new Error('SESSION_EXPIRED');
    }
    throw new Error('Gagal memeriksa file di Google Drive Anda.');
  }

  const data = await res.json();
  if (data.files && data.files.length > 0) {
    return data.files[0];
  }
  return null;
}

/**
 * Load raw content from Google Drive file by ID
 */
export async function loadFileContentFromDrive(accessToken: string, fileId: string): Promise<FamilyMember[]> {
  const url = `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error('Gagal membaca dokumen silsilah dari Google Drive.');
  }

  return await res.json() as FamilyMember[];
}

/**
 * Write or update 'silsilah_jereh_data.json' on Google Drive
 */
export async function saveFileToDrive(
  accessToken: string,
  members: FamilyMember[],
  existingFileId?: string
): Promise<{ id: string; name: string }> {
  let fileId = existingFileId;
  const fileName = 'silsilah_jereh_data.json';

  if (!fileId) {
    // 1. Create file header/metadata in Drive first
    const metaUrl = 'https://www.googleapis.com/drive/v3/files';
    const metaRes = await fetch(metaUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: fileName,
        mimeType: 'application/json',
      }),
    });

    if (!metaRes.ok) {
      throw new Error('Gagal menginisialisasi berkas koordinasi baru di Google Drive.');
    }

    const metaData = await metaRes.json();
    fileId = metaData.id;
  }

  // 2. Direct upload the contents (media payload)
  const contentUrl = `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`;
  const uploadRes = await fetch(contentUrl, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(members, null, 2),
  });

  if (!uploadRes.ok) {
    throw new Error('Gagal mengirimkan konten silsilah terperinci ke Google Drive.');
  }

  return { id: fileId!, name: fileName };
}

/**
 * List files from Google Drive matching spreadsheet or document type to avoid Google Picker dependency
 */
export async function listFilesFromDrive(
  accessToken: string,
  type: 'spreadsheet' | 'document' | 'all' = 'all'
): Promise<{ id: string; name: string; mimeType: string; modifiedTime: string }[]> {
  let query = "trashed = false";
  if (type === 'spreadsheet') {
    query += " and mimeType = 'application/vnd.google-apps.spreadsheet'";
  } else if (type === 'document') {
    query += " and mimeType = 'application/vnd.google-apps.document'";
  } else {
    query += " and (mimeType = 'application/vnd.google-apps.spreadsheet' or mimeType = 'application/vnd.google-apps.document')";
  }

  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id, name, mimeType, modifiedTime)&orderBy=modifiedTime desc`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error('Gagal memuat daftar berkas dari Google Drive Anda.');
  }

  const data = await res.json();
  return data.files || [];
}

/**
 * Export family tree members data to a newly created Google Sheet
 */
export async function exportToGoogleSheet(
  accessToken: string,
  members: FamilyMember[],
  title: string = 'Silsilah Jereh - Tabel Data Silsilah'
): Promise<{ id: string; url: string }> {
  // 1. Create a blank Google Sheet
  const createUrl = 'https://sheets.googleapis.com/v4/spreadsheets';
  const createRes = await fetch(createUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: title,
      },
    }),
  });

  if (!createRes.ok) {
    throw new Error('Gagal membuat Spreadsheet baru di Google Drive Anda.');
  }

  const sheetData = await createRes.json();
  const spreadsheetId = sheetData.spreadsheetId;
  const spreadsheetUrl = sheetData.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  // 2. Format columns & write data
  const headers = [
    'ID Anggota',
    'Nama Lengkap',
    'Gender',
    'Tanggal Lahir',
    'Tempat Lahir',
    'Tanggal Wafat',
    'Pekerjaan',
    'Catatan / Riwayat',
    'ID Orang Tua Utama',
    'ID Ibu',
    'ID Ayah',
    'ID Pasangan'
  ];

  const rows = members.map(m => [
    m.id || '',
    m.nama || '',
    m.gender || '',
    m.tanggalLahir || '',
    m.tempatLahir || '',
    m.tanggalWafat || '',
    m.pekerjaan || '',
    m.catatan || '',
    m.orangTuaId || '',
    m.ibuId || '',
    m.ayahId || '',
    m.pasanganId || ''
  ]);

  const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:L${rows.length + 1}?valueInputOption=USER_ENTERED`;
  const updateRes = await fetch(updateUrl, {
    method: 'PUT',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      values: [headers, ...rows],
    }),
  });

  if (!updateRes.ok) {
    throw new Error('Berhasil membuat Spreadsheet, tetapi gagal mengisi baris data silsilah.');
  }

  return { id: spreadsheetId, url: spreadsheetUrl };
}

/**
 * Import family members from an existing Google Sheet
 */
export async function importFromGoogleSheet(
  accessToken: string,
  spreadsheetId: string
): Promise<FamilyMember[]> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${spreadsheetId}/values/Sheet1!A1:Z1000`;
  const res = await fetch(url, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error('Gagal mengunduh isi data dari Google Sheets. Pastikan Sheet1 ada dan terisi dengan format benar.');
  }

  const data = await res.json();
  const rows: string[][] = data.values;

  if (!rows || rows.length < 2) {
    throw new Error('Tabel spreadsheet kosong atau tidak berisi data yang dapat diimpor.');
  }

  const headers = rows[0].map(h => h.trim().toLowerCase());

  // Function to search header indexes dynamically
  const findColIndex = (aliases: string[], defaultIndex: number): number => {
    for (let i = 0; i < headers.length; i++) {
      const headerItem = headers[i];
      if (aliases.some(alias => headerItem.includes(alias))) {
        return i;
      }
    }
    return defaultIndex;
  };

  const idIdx = findColIndex(['id', 'id anggota', 'id_anggota', 'member id', 'kod_anggota'], 0);
  const namaIdx = findColIndex(['nama', 'nama lengkap', 'nama_lengkap', 'name', 'nama diri'], 1);
  const genderIdx = findColIndex(['gender', 'jenis kelamin', 'kelamin', 'sex', 'tipe kelamin'], 2);
  const tglLahirIdx = findColIndex(['lahir', 'tanggal lahir', 'tgl lahir', 'tanggal_lahir', 'birth date', 'tgl_lahir'], 3);
  const tempatLahirIdx = findColIndex(['tempat lahir', 'tempat_lahir', 'birthplace', 'kota lahir'], 4);
  const tglWafatIdx = findColIndex(['wafat', 'tanggal wafat', 'tgl wafat', 'tanggal_wafat', 'death', 'wafat date', 'tgl_wafat'], 5);
  const pekerjaanIdx = findColIndex(['pekerjaan', 'job', 'work', 'profesi'], 6);
  const catatanIdx = findColIndex(['catatan', 'riwayat', 'notes', 'note', 'keterangan'], 7);
  const ortuIdx = getColIndex(['orang tua', 'id orang tua', 'id_orang_tua', 'parent'], 8);
  const ibuIdx = getColIndex(['ibu', 'id ibu', 'mother'], 9);
  const ayahIdx = getColIndex(['ayah', 'id ayah', 'father'], 10);
  const pasanganIdx = getColIndex(['pasangan', 'id pasangan', 'spouse'], 11);

  function getColIndex(aliases: string[], defaultIndex: number): number {
    return findColIndex(aliases, defaultIndex);
  }

  const importedMembers: FamilyMember[] = [];
  
  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || row.length === 0) continue;
    
    // Member Name is required
    const nama = row[namaIdx]?.trim();
    if (!nama) continue;

    const rawId = row[idIdx]?.trim();
    const id = rawId || `member_imported_${Date.now()}_${r}`;

    // Normalize gender
    let gender: 'Laki-laki' | 'Perempuan' = 'Laki-laki';
    const rawGender = row[genderIdx]?.trim().toLowerCase() || '';
    if (rawGender.includes('p') || rawGender.includes('fem') || rawGender.includes('wanita') || rawGender.includes('perempuan')) {
      gender = 'Perempuan';
    }

    importedMembers.push({
      id,
      nama,
      gender,
      tanggalLahir: row[tglLahirIdx]?.trim() || '',
      tempatLahir: row[tempatLahirIdx]?.trim() || '',
      tanggalWafat: row[tglWafatIdx]?.trim() || '',
      pekerjaan: row[pekerjaanIdx]?.trim() || '',
      catatan: row[catatanIdx]?.trim() || '',
      orangTuaId: row[ortuIdx]?.trim() || '',
      ibuId: row[ibuIdx]?.trim() || '',
      ayahId: row[ayahIdx]?.trim() || '',
      pasanganId: row[pasanganIdx]?.trim() || '',
      fotoUrl: '' // Init empty photo URL
    });
  }

  return importedMembers;
}

/**
 * Generate an elegant narrative biography format in Google Docs
 */
export async function exportToGoogleDoc(
  accessToken: string,
  members: FamilyMember[],
  title: string = 'Silsilah Jereh - Narasi Keluarga & Lintas Generasi'
): Promise<{ id: string; url: string }> {
  // 1. Create a blank Google Document
  const docUrl = 'https://docs.googleapis.com/v1/documents';
  const docRes = await fetch(docUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title: title,
    }),
  });

  if (!docRes.ok) {
    throw new Error('Gagal merintis dokumen Google Docs baru.');
  }

  const docData = await docRes.json();
  const documentId = docData.documentId;
  const finalUrl = `https://docs.google.com/document/d/${documentId}/edit`;

  // 2. Draft high-quality text for narrative
  let docText = `SILSILAH UTUS ITAH HAPAHARI - NARASI KELUARGA & SEJARAH LINTAS GENERASI\n`;
  docText += `========================================================================\n\n`;
  docText += `Dokumen resmi ini dihasilkan secara otomatis dari data aplikasi silsilah keturunan pada tanggal ${new Date().toLocaleDateString('id-ID', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })} pukul ${new Date().toLocaleTimeString('id-ID')} WIB.\n\n\n`;

  // Stats summary section
  const total = members.length;
  const males = members.filter(m => m.gender === 'Laki-laki').length;
  const females = members.filter(m => m.gender === 'Perempuan').length;
  const living = members.filter(m => !m.tanggalWafat).length;
  const deceased = members.filter(m => m.tanggalWafat).length;

  docText += `RINGKASAN STATISTIK KELUARGA\n`;
  docText += `----------------------------\n`;
  docText += `• Jumlah Anggota Tercatat   : ${total} orang\n`;
  docText += `• Jumlah Laki-laki          : ${males} orang\n`;
  docText += `• Jumlah Perempuan          : ${females} orang\n`;
  docText += `• Anggota Hidup (Sehat)     : ${living} orang\n`;
  docText += `• Tokoh Kesayangan Berpulang: ${deceased} orang\n\n`;
  docText += `Berikut ini dilampirkan ringkasan silsilah dan catatan riwayat hidup dari masing-masing anggota silsilah agar tetap tersimpan abadi dan dapat dibaca oleh generasi penerus.\n\n\n`;

  docText += `DAFTAR BIO-NARASI ANGGOTA SILSILAH KELUARGA\n`;
  docText += `-------------------------------------------\n\n`;

  members.forEach((m, index) => {
    docText += `[${index + 1}] ${m.nama.toUpperCase()} (${m.gender})\n`;
    
    let birthText = 'Lahir';
    if (m.tempatLahir) birthText += ` di ${m.tempatLahir}`;
    if (m.tanggalLahir) {
      const formattedDate = new Date(m.tanggalLahir).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
      birthText += ` pada tanggal ${formattedDate}`;
    } else {
      birthText += ` (Tanggal Lahir/Tempat tidak tercatat)`;
    }
    docText += `   • Status Kelahiran: ${birthText}\n`;

    if (m.tanggalWafat) {
      const valWf = new Date(m.tanggalWafat).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' });
      docText += `   • Status Berpulang: Telah berpulang dengan damai dan tenang pada ${valWf}\n`;
    } else {
      docText += `   • Status Saat Ini : Sehat walafiat (Masih Hidup)\n`;
    }

    if (m.pekerjaan) {
      docText += `   • Profesi/Pekerjaan: Aktif bekerja sebagai ${m.pekerjaan}\n`;
    }

    // Relation narrative
    let relations = '';
    if (m.pasanganId) {
      const spouse = members.find(sp => sp.id === m.pasanganId);
      relations += `Menikah dengan ${spouse ? spouse.nama : '[' + m.pasanganId + ']'}. `;
    }
    if (m.orangTuaId) {
      const ortu = members.find(o => o.id === m.orangTuaId);
      relations += `Keturunan silsilah utama dari ${ortu ? ortu.nama : '[' + m.orangTuaId + ']'}. `;
    }
    if (m.ayahId || m.ibuId) {
      const ayah = m.ayahId ? members.find(a => a.id === m.ayahId) : null;
      const ibu = m.ibuId ? members.find(i => i.id === m.ibuId) : null;
      relations += `Dilahirkan dari pasangan orang tua kandung ${ayah ? ayah.nama : 'Bapak (Belum Tercatat)'} dan ${ibu ? ibu.nama : 'Ibu (Belum Tercatat)'}. `;
    }

    const children = members.filter(child => child.orangTuaId === m.id || child.ayahId === m.id || child.ibuId === m.id);
    if (children.length > 0) {
      relations += `Memiliki putra/putri tercinta yaitu: ${children.map(ci => ci.nama).join(', ')}.`;
    }

    if (relations.trim()) {
      docText += `   • Hubungan Silsilah: ${relations}\n`;
    }

    if (m.catatan) {
      docText += `   • Catatan Tambahan/Legasi: "${m.catatan}"\n`;
    }

    docText += `\n`;
  });

  docText += `========================================= Akhir Dokumen =========================================\n`;

  // 3. Batch Update API to append text
  const updateUrl = `https://docs.googleapis.com/v1/documents/${documentId}:batchUpdate`;
  const updateRes = await fetch(updateUrl, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      requests: [
        {
          insertText: {
            text: docText,
            location: {
              index: 1, // Insert at position 1 (start of blank doc)
            },
          },
        },
      ],
    }),
  });

  if (!updateRes.ok) {
    throw new Error('Berhasil membuat dokumen Google Docs, tetapi gagal memformat tulisan narasi.');
  }

  return { id: documentId, url: finalUrl };
}
