-- Apply after migration-member-activity.sql. Keep earlier schedules readable.
BEGIN;
SET LOCAL lock_timeout = '4s';
CREATE OR REPLACE FUNCTION public.admin_sorting_schedule(p_token text,p_event_id uuid,p_teams jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int; unique_n int; valid_n int;
BEGIN
  PERFORM public.admin_require_session(p_token);
  IF NOT EXISTS (SELECT FROM public.events WHERE id=p_event_id AND
    title ~* '\m(pilah|pemilahan|shodaqoh|shodaqah|sodaqoh|sedekah)\s+sampah\M') THEN
    RAISE EXCEPTION 'Pilih kegiatan pemilahan sampah';
  END IF;
  IF p_teams IS NOT NULL THEN
    PERFORM 1 FROM public.events e WHERE e.id=p_event_id
      AND coalesce(e.date + e.time, (e.date + 1)::timestamp) >
          (statement_timestamp() AT TIME ZONE 'Asia/Jakarta')
      FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Waktu pengacakan sudah berakhir'; END IF;
    IF jsonb_array_length(p_teams)<>5 THEN RAISE EXCEPTION 'Harus ada lima kelompok'; END IF;
    SELECT count(*),count(DISTINCT x.id),count(m.id) INTO n,unique_n,valid_n
      FROM jsonb_array_elements(p_teams) t(team)
      CROSS JOIN LATERAL jsonb_array_elements_text(t.team) x(id)
      LEFT JOIN public.current_event_members m ON m.event_id=p_event_id AND m.id=x.id::uuid
        AND m.status IS DISTINCT FROM 'izin';
    IF n=0 OR n<>unique_n OR n<>valid_n THEN RAISE EXCEPTION 'Periksa kembali daftar peserta'; END IF;
    INSERT INTO public.sorting_schedules VALUES(p_event_id,p_teams)
      ON CONFLICT(event_id) DO UPDATE SET teams=excluded.teams;
  END IF;
  RETURN (SELECT teams FROM public.sorting_schedules WHERE event_id=p_event_id);
END $$;

CREATE FUNCTION public.admin_saved_schedules(p_token text)
RETURNS TABLE(event_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.admin_require_session(p_token);
  RETURN QUERY SELECT s.event_id FROM public.sorting_schedules s;
END $$;
REVOKE ALL ON FUNCTION public.admin_saved_schedules(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_saved_schedules(text) TO anon, authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
