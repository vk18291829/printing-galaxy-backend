import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadFile } from '@/features/uploads/upload-file';
import { api } from '@/lib/api-client';

export type PersonKind = 'student' | 'staff';

export const ROSTER_FIELDS = [
  'name', 'fatherName', 'motherName', 'dob', 'class', 'section', 'rollNo', 'admissionNo', 'bloodGroup',
  'phone', 'address', 'route', 'session', 'employeeId', 'designation', 'department', 'qualification',
] as const;
export type RosterField = (typeof ROSTER_FIELDS)[number];

/** Fields shown for each kind, in form and table order (same as the API's export). */
export const KIND_FIELDS: Record<PersonKind, RosterField[]> = {
  student: ['name', 'fatherName', 'motherName', 'dob', 'class', 'section', 'rollNo', 'admissionNo', 'bloodGroup', 'phone', 'address', 'route', 'session'],
  staff: ['name', 'employeeId', 'designation', 'department', 'qualification', 'fatherName', 'dob', 'bloodGroup', 'phone', 'address', 'session'],
};

export type Person = { _id: string; code: string; kind: PersonKind; hasPhoto: boolean; photoUrl?: string; photoSource?: string } & Partial<
  Record<RosterField, string>
>;

export interface RosterList {
  items: Person[];
  total: number;
  withPhoto: number;
}

export interface ImportResult {
  created: number;
  updated: number;
  photos: number;
  skipped: { row: number; reason: string }[];
  unknownColumns: string[];
}

const BASE = '/institution/roster';
const keys = { list: (kind: PersonKind) => ['roster', kind] as const };

export function useRoster(kind: PersonKind) {
  return useQuery({
    queryKey: keys.list(kind),
    queryFn: async () => (await api.get<RosterList>(BASE, { params: { kind } })).data,
    // Photo links are signed for an hour; refresh well before they expire.
    staleTime: 10 * 60_000,
    refetchInterval: 30 * 60_000,
  });
}

function useRosterMutation<I, O>(fn: (input: I) => Promise<O>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: fn, onSuccess: () => queryClient.invalidateQueries({ queryKey: ['roster'] }) });
}

export const useSavePerson = () =>
  useRosterMutation(async ({ id, kind, fields }: { id?: string; kind: PersonKind; fields: Partial<Record<RosterField, string>> }) =>
    id ? (await api.patch<Person>(`${BASE}/${id}`, fields)).data : (await api.post<Person>(BASE, { kind, ...fields })).data,
  );

export const useDeletePerson = () => useRosterMutation((id: string) => api.delete(`${BASE}/${id}`));

export const useSetPhoto = () =>
  useRosterMutation(async ({ person, blob, source }: { person: Person; blob: Blob; source: 'upload' | 'camera' }) => {
    const file = new File([blob], `${person.code}.jpg`, { type: 'image/jpeg' });
    const uploaded = await uploadFile(file, { purpose: 'roster' });
    return (await api.put<Person>(`${BASE}/${person._id}/photo`, { fileId: uploaded._id, source })).data;
  });

export const useRemovePhoto = () => useRosterMutation((id: string) => api.delete(`${BASE}/${id}/photo`));

export const useImportRoster = () =>
  useRosterMutation(async ({ kind, sheet, photos }: { kind: PersonKind; sheet: File; photos?: File | null }) => {
    const [data, zip] = await Promise.all([
      uploadFile(sheet, { purpose: 'roster' }),
      photos ? uploadFile(photos, { purpose: 'roster' }) : Promise.resolve(null),
    ]);
    return (await api.post<ImportResult>(`${BASE}/import`, { kind, fileId: data._id, photosFileId: zip?._id })).data;
  });

export const rosterExportUrl = (kind: PersonKind) => `${BASE}/export.xlsx?kind=${kind}`;

export interface SectionSummary {
  name: string;
  students: number;
  withPhoto: number;
}

export interface ClassSummary {
  _id: string;
  name: string;
  sections: SectionSummary[];
  /** Students in this class with no section yet. */
  noSection: number;
  students: number;
}

export interface ClassList {
  classes: ClassSummary[];
  /** Students with no class. */
  noClass: number;
}

/** Classes with their sections, for adding students by hand. */
export function useClasses() {
  return useQuery({ queryKey: ['roster', 'classes'], queryFn: async () => (await api.get<ClassList>(`${BASE}/classes`)).data });
}

export const useCreateClass = () => useRosterMutation(async (input: { name: string; sections: string[] }) => (await api.post(`${BASE}/classes`, input)).data);
export const useAddSection = () =>
  useRosterMutation(async ({ classId, name }: { classId: string; name: string }) => (await api.post(`${BASE}/classes/${classId}/sections`, { name })).data);
export const useRemoveSection = () =>
  useRosterMutation(({ classId, name }: { classId: string; name: string }) => api.delete(`${BASE}/classes/${classId}/sections/${encodeURIComponent(name)}`));
export const useRemoveClass = () => useRosterMutation((classId: string) => api.delete(`${BASE}/classes/${classId}`));

/** In-app address of one section's page. */
export const sectionPath = (classId: string, section: string) => `/institution/students/classes/${classId}/${encodeURIComponent(section)}`;

/** Details a school's links can ask (class and section come from the link or the school's classes). */
export const FORM_FIELDS: Record<PersonKind, RosterField[]> = {
  student: ['name', 'fatherName', 'motherName', 'dob', 'rollNo', 'admissionNo', 'bloodGroup', 'phone', 'address', 'route', 'session'],
  staff: ['name', 'employeeId', 'designation', 'department', 'qualification', 'fatherName', 'dob', 'bloodGroup', 'phone', 'address', 'session'],
};

export type PhotoRule = 'required' | 'optional' | 'off';
export interface FormField {
  key: RosterField;
  required: boolean;
}
export interface RosterForm {
  kind: PersonKind;
  fields: FormField[];
  photo: PhotoRule;
  note?: string;
  /** False until the school saves its own form (a suggested form is shown until then). */
  saved: boolean;
}

export function useRosterForm(kind: PersonKind) {
  return useQuery({ queryKey: ['roster', 'form', kind], queryFn: async () => (await api.get<RosterForm>(`${BASE}/form`, { params: { kind } })).data });
}

export const useSaveRosterForm = () =>
  useRosterMutation(async (form: Omit<RosterForm, 'saved'>) => (await api.put<RosterForm>(`${BASE}/form`, form)).data);

/**
 * photos  – a teacher photographs people already on the list
 * teacher – a class teacher adds one section's students
 * self    – each student or staff member fills in their own details
 */
export type LinkMode = 'photos' | 'teacher' | 'self';

/** How long a link works, chosen when it is made. */
export const LINK_HOURS = [2, 24, 72, 168, 336, 720] as const;
