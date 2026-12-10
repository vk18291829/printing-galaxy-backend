import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { api } from '@/lib/api-client';

/** Same shape as the website's roster (backend modules/roster). */
export type PersonKind = 'student' | 'staff';

export const ROSTER_FIELDS = [
  'name', 'fatherName', 'motherName', 'dob', 'class', 'section', 'rollNo', 'admissionNo', 'bloodGroup',
  'phone', 'address', 'route', 'session', 'employeeId', 'designation', 'department', 'qualification',
] as const;
export type RosterField = (typeof ROSTER_FIELDS)[number];

export const KIND_FIELDS: Record<PersonKind, RosterField[]> = {
  student: ['name', 'fatherName', 'motherName', 'dob', 'class', 'section', 'rollNo', 'admissionNo', 'bloodGroup', 'phone', 'address', 'route', 'session'],
  staff: ['name', 'employeeId', 'designation', 'department', 'qualification', 'fatherName', 'dob', 'bloodGroup', 'phone', 'address', 'session'],
};

export const FIELD_LABELS: Record<RosterField, string> = {
  name: 'Name',
  fatherName: "Father's name",
  motherName: "Mother's name",
  dob: 'Date of birth',
  class: 'Class',
  section: 'Section',
  rollNo: 'Roll no.',
  admissionNo: 'Admission no.',
  bloodGroup: 'Blood group',
  phone: 'Phone',
  address: 'Address',
  route: 'Bus route',
  session: 'Session',
  employeeId: 'Employee ID',
  designation: 'Designation',
  department: 'Department',
  qualification: 'Qualification',
};

export type Person = { _id: string; code: string; kind: PersonKind; hasPhoto: boolean; photoUrl?: string; photoSource?: string } & Partial<
  Record<RosterField, string>
>;

export interface ImportResult {
  created: number;
  updated: number;
  photos: number;
  skipped: { row: number; reason: string }[];
  unknownColumns: string[];
}

export const rosterBase = (institutionId: string) => `/admin/institutions/${institutionId}/roster`;

export function useRoster(institutionId: string, kind: PersonKind) {
  return useQuery({
    queryKey: ['admin-roster', institutionId, kind],
    queryFn: async () => (await api.get<{ items: Person[]; total: number; withPhoto: number }>(rosterBase(institutionId), { params: { kind } })).data,
    // Photo links are signed for an hour.
    staleTime: 10 * 60_000,
    refetchInterval: 30 * 60_000,
  });
}

async function upload(file: File) {
  const { data: presign } = await api.post<{ fileId: string; uploadUrl: string; headers: Record<string, string> }>('/uploads/presign', {
    fileName: file.name,
    mimeType: file.type || (file.name.endsWith('.csv') ? 'text/csv' : 'application/octet-stream'),
    size: file.size,
    purpose: 'roster',
  });
  await axios.put(presign.uploadUrl, file, { headers: presign.headers });
  await api.post(`/uploads/${presign.fileId}/complete`);
  return presign.fileId;
}

export function useRosterActions(institutionId: string) {
  const queryClient = useQueryClient();
  const base = rosterBase(institutionId);
  const done = { onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin-roster', institutionId] }) };
  return {
    save: useMutation({
      mutationFn: async ({ id, kind, fields }: { id?: string; kind: PersonKind; fields: Partial<Record<RosterField, string>> }) =>
        id ? (await api.patch<Person>(`${base}/${id}`, fields)).data : (await api.post<Person>(base, { kind, ...fields })).data,
      ...done,
    }),
    remove: useMutation({ mutationFn: (id: string) => api.delete(`${base}/${id}`), ...done }),
    setPhoto: useMutation({
      mutationFn: async ({ person, blob, source }: { person: Person; blob: Blob; source: 'upload' | 'camera' }) => {
        const fileId = await upload(new File([blob], `${person.code}.jpg`, { type: 'image/jpeg' }));
        return (await api.put<Person>(`${base}/${person._id}/photo`, { fileId, source })).data;
      },
      ...done,
    }),
    importSheet: useMutation({
      mutationFn: async ({ kind, sheet, photos }: { kind: PersonKind; sheet: File; photos?: File | null }) => {
        const [fileId, photosFileId] = await Promise.all([upload(sheet), photos ? upload(photos) : Promise.resolve(undefined)]);
        return (await api.post<ImportResult>(`${base}/import`, { kind, fileId, photosFileId })).data;
      },
      ...done,
    }),
  };
}

/* ── Classes, the details form and links (same API as the school's own) ── */

export interface ClassSummary {
  _id: string;
  name: string;
  sections: { name: string; students: number; withPhoto: number }[];
  noSection: number;
  students: number;
}

export const FORM_FIELDS: Record<PersonKind, RosterField[]> = {
  student: ['name', 'fatherName', 'motherName', 'dob', 'rollNo', 'admissionNo', 'bloodGroup', 'phone', 'address', 'route', 'session'],
  staff: ['name', 'employeeId', 'designation', 'department', 'qualification', 'fatherName', 'dob', 'bloodGroup', 'phone', 'address', 'session'],
};
export type PhotoRule = 'required' | 'optional' | 'off';
export interface RosterForm {
  kind: PersonKind;
  fields: { key: RosterField; required: boolean }[];
  photo: PhotoRule;
  note?: string;
  saved: boolean;
}

export type LinkMode = 'photos' | 'teacher' | 'self';
export interface RosterLink {
  _id: string;
  kind: PersonKind;
  label: string;
  mode?: LinkMode;
  class?: string;
  section?: string;
  expiresAt: string;
  photosTaken: number;
  peopleAdded?: number;
  token?: string;
}
export const LINK_HOURS = [2, 24, 72, 168, 336, 720] as const;

export function useRosterSetup(institutionId: string, kind: PersonKind) {
  const base = rosterBase(institutionId);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin-roster', institutionId] });
  const done = { onSuccess: refresh };
  return {
    classes: useQuery({
      queryKey: ['admin-roster', institutionId, 'classes'],
      queryFn: async () => (await api.get<{ classes: ClassSummary[]; noClass: number }>(`${base}/classes`)).data,
    }),
    form: useQuery({ queryKey: ['admin-roster', institutionId, 'form', kind], queryFn: async () => (await api.get<RosterForm>(`${base}/form`, { params: { kind } })).data }),
    links: useQuery({ queryKey: ['admin-roster', institutionId, 'links'], queryFn: async () => (await api.get<RosterLink[]>(`${base}/links`)).data }),
    saveForm: useMutation({ mutationFn: async (form: Omit<RosterForm, 'saved'>) => (await api.put<RosterForm>(`${base}/form`, form)).data, ...done }),
    createClass: useMutation({ mutationFn: (input: { name: string; sections: string[] }) => api.post(`${base}/classes`, input), ...done }),
    addSection: useMutation({ mutationFn: ({ classId, name }: { classId: string; name: string }) => api.post(`${base}/classes/${classId}/sections`, { name }), ...done }),
    removeSection: useMutation({
      mutationFn: ({ classId, name }: { classId: string; name: string }) => api.delete(`${base}/classes/${classId}/sections/${encodeURIComponent(name)}`),
      ...done,
    }),
    removeClass: useMutation({ mutationFn: (classId: string) => api.delete(`${base}/classes/${classId}`), ...done }),
    createLink: useMutation({
      mutationFn: async (input: { kind: PersonKind; class?: string; section?: string; mode: LinkMode; hours: number }) => (await api.post<RosterLink>(`${base}/links`, input)).data,
      ...done,
    }),
    revokeLink: useMutation({ mutationFn: (linkId: string) => api.delete(`${base}/links/${linkId}`), ...done }),
  };
}
