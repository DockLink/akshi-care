# AKSHI CARE: Doctor Portal UI

## Task
Build the doctor portal as ONE responsive web application (not a native app). Next.js, TypeScript, Tailwind, mock data only.

The screenshots are in `design/doctor/web` and `design/doctor/mobile`. Match them, except for the changes in this file. This file replaces any older doctor portal instructions.

Before coding, give me your plan and wait for my OK.

## Changes from the screenshots
1. Phones use a **bottom navigation bar**. Remove the menu (hamburger) button.
2. The login page says **Doctor portal**, not Admin portal, with "Use your doctor account to continue."

## Layout
| Width | Navigation |
| --- | --- |
| Below 768px | Header with logo and "Doctor portal", Log out icon with label on the right. Bottom bar: Dashboard, New Patient, Patients |
| 768px and above | Left sidebar: Dashboard, New Patient, Patients, Log out |

- Bottom bar: fixed, icon and label, current page highlighted, at least 56px high, respects the phone's safe area. Page content and Save buttons must never be hidden behind it.
- Hide the bottom bar on the login page and while a dialog is open.
- If a QR codes page already exists, keep it and add it to both navigations.
- Must fit from 360px wide with no sideways scrolling.

## Style
- Navy `#142F7A`, teal `#12A8C4`, pale blue panel background, white cards. Noto Sans. Logo: `public/logo.jpeg`.
- Body 14px, labels 13px, card titles 16px, page titles 20px. Inputs 16px on phones.
- Tap targets at least 44px. Every icon has a text label or an accessible name.

## Pages
### Login `/doctor/login`
Email address, password, Sign in. Mock login. Show errors under the fields.

### Dashboard `/doctor`
NIC search, New Patient button, recent patients, View all.
- Laptop: table (Name, NIC, Eye, Hospital, Status). Phone: cards.
- Status: "Consent received" or "Consent pending". Empty values show "Not recorded".
- NIC not found: offer "New Patient" with the NIC filled in.

### New patient `/doctor/patients/new`
One page, one Save button. Laptop: two columns. Phone: stacked.
- Patient details: NIC, full name (both required), contact number.
- Clinical notes: eye, lens power, preferred hospital (optional), notes.
- RIGHT eye card on the left, LEFT eye card on the right. Nothing preselected.
- Lens power starts **empty** ("Not recorded"), never a saved 0.00 D. Plus and minus step by 0.50 D, and the value can also be typed.
- NIC: 9 digits plus V or X, or 12 digits. If it already exists, open that record instead of creating a duplicate.
- Errors: banner at the top and a message under each field.
- After Save: open the patient record with the "Saved" message.

### Patients `/doctor/patients`
No design supplied. Reuse the dashboard search and table or cards, listing all patients.

### Patient record `/doctor/patients/[id]`
Summary card, past notes, follow-ups (newest first) on the same page.

### Add follow-up
Dialog on the patient record page.
- 1 week, 2 weeks, 1 month, or pick a date. A shortcut fills in the date.
- Notes, Cancel, Save follow-up.
- A date is required. Past dates are disabled. The calendar can move between months.

## Hospitals
Durdans, Golden Key, Nine Wells, Asiri Kandy, Venus Hospital Avissawella.

## Check before finishing
Compare every page at 360px and 1366px with the screenshots and list any differences.
