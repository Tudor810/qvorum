// Types used only by the auth feature. Types shared with the server live in @qvorum/shared.
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface ChangePasswordInput {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}
