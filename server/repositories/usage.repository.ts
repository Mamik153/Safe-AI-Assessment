import { latestReadings } from "../services/brief.service"
export interface AcknowledgementRecord {
  acknowledgedBy: string
  acknowledgedAt: string
  note?: string
}

const acknowledgementStore = new Map<string, AcknowledgementRecord>()

export function getAcknowledgements(): Record<string, AcknowledgementRecord> {
  return Object.fromEntries(acknowledgementStore.entries())
}

export function setAcknowledgement(
  serviceId: string,
  record: AcknowledgementRecord
): void {
  acknowledgementStore.set(serviceId, record)
}

export function clearAcknowledgement(serviceId: string): void {
  acknowledgementStore.delete(serviceId)
}

export function getLatestReadings(params = new URLSearchParams()) {
  return { ...latestReadings(params), acknowledgements: getAcknowledgements() }
}
