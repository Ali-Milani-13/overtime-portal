"use client";

import {
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";

import MainButton from "@/components/button";
import TextField from "@/components/ui/text-field";
import SelectField from "@/components/ui/select-field";
import SearchableSelect from "@/components/ui/searchable-select";
import JalaliDatePicker from "@/components/ui/jalali-date-picker";
import { useToast } from "@/components/ui/toast";
import { useI18n } from "@/context/language-context";

import { api } from "@/libs/api/services";

import {
  unwrapPage,
  type CreateEmployeePayload,
  type Employee,
  type Position,
  type ThirdDepartment,
} from "@/libs/api/types";

import { dateToJalali, toIsoDateString } from "@/libs/utils/jalali";

import {
  EDUCATION_LEVEL_OPTIONS,
  EMPLOYMENT_STATUS_OPTIONS,
  GENDER_OPTIONS,
  MARITAL_STATUS_OPTIONS,
  OFFICIAL_RANK_OPTIONS,
  POSITION_LEVEL_OPTIONS,
  VETERAN_RELATION_OPTIONS,
  VETERAN_STATUS_OPTIONS,
} from "@/libs/enums/employee-labels";

export interface EmployeeFormPayload
  extends CreateEmployeePayload {
  workLocation?: string | null;
}

interface EmployeeFormProps {
  initialData?: Employee | null;
  submitText?: string;
  wizardStep?: 0 | 1;
  onWizardStepChange?: (step: 0 | 1) => void;

  onSubmit: (
    payload: EmployeeFormPayload
  ) => Promise<void>;
}

interface FormState {
  firstName: string;
  lastName: string;

  nationalCode: string;

  personalCode: string;

  mobile: string;

  gender: number;

  birthDate: Date | null;

  childrenCount: string;

  emolymentStatus: number;
  employmentType: string;

  educationLevel: number;

  officialRank: string;

  maritalStatus: number;

  positionLevel: string;

  veteranStatus: string;

  veteranRelation: string;

  hireDate: Date | null;

  overtimeHourlyRate: string;

  monthlyOvertimeQuota: string;

  assignedPositionId: string;

  officialPositionId: string;

  assignedDepartmentId: string;

  officialDepartmentId: string;

  workLocation: string;
}

const EMPTY_FORM: FormState = {
  firstName: "",
  lastName: "",

  nationalCode: "",

  personalCode: "",

  mobile: "",

  gender: 0,

  birthDate: null,

  childrenCount: "0",

  emolymentStatus: 0,
  employmentType: "",

  educationLevel: 2,

  officialRank: "0",

  maritalStatus: 0,

  positionLevel: "1",

  veteranStatus: "",

  veteranRelation: "",

  hireDate: null,

  overtimeHourlyRate: "0",

  monthlyOvertimeQuota: "60",

  assignedPositionId: "",

  officialPositionId: "",

  assignedDepartmentId: "",

  officialDepartmentId: "",

  workLocation: "",
};

function toFormState(
  employee: Employee
): FormState {
  return {
    firstName:
      employee.firstName ?? "",

    lastName:
      employee.lastName ?? "",

    nationalCode:
      employee.nationalCode ?? "",

    personalCode:
      String(
        employee.personalCode ?? ""
      ),

    mobile:
      employee.mobile ?? "",

    gender:
      employee.gender ?? 0,

    birthDate:
      employee.birthDate
        ? new Date(employee.birthDate)
        : null,

    childrenCount:
      String(
        employee.childrenCount ?? 0
      ),

    emolymentStatus:
      employee.emolymentStatus ?? 0,
    employmentType: employee.employmentType ?? "",

    educationLevel:
      employee.educationLevel ?? 2,

    officialRank:
      String(
        employee.officialRank ?? 0
      ),

    maritalStatus:
      employee.maritalStatus ?? 0,

    positionLevel:
      String(
        employee.positionLevel ?? 1
      ),

    veteranStatus:
      employee.veteranStatus === null ||
      employee.veteranStatus === undefined
        ? ""
        : String(
            employee.veteranStatus
          ),

    veteranRelation:
      employee.veteranRelation === null ||
      employee.veteranRelation === undefined
        ? ""
        : String(
            employee.veteranRelation
          ),

    hireDate:
      employee.hireDate
        ? new Date(employee.hireDate)
        : null,

    overtimeHourlyRate:
      String(
        employee.overtimeHourlyRate ??
          0
      ),

    monthlyOvertimeQuota:
      String(
        employee.monthlyOvertimeQuota ??
          60
      ),


    assignedPositionId:
      employee.assignedPositionId ?? "",

    officialPositionId:
      employee.officialPositionId ?? "",

    assignedDepartmentId:
      employee.assignedDepartmentId ??
      "",

    officialDepartmentId:
      employee.officialDepartmentId ??
      "",

    workLocation:
      employee.workLocation ?? "",
  };
}

function FormSection({
  title,
  children,
  hidden = false,
}: {
  title: string;
  hidden?: boolean;
  children: ReactNode;
}) {
  const { tx } = useI18n();
  return (
    <section hidden={hidden} className="ui-form-section rounded-2xl border border-gray-200 bg-white p-6 shadow-sm">
      <h2 className="mb-6 text-sm font-black text-gray-800">
        {tx(title)}
      </h2>

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {children}
      </div>
    </section>
  );
}

const toEnglishDigits = (
  value: string
): string =>
  value.replace(/[0-9]/g, digit => String(digit.charCodeAt(0) - 0x0660)).replace(
    /[0-9]/g,
    (digit) =>
      "0123456789"
        .indexOf(digit)
        .toString()
  );

const digitsOnly = (
  value: string
): string =>
  toEnglishDigits(value).replace(
    /\D/g,
    ""
  );

export default function EmployeeForm({
  initialData,
  submitText = "Save",
  onSubmit,
  wizardStep,
  onWizardStepChange,
}: EmployeeFormProps) {
  const toast = useToast();

  const [form, setForm] =
    useState<FormState>(
      initialData
        ? toFormState(initialData)
        : EMPTY_FORM
    );

  const [positions, setPositions] =
    useState<Position[]>([]);

  const [
    departments,
    setDepartments,
  ] =
    useState<ThirdDepartment[]>([]);

  const [errors, setErrors] =
    useState<Record<string, string>>(
      {}
    );

  const [saving, setSaving] =
    useState(false);
  const [saveError, setSaveError] = useState("");

  const [
    baseLoading,
    setBaseLoading,
  ] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.all([
      api.positions.getAll({
        pageSize: 500,
      }),

      api.thirdDepartments.getAll({
        pageSize: 500,
      }),
    ])
      .then(
        ([
          positionResult,
          departmentResult,
        ]) => {
          if (cancelled) return;

          setPositions(
            unwrapPage(
              positionResult
            )
          );

          setDepartments(
            unwrapPage(
              departmentResult
            )
          );

          setBaseLoading(false);
        }
      )
      .catch((cause: Error) => {
        if (!cancelled) {
          toast.error(
            cause.message ||
              "Could not load reference data (positions and units)."
          );
        }

        setBaseLoading(false);
      });

    return () => {
      cancelled = true;
    };

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = <
    K extends keyof FormState
  >(
    key: K,
    value: FormState[K]
  ) => {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));

    setErrors((current) => {
      if (!current[key as string]) {
        return current;
      }

      const next = {
        ...current,
      };

      delete next[key as string];

      return next;
    });
  };

  const validate =
    (): Record<string, string> => {
      const result: Record<
        string,
        string
      > = {};

      if (!form.firstName.trim()) {
        result.firstName =
          "First name is required.";
      }

      if (!form.lastName.trim()) {
        result.lastName =
          "Last name is required.";
      }

      if (!/^[A-Za-z0-9]{4,20}$/.test(form.nationalCode.trim())) {
        result.nationalCode = "Employee reference must be 4–20 letters or digits.";
      }

      if (
        !/^\d+$/.test(
          form.personalCode.trim()
        ) ||
        Number(
          form.personalCode
        ) <= 0 || Number(form.personalCode) > 999999999999
      ) {
        result.personalCode =
          "Employee number must be a number greater than zero.";
      }

      if (form.mobile.trim() && !/^\+?[0-9][0-9 \-]{6,20}$/.test(form.mobile.trim())) {
        result.mobile = "Phone is optional. Use digits and a country code, or leave it blank.";
      }

      if (!form.birthDate) {
        result.birthDate =
          "Date of birth is required.";
      }

      if (
        !form.assignedPositionId
      ) {
        result.assignedPositionId =
          "Assigned position is required.";
      }

      if (
        !form.officialPositionId
      ) {
        result.officialPositionId =
          "Official position is required.";
      }

      if (
        !form.officialDepartmentId
      ) {
        result.officialDepartmentId =
          "Official unit is required.";
      }

      if (!form.hireDate) {
        result.hireDate =
          "Hire date is required.";
      }

      return result;
    };

  const handleSubmit = async (
    event: FormEvent
  ) => {
    event.preventDefault();

    const allErrors = validate();
    const identityKeys = new Set(["firstName", "lastName", "nationalCode", "personalCode", "mobile", "birthDate", "hireDate"]);
    const nextErrors = wizardStep === 0
      ? Object.fromEntries(Object.entries(allErrors).filter(([key]) => identityKeys.has(key)))
      : allErrors;

    setErrors(nextErrors);

    if (
      Object.keys(nextErrors)
        .length > 0
    ) {
      toast.error("Please correct the errors in the form.");
      if (wizardStep === 1 && Object.keys(nextErrors).some(key => identityKeys.has(key)))
        onWizardStepChange?.(0);

      return;
    }

    if (wizardStep === 0) { onWizardStepChange?.(1); return; }

    const birthJalali =
      form.birthDate
        ? dateToJalali(
            form.birthDate
          )
        : null;

    const payload: EmployeeFormPayload =
      {
        firstName:
          form.firstName.trim(),

        lastName:
          form.lastName.trim(),

        nationalCode:
          form.nationalCode.trim(),

        personalCode:
          Number(
            form.personalCode
          ),

        mobile:
          form.mobile.trim(),

        gender:
          form.gender,

        birthDate:
          form.birthDate
            ? `${toIsoDateString(form.birthDate)}T00:00:00`
            : "",

        // MonthsEnum is zero-based: January = 0, December = 11.
        birthMonth:
          birthJalali
            ? birthJalali.jm - 1
            : 0,

        birthYear:
          birthJalali?.jy ?? 0,

        childrenCount:
          Number(
            form.childrenCount
          ) || 0,

        emolymentStatus:
          form.emolymentStatus,

        educationLevel:
          form.educationLevel,

        officialRank:
          Number(
            form.officialRank
          ),

        maritalStatus:
          form.maritalStatus,

        positionLevel:
          Number(
            form.positionLevel
          ),

        veteranStatus:
          form.veteranStatus === ""
            ? null
            : Number(
                form.veteranStatus
              ),

        veteranRelation:
          form.veteranRelation === ""
            ? null
            : Number(
                form.veteranRelation
              ),

        hireDate:
          form.hireDate
            ? `${toIsoDateString(form.hireDate)}T00:00:00`
            : "",

        overtimeHourlyRate:
          Number(
            form.overtimeHourlyRate
          ) || 0,

        monthlyOvertimeQuota:
          Number(
            form.monthlyOvertimeQuota
          ) || 0,

        // Personnel edits retain the existing ceiling. Its dedicated control
        // uses the quota endpoint separately from the personnel form.
        monthlyOvertimeAmountQuota: initialData?.monthlyOvertimeAmountQuota ?? 0,

        assignedPositionId:
          form.assignedPositionId,

        officialPositionId:
          form.officialPositionId,

        assignedDepartmentId:
          form.assignedDepartmentId || null,

        officialDepartmentId:
          form.officialDepartmentId,

        employmentType: form.employmentType.trim() || null,
        workLocation:
          form.workLocation.trim() ===
          ""
            ? null
            : form.workLocation.trim(),
        isActive: initialData?.isActive ?? true,
      };

    setSaving(true);
    setSaveError("");

    try {
      await onSubmit(payload);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : "Could not save the record.");
    } finally {
      setSaving(false);
    }
  };

  const positionOptions =
    positions.map(
      (position) => ({
        value:
          position.id,

        label:
          position.positionName,
      })
    );

  const departmentOptions =
    departments.map(
      (department) => ({
        value:
          department.id,

        label:
          department.thirdDepartmentName,
      })
    );

  const toOptions = (
    options: {
      value: number;
      label: string;
    }[]
  ) =>
    options.map(
      (option) => ({
        value:
          String(
            option.value
          ),

        label:
          option.label,
      })
    );

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="flex flex-col gap-8"
    >
      <FormSection title="Personal details" hidden={wizardStep !== undefined && wizardStep !== 0}>
        <TextField
          label="First name"
          name="firstName"
          required
          value={form.firstName}
          error={errors.firstName}
          onChange={(event) =>
            setField(
              "firstName",
              event.target.value
            )
          }
        />

        <TextField
          label="Last name"
          name="lastName"
          required
          value={form.lastName}
          error={errors.lastName}
          onChange={(event) =>
            setField(
              "lastName",
              event.target.value
            )
          }
        />

        <TextField
          label="Employee reference"
          name="nationalCode"
          dir="ltr"
          required
          inputMode="text"
          maxLength={20}
          value={
            form.nationalCode
          }
          error={
            errors.nationalCode
          }
          placeholder="EMP0001"
          onChange={(event) =>
            setField(
              "nationalCode",
              event.target.value.trim()
            )
          }
        />

        <TextField
          label="Employee number"
          name="personalCode"
          dir="ltr"
          required
          inputMode="numeric"
          value={
            form.personalCode
          }
          error={
            errors.personalCode
          }
          onChange={(event) =>
            setField(
              "personalCode",
              digitsOnly(
                event.target.value
              )
            )
          }
        />

        <TextField
          label="Phone (optional)"
          name="mobile"
          dir="ltr"
          inputMode="tel"
          autoComplete="tel"
          value={form.mobile}
          error={errors.mobile}
          placeholder="+32 470 12 34 56"
          onChange={(event) =>
            setField(
              "mobile",
              event.target.value
            )
          }
        />

        <SelectField
          label="Gender"
          name="gender"
          value={String(
            form.gender
          )}
          options={toOptions(
            GENDER_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "gender",
              Number(
                event.target.value
              )
            )
          }
        />

        <SelectField
          label="Marital status"
          name="maritalStatus"
          value={String(
            form.maritalStatus
          )}
          options={toOptions(
            MARITAL_STATUS_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "maritalStatus",
              Number(
                event.target.value
              )
            )
          }
        />

        <TextField
          label="Number of children"
          name="childrenCount"
          dir="ltr"
          inputMode="numeric"
          value={
            form.childrenCount
          }
          onChange={(event) =>
            setField(
              "childrenCount",
              digitsOnly(
                event.target.value
              )
            )
          }
        />
      </FormSection>

      <FormSection title="Dates" hidden={wizardStep !== undefined && wizardStep !== 0}>
        <JalaliDatePicker
          label="Date of birth"
          name="birthDate"
          required
          value={
            form.birthDate
          }
          error={
            errors.birthDate
          }
          maxDate={new Date()}
          hint="Month and year of birth are calculated automatically from this date."
          onChange={(date) =>
            setField(
              "birthDate",
              date
            )
          }
        />

        <JalaliDatePicker
          label="Hire date"
          name="hireDate"
          required
          value={form.hireDate}
          error={errors.hireDate}
          onChange={(date) =>
            setField(
              "hireDate",
              date
            )
          }
        />
      </FormSection>

      <FormSection title="Employment and education" hidden={wizardStep !== undefined && wizardStep !== 1}>
        <TextField
          label="Employment type (as in the Excel list)"
          name="employmentType"
          maxLength={120}
          value={form.employmentType}
          onChange={(event) => setField("employmentType", event.target.value)}
          placeholder="e.g. permanent, fixed-term or agency"
        />
        <SelectField
          label="Employment status"
          name="emolymentStatus"
          value={String(
            form.emolymentStatus
          )}
          options={toOptions(
            EMPLOYMENT_STATUS_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "emolymentStatus",
              Number(
                event.target.value
              )
            )
          }
        />

        <SelectField
          label="Education level"
          name="educationLevel"
          value={String(
            form.educationLevel
          )}
          options={toOptions(
            EDUCATION_LEVEL_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "educationLevel",
              Number(
                event.target.value
              )
            )
          }
        />

        <SelectField
          label="Official rank"
          name="officialRank"
          value={
            form.officialRank
          }
          options={toOptions(
            OFFICIAL_RANK_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "officialRank",
              event.target.value
            )
          }
        />

        <SelectField
          label="Position level"
          name="positionLevel"
          value={
            form.positionLevel
          }
          options={toOptions(
            POSITION_LEVEL_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "positionLevel",
              event.target.value
            )
          }
        />

        <SelectField
          label="Service recognition"
          name="veteranStatus"
          value={
            form.veteranStatus
          }
          placeholder="Select"
          options={toOptions(
            VETERAN_STATUS_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "veteranStatus",
              event.target.value
            )
          }
        />

        <SelectField
          label="Service recognition relationship"
          name="veteranRelation"
          value={
            form.veteranRelation
          }
          placeholder="Select"
          options={toOptions(
            VETERAN_RELATION_OPTIONS
          )}
          onChange={(event) =>
            setField(
              "veteranRelation",
              event.target.value
            )
          }
        />
      </FormSection>

      <FormSection title="Position and unit" hidden={wizardStep !== undefined && wizardStep !== 1}>
        <SelectField
          label="Assigned position"
          name="assignedPositionId"
          required
          value={
            form.assignedPositionId
          }
          error={
            errors.assignedPositionId
          }
          placeholder={
            baseLoading
              ? "Loading positions..."
              : "Select a position"
          }
          options={
            positionOptions
          }
          onChange={(event) =>
            setField(
              "assignedPositionId",
              event.target.value
            )
          }
        />

        <SelectField
          label="Official position"
          name="officialPositionId"
          required
          value={
            form.officialPositionId
          }
          error={
            errors.officialPositionId
          }
          placeholder={
            baseLoading
              ? "Loading positions..."
              : "Select a position"
          }
          options={
            positionOptions
          }
          onChange={(event) =>
            setField(
              "officialPositionId",
              event.target.value
            )
          }
        />

        <SearchableSelect
          label="Assigned unit"
          name="assignedDepartmentId"
          value={
            form.assignedDepartmentId
          }
          error={
            errors.assignedDepartmentId
          }
          placeholder={
            baseLoading
              ? "Loading units..."
              : "Select a unit"
          }
          options={
            departmentOptions
          }
          disabled={baseLoading || saving}
          onChange={(value) =>
            setField(
              "assignedDepartmentId",
              value
            )
          }
        />

        <SearchableSelect
          label="Official unit"
          name="officialDepartmentId"
          required
          value={
            form.officialDepartmentId
          }
          error={
            errors.officialDepartmentId
          }
          placeholder={
            baseLoading
              ? "Loading units..."
              : "Select a unit"
          }
          options={
            departmentOptions
          }
          disabled={baseLoading || saving}
          onChange={(value) =>
            setField(
              "officialDepartmentId",
              value
            )
          }
        />

        <TextField
          label="Place of work (optional)"
          name="workLocation"
          maxLength={200}
          value={
            form.workLocation
          }
          onChange={(event) =>
            setField(
              "workLocation",
              event.target.value
            )
          }
        />
      </FormSection>

      <FormSection title="Overtime settings" hidden={wizardStep !== undefined && wizardStep !== 1}>
        <TextField
          label="Monthly overtime cap"
          name="monthlyOvertimeQuota"
          disabled
          dir="ltr"
          inputMode="numeric"
          hint="To set or change the hours cap, use the overtime levels panel. This value comes from the level chosen by HR."
          value={
            form.monthlyOvertimeQuota
          }
          onChange={(event) =>
            setField(
              "monthlyOvertimeQuota",
              digitsOnly(
                event.target.value
              )
            )
          }
        />
      </FormSection>

      {saveError && <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{saveError}</p>}
      <div className="flex justify-end gap-3">
        {wizardStep === 1 && <MainButton type="button" text="Previous step" variant="outline" onClick={() => onWizardStepChange?.(0)} />}
        <MainButton
          type="submit"
          text={
            saving
              ? "Saving..."
              : wizardStep === 0 ? "Continue: employment details" : submitText
          }
          disabled={
            saving ||
            baseLoading
          }
        />
      </div>
    </form>
  );
}
