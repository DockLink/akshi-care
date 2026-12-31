# AKSHI CARE: System Concept and Doctor Portal UI

## System concept
AKSHI CARE replaces the paper pre-surgery consent form and keeps each surgery patient's history in one place. It is for surgery patients only, not channeling patients.

| Part | User | Purpose |
| --- | --- | --- |
| Consent form (QR, no login) | Patient and guardian | Give details and consent in English, Sinhala or Tamil |
| Doctor portal (login) | Doctor | Record clinical notes and view history by NIC |
| Admin view (login) | Staff | Approve, schedule and filter by hospital and date |

### Flow
1. Doctor enters the patient's details, notes and preferred hospital.
2. Patient scans the QR code and submits the consent form.
3. SMS: submission received.
4. Phase 2: staff approve and set the surgery date. SMS: pre-surgery instructions.
5. Phase 2: SMS with post-operative instructions on the night of surgery.
6. Later visits: doctor searches the NIC and adds follow-up notes.

### Core rules
- NIC is the unique key for a patient, never the name.
- Doctor entry and patient submission link by NIC, in either order.
- A hospital chosen by the doctor is locked on the patient form.
- Status: Submitted, Approved, Surgery scheduled, Completed.

### Data
Patient, doctor encounter (eye, lens power, notes, preferred hospital, date), consent submission (patient and guardian details, hospital, time), follow-up, SMS log.

## Doctor portal UI
Build at `/doctor`. Works on phone and laptop. Next.js, TypeScript, Tailwind, mock data only.

### Rules
- Very little typing, large buttons, every icon has a text label.
- Navy `#142F7A`, teal `#12A8C4`, panel `#F2F8FB`.
- A returning patient goes from search to saved note in a few taps.

### Screens
1. **Login.** Simple mock login.
2. **Home.** Large NIC search box, focused automatically, and recent patients.
3. **Not found.** "New patient" button with the NIC filled in. Ask for name and contact number.
4. **Patient page.** Name, NIC, phone, eye, hospital and consent status. Timeline below, newest first. "Add note" button fixed at the bottom.
5. **Add note.**
   - Eye: two large cards, RIGHT on the left side of the screen and LEFT on the right, as the doctor faces the patient. Nothing preselected for a first visit.
   - Lens power: decimal number with plus and minus buttons. Negative values allowed.
   - Preferred hospital: five choices, optional.
   - Notes: large text box. Date added automatically.
   - Save, then a clear "Saved" message.
6. **Follow-up.** 1 week, 2 weeks, 1 month or pick a date, plus notes.
7. **QR codes.** List available consent forms and display a large QR code for the selected form. Sample forms are test-only, cannot be submitted, and are hidden in production.

### Hospitals
Durdans, Golden Key, Nine Wells, Asiri Kandy, Venus Hospital Avissawella.

### Error states
- Invalid NIC (not 9 digits with V or X, or 12 digits): show a message under the box.
- Save failed: keep everything typed and show "Try again".

## To confirm
- Venus Hospital Avissawella's contact number.
- Who can approve submissions and edit surgery dates.
