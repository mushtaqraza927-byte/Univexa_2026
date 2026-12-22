-- ============================================================================
-- UNIVEXA — 006 CONTACT INQUIRY VERIFICATION DOCUMENT SUPPORT
-- Adds optional document metadata columns to public.contact_inquiries so
-- prospective colleges can attach verification documents stored in the private
-- `college-verification-documents` bucket for Admin review under Interested Colleges.
-- ============================================================================

ALTER TABLE public.contact_inquiries
  ADD COLUMN IF NOT EXISTS document_path TEXT,
  ADD COLUMN IF NOT EXISTS document_name TEXT,
  ADD COLUMN IF NOT EXISTS document_size BIGINT,
  ADD COLUMN IF NOT EXISTS document_mime_type TEXT;

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_created_at
  ON public.contact_inquiries (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_contact_inquiries_status
  ON public.contact_inquiries (status);
