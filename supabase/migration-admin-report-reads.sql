-- PostgREST runs STABLE functions in a read-only transaction. These
-- functions call admin_validate_session, which updates last_seen_at.
-- Keep the function bodies, session checks, permissions and recap data intact.
BEGIN;
ALTER FUNCTION public.admin_get_attendance_v2(uuid, text) VOLATILE;
ALTER FUNCTION public.admin_get_members(text) VOLATILE;
DO $$
BEGIN
  IF to_regprocedure('public.get_signature_path(text,uuid)') IS NOT NULL THEN
    ALTER FUNCTION public.get_signature_path(text, uuid) VOLATILE;
  END IF;
END;
$$;
NOTIFY pgrst, 'reload schema';
COMMIT;
