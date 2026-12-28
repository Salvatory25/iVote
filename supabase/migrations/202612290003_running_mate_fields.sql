-- ============================================================================
-- iVote Migration 0012: Joint Ticket / Running Mate Support (President + VP)
-- Allows pairing a candidate with a Running Mate (e.g. President & Vice President)
-- on a single unified ballot ticket (#1, #2, #3...).
-- ============================================================================

ALTER TABLE public.candidates
  ADD COLUMN IF NOT EXISTS running_mate_name TEXT,
  ADD COLUMN IF NOT EXISTS running_mate_reg_number TEXT,
  ADD COLUMN IF NOT EXISTS running_mate_photo_url TEXT;
