import { apiRequest } from './apiClient'

export type LateAlert = {
  lectureId: string
  subject: string
  classroomId: string
  classroomName: string
  scheduledStartTime: string
  delayMinutes: number
  lateAlertStatus: 'active'
}

export type ArrivalVerification = {
  success: true
  message: string
  lectureId: string
  actualArrivalTime: string
  delayMinutes: number
  arrivalVerified: true
  lateAlertStatus: 'resolved'
}

export async function getActiveLateAlerts() {
  return apiRequest<{ success: true; alerts: LateAlert[] }>('/teacher/late-alerts')
}

export async function verifyLateArrival(lectureId: string, token: string) {
  return apiRequest<ArrivalVerification>(`/teacher/late-alerts/${encodeURIComponent(lectureId)}/verify-arrival`, {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export type BackendLecture = {
  id: string
  subject: string
  teacherId: string
  classroomId: string
  classroomName: string
  scheduledStartTime: string
  status: string
  lateAlertStatus: string
}

export type BackendClassroom = { id: string; name: string; code: string }
export type BackendTeacher = { id: string; name: string; email: string }
export type IssuedClassroomQr = { qrPayload: string; expiresAt: string; lecture: { id: string; subject: string; classroomId: string } }

export async function getBackendLectures() {
  return apiRequest<{ success: true; lectures: BackendLecture[] }>('/lectures')
}

export async function getBackendClassrooms() {
  return apiRequest<{ success: true; classrooms: BackendClassroom[] }>('/classrooms')
}

export async function getBackendTeachers() {
  return apiRequest<{ success: true; teachers: BackendTeacher[] }>('/admin/teachers')
}

export async function createBackendLecture(input: { subject: string; teacherId: string; classroomId: string; scheduledStartTime: string }) {
  return apiRequest<{ success: true; lecture: BackendLecture }>('/lectures', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function createBackendClassroom(input: { name: string; code: string }) {
  return apiRequest<{ success: true; classroom: BackendClassroom }>('/classrooms', {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function createArrivalQr(lectureId: string) {
  return apiRequest<{ success: true } & IssuedClassroomQr>(`/lectures/${encodeURIComponent(lectureId)}/arrival-qr`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
