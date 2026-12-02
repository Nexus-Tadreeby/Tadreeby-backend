
export interface EmailValidationResult {
    isValid: boolean;
    errorMessage?: string;
    suggestedEmail?: string;
    isAcademic: boolean;
    universityName?: string;
}
