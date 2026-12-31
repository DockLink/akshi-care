# AKSHI CARE: Admin Portal UI (Web and Mobile)

## Task
Build the admin portal as ONE responsive web application (not a native app and not two sites). Next.js, TypeScript, Tailwind, mock data only. Use the same routes, data and components on all sizes; only the layout changes.

Screenshots are in `design/admin/web` and `design/admin/mobile`. Match them, except that phones use a **bottom navigation bar** instead of the menu button. This file replaces any older admin portal instructions.

Before coding, give me your plan and wait for my OK.

## Navigation
| Width | Navigation |
| --- | --- |
| Below 768px | Header with logo, "Admin portal" and Log out (icon and label). Bottom bar: Dashboard, Patients, Approvals |
| 768px and above | Left sidebar: Dashboard, Patients, Approvals, Log out |

- Highlight the current page. On Patient detail, keep the tab the user came from highlighted.
- Show a badge on Approvals with the number awaiting approval.
- Bottom bar: at least 56px high and respects the safe area. Hide it on Sign in and while a dialog is open. It must never cover content or buttons.

## Laptop and phone layouts
| Screen | Laptop | Phone |
| --- | --- | --- |
| Sign in | Centred card | Card near the top |
| Dashboard | Count cards and hospital counts in rows; patient table | Count cards in 2 columns; hospital list; patient cards |
| Patients | Search, two filters side by side, table | Same filters, patient cards |
| Approvals | Queue table | Queue cards |
| Patient detail | Summary and schedule side by side, Approve on the right | Stacked, full-width Approve |
| Confirm approval | Centred dialog | Dialog that fits the screen |

Table columns: Name, NIC, Contact, Hospital, Status, View.

## Style
Navy `#142F7A`, teal `#12A8C4`, pale blue background, white cards, Noto Sans. Logo: `public/logo.jpeg`. Body 14px, inputs 16px, tap targets at least 44px. Fit from 360px to desktop with no sideways scrolling of the page.

## Screens
### Sign in `/admin/login`
Email, password, Sign in. Mock login, errors under the fields.

### Dashboard `/admin`
- "Review approvals" button.
- NIC search, hospital filter, date range.
- Four count cards: Total patients, Awaiting approval, Consent pending, Approved.
- Patients by hospital list, including "Hospital not configured".
- Patient table or cards, and "View all".
- Counts must be calculated from the data, not typed in.

### Patients `/admin/patients`
Search, filters and patient table or cards: name, NIC, hospital, contact, status, arrow. Show "No patients found" when empty.

### Approvals `/admin/approvals`
Count card and queue of patients whose consent is received and not yet approved.

### Patient detail `/admin/patients/[id]`
- Back button, patient summary, surgery date and time.
- **Awaiting approval:** show "Approve". Date and time are required: "Complete the surgery schedule before approving."
- **Consent pending:** no approval. Show "Waiting for patient consent."
- **Approved:** show date and time as read-only, with no Approve button.
- Past dates are disabled. If the date is not the hospital's usual day, show a warning but allow it.

### Confirm approval (dialog)
Name, eye, hospital, date, time, and the line "An SMS will be sent." Buttons: Cancel, Confirm approval. Disable Confirm while saving. If eye is not recorded, block approval and say why.

After success: status becomes Approved and show "Saved. Surgery approval saved. An SMS will be sent." No real SMS in this frontend stage.

## Usual surgery days
Durdans: Wednesday. Golden Key: Monday. Nine Wells: Monday. Asiri Kandy: Saturday. Venus Hospital Avissawella: varies.

## Check before finishing
Compare each screen at 360px and 1366px with the screenshots and list any differences.
