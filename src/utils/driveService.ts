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
