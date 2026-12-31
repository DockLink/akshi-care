# AKSHI CARE: Patient Consent UI

Build the patient side only. Frontend with mock data, no backend yet.

## Rules
- Next.js, TypeScript, Tailwind. Mobile-first (360px wide).
- Match the screenshots in `design/patient`. If they differ from this file, ask first.
- Public patient page at `/consent/[formCode]`. No login.
- Do not write, translate or shorten medical or consent text. Use placeholders.
- UI text goes in translation files: `en`, `si`, `ta`. Mark any draft `si` or `ta` text for review.
- Body text at least 18px. Buttons and inputs at least 56px high. Every icon has a text label.

## Colours and fonts
- Navy `#142F7A` (buttons, headings), teal `#12A8C4` (icons, progress), panel `#F2F8FB`
- Noto Sans, Noto Sans Sinhala, Noto Sans Tamil
- Logo: `public/logo.jpeg`

## Flow
Language → My details → Guardian → Agreement → Done

The progress bar has three steps: Me, Guardian, Agree. Next and Back keep the typed data.

## Screens

### 1. Language
Three large buttons: සිංහල, தமிழ், English. No progress bar.

### 2. My details
NIC (first), name, contact number, home address. All required.
- NIC: 9 digits followed by V or X, or 12 digits.
- Contact number: 10 digits, numeric keypad.

### 3. Guardian
Guardian name, contact number, NIC. All required, same checks as above.

### 4. Agreement
- Show the doctor-assigned hospital locked, with "Chosen by your doctor", when available. Do not offer a hospital picker.
- Load the exact consent text from `content/consent/{formCode}/{si,ta,en}.md` for the selected language. Render Markdown headings, bold text, and bullets without showing formatting markers. Preserve wording and line breaks in a scrollable text box using the matching Noto font at 18px and 1.7 line height.
- If that language's file is missing or empty, show "Approved text not available" and keep Submit disabled. Do not fall back to another language.
- An unknown form code shows "Form not found". Never substitute another form.
- `sample-a` and `sample-b` are test-only forms: show "Sample form, not for patient use", use no medical text, keep Submit disabled, and hide them in production.
- Show "Confirm agreement" above the tick box: "I have read and understood this consent and agree to proceed". Submit stays disabled until it is ticked.

### 5. Done
Green tick, "Your form has been submitted", chosen hospital when available, and SMS preview. A footer Finish button resets the form to language selection and clears entered data.

## Error states
- Field error: red border, icon and a short message under the field.
- No internet: "Try again" button, typed data kept.

## Mock data
- NIC `200012345678` has preferred hospital Durdans.
- Any other NIC has none.
- Consent form catalog and text loading are isolated in a replaceable mock-data layer.
