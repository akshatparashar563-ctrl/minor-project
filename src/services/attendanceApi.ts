import { apiRequest } from './apiClient'

export type AttendanceVerification = {
  success: true
  message: string
  lectureId: string
  checkedInAt: string
}

export async function verifyAttendanceToken(token: string): Promise<AttendanceVerification> {
  return apiRequest<AttendanceVerification>('/attendance/verify', {
    method: 'POST',
    body: JSON.stringify({ token }),
  })
}

export type IssuedAttendanceQr = {
  success: true
  token: string
  qrPayload: string
  expiresAt: string
  lecture: { id: string; subject: string; classroomId: string }
}

export async function createAttendanceQr(lectureId: string) {
  return apiRequest<IssuedAttendanceQr>(`/lectures/${encodeURIComponent(lectureId)}/attendance-qr`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}
