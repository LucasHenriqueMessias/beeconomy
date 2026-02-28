import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import * as dotenv from 'dotenv';
import path from 'path';

// Load local env vars
dotenv.config({ path: path.resolve(__dirname, '.env.local') });

// Setup admin initialization.
// If there's no service account key here, we'll guide the user or skip this 
// and insert data via client SDK if we have the credentials.
console.log("To seed the database, we need the Firebase Admin SDK or local credentials");
