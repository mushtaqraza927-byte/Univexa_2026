export const EXCLUDED_STUDENT_DIRECTORY_EMAILS = new Set([
  'admin.univexa@gmail.com',
  'neuralnest92@gmail.com',
  'mushtaqraza927@gmail.com',
  'bh2546149@gmail.com',
]);

export const isExcludedStudentDirectoryEmail = (email?: string | null): boolean => {
  if (!email) return false;
  return EXCLUDED_STUDENT_DIRECTORY_EMAILS.has(email.trim().toLowerCase());
};
