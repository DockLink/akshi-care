import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  createClinicState,
  lookupHospital,
  lookupPrefill,
  patientStatus,
  saveDoctorEncounter,
  submitConsent,
} from "../lib/clinic-rules.ts";
import { isValidPatientNic, normalizeNic } from "../lib/nic.ts";

const consentInput = {
  formCode: "cataract",
  name: "Patient Typed Name",
  phone: "0771234567",
  address: "12 Lake Road",
  agreed: true,
};

describe("NIC normalize and validate", () => {
  it("trims and uppercases a trailing v or x", () => {
    assert.equal(normalizeNic("  123456789v "), "123456789V");
    assert.equal(normalizeNic("123456789x"), "123456789X");
    assert.equal(isValidPatientNic("123456789v"), true);
    assert.equal(isValidPatientNic("200012345678"), true);
    assert.equal(isValidPatientNic("12345"), false);
  });
});

describe("doctor first then consent", () => {
  it("keeps doctor patient values and stores the submitted consent name and phone", () => {
    const state = createClinicState();
    const patient = saveDoctorEncounter(state, {
      nic: "123456789V",
      name: "Doctor Name",
      phone: "0710001111",
      eye: "RIGHT",
      hospital: "Durdans Hospital",
    });

    assert.equal(lookupHospital(state, "123456789V"), "Durdans Hospital");

    const result = submitConsent(state, {
      ...consentInput,
      nic: "123456789V",
      name: "Changed Name",
      phone: "0779999999",
    });

    assert.equal(result.created, true);
    assert.equal(result.patient.name, "Doctor Name");
    assert.equal(result.patient.phone, "0710001111");
    assert.equal(result.consent.name, "Changed Name");
    assert.equal(result.consent.phone, "0779999999");
    assert.equal(result.consent.hospital, "Durdans Hospital");
    assert.equal(patientStatus(state, patient.id), "Awaiting approval");
  });
});

describe("patient first then doctor", () => {
  it("accepts consent without a hospital and later links the doctor save", () => {
    const state = createClinicState();
    const submitted = submitConsent(state, {
      ...consentInput,
      nic: "987654321V",
    });

    assert.equal(submitted.created, true);
    assert.equal(submitted.consent.hospital, null);
    assert.equal(patientStatus(state, submitted.patient.id), "Awaiting approval");
    assert.deepEqual(lookupPrefill(state, "987654321V"), {
      name: null,
      phone: null,
      hospital: null,
    });

    const doctorPatient = saveDoctorEncounter(state, {
      nic: "987654321v",
      name: "Doctor Later",
      phone: "0710002222",
      eye: "LEFT",
      hospital: "Golden Key",
    });

    assert.equal(doctorPatient.id, submitted.patient.id);
    assert.equal(state.patients.length, 1);
    assert.equal(doctorPatient.hospital, "Golden Key");
    assert.equal(submitted.consent.hospital, null);
  });
});

describe("same NIC in different letter case", () => {
  it("maps v and V to one patient row", () => {
    const state = createClinicState();
    saveDoctorEncounter(state, {
      nic: "123456789v",
      name: "Case Patient",
      phone: "0710003333",
      eye: "RIGHT",
      hospital: "Nine Wells",
    });
    const again = saveDoctorEncounter(state, {
      nic: "123456789V",
      name: "Case Patient",
      phone: "",
      eye: null,
      hospital: null,
    });

    submitConsent(state, { ...consentInput, nic: " 123456789v " });

    assert.equal(state.patients.length, 1);
    assert.equal(again.nic, "123456789V");
    assert.equal(again.phone, "0710003333");
    assert.equal(state.consents.length, 1);
  });
});

describe("double submit", () => {
  it("does not create a second consent row for the same form", () => {
    const state = createClinicState();
    const first = submitConsent(state, { ...consentInput, nic: "200012345678" });
    const second = submitConsent(state, { ...consentInput, nic: "200012345678" });

    assert.equal(first.created, true);
    assert.equal(second.created, false);
    assert.equal(state.consents.length, 1);
  });
});

describe("unknown NIC", () => {
  it("returns empty lookups and creates the patient on consent", () => {
    const state = createClinicState();
    assert.equal(lookupHospital(state, "111111111V"), null);
    assert.deepEqual(lookupPrefill(state, "111111111V"), {
      name: null,
      phone: null,
      hospital: null,
    });

    const result = submitConsent(state, { ...consentInput, nic: "111111111V" });
    assert.equal(result.created, true);
    assert.equal(state.patients.length, 1);
    assert.equal(result.patient.nic, "111111111V");
  });
});

describe("empty doctor values", () => {
  it("does not replace an existing value with an empty one", () => {
    const state = createClinicState();
    saveDoctorEncounter(state, {
      nic: "222222222V",
      name: "Keep Name",
      phone: "0710004444",
      eye: "LEFT",
      hospital: "Asiri Kandy",
    });
    const updated = saveDoctorEncounter(state, {
      nic: "222222222V",
      name: "Keep Name",
      phone: "",
      eye: null,
      hospital: "",
    });

    assert.equal(updated.phone, "0710004444");
    assert.equal(updated.hospital, "Asiri Kandy");
    assert.equal(updated.eye, "LEFT");
  });
});
