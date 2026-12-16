/*
  The three public values that name this app to Google (WO-2.1). Constants and nothing else: this file
  imports nothing, reads nothing and runs nothing, so a module that needs one of them can take it without
  taking anything else along.

  THEY ARE PUBLIC, ALL THREE, AND THAT IS WHY THEY ARE IN A SERVED FILE. Planbook's src/auth.js says it of
  the client id, and it holds for the other two:

    "For a browser client this is an identifier, not a credential. It ships in the served JavaScript of
     every app using Google Identity Services, so it is public the moment Planbook deploys. What protects
     it is the authorized JavaScript origin list in the Cloud console — which is why `signInAvailable()`
     below and that list are two halves of one fact. A client SECRET is a different thing, does not exist
     for this flow, and must never appear in this repository."

  Here the two halves are this file and shell/auth.js's hostAllowsSignIn(): the client lists exactly
  `http://localhost:5178` and `https://portfolios.hwgteach.com` for this app (docs/spike-folder-access.md,
  setup step 1), and hostAllowsSignIn() lists exactly those two hosts. A new origin is a new line there AND
  a new row in the Cloud console, in the same sitting.

  ONE CLIENT FOR BOTH FORMS (docs/DESIGN.md § Decisions, Google project, 2026-12-13): this is Planbook's
  OAuth client, already public in Planbook's repository, so a folder chosen here stays granted when the
  Planbook module arrives, and there is one verification, not two.
*/

/* Planbook's web client (its WO-3.10, which records it). */
export const CLIENT_ID = '953887983230-ub72ee8rs6r6ejggn55l83pva3e8pedl.apps.googleusercontent.com';

/* The Cloud project's number: the Picker's `setAppId()` (WO-2.3) is handed it, so a folder the Picker
   returns is granted to this project's client. It is the client id's leading digits, because Google
   prefixes every OAuth client id with the number of the project that owns it, so it is no more secret
   than the id above. */
export const PROJECT_NUMBER = '953887983230';

/*
  THE PICKER'S API KEY: FILLED IN BY THE OWNER, BY HAND (WO-2.3; the owner's decision, 2026-12-15, in
  plans/work-orders/phase-2-signin-folders.md). A Picker key ships to every browser that opens the Picker,
  in every app that uses one; what protects it is its restriction to our two origins and to the Picker API
  alone, and the daily quota cap in the Cloud console, so a copied key can at most spend a limit. It is
  Portfolios' own key, not Planbook's, so either can be replaced alone.

  Never typed here by anyone but the owner, and never asked for in a chat. Its one reader is
  shell/picker.js (WO-2.3), which hands it to the Picker's setDeveloperKey() and nowhere else. With the
  slot empty, as in a copy of Portfolios set up by someone without a key, Set up folders says the Picker
  is not set up yet and loads no Google script.
*/
export const PICKER_API_KEY = 'AIzaSyALJDOYVHoRhRN11XLsOtFWlQyFY-G--EE';
