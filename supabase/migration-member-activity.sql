-- Apply after migration-recap-roster.sql. Changes take effect by calendar day in WIB.
BEGIN;
CREATE TABLE public.member_activity (
  member_id uuid REFERENCES public.members ON DELETE CASCADE,
  effective_date date NOT NULL,
  active boolean NOT NULL,
  PRIMARY KEY(member_id,effective_date)
);
CREATE TABLE public.sorting_schedules (
  event_id uuid PRIMARY KEY REFERENCES public.events ON DELETE CASCADE,
  teams jsonb NOT NULL
);
ALTER TABLE public.member_activity ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sorting_schedules ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.member_activity,public.sorting_schedules FROM PUBLIC,anon,authenticated;

CREATE VIEW public.active_members WITH (security_barrier=true) AS
SELECT m.* FROM public.members_public m
WHERE coalesce((SELECT active FROM public.member_activity
  WHERE member_id=m.id AND effective_date <= (now() AT TIME ZONE 'Asia/Jakarta')::date
  ORDER BY effective_date DESC LIMIT 1),true);

CREATE FUNCTION public.admin_members_with_status(p_token text)
RETURNS TABLE(id uuid,name text,"group" text,phone text,created_at timestamptz,active boolean)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.admin_require_session(p_token);
  RETURN QUERY SELECT m.id,m.name,m."group",m.phone,m.created_at,a.id IS NOT NULL
    FROM public.members m LEFT JOIN public.active_members a ON a.id=m.id ORDER BY m.name;
END $$;

CREATE FUNCTION public.admin_set_member_active(p_token text,p_member_id uuid,p_active boolean)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  PERFORM public.admin_require_session(p_token);
  INSERT INTO public.member_activity VALUES(p_member_id,(now() AT TIME ZONE 'Asia/Jakarta')::date,p_active)
  ON CONFLICT(member_id,effective_date) DO UPDATE SET active=excluded.active;
END $$;

-- Preserve recorded attendance even when status changes later the same day.
CREATE OR REPLACE VIEW public.recap_register WITH (security_barrier=true) AS
WITH participants AS (
  SELECT r.event_id, r.member_id, coalesce(m.name,r.former_name) AS name, m."group",
         r.former_status, r.inactive
    FROM public.recap_roster r
    LEFT JOIN public.members_public m ON m.id=r.member_id
   WHERE m.id IS NOT NULL OR r.former_name IS NOT NULL
  UNION ALL
  SELECT e.id, m.id, m.name, m."group", NULL::text, false
    FROM public.events_public e CROSS JOIN public.members_public m
   WHERE NOT EXISTS (SELECT 1 FROM public.recap_roster r WHERE r.event_id=e.id)
)
SELECT p.event_id, p.member_id, p.name, p."group",
       coalesce(a.status,p.former_status) AS status,
       (p.inactive AND a.status IS NULL) AS inactive
FROM participants p
LEFT JOIN public.attendance_public a ON a.event_id=p.event_id AND a.member_id=p.member_id
JOIN public.events_public e ON e.id=p.event_id
WHERE a.status IS NOT NULL OR p.former_status IS NOT NULL OR coalesce((
  SELECT active FROM public.member_activity c WHERE c.member_id=p.member_id
    AND c.effective_date<=e.date ORDER BY effective_date DESC LIMIT 1),true);

CREATE VIEW public.event_members WITH (security_barrier=true) AS
SELECT r.event_id,m.id,m.name,m."group",r.status
FROM public.recap_register r JOIN public.members_public m ON m.id=r.member_id
JOIN public.events_public e ON e.id=r.event_id
WHERE NOT r.inactive AND coalesce((SELECT active FROM public.member_activity c
  WHERE c.member_id=m.id AND c.effective_date<=e.date ORDER BY effective_date DESC LIMIT 1),true);

CREATE VIEW public.current_event_members WITH (security_barrier=true) AS
SELECT e.* FROM public.event_members e JOIN public.active_members m ON e.id=m.id;
REVOKE ALL ON public.active_members,public.event_members,public.current_event_members FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.active_members,public.event_members,public.current_event_members TO anon,authenticated;

CREATE FUNCTION public.check_member_activity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
  IF NOT coalesce((SELECT c.active FROM public.member_activity c JOIN public.events e ON e.id=NEW.event_id
     WHERE c.member_id=NEW.member_id AND c.effective_date<=e.date
     ORDER BY c.effective_date DESC LIMIT 1),true) THEN
    RAISE EXCEPTION 'Anggota nonaktif pada tanggal kegiatan';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER check_member_activity BEFORE INSERT OR UPDATE OF event_id,member_id,status
ON public.attendances FOR EACH ROW EXECUTE FUNCTION public.check_member_activity();

-- Five ordered arrays of IDs. Resolve full names from the roster at display time.
CREATE FUNCTION public.admin_sorting_schedule(p_token text,p_event_id uuid,p_teams jsonb DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE n int; unique_n int; valid_n int;
BEGIN
  PERFORM public.admin_require_session(p_token);
  IF NOT EXISTS (SELECT FROM public.events WHERE id=p_event_id AND
    title ~* '\m(pilah|pemilahan|shodaqoh|shodaqah|sodaqoh|sedekah)\s+sampah\M') THEN
    RAISE EXCEPTION 'Pilih kegiatan pemilahan sampah';
  END IF;
  IF p_teams IS NOT NULL THEN
    IF jsonb_array_length(p_teams)<>5 THEN RAISE EXCEPTION 'Harus ada lima kelompok'; END IF;
    SELECT count(*),count(DISTINCT x.id),count(m.id) INTO n,unique_n,valid_n
      FROM jsonb_array_elements(p_teams) t(team)
      CROSS JOIN LATERAL jsonb_array_elements_text(t.team) x(id)
      LEFT JOIN public.current_event_members m ON m.event_id=p_event_id AND m.id=x.id::uuid
        AND (m.status IS NULL OR m.status='hadir');
    IF n=0 OR n<>unique_n OR n<>valid_n THEN RAISE EXCEPTION 'Periksa kembali daftar peserta'; END IF;
    INSERT INTO public.sorting_schedules VALUES(p_event_id,p_teams)
      ON CONFLICT(event_id) DO UPDATE SET teams=excluded.teams;
  END IF;
  RETURN (SELECT teams FROM public.sorting_schedules WHERE event_id=p_event_id);
END $$;
REVOKE ALL ON FUNCTION public.check_member_activity(),public.admin_members_with_status(text),
 public.admin_set_member_active(text,uuid,boolean), public.admin_sorting_schedule(text,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_members_with_status(text),public.admin_set_member_active(text,uuid,boolean),
 public.admin_sorting_schedule(text,uuid,jsonb) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
