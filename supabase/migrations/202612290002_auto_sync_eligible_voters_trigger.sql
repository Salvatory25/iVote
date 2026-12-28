-- ============================================================================
-- iVote Migration 0011: Automatic Voter-to-Election Eligibility Sync Trigger
-- Guarantees that whenever a voter is added (single or bulk CSV/XLSX import)
-- or their eligibility_status changes, all draft/published/open elections for
-- that institution are automatically kept in sync — zero manual sync required.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sync_voter_to_active_elections()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.eligibility_status = 'eligible' THEN
    INSERT INTO public.election_eligible_voters (
      institution_id,
      election_id,
      eligible_voter_id,
      is_eligible
    )
    SELECT
      NEW.institution_id,
      e.id,
      NEW.id,
      TRUE
    FROM public.elections e
    WHERE e.institution_id = NEW.institution_id
      AND e.status IN ('draft', 'published', 'open')
    ON CONFLICT (election_id, eligible_voter_id)
    DO UPDATE SET is_eligible = TRUE, ineligibility_reason = NULL;
  ELSE
    UPDATE public.election_eligible_voters eev
    SET
      is_eligible = FALSE,
      ineligibility_reason = 'Voter status set to ' || NEW.eligibility_status::TEXT
    FROM public.elections e
    WHERE eev.election_id = e.id
      AND eev.eligible_voter_id = NEW.id
      AND e.institution_id = NEW.institution_id
      AND e.status IN ('draft', 'published', 'open');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_eligible_voters_auto_sync ON public.eligible_voters;
CREATE TRIGGER trg_eligible_voters_auto_sync
  AFTER INSERT OR UPDATE OF eligibility_status ON public.eligible_voters
  FOR EACH ROW
  EXECUTE FUNCTION public.sync_voter_to_active_elections();

-- Backfill: ensure every currently eligible voter is synced to all active/draft/published elections
INSERT INTO public.election_eligible_voters (
  institution_id,
  election_id,
  eligible_voter_id,
  is_eligible
)
SELECT
  ev.institution_id,
  e.id,
  ev.id,
  TRUE
FROM public.eligible_voters ev
JOIN public.elections e
  ON e.institution_id = ev.institution_id
 AND e.status IN ('draft', 'published', 'open')
WHERE ev.eligibility_status = 'eligible'
ON CONFLICT (election_id, eligible_voter_id)
DO UPDATE SET is_eligible = TRUE;
