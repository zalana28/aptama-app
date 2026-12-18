-- Freeze participation per historical event, independently of the current roster.
-- No phone numbers, notes, verification data or signatures are exposed by these views.
CREATE TABLE public.recap_roster (
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL,
  former_name text,
  former_status text CHECK (former_status IN ('hadir','izin','alfa')),
  inactive boolean NOT NULL DEFAULT false,
  PRIMARY KEY (event_id, member_id),
  CHECK ((former_name IS NULL AND former_status IS NULL)
      OR (former_name IS NOT NULL AND ((former_status IS NULL) = inactive)))
);
ALTER TABLE public.recap_roster ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.recap_roster FROM PUBLIC, anon, authenticated;

CREATE VIEW public.recap_register WITH (security_barrier=true) AS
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
LEFT JOIN public.attendance_public a ON a.event_id=p.event_id AND a.member_id=p.member_id;

CREATE VIEW public.recap_totals AS
SELECT e.id AS event_id, e.title, e.date,
       count(*) FILTER (WHERE a.status='hadir') AS hadir,
       count(*) FILTER (WHERE a.status='izin') AS izin,
       count(a.member_id) FILTER (WHERE a.status='alfa' OR a.status IS NULL) AS alfa
  FROM public.events_public e
  LEFT JOIN public.recap_register a ON a.event_id=e.id AND NOT a.inactive
 GROUP BY e.id,e.title,e.date;
REVOKE ALL ON public.recap_register, public.recap_totals FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.recap_register, public.recap_totals TO anon, authenticated;
NOTIFY pgrst, 'reload schema';
