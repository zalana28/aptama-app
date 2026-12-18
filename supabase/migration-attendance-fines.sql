-- One assessment per participant and event. Only settlement changes are stored.
-- Retain past decisions if an attendance is corrected. Never change attendance here.
BEGIN;
CREATE TABLE public.fine_history (
  revision bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_id uuid NOT NULL,
  member_id uuid NOT NULL,
  state text NOT NULL CHECK (state IN ('open','paid','waived')),
  changed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX fine_history_lookup ON public.fine_history (member_id, event_id, revision DESC);
ALTER TABLE public.fine_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fine_history FROM PUBLIC, anon, authenticated;

CREATE VIEW public.fine_items WITH (security_barrier = true) AS
SELECT r.event_id, r.member_id, r.name, coalesce(h.state,'open') AS state,
       coalesce(h.revision,0)::text AS revision
FROM public.recap_register r
JOIN public.events e ON e.id=r.event_id
LEFT JOIN LATERAL (
  SELECT state, revision FROM public.fine_history f
  WHERE f.member_id=r.member_id AND f.event_id=r.event_id
  ORDER BY revision DESC LIMIT 1
) h ON true
WHERE NOT r.inactive AND r.status='alfa'
  AND e.date <= (now() AT TIME ZONE 'Asia/Jakarta')::date;
REVOKE ALL ON public.fine_items FROM PUBLIC, anon, authenticated;

CREATE FUNCTION public.admin_fines(p_token text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
  PERFORM public.admin_require_session(p_token);
  RETURN jsonb_build_object(
    'events',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'date',date,'title',title) ORDER BY date,id)
      FROM public.events WHERE date <= (now() AT TIME ZONE 'Asia/Jakarta')::date),'[]'::jsonb),
    'items',coalesce((SELECT jsonb_agg(f) FROM public.fine_items f),'[]'::jsonb)
  );
END;
$$;

CREATE FUNCTION public.admin_save_fines(p_token text, p_member_id uuid, p_changes jsonb)
RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  change record;
  curr record;
BEGIN
  PERFORM public.admin_require_session(p_token);
  IF p_member_id IS NULL OR jsonb_typeof(p_changes) IS DISTINCT FROM 'array'
    OR jsonb_array_length(p_changes) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Invalid change list';
  END IF;
  -- Serialize saves for a participant. A stale screen must never override another decision.
  PERFORM pg_advisory_xact_lock(hashtextextended(p_member_id::text, 0));
  FOR change IN
    SELECT * FROM jsonb_to_recordset(p_changes) AS c(event_id uuid, revision text, state text) ORDER BY event_id
  LOOP
    IF change.state IS NULL OR change.state NOT IN ('open','paid','waived') THEN
      RAISE EXCEPTION 'Invalid fine status';
    END IF;
    PERFORM 1 FROM public.attendances WHERE event_id=change.event_id AND member_id=p_member_id FOR UPDATE;
    SELECT revision,state INTO curr FROM public.fine_items
    WHERE event_id=change.event_id AND member_id=p_member_id;
    IF NOT FOUND OR curr.revision IS DISTINCT FROM change.revision THEN
      RAISE EXCEPTION 'FINE_STALE';
    END IF;
    IF curr.state <> change.state THEN
      INSERT INTO public.fine_history(event_id,member_id,state) VALUES (change.event_id,p_member_id,change.state);
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_fines(text),public.admin_save_fines(text,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_fines(text),public.admin_save_fines(text,uuid,jsonb) TO anon,authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
