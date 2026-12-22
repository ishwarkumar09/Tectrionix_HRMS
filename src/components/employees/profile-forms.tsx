"use client";

import { FormEvent, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  requestProfileCorrectionAction,
  updateFinancialProfileAction,
  updatePersonalProfileAction,
  updateProfessionalProfileAction,
} from "@/actions/employees/profile";
import { Button } from "@/components/ui/button";
import { Field, FormError, FormSuccess, Input, Select, Textarea } from "@/components/ui/field";
import { GENDER_OPTIONS, PROFILE_CORRECTION_FIELDS } from "@/lib/hrms-constants";
import { genderLabel, profileCorrectionFieldLabel } from "@/lib/status-labels";

export function PersonalProfileForm({
  employeeId,
  defaults,
}: {
  employeeId: string;
  defaults: {
    dateOfBirth: string;
    gender: string;
    personalEmail: string;
    addressLine1: string;
    addressLine2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
    nationality: string;
    emergencyContactName: string;
    emergencyContactPhone: string;
    emergencyContactRelation: string;
  };
}) {
  return (
    <ProfileForm
      title="Personal information"
      onSubmit={(formData) => updatePersonalProfileAction(employeeId, formData)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Date of birth" htmlFor="dateOfBirth">
          <Input id="dateOfBirth" name="dateOfBirth" type="date" defaultValue={defaults.dateOfBirth} />
        </Field>
        <Field
          label="Gender"
          htmlFor="gender"
          hint="Optional. Leave blank if you prefer not to record it."
        >
          <Select id="gender" name="gender" defaultValue={defaults.gender}>
            <option value="">Not recorded</option>
            {GENDER_OPTIONS.map((value) => (
              <option key={value} value={value}>
                {genderLabel(value)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Personal email" htmlFor="personalEmail">
          <Input id="personalEmail" name="personalEmail" type="email" defaultValue={defaults.personalEmail} />
        </Field>
        <Field label="Nationality" htmlFor="nationality">
          <Input id="nationality" name="nationality" defaultValue={defaults.nationality} />
        </Field>
        <Field label="Address line 1" htmlFor="addressLine1">
          <Input id="addressLine1" name="addressLine1" defaultValue={defaults.addressLine1} />
        </Field>
        <Field label="Address line 2" htmlFor="addressLine2">
          <Input id="addressLine2" name="addressLine2" defaultValue={defaults.addressLine2} />
        </Field>
        <Field label="City" htmlFor="city">
          <Input id="city" name="city" defaultValue={defaults.city} />
        </Field>
        <Field label="State" htmlFor="state">
          <Input id="state" name="state" defaultValue={defaults.state} />
        </Field>
        <Field label="Postal code" htmlFor="postalCode">
          <Input id="postalCode" name="postalCode" defaultValue={defaults.postalCode} />
        </Field>
        <Field label="Country" htmlFor="country">
          <Input id="country" name="country" defaultValue={defaults.country} />
        </Field>
        <Field label="Emergency contact" htmlFor="emergencyContactName">
          <Input
            id="emergencyContactName"
            name="emergencyContactName"
            defaultValue={defaults.emergencyContactName}
          />
        </Field>
        <Field label="Emergency phone" htmlFor="emergencyContactPhone">
          <Input
            id="emergencyContactPhone"
            name="emergencyContactPhone"
            defaultValue={defaults.emergencyContactPhone}
          />
        </Field>
        <Field label="Emergency relationship" htmlFor="emergencyContactRelation">
          <Input
            id="emergencyContactRelation"
            name="emergencyContactRelation"
            defaultValue={defaults.emergencyContactRelation}
          />
        </Field>
      </div>
    </ProfileForm>
  );
}

export function ProfessionalProfileForm({
  employeeId,
  defaults,
}: {
  employeeId: string;
  defaults: {
    skills: string;
    qualifications: string;
    certifications: string;
    languages: string;
    previousExperience: string;
    jobDescription: string;
    professionalInterests: string;
  };
}) {
  return (
    <ProfileForm
      title="Professional information"
      onSubmit={(formData) => updateProfessionalProfileAction(employeeId, formData)}
    >
      <Field label="Skills" htmlFor="skills" hint="Comma-separated">
        <Input id="skills" name="skills" defaultValue={defaults.skills} />
      </Field>
      <Field label="Qualifications" htmlFor="qualifications" hint="Comma-separated">
        <Input id="qualifications" name="qualifications" defaultValue={defaults.qualifications} />
      </Field>
      <Field label="Certifications" htmlFor="certifications" hint="Comma-separated">
        <Input id="certifications" name="certifications" defaultValue={defaults.certifications} />
      </Field>
      <Field label="Languages" htmlFor="languages" hint="Comma-separated">
        <Input id="languages" name="languages" defaultValue={defaults.languages} />
      </Field>
      <Field label="Previous experience" htmlFor="previousExperience">
        <Textarea id="previousExperience" name="previousExperience" defaultValue={defaults.previousExperience} />
      </Field>
      <Field label="Job description" htmlFor="jobDescription">
        <Textarea id="jobDescription" name="jobDescription" defaultValue={defaults.jobDescription} />
      </Field>
      <Field label="Professional interests" htmlFor="professionalInterests">
        <Textarea
          id="professionalInterests"
          name="professionalInterests"
          defaultValue={defaults.professionalInterests}
        />
      </Field>
    </ProfileForm>
  );
}

export function FinancialProfileForm({
  employeeId,
  defaults,
}: {
  employeeId: string;
  defaults: {
    bankName: string;
    accountHolderName: string;
    accountNumber: string;
    ifscCode: string;
    panNumber: string;
    taxRegime: string;
  };
}) {
  return (
    <ProfileForm
      title="Financial and statutory information"
      onSubmit={(formData) => updateFinancialProfileAction(employeeId, formData)}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bank name" htmlFor="bankName">
          <Input id="bankName" name="bankName" defaultValue={defaults.bankName} />
        </Field>
        <Field label="Account holder" htmlFor="accountHolderName">
          <Input
            id="accountHolderName"
            name="accountHolderName"
            defaultValue={defaults.accountHolderName}
          />
        </Field>
        <Field label="Account number" htmlFor="accountNumber">
          <Input id="accountNumber" name="accountNumber" defaultValue={defaults.accountNumber} />
        </Field>
        <Field label="IFSC" htmlFor="ifscCode">
          <Input id="ifscCode" name="ifscCode" defaultValue={defaults.ifscCode} />
        </Field>
        <Field label="PAN" htmlFor="panNumber">
          <Input id="panNumber" name="panNumber" defaultValue={defaults.panNumber} />
        </Field>
        <Field label="Tax regime" htmlFor="taxRegime">
          <Input id="taxRegime" name="taxRegime" defaultValue={defaults.taxRegime} />
        </Field>
      </div>
    </ProfileForm>
  );
}

export function ProfileCorrectionForm() {
  return (
    <ProfileForm title="Request a profile correction" onSubmit={requestProfileCorrectionAction}>
      <Field label="Field" htmlFor="fieldName" required>
        <Select id="fieldName" name="fieldName" required defaultValue="phone">
          {PROFILE_CORRECTION_FIELDS.map((field) => (
            <option key={field} value={field}>
              {profileCorrectionFieldLabel(field)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Requested value" htmlFor="requestedValue" required>
        <Input id="requestedValue" name="requestedValue" required />
      </Field>
      <Field label="Reason" htmlFor="reason" required>
        <Textarea id="reason" name="reason" required />
      </Field>
    </ProfileForm>
  );
}

function ProfileForm({
  title,
  onSubmit,
  children,
}: {
  title: string;
  onSubmit: (formData: FormData) => Promise<{ success: boolean; error?: string }>;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await onSubmit(formData);
      if (!result.success) {
        setError(result.error ?? "Unable to save.");
        return;
      }
      setMessage("Saved.");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-sm font-medium text-muted">{title}</h2>
      {children}
      <FormError message={error} />
      <FormSuccess message={message} />
      <Button type="submit" loading={pending}>
        {pending ? "Saving..." : "Save"}
      </Button>
    </form>
  );
}
