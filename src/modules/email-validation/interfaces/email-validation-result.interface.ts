
export enum EmailAvailabilityStatus {
    AVAILABLE = 'AVAILABLE',
    ALREADY_IN_USE = 'ALREADY_IN_USE',
    INVALID = 'INVALID',
}

export interface EmailValidationResult {
    isValid: boolean;
    isAcademic: boolean;
    message?: string;
    suggestedEmail?: string;
    universityName?: string;
}