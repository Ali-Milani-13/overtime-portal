export interface LabelOption {
  value: number;
  label: string;
}

export const GENDER_OPTIONS: LabelOption[] = [
  { value: 0, label: "Male" },
  { value: 1, label: "Female" },
];

export const MARITAL_STATUS_OPTIONS: LabelOption[] = [
  { value: 0, label: "Single" },
  { value: 1, label: "Married" },
  { value: 2, label: "With dependants" },
];

export const EDUCATION_LEVEL_OPTIONS: LabelOption[] = [
  { value: 0, label: "No formal qualification" },
  { value: 1, label: "Below secondary" },
  { value: 2, label: "Secondary diploma" },
  { value: 3, label: "Higher diploma" },
  { value: 4, label: "Bachelor's degree" },
  { value: 5, label: "Master's degree" },
  { value: 6, label: "Doctorate" },
  { value: 7, label: "Professional doctorate" },
];

// Compatibility name used by an older workflow component.
export const EDUCATION_OPTIONS =
  EDUCATION_LEVEL_OPTIONS;

export const EMPLOYMENT_STATUS_OPTIONS: LabelOption[] = [
  { value: 0, label: "In service" },
  { value: 1, label: "In service, over 30 years" },
  { value: 2, label: "Seconded in" },
  {
    value: 3,
    label: "Seconded out, post retained",
  },
  {
    value: 4,
    label: "Seconded out, post not retained",
  },
  { value: 5, label: "Unpaid leave" },
  { value: 6, label: "End of service obligation" },
  { value: 7, label: "Retired" },
  {
    value: 8,
    label: "Permanent transfer",
  },
  { value: 9, label: "Deceased" },
  { value: 10, label: "Buy-out of service" },
  { value: 11, label: "Left employment" },
  { value: 12, label: "Secondment ended" },
  { value: 13, label: "Contract ended" },
  { value: 14, label: "Resigned" },
  { value: 15, label: "Suspended" },
];

export const OFFICIAL_RANK_OPTIONS: LabelOption[] = [
  { value: 0, label: "Entry" },
  { value: 1, label: "Foundation" },
  { value: 2, label: "Senior" },
  { value: 3, label: "Expert" },
  { value: 4, label: "Principal" },
  { value: 5, label: "Non-academic, skilled" },
];

export const POSITION_LEVEL_OPTIONS: LabelOption[] = [
  { value: 0, label: "Associate specialist" },
  { value: 1, label: "Specialist" },
  { value: 2, label: "Senior specialist" },
  { value: 3, label: "Head of unit" },
  { value: 4, label: "Team lead" },
  { value: 5, label: "Deputy director" },
  { value: 6, label: "Director" },
  { value: 7, label: "Deputy" },
  { value: 8, label: "Chief executive" },
];

export const VETERAN_STATUS_OPTIONS: LabelOption[] = [
  { value: 0, label: "None" },
  { value: 1, label: "Service member" },
  { value: 2, label: "Veteran" },
  { value: 3, label: "Veteran" },
  { value: 4, label: "Veteran" },
  { value: 5, label: "Veteran" },
  { value: 6, label: "Veteran" },
  { value: 7, label: "Veteran" },
  { value: 8, label: "Family member" },
  { value: 9, label: "Service member" },
  { value: 10, label: "Veteran" },
  { value: 11, label: "Veteran and service member" },
];

export const VETERAN_RELATION_OPTIONS: LabelOption[] = [
  { value: 0, label: "None" },
  { value: 1, label: "Spouse" },
  { value: 2, label: "Child" },
  { value: 3, label: "Parent" },
  { value: 4, label: "Parent" },
  { value: 5, label: "Sibling" },
  { value: 6, label: "Sibling" },
  { value: 7, label: "Spouse of a veteran" },
  { value: 8, label: "Child of a veteran" },
  { value: 9, label: "Child of a veteran" },
  { value: 10, label: "Spouse of a veteran" },
  { value: 11, label: "Child of a veteran" },
  { value: 12, label: "Child of a veteran" },
  { value: 13, label: "Spouse of a service member" },
  { value: 14, label: "Child of a service member" },
  { value: 15, label: "Spouse of a veteran" },
  { value: 16, label: "Child of a veteran" },
  { value: 17, label: "Spouse of a service member" },
  { value: 18, label: "Child of a service member" },
];

export function labelFor(
  options: LabelOption[],
  value: number | null | undefined
): string {
  if (
    value === null ||
    value === undefined
  ) {
    return "-";
  }

  const found =
    options.find(
      (option) =>
        option.value === value
    );

  return found
    ? found.label
    : `Value ${value.toLocaleString("en-GB")}`;
}
